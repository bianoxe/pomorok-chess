'use strict';

const armyCatalog = {
  knight:{name:'Конь',cost:6,tier:'rare',category:0},
  preziden:{name:'Президень',cost:8,tier:'epic',category:0},
  bishop:{name:'Слон',cost:7,tier:'common',category:0},
  rook:{name:'Ладья',cost:10,tier:'rare',category:0},
  joker:{name:'Джокер',cost:16,tier:'epic',category:0},
  chicken:{name:'Чикенбрежник',cost:4,tier:'epic',category:0},
  grebzberger:{name:'Гребзбергер',cost:9,tier:'rare',category:0},
  saw:{name:'Пила',cost:5,tier:'rare',category:0},
  mezhnik:{name:'Межник',cost:7,tier:'epic',category:0},
  chikipibarunya:{name:'Чикипибаруня',cost:3,tier:'epic',category:0,enabled:false},
  queen:{name:'Ферзь',cost:20,tier:'epic',category:0},
  frichikha:{name:'Фричиха',cost:8,tier:'epic',category:0,enabled:false},
  amazon:{name:'Амазонка',cost:18,tier:'epic',category:0},
  pedestrian:{name:'Пешеход',cost:3,tier:'common',category:1},
  torpedo:{name:'Пешка-торпеда',cost:6,tier:'rare',category:1},
  stone:{name:'Камень',cost:12,tier:'rare',category:1},
  knightPawn:{name:'Пешка-рыцарь',cost:8,tier:'rare',category:1},
  pawn:{name:'Пешка',cost:1,tier:'common',category:1},
  king:{name:'Король',cost:0,tier:'secret',category:2},
  svetogor:{name:'Светогор',cost:13,tier:'secret',category:2},
  dublded:{name:'Дубльдед',cost:6,tier:'secret',category:2}
};
function pieceArt(side,kind) {
  const extension=['preziden','stone','knightPawn','frichikha','amazon','grebzberger','saw','mezhnik','joker','svetogor','torpedo','pedestrian','chikipibarunya'].includes(kind)?'.svg':'.webp';
  const version={stone:2,frichikha:2,amazon:5,chikipibarunya:3,grebzberger:2,saw:1}[kind];
  return 'assets/chess/'+(side==='w'?'white':'black')+'-'+kind+extension+(version?'?v='+version:'');
}
const classicArmy = [...Array(8).fill('pawn'),'rook','knight','bishop','queen','king','bishop','knight','rook'];
const armyLimit=100;
// The home rank is grouped by file. The entire second rank uses pawns.
const armyGroups={
  light:{name:'Лёгкие фигуры',pieces:['rook','grebzberger','bishop','saw','knight','preziden']},
  support:{name:'Вспомогательные',pieces:['mezhnik','chicken','frichikha']},
  queens:{name:'Ферзи',pieces:['queen','amazon','joker']},
  kings:{name:'Короли',pieces:['king','svetogor','dublded']},
  pawns:{name:'Пешки',pieces:['pawn','pedestrian','torpedo','stone','knightPawn']}
};
// The picker, saved templates and bot lineups all use these same choices.
for (const group of Object.values(armyGroups)) {
  group.pieces=group.pieces.filter(kind=>armyCatalog[kind].enabled!==false);
}
const armyFiles=['light','light','support','queens','kings','support','light','light'];
const armyGroup=i=>armyGroups[i<8?'pawns':armyFiles[i-8]];
const starterArmy=[...Array(8).fill('pawn'),'rook','bishop','mezhnik','queen','king','mezhnik','bishop','rook'];

// One bit for each piece limited to one per army.
const uniquePieces={chicken:1,stone:2};

// Count legal completions so every full 100-point lineup has the same chance.
function randomArmy(random=Math.random) {
  const slots=starterArmy.map((_,i)=>armyGroup(i).pieces);
  const counts=new Map();
  function count(i,left,used) {
    if (left<0) return 0;
    if (i===slots.length) return Number(left===0);
    const key=[i,left,used].join(',');
    if (counts.has(key)) return counts.get(key);
    let total=0;
    for (const kind of slots[i]) {
      if (used & uniquePieces[kind]) continue;
      total+=count(i+1,left-armyCatalog[kind].cost,used | uniquePieces[kind]);
    }
    counts.set(key,total);
    return total;
  }
  let left=armyLimit, used=0;
  let index=Math.floor(random()*count(0,left,used));
  return slots.map((choices,i)=>choices.find(kind=>{
    if (used & uniquePieces[kind]) return false;
    const remaining=left-armyCatalog[kind].cost;
    const nextUsed=used | uniquePieces[kind];
    const ways=count(i+1,remaining,nextUsed);
    if (index>=ways) {
      index-=ways;
      return false;
    }
    left=remaining;
    used=nextUsed;
    return true;
  }));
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
  const cost = cells => cells.reduce((sum,kind)=>sum+(kind ? catalog[kind].cost : 0),0);
  function fits(kind,i) {
    if (kind===null) return i!==12;
    if (typeof kind!=='string' || !Object.hasOwn(catalog,kind)) return false;
    return catalog[kind].enabled!==false && armyGroup(i).pieces.includes(kind);
  }
  function readArmy(cells) {
    if (!Array.isArray(cells) || cells.length!==16) return null;
    if (cells.every((kind,i)=>kind===classicArmy[i])) return starterArmy.map((kind,i)=>cells[i]==='knight'?'knight':kind);
    // Keep compatible pieces in place. Relocate old pieces to the nearest
    // compatible vacancy without displacing an already valid choice.
    const next=cells.map((kind,i)=>fits(kind,i)?kind:null);
    for (const [from,kind] of cells.entries()) {
      if (!kind || next[from]===kind || (uniquePieces[kind] && next.includes(kind))) continue;
      let best=-1;
      for (let i=0;i<16;i++) {
        if (!next[i] && fits(kind,i) && (best<0 || Math.abs(i-from)<Math.abs(best-from))) best=i;
      }
      if (best>=0) next[best]=kind;
    }
    next[12]??='king';
    return next.map((kind,i)=>uniquePieces[kind] && next.indexOf(kind)!==i ? null : kind);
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
      localStorage.setItem(key,JSON.stringify({current,teams}));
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
    if (uniquePieces[kind] && next.indexOf(kind)!==next.lastIndexOf(kind)) return null;
    const total = cost(next);
    const blocked=total>limit && total>=cost(cells);
    return {next,total,blocked,changed:next.some((kind,i)=>kind!==cells[i])};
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

if (typeof module !== 'undefined') module.exports={randomArmy,armyCatalog,armyGroup,starterArmy};
