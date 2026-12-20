'use strict';

// Shared verbatim between classic scripts and the offline Blob worker.
function createEvaluation(rules) {
  // The classical part of SHMEPS FAIRY CHESS's evaluation.
  const { colorOf, findKing, isPawn, isPreziden, isRoyal, movementType, visitAttacks } = rules;

  const typeOf = (piece) => piece[1].toLowerCase();

  const MATERIAL = { p: 100, n: 320, b: 340, r: 500, q: 900, æ: 800, ф: 400, к: 155, р: 160, k: 0,
    o: 465, п: 360, m: 410, u: 380, c: 330, g: 800, h: 160, i: 130, t: 175, l: 145, d: 0, s: 0, j: 600, w: 65, a: 175, f: 385, v: 820, e: 70 };
  const prezidenMaterial = Math.round((MATERIAL.n + MATERIAL.b + MATERIAL.r) / 3);
  const materialValue = (piece) => isPreziden(piece) ? prezidenMaterial : MATERIAL[typeOf(piece)];


  /* ---------------------------------------------------------------------------
   * Таблицы «фигура → поле» (классическая упрощённая оценка, вид белых, a1..h8).
   * Для чёрных поле зеркалится по вертикали. Это даёт движку понимание центра,
   * развития и безопасного короля, которого не было в чисто материальной оценке.
   * ------------------------------------------------------------------------- */
  const PST = {
    p: [
      0, 0, 0, 0, 0, 0, 0, 0,
      5, 10, 10, -20, -20, 10, 10, 5,
      5, -5, -10, 0, 0, -10, -5, 5,
      0, 0, 0, 20, 20, 0, 0, 0,
      5, 5, 10, 25, 25, 10, 5, 5,
      10, 10, 20, 30, 30, 20, 10, 10,
      50, 50, 50, 50, 50, 50, 50, 50,
      0, 0, 0, 0, 0, 0, 0, 0,
    ],
    n: [
      -50, -40, -30, -30, -30, -30, -40, -50,
      -40, -20, 0, 0, 0, 0, -20, -40,
      -30, 0, 10, 15, 15, 10, 0, -30,
      -30, 5, 15, 20, 20, 15, 5, -30,
      -30, 0, 15, 20, 20, 15, 0, -30,
      -30, 5, 10, 15, 15, 10, 5, -30,
      -40, -20, 0, 5, 5, 0, -20, -40,
      -50, -40, -30, -30, -30, -30, -40, -50,
    ],
    b: [
      -20, -10, -10, -10, -10, -10, -10, -20,
      -10, 0, 0, 0, 0, 0, 0, -10,
      -10, 0, 5, 10, 10, 5, 0, -10,
      -10, 5, 5, 10, 10, 5, 5, -10,
      -10, 0, 10, 10, 10, 10, 0, -10,
      -10, 10, 10, 10, 10, 10, 10, -10,
      -10, 5, 0, 0, 0, 0, 5, -10,
      -20, -10, -10, -10, -10, -10, -10, -20,
    ],
    r: [
      0, 0, 0, 5, 5, 0, 0, 0,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      5, 10, 10, 10, 10, 10, 10, 5,
      0, 0, 0, 0, 0, 0, 0, 0,
    ],
    q: [
      -20, -10, -10, -5, -5, -10, -10, -20,
      -10, 0, 0, 0, 0, 0, 0, -10,
      -10, 0, 5, 5, 5, 5, 0, -10,
      -5, 0, 5, 5, 5, 5, 0, -5,
      0, 0, 5, 5, 5, 5, 0, -5,
      -10, 5, 5, 5, 5, 5, 0, -10,
      -10, 0, 5, 0, 0, 0, 0, -10,
      -20, -10, -10, -5, -5, -10, -10, -20,
    ],
  };

  /* ВАЖНО: pstIndex() возвращает строку = собственный ряд фигуры
   * (0 — свой последний ряд, 7 — последний ряд соперника). Поэтому все таблицы
   * ниже записаны от СВОЕГО последнего ряда. Таблицы короля раньше стояли в
   * обратном порядке, и оценка давала +30 королю на 8-й горизонтали против −40
   * на своей: бот в миттельшпиле уводил короля вперёд и терял укрытие. */
  const KING_MG = [
    20, 30, 10, 0, 0, 10, 30, 20,
    20, 20, 0, 0, 0, 0, 20, 20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
  ];

  const KING_EG = [
    -50, -30, -30, -30, -30, -30, -30, -50,
    -30, -30, 0, 0, 0, 0, -30, -30,
    -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -10, 30, 40, 40, 30, -10, -30,
    -30, -10, 30, 40, 40, 30, -10, -30,
    -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -20, -10, 0, 0, -10, -20, -30,
    -50, -40, -30, -20, -20, -30, -40, -50,
  ];

  /* Индекс таблицы для поля i (0=a8): приводим к виду белых и к a1-первому. */
  const pstIndex = (color, i) => {
    const j = color === 'w' ? i : (i ^ 56);
    return (7 - (j >> 3)) * 8 + (j & 7);
  };

  function evaluateShmeps(pos) {
    const b = pos.board;
    let nonPawn = 0;
    for (let i = 0; i < 64; i++) {
      const pc = b[i];
      if (!pc) continue;
      if (!isRoyal(pc) && !isPawn(pc)) nonPawn += materialValue(pc);
    }
    const endgame = nonPawn <= 2400;

    let score = 0;
    let mat = 0;          // материал без королей: нужен для прижимания в эндшпиле
    let wb = 0, bb = 0;
    const pawns = [[], []];
    const pawnFile = [[0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0]];
    const kings = [-1, -1];
    const rooks = [];

    for (let i = 0; i < 64; i++) {
      const pc = b[i];
      if (!pc) continue;
      const color = colorOf(pc);
      const type = typeOf(pc);
      const movement = movementType(pc);
      const ci = color === 'w' ? 0 : 1;
      const s = ci === 0 ? 1 : -1;
      const idx = pstIndex(color, i);
      const material = materialValue(pc);
      let v = material;
      if (type==='m') {
        const stack=pos.meals?.[i] ?? [];
        // Copied moves have the same value regardless of the victim's colour.
        let best=0;
        for (const {piece} of stack) {
          if (piece[1]!=='A') best=Math.max(best,materialValue(piece));
        }
        v+=Math.round(.65*best);
      }
      if (type==='j') {
        const nearby=rules.jokerDonors(b,i).map(sq=>b[sq][1]);
        v+=nearby.some(code=>'QRBOÆП'.includes(code))?55:nearby.some(code=>'NMV'.includes(code))?0:-120;
      }
      // A vulnerable egg gains value as it approaches hatching.
      if (type==='e') v+=Math.round(72*(rules.HATCH_TURNS-pos.brood[i])/(rules.HATCH_TURNS-1));
      else if (rules.birdLevel(pc)) v+=pos.brood?.[i] ? 0 : 28;
      if (isRoyal(pc)) {
        kings[ci] = i;
        v += (endgame ? KING_EG : KING_MG)[idx];
      } else if (type==='п') {
        v += PST.b[idx];
      } else if (type==='æ') {
        v += PST.q[idx];
      } else if (PST[movement]) {
        v += PST[movement][idx];
      }
      score += s * v;
      if (!isRoyal(pc)) mat += s * material;
      if (type === 'b') { if (ci === 0) wb++; else bb++; }
      if (isPawn(pc)) { pawns[ci].push(i); pawnFile[ci][i & 7]++; }
      if (type === 'r' || type === 'g' || type === 'o') rooks.push(i);
    }
    if (wb >= 2) score += 25;
    if (bb >= 2) score -= 25;

    /* Пешки: сдвоенные, изолированные, проходные. */
    for (let ci = 0; ci < 2; ci++) {
      const s = ci === 0 ? 1 : -1;
      const oi = 1 - ci;
      for (const sq of pawns[ci]) {
        const f = sq & 7, r = sq >> 3;
        if (pawnFile[ci][f] > 1) score -= s * 12;
        const isolated = (f === 0 || !pawnFile[ci][f - 1]) && (f === 7 || !pawnFile[ci][f + 1]);
        if (isolated) score -= s * 14;
        // A stone can block the file but never earns a promotion bonus.
        if (b[sq][1]==='К') continue;
        let passed = true;
        for (const osq of pawns[oi]) {
          const of = osq & 7, or = osq >> 3;
          if (Math.abs(of - f) <= 1 && (ci === 0 ? or < r : or > r)) { passed = false; break; }
        }
        if (passed) {
          const adv = ci === 0 ? 6 - r : r - 1;
          score += s * [0, 8, 18, 35, 60, 100][Math.max(0, Math.min(5, adv))];
        }
      }
    }

    /* Ладьи на открытых и полуоткрытых линиях. */
    for (const sq of rooks) {
      const ci = colorOf(b[sq]) === 'w' ? 0 : 1;
      const f = sq & 7;
      if (!pawnFile[0][f] && !pawnFile[1][f]) score += (ci === 0 ? 1 : -1) * 16;
      else if (!pawnFile[ci][f]) score += (ci === 0 ? 1 : -1) * 8;
    }

    /* Укрытие короля: пешки перед ним (в эндшпиле король идёт в центр). */
    if (!endgame) {
      for (let ci = 0; ci < 2; ci++) {
        const k = kings[ci];
        if (k < 0) continue;
        const kf = k & 7, kr = k >> 3;
        const dir = ci === 0 ? -1 : 1;
        let shield = 0;
        for (let df = -1; df <= 1; df++) {
          const f = kf + df, r = kr + dir;
          if (f < 0 || f > 7 || r < 0 || r > 7) continue;
          const pc = b[r * 8 + f];
          if (isPawn(pc) && colorOf(pc) === (ci === 0 ? 'w' : 'b')) shield++;
        }
        score += (ci === 0 ? 1 : -1) * shield * 8;
      }
    }

    /* Прижимание в эндшпиле: у сильной стороны король идёт к чужому, а чужого
     * теснят к краю доски. Без этого «ферзь против короля» не добивался вообще:
     * бот возил фигуры и получал ничью по правилу 50 ходов. */
    if (endgame && Math.abs(mat) >= 300 && kings[0] >= 0 && kings[1] >= 0) {
      const side = mat > 0 ? 1 : -1;
      const wk = side > 0 ? kings[0] : kings[1];
      const lk = side > 0 ? kings[1] : kings[0];
      const dist = Math.abs((wk & 7) - (lk & 7)) + Math.abs((wk >> 3) - (lk >> 3));
      const offCentre = Math.max(Math.abs((lk & 7) - 3.5), Math.abs((lk >> 3) - 3.5));
      score += side * (4 * (14 - dist) + 18 * offCentre);
    }

    // Темп: право хода стоит немного.
    return (pos.turn === 'w' ? score : -score) + 8;
  }

  function distance(a, b) {
    return Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3)));
  }

  function buildInfluence(pos) {
    const { board } = pos;
    // Cheapest attacker per side. A king can defend but cannot be exchanged.
    const sides = [new Uint16Array(64), new Uint16Array(64)];
    const squares = [];
    const kings = [findKing(pos, 'w'), findKing(pos, 'b')];
    for (let from = 0; from < 64; from++) {
      const piece = board[from];
      if (!piece) continue;
      const color = piece[0] === 'w' ? 0 : 1;
      const cost = isRoyal(piece) ? 10000 : materialValue(piece);
      const targets = [];
      if (!pos.stun?.[from] || isRoyal(piece)) {
        visitAttacks(board, from, (to) => {
          if (piece[1]==='K' && board[to]?.[1]==='S') return;
          const current = sides[color][to];
          if (!current || cost < current) sides[color][to] = cost;
          targets.push(to);
        },pos);
      }
      squares.push({ from, piece, color, targets, cost });
    }
    return { sides, squares, kings };
  }

  function evaluateMeowing(pos, immediateRisk = false) {
    const base = evaluateShmeps(pos);
    const { sides, squares, kings } = buildInfluence(pos);
    const pressure = [0, 0];
    const mover = pos.turn === 'w' ? 0 : 1;
    let exposed = 0;
    for (const { from, piece, color, targets, cost } of squares) {
      for (const to of targets) {
        if (pos.board[to]?.[0] !== piece[0] && !sides[1 - color][to]) pressure[color] += 2;
        if (distance(to, kings[1 - color]) === 1) pressure[color] += 3;
      }
      const attacker = sides[1 - color][from];
      if (attacker && !isRoyal(piece)) {
        // Defending a queen with a pawn does little against a knight fork.
        // Keep this smaller than a real capture and allow time to retreat.
        const risk = sides[color][from] ? Math.max(0, cost - attacker) : cost;
        pressure[color] -= Math.round(risk / (color === mover ? 16 : 8));
        if (immediateRisk && color !== mover) exposed = Math.max(exposed, risk);
      }
      if (rules.isFrozen(pos.board,from)) pressure[color] -= 20 + Math.round(materialValue(piece) / 3);
      if (pos.stun?.[from]) pressure[color] -= isRoyal(piece) ? 35 : 10 + Math.round(materialValue(piece) / 14);
    }
    // Only the fallback lacks a capture search. The opponent can take
    // one exposed piece now, even when several are under attack.
    return base + pressure[mover] - pressure[1 - mover] + Math.round(exposed * .75);
  }

  return { evaluateMeowing, materialValue };
}

if (typeof module !== "undefined") module.exports = createEvaluation;
