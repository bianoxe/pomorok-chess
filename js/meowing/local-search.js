'use strict';

// Shared verbatim between classic scripts and the offline Blob worker.
function createSearch(rules, evaluation) {
  const {
    hasLegalMove, inCheck, insufficientMaterial, iterateTransitions,
    moveToUci, posKey,
  } = rules;
  const { evaluateMeowing, materialValue } = evaluation;

  const MATE = 100000;
  const INF = MATE * 2;
  const CAPTURE_DEPTH = 6;
  const EXPIRED = Symbol('search deadline');


  function identify(move) {
    return move.from * 512 + move.to * 8 + (move.shot ? 5 : move.alternate ? 6 : 'qrbn'.indexOf(move.promo) + 1);
  }

  class LocalSearch {
    constructor() {
      this.evaluate = evaluateMeowing;
      this.preferred = new Map();
      this.scores = new Map();
      this.bounds = new Map();
    }

    // Live opponents sometimes overlook a capture when a quiet move is legal.
    // Self-captures by Svetogor and Mezhnik are not attacks on the opponent.
    casualMove(pos, level, random, legal) {
      const moves = legal ?? rules.legalMoves(pos);
      if (!moves.length) return null;
      let pool = moves.filter(m => m.captured && m.captured[0] !== pos.turn);
      if (pool.length) {
        if (random() >= .85) {
          const quiet = moves.filter(m => !m.captured);
          if (quiet.length) pool = quiet;
        }
        // Higher levels more often pick the most valuable target. No lookahead.
        if (pool[0].captured && pool.length > 1 && random() < (level - 1) / 9) {
          const best = Math.max(...pool.map(m => materialValue(m.captured)));
          pool = pool.filter(m => materialValue(m.captured) === best);
        }
      } else {
        if (random() >= .99) return null;
        pool = moves.filter(m => !m.captured);
        if (!pool.length) pool = moves;
      }
      const move = pool[Math.floor(random() * pool.length)];
      return moveToUci(move.promo ? {...move, promo:'q'} : move);
    }

    checkTime(always = false) {
      if ((always || (this.nodes & 31) === 0) && performance.now() >= this.deadline) throw EXPIRED;
    }

    rank(pos, move, preferred, ply) {
      const id = identify(move);
      if (id === preferred) return 1e6;
      if (move.promo) return 50000;
      if (move.eat && move.captured[0]===pos.turn) return 2200;
      if (move.captured) {
        return 30000 + 8 * materialValue(move.captured) - materialValue(pos.board[move.from]);
      }
      if (move.merge) return 19000;
      if (move.lay) return 8500;
      return (this.killers[ply] === id ? 16000 : 0) + (this.historyOrder.get(id) ?? 0);
    }

    ordered(pos, key, tactical, ply) {
      const preferred = this.preferred.get(key);
      return iterateTransitions(pos, tactical, moves => {
        if (moves.length < 2) return moves;
        return moves.map(move => ({ move, rank: this.rank(pos, move, preferred, ply) }))
          .sort((a, b) => b.rank - a.rank).map(item => item.move);
      });
    }

    positionScore(pos, key) {
      if (!this.scores.has(key)) {
        if (this.scores.size >= 40000) this.scores.clear();
        this.scores.set(key, this.evaluate(pos));
      }
      return this.scores.get(key);
    }

    remember(key, id) {
      if (this.preferred.size >= 80000) this.preferred.clear();
      this.preferred.set(key, id);
    }

    searchNode(pos, depth, alpha, beta, ply, quietDepth, previous) {
      this.nodes++;
      this.checkTime();
      const key = posKey(pos);
      const count = this.repeats.get(key) ?? 0;
      const checked = inCheck(pos);
      if (pos.halfmove >= 100 || count >= 2 || insufficientMaterial(pos)) {
        return checked && !hasLegalMove(pos) ? -MATE + ply : 0;
      }
      // Keep draw-sensitive scores separate for different reversible histories.
      const context = pos.halfmove ? previous : '';
      const boundKey = depth > 0 ? key + ':' + pos.halfmove + ':' + context : null;
      const cached = boundKey ? this.bounds.get(boundKey) : null;
      if (cached?.depth >= depth) {
        const value = Math.abs(cached.value) >= MATE - 1000
          ? cached.value - Math.sign(cached.value) * ply : cached.value;
        if (cached.kind === 'exact' || (cached.kind === 'lower' && value >= beta) ||
            (cached.kind === 'upper' && value <= alpha)) {
          if (ply === 1) this.rootReply = cached.reply;
          return value;
        }
      }
      if (depth <= 0 && !checked) {
        const stand = this.positionScore(pos, key);
        if (stand >= beta || quietDepth >= CAPTURE_DEPTH) {
          return hasLegalMove(pos) ? Math.max(alpha, stand) : 0;
        }
        alpha = Math.max(alpha, stand);
      }
      const tactical = depth <= 0 && !checked;
      if (checked && depth <= 0 && quietDepth >= CAPTURE_DEPTH + 2) {
        return hasLegalMove(pos) ? this.positionScore(pos, key) : -MATE + ply;
      }

      this.repeats.set(key, count + 1);
      const initialAlpha = alpha;
      const childHistory = context + '\n' + key;
      let best = tactical ? alpha : -INF;
      let bestMove, searched = 0;
      try {
        for (const { move, next } of this.ordered(pos, key, tactical, ply)) {
          const index = searched++;
          const childDepth = Math.max(0, depth - 1);
          const childQuiet = depth > 0 ? 0 : quietDepth + 1;
          let score;
          if (depth <= 0 || index === 0) {
            score = -this.searchNode(next, childDepth, -beta, -alpha, ply + 1, childQuiet, childHistory);
          } else {
            const reduce = depth >= 4 && index >= 4 &&
              !checked && !move.captured && !move.promo && !inCheck(next);
            score = -this.searchNode(next, childDepth - Number(reduce), -alpha - 1, -alpha, ply + 1, 0, childHistory);
            if (reduce && score > alpha) {
              score = -this.searchNode(next, childDepth, -alpha - 1, -alpha, ply + 1, 0, childHistory);
            }
            if (score > alpha && score < beta) {
              score = -this.searchNode(next, childDepth, -beta, -alpha, ply + 1, 0, childHistory);
            }
          }
          if (score > best) {
            best = score;
            bestMove = move;
          }
          alpha = Math.max(alpha, best);
          if (alpha >= beta) {
            if (depth > 0 && !move.captured && !move.promo) {
              const id = identify(move);
              this.killers[ply] = id;
              this.historyOrder.set(id, Math.min(5000, (this.historyOrder.get(id) ?? 0) + depth ** 2));
            }
            break;
          }
        }
      } finally {
        if (count) this.repeats.set(key, count);
        else this.repeats.delete(key);
      }
      // If the clock interrupts depth two, even the one-ply shortlist
      // must account for mating replies that don't capture anything.
      if (tactical && ply === 1 && best < beta) {
        let legal = false;
        for (const { next } of iterateTransitions(pos)) {
          legal = true;
          if (inCheck(next) && !hasLegalMove(next)) return MATE - ply - 1;
        }
        return legal ? best : 0;
      }
      if (!searched) {
        if (checked) return -MATE + ply;
        return tactical && hasLegalMove(pos) ? alpha : 0;
      }
      if (depth > 0 && bestMove) this.remember(key, identify(bestMove));
      const reply = bestMove && moveToUci(bestMove);
      if (ply === 1) this.rootReply = reply;
      if (boundKey && (!cached || cached.depth <= depth)) {
        if (this.bounds.size >= 24000) this.bounds.clear();
        const kind = best <= initialAlpha ? 'upper' : best >= beta ? 'lower' : 'exact';
        const value = Math.abs(best) >= MATE - 1000 ? best + Math.sign(best) * ply : best;
        this.bounds.set(boundKey, { depth, value, kind, reply });
      }
      return best;
    }

    find(pos, { movetime, softTime = movetime, verifyHint = false, candidates = 1, maxLoss = Infinity, avoidRepeat = false,
      history = [], onUpdate, maxDepth = 32, searchMove, includeMove }) {
      const started = performance.now();
      this.deadline = started + movetime;
      this.nodes = 0;
      this.repeats = new Map();
      for (const key of history) this.repeats.set(key, (this.repeats.get(key) ?? 0) + 1);
      this.killers = [];
      this.historyOrder = new Map();

      const rootKey = posKey(pos);
      const orderedRoots = [...this.ordered(pos, rootKey, false, 0)];
      const roots = searchMove ? orderedRoots.filter(({ move }) => moveToUci(move) === searchMove) : orderedRoots;
      if (!roots.length) return { bestmove: null, lines: [], depth: 0, nodes: 0 };
      this.repeats.set(rootKey, (this.repeats.get(rootKey) ?? 0) + 1);
      const rootHistory = [...(pos.halfmove ? history.slice(-pos.halfmove) : []), rootKey].join('\n');
      const pack = (lines, depth, played) => ({ bestmove: lines[0]?.move ?? null,
        lines: lines.filter(l => lines[0].value - l.value <= maxLoss), depth, nodes: this.nodes,
        ...(includeMove && {played}) });
      const line = ({ move }, score, reply) => ({
        move: moveToUci(move),
        pv: reply ? [moveToUci(move), reply] : [moveToUci(move)],
        value: score,
        score: Math.abs(score) >= MATE - 1000
          ? { mate: Math.sign(score) * Math.ceil((MATE - Math.abs(score)) / 2) }
          : { cp: score },
      });
      if (verifyHint) {
        // Check every legal move for immediate mate before spending time on
        // positional evaluation. A forced move also needs no comparison.
        for (const item of roots) {
          if (inCheck(item.next) && !hasLegalMove(item.next)) return pack([line(item, MATE - 1)], 1);
        }
        if (roots.length === 1) return pack([line(roots[0], 0)], 0);
      }
      const fallback = [];
      for (const item of roots) {
        const { next } = item;
        const visits = next.halfmove > 0 ? this.repeats.get(posKey(next)) ?? 0 : 0;
        // A small preference for new positions in live games only. A
        // third occurrence is a real draw and keeps its exact score.
        item.repeat = avoidRepeat && visits === 1;
        const score = !verifyHint && inCheck(next) && !hasLegalMove(next) ? MATE - 1
          : insufficientMaterial(next) || next.halfmove >= 100 || visits >= 2 ? 0
            : -this.evaluate(next, maxDepth >= 2);
        fallback.push(line(item, score));
        if (!includeMove && performance.now() >= this.deadline) break;
      }
      fallback.sort((a, b) => b.value - a.value);
      let best = pack(fallback.slice(0, candidates), 0, includeMove && fallback.find(l=>l.move===includeMove));
      if (!verifyHint) onUpdate?.(best);
      if (best.lines[0].value === MATE - 1 && candidates === 1) return best;

      let known = new Map(fallback.map(({ move, value }) => [move, value]));
      try {
        for (let depth = 1; depth <= maxDepth; depth++) {
          this.checkTime(true);
          roots.sort((a, b) => (known.get(moveToUci(b.move)) ?? -INF) - (known.get(moveToUci(a.move)) ?? -INF));
          const top = [];
          let played;
          const ordered = new Map();
          for (const item of roots) {
            this.checkTime(true);
            // A bot only needs exact scores inside its choice window. Scores
            // are integral, so include moves exactly maxLoss behind the leader.
            const threshold = Math.max(top.length >= candidates ? top.at(-1).value : -INF,
              top.length ? top[0].value - maxLoss - 1 : -INF);
            this.rootReply = undefined;
            // Review needs an exact score for the played move even outside the shortlist.
            // Publish both scores together only after completing the whole depth.
            const track = includeMove && moveToUci(item.move) === includeMove;
            let score = -this.searchNode(item.next, depth - 1, -INF, track ? INF : -threshold, 1, 0, rootHistory);
            if (item.repeat && score > 0 && score < MATE - 1000) score = Math.max(0, score - 24);
            const current = line(item, score, this.rootReply);
            if (track) played = current;
            ordered.set(current.move, score);
            if (score <= threshold) continue;
            top.push(current);
            top.sort((a, b) => b.value - a.value);
            if (top.length > candidates) top.pop();
          }
          known = ordered;
          best = pack(top, depth, played);
          if (!verifyHint || depth >= 2) onUpdate?.(best);
          if (top[0].value >= MATE - 1000 || (roots.length === 1 && !searchMove)) break;
          if (depth >= 2) this.deadline = Math.min(this.deadline, started + softTime);
        }
      } catch (error) {
        if (error !== EXPIRED) throw error;
      }
      if (verifyHint && best.depth < 2 && best.lines[0]?.score.mate !== 1) return pack([], best.depth);
      return { ...best, nodes: this.nodes };
    }
  }

  return { LocalSearch };
}

if (typeof module !== "undefined") module.exports = createSearch;
