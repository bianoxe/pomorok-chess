'use strict';

const lineupRules=typeof module==='undefined' ? {randomArmy,armyCatalog,armyGroup,armyLimit,armyCost} : require('./armies.js');
const armyCodes = {
  rook:'R', knight:'N', bishop:'B', queen:'Q', frichikha:'Ф', amazon:'Æ', joker:'J', grebzberger:'O', saw:'П', mezhnik:'M', chicken:'A',
  chikipibarunya:'U', pawn:'P', stone:'К', knightPawn:'Р', pedestrian:'I', torpedo:'T', king:'K', dublded:'D', svetogor:'S'
};
function layoutError(rules,board) {
  const codes=Object.values(armyCodes);
  if (!Array.isArray(board) || board.length!==64 ||
      !board.every(p=>p===null || (typeof p==='string' && p.length===2 && 'wb'.includes(p[0]) &&
        codes.includes(p[1]) && !['U','A'].includes(p[1])))) return 'Проверьте расстановку фигур';
  for (const color of ['w','b']) {
    if (board.indexOf(color+'К')!==board.lastIndexOf(color+'К')) return 'В армии может быть только один Камень';
    if (board.filter(p=>p?.[0]===color && rules.isRoyal(p)).length!==1)
      return 'Поставьте по одному королю каждого цвета';
  }
  const pos={board};
  if (rules.inCheck(pos,'w') && rules.inCheck(pos,'b')) return 'Оба короля под шахом. Переставьте фигуры';
  return '';
}

function createMatch(rules, settings, start, initialPosition, saved) {
  const {parseFEN, posKey, gameStatus, other} = rules;
  const local=settings.local ?? !!settings.secondArmy;
  const human = local || settings.side==='white' ? 'w' : 'b';
  const bot = other(human);

  function opening() {
    const pos = parseFEN();
    if (settings.variant==='classic') return pos;
    if (settings.variant==='unlimited') {
      const error=layoutError(rules,settings.layout);
      if (error) throw new RangeError(error);
      pos.board=settings.layout.slice();
      // A checked king must be able to answer the threat on the first move.
      if (rules.inCheck(pos,'b')) pos.turn='b';
    } else {
      placeArmies(pos);
    }
    if (pos.board[60]!=='wK') pos.castling=pos.castling.replace(/[KQ]/g,'');
    if (pos.board[4]!=='bK') pos.castling=pos.castling.replace(/[kq]/g,'');
    for (const [square,right,color] of [[63,'K','w'],[56,'Q','w'],[7,'k','b'],[0,'q','b']]) {
      if (pos.board[square]!==color+'R') pos.castling=pos.castling.replace(right,'');
    }
    return pos;
  }

  function placeArmies(pos) {
    function place(army,side) {
      if (army.indexOf('stone')!==army.lastIndexOf('stone')) {
        throw new RangeError('В стартовой армии может быть только один Камень');
      }
      if (army.length!==16 || !army[12]) throw new RangeError('Проверьте расстановку фигур');

      const front=side==='w'?48:8, back=side==='w'?56:0;
      army.forEach((kind,i)=>{
        if (kind && !Object.hasOwn(armyCodes,kind)) throw new RangeError('Неизвестная фигура в армии');
        if (kind) {
          if (!lineupRules.armyGroup(i).pieces.includes(kind))
            throw new RangeError('Фигура не подходит для этой клетки');
        }
        pos.board[(i<8?front:back)+i%8]=kind ? side+armyCodes[kind] : null;
      });
      // A room validates armies at entry. A price update must not break an active game.
      if (!settings.acceptedLineups && lineupRules.armyCost(army)>lineupRules.armyLimit)
        throw new RangeError('Превышен бюджет армии');
    }
    place(settings.army,human);
    place(local ? settings.secondArmy : settings.botArmy ?? lineupRules.randomArmy(),bot);
  }

  let pos = initialPosition ?? opening();
  const history = [];
  const repetitions = new Map();
  let key, status;
  function evaluate() {
    key=posKey(pos);
    const count=(repetitions.get(key)??0)+1;
    repetitions.set(key,count);
    status=gameStatus(pos,count);
  }
  evaluate();

  let since=start;
  const limit = settings.time == null ? Infinity : settings.time*60000;
  const balance = {w:limit,b:limit};
  function remaining(color,now) {
    const elapsed = status.over || color!==pos.turn ? 0 : Math.max(0,now-since);
    return Math.max(0,balance[color]-elapsed);
  }
  // With a bare king, or a single minor without potential blocking
  // material on the other side, a flag cannot produce a win.
  function canMate(color) {
    if (pos.board.includes(color+'S')) return true;
    const pieces = pos.board.filter(p=>p && !rules.isRoyal(p) && p[1]!=='W');
    const own = pieces.filter(p=>p[0]===color);
    if (own.every(p=>p[1]==='Ф') || rules.insufficientMaterial(pos)) return false;
    if (own.length===1 && own[0][1]==='N')
      return pieces.some(p=>p[0]!==color && p[1]!=='Q');
    if (own.every(p=>p[1]==='B')) {
      const shades=new Set();
      pos.board.forEach((p,i)=>{if(p?.[1]==='B') shades.add((i%8+(i>>3))%2)});
      return shades.size===2 || pieces.some(p=>p[0]!==color && !'BRQ'.includes(p[1]));
    }
    return true;
  }
  function finish(reason,winner,now) {
    if (status.over) return;
    balance[pos.turn]=remaining(pos.turn,now);
    const result=winner==='w'?'1-0':winner==='b'?'0-1':'1/2-1/2';
    status={over:true,reason,result};
  }
  function tick(now) {
    if (!status.over && !remaining(pos.turn,now)) {
      const winner=other(pos.turn);
      if (canMate(winner)) finish('timeout',winner,now);
      else finish('flagDraw',null,now);
    }
    return status.over;
  }
  // A step starts at the player's decision and includes the reply, if any.
  // Position objects are immutable. Keep both clocks at each turn boundary.
  const log=[], future=[];
  const snapshot=()=>({pos,status,key,balance:{...balance}});
  function restore(state,now) {
    ({pos,status,key}=state);
    Object.assign(balance,state.balance);
    since=now;
  }
  function undo(now) {
    if (!log.length || (!local && !log.some(entry=>entry.before.pos.turn===human))) return;
    const steps=[];
    do {
      const entry=log.pop();
      steps.push(entry);
      repetitions.set(key,repetitions.get(key)-1);
      history.pop();
      restore(entry.before,now);
    } while (!local && pos.turn!==human);
    future.push(steps);
    return steps;
  }
  function redo(now) {
    const steps=future.pop()?.reverse();
    if (!steps) return;
    for (const entry of steps) {
      history.push(key);
      log.push(entry);
      restore(entry.after,now);
      repetitions.set(key,(repetitions.get(key)??0)+1);
    }
    return steps;
  }
  function play(move,now) {
    // Only the room server can flag a player. Confirmed moves may arrive after zero.
    if (status.over || (!settings.network && tick(now)) || !status.moves.includes(move)) return null;
    return commit(move,now);
  }
  function commit(move,now,moveRules=rules) {
    const before=snapshot();
    const san=moveRules.moveToSan(pos,move,status.moves);
    balance[pos.turn]=remaining(pos.turn,now);
    since=now;
    history.push(key);
    pos=moveRules.makeMove(pos,move);
    evaluate();
    log.push({before,move,san,after:snapshot()});
    future.length=0;
    return san;
  }
  // Rebuild the same repetition counts, undo snapshots and bot history as live play.
  // All moves share a timestamp so time spent in the archive is never charged.
  if (saved) {
    let archiveRules;
    for (const entry of saved.moves) {
      const uci=rules.moveToUci(entry.move);
      let move=status.moves?.find(m=>rules.moveToUci(m)===uci);
      // Preserve promotions already recorded in older games. Never add them
      // to the live move list, including after undoing the recorded move.
      const {from,to,promo}=entry.move;
      if (!move && pos.board[from]?.[1]==='К' && ['q','r','b','n'].includes(promo) &&
          to-from===(pos.turn==='w'?-8:8) && rules.rowOf(to)===(pos.turn==='w'?0:7)) {
        const step=status.moves?.find(m=>m.from===from && m.to===to && !m.enter && m.via==null);
        if (step) move={...step,promo};
      }
      // Replay a previously recorded replacement without adding it to live or undo moves.
      let moveRules=rules;
      if (!move && entry.move.wall==='build' && pos.firstWall?.[pos.turn]!=null) {
        archiveRules??=(typeof module==='undefined'?createRules:require('./meowing/rules.js'))(rules.size,{archive:true});
        moveRules=archiveRules;
        move=archiveRules.moveFromUci(pos,uci);
      }
      if (!move || (moveRules===rules && tick(start)) || !commit(move,start,moveRules)) throw new RangeError('Не удалось восстановить ход '+entry.san);
      const last=log.at(-1);
      last.review=entry.review;
      if (entry.balance) {
        Object.assign(balance,entry.balance);
        last.after.balance={...balance};
      }
    }
    if (saved.clocks) Object.assign(balance,saved.clocks);
  }
  return {
    local,human,bot,history,remaining,tick,play,log,undo,redo,
    get canUndo(){return log.length>(!local && log[0]?.before.pos.turn===bot?1:0)},
    get canRedo(){return future.length>0},
    get pos(){return pos},
    get status(){return status},
    creditTime(color,ms) {balance[color]+=ms},
    syncClocks(clocks,now) {
      if (!settings.network || !clocks) return;
      Object.assign(balance,clocks);
      since=now;
    },
    remoteEnd(reason,result,now) {
      if (settings.variant==='wifi' && ['disconnect','resign','timeout','flagDraw'].includes(reason))
        finish(reason,result==='1-0'?'w':result==='0-1'?'b':null,now);
    },
    resign(now){
      const winner=local?other(pos.turn):bot;
      if(!tick(now)) finish('resign',canMate(winner)?winner:null,now);
    }
  };
}

if (typeof module !== 'undefined') module.exports=createMatch;
