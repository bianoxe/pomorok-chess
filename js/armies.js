'use strict';

const armyCatalog = {
  knight:{name:'Конь',cost:10,tier:'rare',category:0},
  bishop:{name:'Слон',cost:10,tier:'common',category:0},
  rook:{name:'Ладья',cost:14,tier:'rare',category:0},
  joker:{name:'Джокер',cost:14,tier:'epic',category:0},
  chicken:{name:'Чикенбрежник',cost:4,tier:'epic',category:0,enabled:false},
  grebzberger:{name:'Гребзбергер',cost:14,tier:'rare',category:0},
  saw:{name:'Пила',cost:6,tier:'rare',category:0},
  mezhnik:{name:'Межник',cost:14,tier:'epic',category:0},
  chikipibarunya:{name:'Чикипибаруня',cost:4,tier:'epic',category:0,enabled:false},
  queen:{name:'Ферзь',cost:18,tier:'epic',category:0},
  frichikha:{name:'Фричиха',cost:8,tier:'epic',category:0,enabled:false},
  amazon:{name:'Амазонка',cost:18,tier:'epic',category:0},
  pedestrian:{name:'Пешеход',cost:4,tier:'common',category:1},
  torpedo:{name:'Пешка-торпеда',cost:6,tier:'rare',category:1},
  stone:{name:'Камень',cost:12,tier:'rare',category:1,enabled:false},
  knightPawn:{name:'Пешка-рыцарь',cost:8,tier:'rare',category:1},
  pawn:{name:'Пешка',cost:0,tier:'common',category:1},
  king:{name:'Король',cost:0,tier:'secret',category:2},
  svetogor:{name:'Светогор',cost:14,tier:'secret',category:2},
  dublded:{name:'Дубльдед',cost:10,tier:'secret',category:2}
};
function pieceArt(side,kind) {
  const extension=['stone','knightPawn','frichikha','amazon','grebzberger','saw','mezhnik','joker','svetogor','torpedo','pedestrian','chikipibarunya'].includes(kind)?'.svg':'.webp';
  const version={svetogor:2,stone:2,frichikha:2,amazon:5,chikipibarunya:3,grebzberger:2,saw:3}[kind];
  return 'assets/chess/'+(side==='w'?'white':'black')+'-'+kind+extension+(version?'?v='+version:'');
}
const classicArmy = [...Array(8).fill('pawn'),'rook','knight','bishop','queen','king','bishop','knight','rook'];
const armyLimit=100;
const armyPricingVersion='beta-03';
// The home rank is grouped by file. The entire second rank uses pawns.
const armyGroups={
  light:{name:'Лёгкие фигуры',pieces:['rook','grebzberger','bishop','saw','knight']},
  queens:{name:'Ферзи',pieces:['queen','amazon','joker','mezhnik']},
  kings:{name:'Короли',pieces:['king','svetogor','dublded']},
  pawns:{name:'Пешки',pieces:['pawn','pedestrian','torpedo','stone','knightPawn']}
};
// The picker, saved templates and bot lineups all use these same choices.
for (const group of Object.values(armyGroups)) {
  group.pieces=group.pieces.filter(kind=>armyCatalog[kind].enabled!==false);
}
const armyFiles=['light','light','light','queens','kings','light','light','light'];
const armyGroup=i=>armyGroups[i<8?'pawns':armyFiles[i-8]];
const starterArmy=classicArmy.slice();
const filledArmy=cells=>Array.isArray(cells) && cells.length===16 && cells.filter(Boolean).length===16;
// Only the front rank must be fully staffed with pawns; the back rank may stay partly or fully empty.
const readyArmy=cells=>Array.isArray(cells) && cells.length===16 && cells.slice(0,8).every(Boolean);
const legacyStarter=[...Array(8).fill('pawn'),'rook','bishop','mezhnik','queen','king','mezhnik','bishop','rook'];

function piecePrice(kind,previous,catalog=armyCatalog) {
  let price=catalog[kind].cost;
  for (let copy=2;copy<=previous && price;copy++) price=Math.ceil(price*3/4)*2;
  return price;
}

function armyCost(cells,catalog=armyCatalog) {
  const counts=new Map();
  let total=0;
  for (const kind of cells) {
    if (!kind) continue;
    const previous=counts.get(kind) || 0;
    total+=piecePrice(kind,previous,catalog);
    counts.set(kind,previous+1);
  }
  return total;
}

// Group equivalent slots so counts can be discarded at each group boundary.
// Each complete lineup costing exactly the limit has equal probability.
const lineupSlots=starterArmy.map((_,i)=>i).sort((a,b)=>armyGroup(a).pieces.length-armyGroup(b).pieces.length);
const waysCache=new Map();
function randomArmy(random=Math.random) {
  const counts=new Map(),army=[];
  function visit(i,left,draw) {
    if (left<0) return 0;
    if (i===lineupSlots.length) return Number(left===0);
    const index=lineupSlots[i],group=armyGroup(index);
    const key=i+':'+left+':'+group.pieces.map(kind=>counts.get(kind)||0).join(',');
    if (!draw && waysCache.has(key)) return waysCache.get(key);
    let total=0;
    for (const kind of group.pieces) {
      const previous=counts.get(kind)||0;
      const remaining=left-piecePrice(kind,previous);
      counts.set(kind,previous+1);
      const ways=visit(i+1,remaining);
      if (draw && draw.index<ways) {
        army[index]=kind;
        return visit(i+1,remaining,draw);
      }
      counts.set(kind,previous);
      if (draw) draw.index-=ways;
      total+=ways;
    }
    waysCache.set(key,total);
    return total;
  }
  const count=visit(0,armyLimit);
  if (!count) throw new RangeError('Нет армии на весь бюджет');
  visit(0,armyLimit,{index:Math.floor(random()*count)});
  return army;
}

function startArmies() {
  const empty = Array(16).fill(null);
  empty[12]='king';
  return createArmies(armyCatalog,[starterArmy.slice(),empty,empty.slice()]);
}

// Board indices are always stored from White's perspective, a2..h2 then a1..h1.
function createArmies(catalog, initial) {
  const key = 'pomorok.armies.v2';
  const limit = armyLimit;
  const cost = cells => armyCost(cells,catalog);
  function fits(kind,i) {
    if (kind===null) return i!==12;
    if (typeof kind!=='string' || !Object.hasOwn(catalog,kind)) return false;
    return catalog[kind].enabled!==false && armyGroup(i).pieces.includes(kind);
  }
  function readArmy(cells) {
    if (!Array.isArray(cells) || cells.length!==16) return null;
    // Replace the old default as a whole, avoiding four bishops on a fresh board.
    if (cells.every((kind,i)=>kind===legacyStarter[i])) return starterArmy.slice();
    // Keep compatible pieces in place. Relocate old pieces to the nearest
    // compatible vacancy without displacing an already valid choice.
    const next=cells.map((kind,i)=>fits(kind,i)?kind:null);
    for (const [from,kind] of cells.entries()) {
      if (!kind || next[from]===kind) continue;
      let best=-1;
      for (let i=0;i<16;i++) {
        if (!next[i] && fits(kind,i) && (best<0 || Math.abs(i-from)<Math.abs(best-from))) best=i;
      }
      if (best>=0) next[best]=kind;
      else if (kind==='mezhnik' && (from===10 || from===13)) next[from]='bishop';
    }
    next[12]??='king';
    // Older prices could leave a saved army over budget. Keep all occupied
    // squares and prefer a single downgrade that covers just the excess.
    let excess=cost(next)-limit;
    while (excess>0) {
      let best;
      next.forEach((kind,i)=>{
        if (!kind) return;
        for (const replacement of armyGroup(i).pieces) {
          const candidate=next.slice();
          candidate[i]=replacement;
          const saving=cost(next)-cost(candidate);
          if (saving<=0) continue;
          if (!best || (best.saving<excess ? saving>best.saving : saving>=excess && saving<best.saving))
            best={i,replacement,saving};
        }
      });
      if (!best) return null;
      next[best.i]=best.replacement;
      excess-=best.saving;
    }
    return next;
  }
  let current = 0, teams = initial.slice(), saved = true;
  const history = [[],[],[]];
  // Another tab can edit the same file. Merge untouched slots before writing;
  // a switch in one window must not change the active board in another.
  function sync(except=-1,opening=false) {
    let changed=false;
    try {
      const data=JSON.parse(localStorage.getItem(key) ?? localStorage.getItem('pomorok.armies.v1'));
      if (!Array.isArray(data?.teams) || data.teams.length!==3) return false;
      data.teams.forEach((cells,i)=>{
        cells=readArmy(cells);
        if (i===except || !cells || cells.every((kind,j)=>teams[i][j]===kind)) return;
        teams[i]=cells;
        changed=true;
        history[i].length=0;
      });
      if (opening && [0,1,2].includes(data.current)) current=data.current;
    } catch { saved=false; }
    return changed;
  }
  if(!globalThis.replayView)sync(-1,true);
  const reportArmy=()=>globalThis.demoLog?.army(()=>[current,teams.map(team=>team.slice())]);
  reportArmy();

  function save(edited=true) {
    reportArmy();
    if(globalThis.replayView)return;
    if (saved) sync(edited ? current : -1);
    try {
      localStorage.setItem(key,JSON.stringify({current,teams}));globalThis.playerProfile?.change(key);
      saved=true;
    } catch { saved=false; }
  }

  // A cell can be equipped or cleared, never swapped with another cell.
  function preview(source,target) {
    const cells = teams[current], next = cells.slice();
    const {from,kind} = source;
    if (!kind || (from!==null && cells[from]!==kind)) return null;
    if (target===null) {
      if (from===null || from===12) return null;
      next[from]=null;
    } else {
      if (!Number.isInteger(target) || target<0 || target>=16 || !fits(kind,target)) return null;
      if (from!==null) return null;
      next[target]=kind;
    }
    const total = cost(next);
    if (total>limit) return {next:cells.slice(),total:cost(cells),blocked:true,changed:false};
    return {next,total,blocked:false,changed:next.some((kind,i)=>kind!==cells[i])};
  }
  return {
    limit,preview,
    replay(i,data){
      if(!globalThis.replayView||![0,1,2].includes(i)||data?.length!==3)return;
      const safe=data.map(readArmy);
      if(safe.every(Boolean)){teams=safe;current=i}
    },
    get count() {return teams.length},
    template(index) {return teams[index].slice()},
    templateCost(index) {return cost(teams[index])},
    watch(update) {
      window.addEventListener('storage',event=>{
        if (event.key===key && saved && sync()) update();
      });
    },
    get saved() {return saved},
    get current() {return current},
    get cells() {return teams[current]},
    get total() {return cost(teams[current])},
    get canUndo() {return history[current].length>0},
    choose(index) {
      if (![0,1,2].includes(index) || current===index) return;
      current=index;
      save(false);
    },
    apply(source,target) {
      const result = preview(source,target);
      if (!result || result.blocked || !result.changed) return false;
      const stack = history[current];
      stack.push(teams[current]);
      if (stack.length>50) stack.shift();
      teams[current]=result.next;
      save();
      return true;
    },
    undo() {
      const last = history[current].pop();
      if (!last) return false;
      teams[current]=last;
      save();
      return true;
    }
  };
}

if (typeof module !== 'undefined') module.exports={randomArmy,armyCatalog,armyGroup,starterArmy,armyLimit,armyCost,piecePrice,filledArmy,readyArmy,armyPricingVersion};
