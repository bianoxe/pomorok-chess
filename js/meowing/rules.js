'use strict';

// Shared verbatim between classic scripts and the offline Blob worker.
function createRules(size=8,{archive=false}={}) {
  // Board index 0 = a8, 63 = h1. Cell: 'wP', 'bK' or null.
  // Keep the eight-file stride for FEN, notation and search on smaller boards.
  const top=8-size;

  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const FILES = 'abcdefgh';

  const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const DIAGONAL = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const ORTHOGONAL = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const DIRECTIONS = [...DIAGONAL, ...ORTHOGONAL];
  const WHITE_PAWN_ATTACKS = [[-1, -1], [1, -1]];
  const BLACK_PAWN_ATTACKS = [[-1, 1], [1, 1]];
  const PIECE_STEPS = { n: KNIGHT, b: DIAGONAL, r: ORTHOGONAL, q: DIRECTIONS, k: DIRECTIONS };
  const PROMOTIONS = ['q', 'r', 'b', 'n'];
  const CASTLES = {
    K: { rook: 7, through: 5, file: 6, clear: [5, 6] },
    Q: { rook: 0, through: 3, file: 2, clear: [1, 2, 3] },
  };
  const ROOK_RIGHTS = { 0: 'q', 7: 'k', 56: 'Q', 63: 'K' };
  // Only the archive needs the three movement phases to reconstruct old recordings.
  const PREZIDEN = archive ? { X: { moves: 'n', next: 'Y' }, Y: { moves: 'r', next: 'Z' }, Z: { moves: 'b', next: 'X' } } : {};
  const VARIANT_MOVEMENT = { G: 'r', H: 'p', I: 'p', T: 'p', L: 'p', К: 'p', Р: 'p', D: 'k', S: 'k' };
  // A, F, V are the three chicken ranks. E is an immobile, capturable egg.
  // C already denotes the unrelated mimic in custom positions.
  const LAY_INTERVAL=15*2; // Next egg on the owner's 15th turn. Cooldowns are stored in plies.
  const HATCH_TURNS=10; // Subsequent moves by the egg's owner only.
  const FLOCK = 'AFV';
  const birdLevel = piece => piece ? FLOCK.indexOf(piece[1])+1 : 0;
  // Æ/æ denotes the Amazon, Cyrillic П/п the Saw, К/к the Stone and Р/р the Knight Pawn.
  const PIECE_CODE = /^[wb][PNBRQKCGHITLDWAFVEJSUMOÆПФКР]$/;
  const MOVE_CODE = /^[a-h][1-8][a-h][1-8][qrbnsu]?$/;

  const colorOf = (piece) => piece[0];
  const typeOf = (piece) => piece[1].toLowerCase();
  const isPreziden = (piece) => Boolean(piece && PREZIDEN[piece[1]]);
  const isRoyal = (piece) => piece?.[1] === 'K' || piece?.[1] === 'D' || piece?.[1] === 'S';
  const isPawn = (piece) => Boolean(piece && 'PHITLКР'.includes(piece[1]));
  // Only an ordinary pawn can be the victim of an en passant capture.
  const isCapturablePawn = (piece) => piece?.[1] === 'P';
  const isVariantPiece = (piece) => Boolean(piece && !'PNBRQK'.includes(piece[1]));
  const movementType = (piece) => PREZIDEN[piece[1]]?.moves ?? VARIANT_MOVEMENT[piece[1]] ?? typeOf(piece);
  const fileOf = (index) => index % 8;
  const rowOf = (index) => Math.floor(index / 8);
  const sqName = (index) => FILES[fileOf(index)] + (8 - rowOf(index));
  const sqIndex = (name) => (8 - Number(name[1])) * 8 + FILES.indexOf(name[0]);
  const other = (color) => color === 'w' ? 'b' : 'w';

  const onBoard = (file, row) => file >= 0 && file < size && row >= top && row < 8;
  const canCapture = (color, piece) => piece && colorOf(piece) !== color && !isRoyal(piece);
  const canStore = piece => !isPawn(piece) && !isRoyal(piece) && !'WEJ'.includes(piece[1]);
  const pawnDirection = (color) => color === 'w' ? -1 : 1;
  const pedestrianHome = (piece, square) => piece?.[1]==='I' && rowOf(square)===(piece[0]==='w'?6:top+1);
  const distance = (a, b) => Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rowOf(a) - rowOf(b)));
  const neighbors = Array.from({ length: 64 }, (_, from) => {
    const cells = Array.from({ length: 64 }, (_, to) => to).filter((to) => to !== from && distance(from, to) <= 2 && onBoard(fileOf(to),rowOf(to)));
    return { cells, ring: cells.filter((to) => distance(from, to) === 2), adjacent: cells.filter((to) => distance(from, to) === 1) };
  });

  // The stun affects defence for two plies, but stars last only through the skipped turn.
  const visibleStun=(pos,i)=>!!pos.stun?.[i] && pos.board[i]?.[0]===pos.turn;

  // Derive ice from the board so simulations, replays and undo cannot leave stale effects.
  function isFrozen(board,from) {
    const piece=board[from];
    if (!piece || isRoyal(piece) || 'WE'.includes(piece[1])) return false;
    const source=other(piece[0])+'Ф';
    return neighbors[from].adjacent.some(i=>board[i]===source);
  }
  function breaksIce(board,from,to) {
    return board[to]===other(board[from][0])+'Ф' && distance(from,to)===1;
  }

  function abilityArea(piece, from) {
    if (piece[1] === 'C' || piece[1] === 'J') return neighbors[from].cells;
    if (piece[1] === 'D') return neighbors[from].ring;
    if (piece[1] === 'T' || piece[1] === 'Ф') return neighbors[from].adjacent;
    return [];
  }

  const epFile = '^[a-'+FILES[size-1]+']';
  const epWhite = new RegExp(epFile+(size-2)+'$');
  const epBlack = new RegExp(epFile+'3$');
  const epLong = new RegExp(epFile+'[2-'+(size-1)+']$');
  function parseFEN(fen = START_FEN) {
    const fields = fen.trim().split(/\s+/);
    const [placement, turn = 'w', castling = '-', ep = '-', half = '0', full = '1', stunned, timers, oldest, contents] = fields;
    const ranks = placement.split('/');
    const epPattern = /[lL]/.test(placement) ? epLong : turn === 'w' ? epWhite : epBlack;
    if (fields.length > 10 || ranks.length !== 8 || !/^[wb]$/.test(turn) ||
        !/^(?:-|K?Q?k?q?)$/.test(castling) || (ep !== '-' && !epPattern.test(ep)) ||
        !/^\d+$/.test(half) || !/^[1-9]\d*$/.test(full) ||
        !Number.isSafeInteger(Number(half)) || !Number.isSafeInteger(Number(full))) {
      throw new Error('Некорректная позиция FEN');
    }

    // I~ is a pedestrian back on its starting rank after a previous move.
    const board = [], returned = {};
    for (const rank of ranks) {
      const start = board.length;
      for (const char of rank) {
        if (/[1-8]/.test(char)) {
          for (let n = 0; n < Number(char); n++) board.push(null);
        } else if (char==='~' && board.length>start && pedestrianHome(board.at(-1),board.length-1) && !returned[board.length-1]) {
          returned[board.length-1]=true;
        } else if (PIECE_CODE.test('w' + char.toUpperCase())) {
          board.push((char === char.toUpperCase() ? 'w' : 'b') + char.toUpperCase());
        } else {
          throw new Error('Некорректная фигура в FEN');
        }
      }
      if (board.length - start !== 8) throw new Error('Некорректный ряд в FEN');
    }
    if (size!==8 && (castling!=='-' || board.some((piece,i)=>piece && !onBoard(fileOf(i),rowOf(i)))))
      throw new Error('Позиция выходит за границы учебной доски');
    const firstWall={};
    if (oldest && oldest!=='-') {
      for (const sq of oldest.split(',')) {
        if (!/^[a-h][1-8]$/.test(sq)) throw new Error('Некорректная очередь кирпичей');
        const index=sqIndex(sq), piece=board[index];
        if (piece?.[1]!=='W' || firstWall[piece[0]]!=null) throw new Error('Некорректная очередь кирпичей');
        firstWall[piece[0]]=index;
      }
    }
    for (const color of ['w', 'b']) {
      if (board.filter((piece) => piece?.[0] === color && isRoyal(piece)).length !== 1) {
        throw new Error('В FEN должен быть один король каждого цвета');
      }
      const wall=color+'W', count=board.filter(pc=>pc===wall).length;
      if (count>2 || count && !board.includes(color+'D') || count<2 && firstWall[color]!=null) {
        throw new Error('У Дубльдеда может быть до двух кирпичей');
      }
      if (count===2) firstWall[color] ??= board.indexOf(wall);
    }

    let stun;
    if (stunned && stunned!=='-') {
      stun = {};
      for (const entry of stunned.split(',')) {
        if (!/^[a-h][1-8][12]$/.test(entry)) throw new Error('Некорректное оглушение в FEN');
        const square = sqIndex(entry);
        if (!board[square] || board[square][1] === 'W' || stun[square]) throw new Error('Некорректное оглушение в FEN');
        stun[square] = Number(entry[2]);
      }
    }

    const brood = {};
    if (timers && timers!=='-') {
      for (const entry of timers.split(',')) {
        if (!/^[a-h][1-8][1-9][0-9]?$/.test(entry)) throw new Error('Некорректный таймер кладки');
        const i=sqIndex(entry), left=Number(entry.slice(2));
        if (left>=LAY_INTERVAL || brood[i] || !(birdLevel(board[i]) || (board[i]?.[1]==='E' && left<=HATCH_TURNS))) {
          throw new Error('Некорректная клетка кладки');
        }
        brood[i]=left;
      }
    }
    board.forEach((piece,i)=>{if (piece?.[1]==='E') brood[i] ??= HATCH_TURNS});
    let meals;
    if (contents) {
      const invalid=()=>{throw new Error('Некорректное содержимое Межника в FEN')};
      function readStack(stack,depth=0) {
        if (!Array.isArray(stack) || !stack.length || depth>64) invalid();
        return stack.flatMap(({piece,brood,inside})=>{
          if (typeof piece!=='string' || !PIECE_CODE.test(piece) || (!canStore(piece) && piece[1]!=='J')) invalid();
          if (brood!=null && (!birdLevel(piece) || !Number.isInteger(brood) ||
              brood<1 || brood>=LAY_INTERVAL)) invalid();
          if (inside && piece[1]!=='M') invalid();
          // Flatten old saves as well as live captures. Jokers grant no movement.
          if (piece[1]==='M') return inside ? readStack(inside,depth+1) : [];
          if (piece[1]==='J') return [];
          return {piece,...(brood && {brood})};
        });
      }
      meals={};
      const stacks=Object.entries(JSON.parse(contents));
      if (!stacks.length) invalid();
      for(const [i,stack] of stacks) {
        if (String(+i)!==i || board[i]?.[1]!=='M') invalid();
        const items=readStack(stack);
        if (items.length) meals[i]=items;
      }
      if (!Object.keys(meals).length) meals=undefined;
    }
    return {
      board,
      ...(meals && {meals}),
      ...(Object.keys(returned).length && {returned}),
      ...(Object.keys(firstWall).length && {firstWall}),
      ...(Object.keys(brood).length && {brood}),
      turn,
      castling: castling === '-' ? '' : castling,
      ep: ep === '-' ? null : sqIndex(ep),
      halfmove: Number(half),
      fullmove: Number(full),
      ...(stun && { stun }),
    };
  }

  function fenPosition(pos) {
    const ranks = [];
    for (let row = 0; row < 8; row++) {
      let rank = '';
      let empty = 0;
      for (let file = 0; file < 8; file++) {
        const piece = pos.board[row * 8 + file];
        if (!piece) {
          empty++;
          continue;
        }
        if (empty) rank += empty;
        empty = 0;
        rank += colorOf(piece) === 'w' ? piece[1] : typeOf(piece);
        if (pos.returned?.[row*8+file]) rank+='~';
      }
      if (empty) rank += empty;
      ranks.push(rank);
    }
    return [ranks.join('/'), pos.turn, pos.castling || '-', pos.ep === null ? '-' : sqName(pos.ep)].join(' ');
  }

  function fenState(pos,includeOrder=true) {
    const encode=values=>Object.entries(values).map(([i,n])=>sqName(+i)+n).join(',');
    const stun=pos.stun ? ' '+encode(pos.stun) : '';
    if (!pos.brood && (!includeOrder || !pos.firstWall) && !pos.meals) return stun;
    const queue=['w','b'].map(c=>pos.firstWall?.[c]).filter(i=>includeOrder && i!=null).map(sqName);
    return (stun || ' -')+' '+(pos.brood?encode(pos.brood):'-')+
      (queue.length?' '+queue.join(','):pos.meals?' -':'')+(pos.meals?' '+JSON.stringify(pos.meals):'');
  }

  function toFEN(pos) {
    return fenPosition(pos) + ' ' + pos.halfmove + ' ' + pos.fullmove + fenState(pos);
  }

  function posKey(pos) {
    // A double step changes repetition rights only when en passant is legal.
    const ep = pos.ep !== null && pseudoMoves(pos).some(move =>
      move.ep && !inCheck(makeMove(pos, move), pos.turn)) ? pos.ep : null;
    return fenPosition(ep === pos.ep ? pos : { ...pos, ep }) + fenState(pos,archive);
  }

  // A stone occupies its square but leaves friendly lines of movement open.
  const transparent = (piece,color) => piece?.[1]==='К' && piece[0]===color;
  function shielded(board,from,to,attacker=board[from]) {
    const target=board[to];
    if (!target || target[0]===attacker[0]) return false;
    if (target[1]==='К') return !isRoyal(attacker);
    return target[1]==='Р' && Math.abs(fileOf(to)-fileOf(from))===Math.abs(rowOf(to)-rowOf(from));
  }

  function attacksSquare(pos, from, to) {
    const piece = pos.board[from];
    if (shielded(pos.board,from,to) || transparent(pos.board[to],piece[0])) return false;
    if (pos.stun?.[from] || piece[1]==='U' || piece[1]==='Ф' || piece[1]==='К') return false;
    if (isFrozen(pos.board,from) && !breaksIce(pos.board,from,to)) return false;
    if (piece[1]==='K' && pos.board[to]?.[1]==='S') return false;
    if ('CGHIWAFVEJSMOÆП'.includes(piece[1])) {
      let attacked = false;
      directAttacks(pos.board, from, (target) => { if (target === to) attacked = true; },pos.meals);
      return attacked;
    }
    const type = movementType(piece);
    const df = fileOf(to) - fileOf(from);
    const dr = rowOf(to) - rowOf(from);
    if (type === 'p') return dr === pawnDirection(colorOf(piece)) && Math.abs(df) === 1;
    if (type === 'n') return Math.abs(df * dr) === 2;
    if (type === 'k') return Math.max(Math.abs(df), Math.abs(dr)) === 1;

    const diagonal = df !== 0 && Math.abs(df) === Math.abs(dr);
    const straight = (df === 0) !== (dr === 0);
    if (!(diagonal && type !== 'r') && !(straight && type !== 'b')) return false;

    const step = Math.sign(dr) * 8 + Math.sign(df);
    for (let square = from + step; square !== to; square += step) {
      if (pos.board[square] && !transparent(pos.board[square],piece[0])) return false;
    }
    return true;
  }

  // Search stops on the first hit. The mate diagram needs every source,
  // including the intermediate square of a relay.
  function isAttacked(pos, to, by, paths) {
    for (let from=0;from<64;from++) {
      const piece=pos.board[from];
      if (piece?.[0]!==by) continue;
      const attacks=pos.stun?.[from] && isRoyal(piece) ? distance(from,to)===1 && !shielded(pos.board,from,to) : attacksSquare(pos,from,to);
      if (attacks) {
        if (!paths) return true;
        paths.push(attackSource(pos,from,to));
      }
    }
    if (pos.board.includes(by+'U')) for (const {from,via,mid} of relayRoutes(pos,by)) {
      if (!attacksSquare(mid,via,to)) continue;
      if (!paths) return true;
      paths.push({...attackSource(mid,via,to),from,via});
    }
    return !!paths?.length;
  }

  // A capture can remove a donor. Resolve the copied movement on the
  // same board used to test the attack, including a relay's intermediate step.
  function attackSource(pos,from,to) {
    const kind=pos.board[from][1];
    if (kind==='J' || kind==='M') {
      for (const code of mimicKinds(pos.board,from,pos.meals)) {
        let hit=false;
        visitKindAttacks(pos.board,from,code,7,square=>{if (square===to) hit=true});
        if (!hit) continue;
        if (code==='K') break;
        const donor=kind==='J' ? jokerDonors(pos.board,from).find(i=>pos.board[i][1]===code) : undefined;
        return {from,copy:code,donor};
      }
    }
    return {from};
  }

  // Only called for a finished mate. Evaluate escapes after the capture,
  // vacating the original square and advancing all special abilities.
  function mateDiagram(pos) {
    const king=findKing(pos,pos.turn), enemy=other(pos.turn);
    const targets=[];
    function trace(position,to) {
      const paths=[];
      if (isAttacked(position,to,enemy,paths)) targets.push({to,paths});
    }
    trace(pos,king);
    if (pos.stun?.[king]) return {king,targets};
    const steps=pseudoMoves(pos).filter(m=>m.from===king && (!m.wall || m.wall==='step'));
    for (const move of steps) trace(makeMove(pos,move),move.to);
    for (const to of neighbors[king].adjacent) {
      if (pos.board[to] && !steps.some(move=>move.to===to)) targets.push({to,blocked:true,paths:[]});
    }
    return {king,targets};
  }

  function findKing(pos, color) {
    const king = pos.board.indexOf(color + 'K');
    return king >= 0 ? king : pos.board.findIndex(pc=>pc?.[0]===color && isRoyal(pc));
  }

  function inCheck(pos, color = pos.turn) {
    const king = findKing(pos, color);
    return king >= 0 && isAttacked(pos, king, other(color));
  }

  function castlingRookMove(move) {
    if (!move.castle) return null;
    const rank = rowOf(move.from) * 8;
    const { through, rook } = CASTLES[move.castle];
    return { from: rank + rook, to: rank + through };
  }

  // Eggs and laying cooldowns use different clocks.
  function advanceBrood(pos,board,move,removed) {
    if (!pos.brood && !move.lay) return;
    const next={};
    for (const [key,n] of Object.entries(pos.brood ?? {})) {
      const i=Number(key);
      if (i===removed || (move.enter && i===move.from)) continue;
      if (pos.board[i][1]==='E') {
        const owner=pos.board[i][0];
        if (owner!==pos.turn) next[i]=n;
        else if (n===1) board[i]=owner+'A';
        else next[i]=n-1;
      } else if (n>1) {
        // Merging keeps the longer remaining cooldown.
        const dest=i===move.from && !move.lay ? move.to : i;
        next[dest]=Math.max(next[dest] ?? 0,n-1);
      }
    }
    if (move.lay) {
      board[move.to]=pos.turn+'E';
      next[move.to]=HATCH_TURNS;
      next[move.from]=LAY_INTERVAL-1;
    }
    return Object.keys(next).length ? next : undefined;
  }

  // Merge both flat stacks without mutating earlier positions or bird cooldowns.
  function advanceMeals(pos,move,removed) {
    if (move.enter) {
      const {from,to}=move, piece=pos.board[from];
      if (!canStore(piece)) return pos.meals;
      const brood=pos.brood?.[from];
      const next={...pos.meals};
      if (removed!=null) delete next[removed];
      next[to]=[...(next[to] ?? []),{piece,...(brood && {brood})}];
      return next;
    }
    if (!pos.meals && !move.swallow) return;
    if (pos.board[move.from][1]!=='M' && !pos.meals?.[removed]) return pos.meals;
    const next={...pos.meals};
    const {from,to}=move;
    const stack=next[from] ?? [];
    if (removed!=null) delete next[removed];
    delete next[from];
    if (move.swallow && move.captured[1]==='M') {
      const inherited=pos.meals?.[removed] ?? [];
      if (stack.length || inherited.length) next[to]=stack.concat(inherited);
    } else if (move.swallow && canStore(move.captured)) {
      const brood=pos.brood?.[removed];
      next[to]=[...stack,{piece:move.captured,...(brood && {brood})}];
    } else if (stack.length) next[to]=stack;
    return Object.keys(next).length ? next : undefined;
  }

  function makeMove(pos, move) {
    const { from, to, promo } = move;
    const board = pos.board.slice();
    const piece = board[from];
    const color = colorOf(piece);
    const phase = PREZIDEN[piece[1]];
    const pawnStep = pawnDirection(color) * 8;
    const removed = capturedSquare(pos, move);
    const stationary = move.lay || move.shot || move.wall === 'build' || move.wall === 'remove';
    if (removed !== null) board[removed] = null;
    if (!stationary) {
      board[from] = null;
      if (!move.enter) board[to] = promo ? color + promo.toUpperCase() : phase ? color + phase.next : piece[1] === 'T' ? color + 'L' : piece;
    }
    if (move.merge) board[to]=color+FLOCK[birdLevel(piece)];
    // Off the home rank the double step is already unavailable.
    let returned=pos.returned;
    const backHome=!move.enter && pedestrianHome(piece,to);
    if (backHome || returned?.[from] || returned?.[removed]) {
      returned={...returned};
      delete returned[from];
      delete returned[removed];
      if (backHome) returned[to]=true;
      else if (!Object.keys(returned).length) returned=undefined;
    }
    const meals=advanceMeals(pos,move,removed);
    const brood=advanceBrood(pos,board,move,removed);
    // Retain the age marker for old recordings. In live play a pair blocks construction.
    let firstWall=pos.firstWall;
    if (move.wall || move.captured?.[1]==='W') {
      firstWall={...firstWall};
      if (move.captured?.[1]==='W') delete firstWall[move.captured[0]];
      if (move.wall==='build') {
        if (firstWall[color]!=null) {
          if (!archive) throw new RangeError('На доске уже два своих кирпича');
          board[firstWall[color]]=null;
        }
        const survivor=board.indexOf(color+'W');
        if (survivor>=0) firstWall[color]=survivor;
        board[to]=color+'W';
      } else if (move.wall) {
        delete firstWall[color];
        if (move.wall==='remove') board[to]=null;
      }
      if (!Object.keys(firstWall).length) firstWall=undefined;
    }
    const rook = castlingRookMove(move);
    if (rook) {
      board[rook.to] = board[rook.from];
      board[rook.from] = null;
    }

    let castling = pos.castling;
    if (isRoyal(piece)) castling = castling.replace(color === 'w' ? /[KQ]/g : /[kq]/g, '');
    for (const square of [stationary ? null : from, to, removed]) {
      if (ROOK_RIGHTS[square]) castling = castling.replace(ROOK_RIGHTS[square], '');
    }

    let stun;
    if (pos.stun || move.launch) {
      stun = {};
      for (const [square, plies] of Object.entries(pos.stun ?? {})) {
        if (plies > 1 && Number(square) !== removed) stun[square] = plies - 1;
      }
      if (move.launch) {
        // Two plies skip exactly one opposing turn. The stunned unit cannot defend either.
        for (const square of abilityArea(piece,to)) {
          if (board[square]?.[0] === other(color) && !'WE'.includes(board[square][1])) stun[square] = 2;
        }
      }
    }

    return {
      board,
      turn: other(color),
      ...(returned && {returned}),
      ...(meals && {meals}),
      ...(firstWall && {firstWall}),
      ...(brood && {brood}),
      castling,
      ep: !move.enter && move.via==null && isCapturablePawn(piece) && to - from === 2 * pawnStep && !pos.board[to-pawnStep] ? to - pawnStep : null,
      halfmove: isPawn(piece) || move.enter || move.captured || move.lay || move.merge ? 0 : pos.halfmove + 1,
      fullmove: pos.fullmove + (color === 'b' ? 1 : 0),
      ...(stun && Object.keys(stun).length && { stun }),
    };
  }

  function capturedSquare(pos, move) {
    if (!move.captured) return null;
    return move.captureAt ?? (move.ep ? move.to - pawnDirection(pos.board[move.from][0]) * 8 : move.to);
  }

  // A friendly Mezhnik accepts a normal landing. It still blocks the ray.
  function canEnter(pos,from,to) {
    return pos.board[to]===pos.turn+'M' && !isRoyal(pos.board[from]) && pos.board[from][1]!=='M';
  }

  function addPawnMoves(pos, from, moves, kind, copied = false, maxSteps = copied ? 2 : 3) {
    const color = pos.turn;
    const dir = pawnDirection(color);
    const startRow = color === 'w' ? 6 : top+1;
    const promoRow = color === 'w' ? top : 7;
    const rank = rowOf(from);
    const nextRow = rank + dir;
    const file = fileOf(from);
    if (kind==='I') {
      const backRow=rank-dir;
      for (const backFile of [file-1,file+1]) {
        if (!onBoard(backFile,backRow)) continue;
        const to=backRow*8+backFile, target=pos.board[to];
        if (!target) moves.push({from,to});
        else if (canEnter(pos,from,to)) moves.push({from,to,enter:true});
        else if (canCapture(color,target) && target[1]!=='H') moves.push({from,to,captured:target});
      }
    }
    if (kind==='К') {
      for (const x of [file-1,file+1]) {
        if (!onBoard(x,rank)) continue;
        const to=rank*8+x;
        if (!pos.board[to]) moves.push({from,to});
        else if (canEnter(pos,from,to)) moves.push({from,to,enter:true});
      }
    }
    if (!onBoard(file, nextRow)) return;

    function add(move) {
      if (!copied && kind!=='К' && rowOf(move.to) === promoRow) {
        for (const promo of PROMOTIONS) moves.push({ ...move, promo });
      } else {
        moves.push(move);
      }
    }

    // A capture spends the torpedo's first move too, but only a forward move stuns.
    const steps = kind === 'I' ? 0 : kind === 'T' ? 3 : kind === 'L' || (kind === 'P' && rank === startRow) ? 2 : 1;
    for (let step = 1; step <= Math.min(steps, maxSteps); step++) {
      const row = rank + dir * step;
      const to = row * 8 + file;
      if (!onBoard(file, row)) break;
      if (transparent(pos.board[to],color)) continue;
      if (pos.board[to]) {
        if (canEnter(pos,from,to)) moves.push({from,to,enter:true});
        break;
      }
      add({ from, to, ...(!copied && kind === 'T' && { launch: true }) });
    }
    if (kind==='К') return;
    for (const nextFile of [file - 1, file + 1]) {
      if (!onBoard(nextFile, nextRow)) continue;
      const to = nextRow * 8 + nextFile;
      const target = pos.board[to];
      const adjacent = to - dir * 8;
      const pawn = pos.board[adjacent];
      if (kind !== 'H' && canCapture(color, target) && target[1] !== 'H') {
        add({ from, to, captured: target });
      } else if (!target && (kind === 'H' || (kind !== 'I' && pos.ep === to)) && isCapturablePawn(pawn) && colorOf(pawn) !== color) {
        add({ from, to, captured: pawn, ...(kind === 'H' ? { captureAt: adjacent } : { ep: true }) });
      } else if (kind === 'I' && canEnter(pos,from,to)) {
        moves.push({from,to,enter:true});
      } else if (kind === 'I' && (!target || transparent(target,color))) {
        if (!target) add({ from, to });
        const farFile = nextFile + (nextFile - file);
        const farRow = nextRow + dir;
        const far = farRow * 8 + farFile;
        if (rank === startRow && !pos.returned?.[from] && onBoard(farFile, farRow)) {
          if (!pos.board[far]) add({from,to:far});
          else if (canEnter(pos,from,far)) moves.push({from,to:far,enter:true});
        }
      }
    }
  }

  function addPieceMoves(pos, from, type, moves, limit = 7, shot = false, merge = false) {
    const sliding = type !== 'k' && type !== 'n';
    for (const [df, dr] of PIECE_STEPS[type]) {
      let file = fileOf(from) + df;
      let row = rowOf(from) + dr;
      for (let step = 1; step <= limit && onBoard(file, row); step++) {
        const to = row * 8 + file;
        const target = pos.board[to];
        if (!target && !shot) moves.push({ from, to });
        else if (target && !shot && canEnter(pos,from,to)) moves.push({from,to,enter:true});
        else if (merge && target === pos.board[from]) moves.push({from,to,merge:true});
        else if (canCapture(pos.turn, target)) {
          moves.push({ from, to, captured: target, ...(shot && { shot }) });
        }
        if (!sliding || (target && !transparent(target,pos.turn))) break;
        file += df;
        row += dr;
      }
    }
  }

  const copiedKinds = new WeakMap();
  function chickenKinds(board, from) {
    let entries = copiedKinds.get(board);
    if (!entries) copiedKinds.set(board, entries = []);
    if (!entries[from]) {
      const kinds = new Set();
      for (const square of neighbors[from].cells) {
        const code = board[square]?.[1];
        if (!code || code === 'M' || code === 'U' || code === 'C' || code === 'W' || code === 'E') continue;
        kinds.add(PREZIDEN[code]?.moves.toUpperCase() ?? (code === 'D' ? 'K' : code));
      }
      entries[from] = kinds.size ? [...kinds] : ['K'];
    }
    return entries[from];
  }

  // Copy movement patterns, never spawning, construction, fusion or royal status.
  function jokerDonors(board,from) {
    return neighbors[from].cells.filter(i=>{
      const piece=board[i];
      return piece && !isPawn(piece) && !isRoyal(piece) && !'JCWEU'.includes(piece[1]);
    });
  }

  // Only a Joker on the board can copy nearby pieces.
  function storedKinds(stack,kinds) {
    for (const item of stack ?? []) {
      const code=item.piece[1];
      if (code==='M') storedKinds(item.inside,kinds);
      else if (code==='J') continue;
      else if (code==='C') kinds.add('J');
      else kinds.add(PREZIDEN[code]?.moves.toUpperCase() ?? code);
    }
  }
  function mimicKinds(board,from,meals) {
    const kinds=new Set();
    if (board[from][1]==='M') {
      // A Mezhnik always threatens all eight neighbours, even when full.
      kinds.add('K');
      storedKinds(meals?.[from],kinds);
    } else kinds.add('J');
    if (kinds.has('J')) {
      kinds.add('K');
      for (const i of jokerDonors(board,from)) {
        const code=board[i][1];
        if (code==='M') storedKinds(meals?.[i],kinds);
        else kinds.add(PREZIDEN[code]?.moves.toUpperCase() ?? code);
      }
      kinds.delete('J');
    }
    return kinds;
  }
  // A pass move may cross its first occupied square. The second ends the ray.
  // Threats are on the crossed square, while the move lands beyond it.
  function addPassMoves(pos,from,kind,moves,limit=7,seen=null) {
    const color=pos.board[from][0];
    for (const ray of passPaths[kind][from]) {
      let cross=null;
      for (let step=0;step<ray.length && step<limit;step++) {
        const to=ray[step], piece=pos.board[to];
        if (transparent(piece,color)) continue;
        if (piece) {
          if (piece[1]==='К' || shielded(pos.board,from,to)) break;
          if (!seen?.has(to) && canEnter(pos,from,to)) {
            const target=pos.board[cross];
            moves.push({from,to,enter:true,...(cross!=null && {cross}),
              ...(target && target[0]!==color && {captured:target,captureAt:cross})});
          }
          if (cross!==null || (piece[0]!==color && isRoyal(piece))) break;
          cross=to;
          continue;
        }
        if (seen?.has(to)) continue;
        if (cross===null) {moves.push({from,to});continue}
        const target=pos.board[cross];
        const move={from,to,cross};
        if (target[0]!==color) {
          move.captured=target;
          move.captureAt=cross;
          if (pos.board[from][1]==='M') {
            move.eat=true;
            move.swallow=canStore(target);
          }
        }
        moves.push(move);
      }
    }
  }
  function addIceJumps(board,from,moves,seen) {
    for (const [dx,dy] of ORTHOGONAL) {
      const x=fileOf(from)+2*dx, y=rowOf(from)+2*dy, to=y*8+x;
      if (onBoard(x,y) && board[(from+to)/2]!==other(board[from][0])+'К' && !board[to] && !seen?.has(to)) moves.push({from,to});
    }
  }
  function addMimicMoves(pos,from,moves) {
    const start=moves.length;
    const eater=pos.board[from][1]==='M';
    // Generate pass moves separately because their victim is not the landing square.
    const kinds=mimicKinds(pos.board,from,pos.meals), targets=new Set();
    for (const kind of kinds) {
      if (!passPaths[kind]) visitKindAttacks(pos.board,from,kind,7,to=>targets.add(to));
    }
    for (const to of targets) {
      const target=pos.board[to];
      if (!target) moves.push({from,to});
      else if (canEnter(pos,from,to)) moves.push({from,to,enter:true});
      else if (eater && !isRoyal(target) && (target[0]!==pos.turn || !'WE'.includes(target[1]))) {
        moves.push({from,to,captured:target,eat:true,swallow:canStore(target)});
      } else if (!eater && canCapture(pos.turn,target)) moves.push({from,to,captured:target});
    }
    for (const kind of kinds) if (passPaths[kind]) addPassMoves(pos,from,kind,moves,7,targets);
    if (kinds.has('Ф')) addIceJumps(pos.board,from,moves,new Set(moves.slice(start).map(m=>m.to)));
  }

  function addVariantMoves(pos, from, kind, moves, copied = false) {
    const limit = copied ? 2 : 7;
    if (kind==='Ф') return addIceJumps(pos.board,from,moves);
    if (kind==='Æ' || kind==='П') {
      return visitKindAttacks(pos.board,from,kind,limit,to=>{
        const target=pos.board[to];
        if (!target) moves.push({from,to});
        else if (canEnter(pos,from,to)) moves.push({from,to,enter:true});
        else if (canCapture(pos.turn,target)) moves.push({from,to,captured:target});
      });
    }
    if (passPaths[kind]) return addPassMoves(pos,from,kind,moves,limit);
    if (kind==='E') return;
    if (kind==='U') {
      for (const [df,dr] of DIRECTIONS) for (const n of [1,2]) {
        const f=fileOf(from)+n*df, r=rowOf(from)+n*dr;
        if (!onBoard(f,r)) continue;
        const to=8*r+f;
        if (pos.board[to]===other(pos.turn)+'К') break;
        if (!pos.board[to]) moves.push({from,to});
        else if (canEnter(pos,from,to)) moves.push({from,to,enter:true});
      }
      return;
    }
    if (FLOCK.includes(kind)) {
      const high=kind==='V';
      addPieceMoves(pos,from,high?'q':'r',moves,kind==='A'?1:2,false,!copied && !high);
      if (copied || pos.brood?.[from]) return;
      for (const [df,dr] of high ? KNIGHT : DIAGONAL) {
        const f=fileOf(from)+df, r=rowOf(from)+dr, to=r*8+f;
        if (onBoard(f,r) && !pos.board[to]) moves.push({from,to,lay:true});
      }
    } else if ('PHITLКР'.includes(kind)) {
      addPawnMoves(pos, from, moves, kind, copied);
    } else if (kind === 'G') {
      addPieceMoves(pos, from, 'r', moves, limit);
      addPieceMoves(pos, from, 'b', moves, limit, true);
    } else if (kind==='S') {
      addPieceMoves(pos,from,'k',moves);
      if (!copied) for (const to of neighbors[from].adjacent) {
        const captured=pos.board[to];
        if (captured?.[0]===pos.turn && !isRoyal(captured)) moves.push({from,to,captured,eat:true});
      }
    } else if (kind==='J' || kind==='M') {
      addMimicMoves(pos,from,moves);
    } else if (kind === 'D') {
      addPieceMoves(pos, from, 'k', moves);
      const wall = pos.turn + 'W';
      for (const to of neighbors[from].adjacent) {
        if (pos.board[to] === wall) moves.push({ from, to, wall: 'step' });
      }
      const canBuild=archive || pos.firstWall?.[pos.turn]==null;
      for (const to of neighbors[from].ring) {
        if (canBuild && !pos.board[to]) moves.push({ from, to, wall: 'build' });
        else if (pos.board[to] === wall) moves.push({ from, to, wall: 'remove' });
      }
    } else if (kind === 'C') {
      const options = [];
      for (const donor of chickenKinds(pos.board, from)) addVariantMoves(pos, from, donor, options, true);
      const seen = new Set();
      for (const move of options) {
        const key = moveToUci(move);
        if (!seen.has(key)) moves.push(move);
        seen.add(key);
      }
    } else if (kind !== 'W') {
      addPieceMoves(pos, from, (PREZIDEN[kind]?.moves ?? kind.toLowerCase()), moves, limit);
    }
  }

  function addCastles(pos, moves) {
    if (!pos.castling) return;
    const color = pos.turn;
    const enemy = other(color);
    const rank = color === 'w' ? 56 : 0;
    const from = rank + 4;
    if (pos.board[from] !== color + 'K' || pos.stun?.[from] || inCheck(pos)) return;

    for (const [side, castle] of Object.entries(CASTLES)) {
      const right = color === 'w' ? side : side.toLowerCase();
      if (!pos.castling.includes(right) || pos.board[rank + castle.rook] !== color + 'R' || pos.stun?.[rank + castle.rook] || isFrozen(pos.board,rank + castle.rook)) continue;
      if (castle.clear.some((file) => pos.board[rank + file] && !(file===1 && transparent(pos.board[rank+file],color)))) continue;
      const through = rank + castle.through;
      const board = pos.board.slice();
      board[from] = null;
      board[through] = color + 'K';
      if (isAttacked({ ...pos, board }, through, enemy)) continue;
      moves.push({ from, to: rank + castle.file, castle: side });
    }
  }

  // The intermediate board is for geometry only. No timer, capture or turn
  // changes until the single completed move is applied to the real board.
  const routesByPosition=new WeakMap();
  function relayRoutes(pos,color) {
    let cache=routesByPosition.get(pos);
    if (!cache) routesByPosition.set(pos,cache={});
    if (cache[color]) return cache[color];
    const routes=[];
    const {board,stun}=pos;
    for (let via=board.indexOf(color+'U');via>=0;via=board.indexOf(color+'U',via+1)) {
      if (stun?.[via] || isFrozen(board,via)) continue;
      const empty=board.slice();
      empty[via]=null;
      const entry={board:empty,turn:color,ep:null,meals:pos.meals,returned:pos.returned};
      for (let from=0;from<64;from++) {
        const piece=board[from];
        if (piece?.[0]!==color || stun?.[from] || 'UWEФ'.includes(piece[1])) continue;
        const kind=piece[1];
        if (isPawn(piece) || 'JCG'.includes(kind) || passPaths[kind]) {
          const steps=[];
          addVariantMoves(entry,from,kind,steps);
          if (!steps.some(m=>m.to===via && !m.captured && !m.lay && !m.promo && !m.shot)) continue;
        } else if (!attacksSquare(pos,from,via)) continue;
        const mid={board:empty.slice(),turn:color,stun,ep:pos.ep,meals:pos.meals};
        if (pos.meals?.[from]) {
          mid.meals={...pos.meals,[via]:pos.meals[from]};
          delete mid.meals[from];
        }
        if (pedestrianHome(piece,via)) mid.returned={[via]:true};
        mid.board[from]=null;
        mid.board[via]=kind==='T'?color+'L':piece;
        if (isRoyal(piece) && isAttacked(mid,via,other(color))) continue;
        routes.push({from,via,mid});
      }
    }
    return cache[color]=routes;
  }

  function relayMoves(pos,moves) {
    if (!pos.board.includes(pos.turn+'U')) return;
    const seen=new Set(moves.map(moveToUci));
    const actions=new Set(moves.filter(m=>m.lay || m.wall==='build').map(moveToUci));
    for (const {from,via,mid} of relayRoutes(pos,pos.turn)) {
      const kind=pos.board[from][1];
      const exits=[];
      addVariantMoves(mid,via,mid.board[via][1],exits);
      for (const exit of exits) {
        if (exit.to===from || exit.lay || exit.wall || exit.shot || exit.merge) continue;
        const move={...exit,from,via};
        if (kind==='T' && !move.enter && !move.captured) move.launch=true;
        if (actions.has(moveToUci(move))) move.alternate=true;
        const key=moveToUci(move);
        if (!seen.has(key)) moves.push(move);
        seen.add(key);
      }
    }
  }

  function pseudoMoves(pos) {
    let moves = [];
    for (let from = 0; from < 64; from++) {
      const piece = pos.board[from];
      if (!piece || colorOf(piece) !== pos.turn || pos.stun?.[from]) continue;
      addVariantMoves(pos, from, piece[1], moves);
    }
    if (size===8) addCastles(pos, moves);
    relayMoves(pos,moves);
    // The victim of a pass capture can be different from the landing square.
    const enemy=other(pos.turn);
    if (pos.board.includes(enemy+'Р') || pos.board.includes(enemy+'К')) moves=moves.filter(m=>
      !m.captured || !shielded(pos.board,m.via??m.from,capturedSquare(pos,m),pos.board[m.from]));
    if (pos.board.includes(other(pos.turn)+'Ф')) return moves.filter(m=>!isFrozen(pos.board,m.from) ||
      (m.captured && breaksIce(pos.board,m.from,capturedSquare(pos,m))));
    return moves;
  }

  function legalMoves(pos) {
    return pseudoMoves(pos).filter((move) => !inCheck(makeMove(pos, move), pos.turn));
  }

  function pinsWhenSafe(pos) {
    const king = findKing(pos, pos.turn);
    if (king < 0 || isAttacked(pos, king, other(pos.turn))) return null;
    const pins = new Set();
    for (const [df, dr] of DIRECTIONS) {
      let file = fileOf(king) + df;
      let row = rowOf(king) + dr;
      let candidate = null;
      while (onBoard(file, row)) {
        const square = row * 8 + file;
        const piece = pos.board[square];
        if (piece) {
          if (colorOf(piece) !== pos.turn) {
            const type = movementType(piece);
            if (candidate !== null && (type === 'q' || type === (df && dr ? 'b' : 'r'))) pins.add(candidate);
            break;
          }
          if (candidate !== null) break;
          candidate = square;
        }
        file += df;
        row += dr;
      }
    }
    return pins;
  }

  function safeQuietMove(pos, move, pins) {
    return pins !== null && !move.captured && !move.castle && !pins.has(move.from) &&
      typeOf(pos.board[move.from]) !== 'k';
  }

  // Search can stop at a cutoff without constructing every remaining board.
  function* iterateTransitions(pos, tactical = false, order) {
    const pins = tactical || pos.stun || pos.brood || pos.board.some((piece) => piece && 'CGHITLDWAFVEJSUMOÆПФКР'.includes(piece[1])) ? null : pinsWhenSafe(pos);
    let moves = pseudoMoves(pos);
    if (tactical) moves = moves.filter(move => move.promo || (move.captured && move.captured[0] !== pos.turn));
    for (const move of order ? order(moves) : moves) {
      const next = makeMove(pos, move);
      if (safeQuietMove(pos, move, pins) || !inCheck(next, pos.turn)) yield { move, next };
    }
  }

  function legalTransitions(pos, tactical = false) {
    return [...iterateTransitions(pos, tactical)];
  }

  function hasLegalMove(pos) {
    return pseudoMoves(pos).some((move) => !inCheck(makeMove(pos, move), pos.turn));
  }

  function buildAttackPaths(steps, sliding) {
    return Array.from({ length: 64 }, (_, from) => steps.map(([df, dr]) => {
      const path = [];
      let file = fileOf(from) + df;
      let row = rowOf(from) + dr;
      while (onBoard(file, row)) {
        path.push(row * 8 + file);
        if (!sliding) break;
        file += df;
        row += dr;
      }
      return path;
    }));
  }

  const attackPaths = {
    wP: buildAttackPaths(WHITE_PAWN_ATTACKS, false),
    bP: buildAttackPaths(BLACK_PAWN_ATTACKS, false),
  };
  for (const [type, steps] of Object.entries(PIECE_STEPS)) {
    const paths = buildAttackPaths(steps, type !== 'k' && type !== 'n');
    for (const color of ['w', 'b']) attackPaths[color + type.toUpperCase()] = paths;
  }
  for (const [phase, { moves }] of Object.entries(PREZIDEN)) {
    for (const color of ['w', 'b']) attackPaths[color + phase] = attackPaths[color + moves.toUpperCase()];
  }

  // The Saw jumps directly to its destination. A piece in between never
  // blocks the second square, even when checking a king or copying the move.
  const sawSteps=DIRECTIONS.map(([x,y])=>[2*x,2*y]);
  attackPaths.wП=attackPaths.bП=buildAttackPaths(sawSteps,false);
  const passPaths = { O: attackPaths.wR };

  function visitPaths(board, from, kind, limit, visit, minDistance=1) {
    for (const path of attackPaths[board[from][0] + kind][from]) {
      for (let step = 0; step < Math.min(path.length, limit); step++) {
        const to = path[step];
        if (transparent(board[to],board[from][0])) continue;
        if (shielded(board,from,to)) break;
        if (step+1>=minDistance && (kind !== 'P' || board[to]?.[1] !== 'H')) visit(to);
        if (board[to]) break;
      }
    }
  }

  function visitKindAttacks(board, from, kind, limit, visit) {
    if (kind==='Æ') {
      // A neighbour blocks the queen ray even though it cannot be taken.
      visitPaths(board,from,'Q',limit,visit,2);
      visitPaths(board,from,'N',1,visit);
      return;
    }
    if (passPaths[kind]) {
      // Look past friendly stones for a legal landing beyond the victim.
      const color=board[from][0];
      for (const ray of passPaths[kind][from]) {
        const end=Math.min(ray.length,limit);
        for (let step=0;step+1<end;step++) {
          const to=ray[step];
          if (transparent(board[to],color)) continue;
          if (board[to]?.[1]==='К' || shielded(board,from,to)) break;
          let next=step+1;
          while (next<end && transparent(board[ray[next]],color)) next++;
          if (next<end && !board[ray[next]]) visit(to);
          if (board[to]) break;
        }
      }
      return;
    }
    if (kind === 'W' || kind==='E' || kind==='U' || kind==='Ф' || kind==='К') return;
    if (kind==='I') {
      visitPaths(board,from,'B',1,to=>{if (board[to]?.[1]!=='H') visit(to)});
      return;
    }
    if (kind==='J') {
      for (const code of mimicKinds(board,from)) visitKindAttacks(board,from,code,7,visit);
      return;
    }
    if (FLOCK.includes(kind)) {
      visitPaths(board,from,kind==='V'?'Q':'R',kind==='A'?1:2,visit);
      return;
    }
    if (kind === 'G') {
      visitPaths(board, from, 'R', limit, visit);
      visitPaths(board, from, 'B', limit, visit);
    } else if (kind === 'H') {
      const color = board[from][0];
      const step = pawnDirection(color) * 8;
      for (const [to] of attackPaths[color + 'P'][from]) {
        const pawn = board[to - step];
        if (!board[to] && isCapturablePawn(pawn) && pawn[0] !== color) visit(to - step);
      }
    } else {
      const geometry = VARIANT_MOVEMENT[kind]?.toUpperCase() ?? kind;
      visitPaths(board, from, geometry, limit, visit);
    }
  }

  // Attack geometry shared with positional evaluation. Friendly pieces count as defended.
  function visitAttacks(board,from,visit,pos={board}) {
    const color=board[from][0];
    if (isFrozen(board,from)) {
      const emit=visit;
      visit=to=>{if (breaksIce(board,from,to)) emit(to)};
    }
    if (!board.includes(color+'U')) return directAttacks(board,from,visit,pos.meals);
    const targets=new Set();
    directAttacks(board,from,to=>targets.add(to),pos.meals);
    for (const route of relayRoutes(pos,color)) {
      if (route.from===from) directAttacks(route.mid.board,route.via,to=>{if(to!==from) targets.add(to)},route.mid.meals);
    }
    targets.forEach(visit);
  }
  function directAttacks(board, from, visit, meals) {
    const kind = board[from][1];
    if (kind==='M' || kind==='J') {
      const targets=new Set();
      for (const code of mimicKinds(board,from,meals)) {
        visitKindAttacks(board,from,code,7,to=>targets.add(to));
      }
      targets.forEach(visit);
    } else if (kind === 'C') {
      const targets = new Set();
      for (const copied of chickenKinds(board, from)) visitKindAttacks(board, from, copied, 2, (to) => targets.add(to));
      targets.forEach(visit);
    } else {
      visitKindAttacks(board, from, kind, 7, visit);
    }
  }

  function moveToSan(pos, move, legal = legalMoves(pos)) {
    const notationType = (piece) => isPreziden(piece) ? 'x' : piece[1] === 'L' ? 't' : typeOf(piece);
    const type = notationType(pos.board[move.from]);
    let san;
    if (move.castle) {
      san = move.castle === 'K' ? 'O-O' : 'O-O-O';
    } else if (type === 'p') {
      san = (move.enter ? '⊕' : move.captured ? FILES[fileOf(move.from)] + 'x' : '') + sqName(move.to);
      if (move.promo) san += '=' + move.promo.toUpperCase();
    } else {
      const rivals = legal.filter((candidate) => candidate.from !== move.from && candidate.to === move.to &&
        notationType(pos.board[candidate.from]) === type && Boolean(candidate.shot) === Boolean(move.shot));
      let disambiguation = '';
      if (rivals.length) {
        const sameFile = rivals.some((rival) => fileOf(rival.from) === fileOf(move.from));
        const sameRank = rivals.some((rival) => rowOf(rival.from) === rowOf(move.from));
        if (!sameFile) disambiguation = FILES[fileOf(move.from)];
        else if (!sameRank) disambiguation = String(8 - rowOf(move.from));
        else disambiguation = sqName(move.from);
      }
      const action = move.enter || (move.eat && move.captured[0]===pos.turn) ? '⊕' : move.lay ? '@' : move.merge ? '↑' : move.shot ? '⇢' : move.wall === 'build' ? '@' : move.wall ? '~' : move.captured ? 'x' : '';
      // Distinguish Cyrillic pawn codes from the visually identical Latin K and P.
      const symbol=type==='к'?'Км':type==='р'?'Пр':type.toUpperCase();
      san = symbol + disambiguation + action + sqName(move.to);
      if (move.promo) san += '=' + move.promo.toUpperCase();
    }

    const after = makeMove(pos, move);
    if (inCheck(after)) san += legalMoves(after).length ? '+' : '#';
    return san;
  }

  const moveToUci = (move) => sqName(move.from) + sqName(move.to) + (move.promo || (move.shot ? 's' : move.alternate ? 'u' : ''));

  function moveFromUci(pos, uci) {
    if (!MOVE_CODE.test(uci)) return null;
    return legalMoves(pos).find((move) => moveToUci(move) === uci) ?? null;
  }

  function insufficientMaterial(pos) {
    // An ice jumper cannot give check. Keep it as a potential blocker for other pieces.
    if (pos.board.some(pc=>pc?.[1]==='Ф')) return pos.board.every(pc=>!pc || 'KФ'.includes(pc[1]));
    let knights = 0;
    let bishops = 0;
    let bishopColor = null;
    for (let index = 0; index < 64; index++) {
      const piece = pos.board[index];
      if (!piece || typeOf(piece) === 'k') continue;
      if (typeOf(piece) === 'n') {
        if (++knights > 1 || bishops) return false;
      } else if (typeOf(piece) === 'b') {
        const color = (rowOf(index) + fileOf(index)) % 2;
        if (knights || (bishopColor !== null && bishopColor !== color)) return false;
        bishopColor = color;
        bishops++;
      } else {
        return false;
      }
    }
    return true;
  }

  function gameStatus(pos, repetitions = 1) {
    const moves = legalMoves(pos);
    if (!moves.length && inCheck(pos)) {
      return { over: true, result: pos.turn === 'w' ? '0-1' : '1-0', reason: 'checkmate' };
    }
    let reason = null;
    if (!moves.length) reason = 'stalemate';
    else if (pos.halfmove >= 100) reason = 'fifty';
    else if (insufficientMaterial(pos)) reason = 'material';
    else if (repetitions >= 3) reason = 'repetition';
    return reason ? { over: true, result: '1/2-1/2', reason } : { over: false, result: '*', reason, moves };
  }

  return { size, visibleStun, isFrozen, mateDiagram, jokerDonors, birdLevel, LAY_INTERVAL, HATCH_TURNS, START_FEN, FILES, PIECE_CODE, MOVE_CODE, colorOf, isPreziden, isRoyal, isPawn, isVariantPiece, movementType, rowOf, sqName, sqIndex, other, abilityArea, parseFEN, toFEN, posKey, findKing, inCheck, castlingRookMove, makeMove, capturedSquare, pseudoMoves, legalMoves, legalTransitions, iterateTransitions, hasLegalMove, visitAttacks, moveToSan, moveFromUci, moveToUci, insufficientMaterial, gameStatus };
}

if (typeof module !== "undefined") module.exports = createRules;
