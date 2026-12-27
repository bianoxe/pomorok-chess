'use strict';

// Each row is a search budget, depth limit, root shortlist, probability of
// exploring an alternative, and max tolerated loss in centipawns.
function createPlayer(search) {
  // Search profiles apply only on the rare calculated turns.
  const levels = [
    [35,   0, 32, .96, Infinity],
    [46,   0, 25, .89, 1000],
    [64,   1, 19, .81, 680],
    [300,  3,  5, .48,  65],
    [480,  4,  4, .34,  40],
    [650,  5,  3, .25,  28],
    [850,  5,  3, .19,  20],
    [1050, 6,  3, .14,  15],
    [1350, 6,  2, .10,  12],
    [2400,32,  1,   0,   0]
  ];
  const hintBudget = 2400;
  const engine = new search.LocalSearch();

  function choose(lines, level, random = Math.random, roll = random()) {
    const [, , count, chance, loss] = levels[level-1];
    const best = lines[0];
    if (roll >= chance || (level >= 4 && best.score?.mate)) return best.move;
    const pool = lines.slice(1,count).filter(line => best.value - line.value <= loss);
    if (!pool.length) return best.move;
    return pool[Math.floor(random() ** (1.65 - chance) * pool.length)].move;
  }

  function play({pos, history, level, remaining, hint = false, fastHint = false}, random = Math.random) {
    if (hint) {
      const result = engine.find(pos, {history, movetime:hintBudget,
        softTime:fastHint ? 850 : hintBudget, verifyHint:true});
      return {move:result.bestmove, depth:result.depth, nodes:result.nodes};
    }
    const quick = engine.casualMove(pos, level, random);
    if (quick) return {move:quick, depth:0, nodes:0};
    const [budget, maxDepth, count, chance = 0, maxLoss] = levels[level-1];
    // Decide once, before searching. On best-move turns spend the full
    // budget on the main line instead of scoring unused alternatives.
    const roll = random();
    const candidates = roll < chance ? count : 1;
    // Reserve time for scheduling/communication and the rest of the game.
    const movetime = Math.max(1, Math.min(budget, remaining * .045));
    const result = engine.find(pos, {history, movetime, candidates, maxDepth, maxLoss,
      avoidRepeat: level >= 4});
    const move = candidates === 1 ? result.bestmove : choose(result.lines,level,random,roll);
    return {move, depth:result.depth, nodes:result.nodes};
  }
  return {play,choose,levels};
}

// file:// cannot reliably fetch modules or start a sibling worker by URL.
// These factories close over no page state and use identical rules on both sides.
function startMeowing() {
  const source = [
    "'use strict';", createRules, createEvaluation, createSearch, createPlayer,
    'const rules=createRules(), evaluation=createEvaluation(rules);',
    'const player=createPlayer(createSearch(rules,evaluation));',
    'onmessage=event=>postMessage(player.play(event.data));'
  ].join('\n');
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  try { return new Worker(url,{name:'Meowing Balls'}); }
  finally { URL.revokeObjectURL(url); }
}

if (typeof module !== 'undefined') module.exports=createPlayer;
