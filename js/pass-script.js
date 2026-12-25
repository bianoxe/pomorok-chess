'use strict';

// Both the film and the exercises use actual variant positions. A demonstration
// of an impossible move only draws a ghost and never changes the engine state.
function lessonScript(rules) {
  function scene(fen,uci,options={}) {
    const pos=typeof fen==='string'?rules.parseFEN(fen):fen;
    const move=uci?rules.moveFromUci(pos,uci):null;
    if (uci && !move) throw Error('Неверный ход в уроке '+uci);
    return {pos,move,after:move?rules.makeMove(pos,move):pos,...options};
  }
  const chapters=[],shots=[],cuts=[];
  let length=0;
  // The original narration keeps its timestamps when a demonstration is cut.
  function skip(seconds) {
    const start=length;
    length=Math.round((length+seconds)*100)/100;
    cuts.push({start,end:length});
  }
  function chapter(name) {chapters.push({name,start:length})}
  function shot(seconds,caption,fen,uci,options={}) {
    // The library needs timings and titles only. Resolve moves once when
    // their shot is first shown, including the prior position for a seek.
    const prev=shots.at(-1);
    const start=length,chapter=chapters.length-1;
    let event;
    const resolve=()=>event??={...scene(fen,uci,options),caption,start,seconds,chapter};
    shots.push({start,resolve,load(){
      const current=resolve();
      if(prev && !current.shift && !current.rewind && !(current.at<0) && !current.before) {
        const last=prev.resolve();
        current.before=last.rewind?last.pos:last.after;
      }
      return current;
    }});
    length=Math.round((length+seconds)*100)/100;
  }
  function finish(exercises,wins) {
    chapters.forEach((c,i)=>c.end=chapters[i+1]?.start??length);
    function prepare(item) {
      const {pos,move}=scene(item.fen,item.answer);
      if(pos.turn!=='w') throw Error('Задание должно начинаться за белых');
      const moves=rules.legalMoves(pos).filter(m=>m.from===move.from);
      const solutions=moves.filter(m=>wins(item,m,move,pos));
      if(!solutions.some(m=>m.to===move.to)) throw Error('Проверь ответ '+item.answer);
      return {...item,pos,move,moves,solutions,next:item.next&&prepare(item.next)};
    }
    const drills=exercises.map(item=>{
      let task;
      return {name:item.name,chapter:item.chapter,load:()=>task??=prepare(item)};
    });
    return {chapters,shots,drills,length,cuts};
  }
  return {scene,chapter,shot,skip,finish};
}

function createPassScript(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const catchKnight='7k/8/8/8/1O1n4/8/8/K7';
  const open='7k/8/8/8/3O4/8/8/K7';
  const mateLine='r7/5k2/8/8/1O1n4/8/8/2K5';
  const ally='7k/8/8/8/1O1N4/8/8/K7';
  const two='7k/8/8/8/1O1n1p2/8/8/K7';
  const edge='7k/8/8/8/1O5n/8/8/K7';
  const file='7r/8/6k1/8/3n4/8/3O4/K7';
  const check=scene(mateLine,'b4f4');
  const save=scene(check.after,'a8f8');
  chapter('Как ходит Гребзбергер');
  shot(4,'Знакомься, это *Гребзбергер*. Он ходит как ладья.',open,null,{aim:'d4',intro:true});
  shot(3.3,'*Вверх и вниз*. Влево и вправо.',open,null,{fan:'d4'});
  shot(3,'На одну клетку или через *всю доску*.','7k/8/8/8/O7/8/8/K7','a4h4',{at:1.18,path:true,step:'b4'});
  shot(2.2,'А вот по диагонали *нельзя*.',open,null,{bad:['d4','f6'],stop:'f6'});
  chapter('Как забирать фигуры');
  shot(4.15,'Ладья при взятии вражеского коня становится *на его место*.','7k/8/8/8/1R1n4/8/8/K7','b4d4',{at:2.1,path:true});
  shot(2.35,'А Гребзбергер *так не может*.',catchKnight,null,{bad:['b4','d4'],stop:'d4'});
  shot(2.8,'Выбери пустую клетку *за конём*.',catchKnight,null,{aim:'d4',from:'b4',targets:['e4','f4','g4','h4']});
  shot(2.4,'Башня проходит *сквозь коня*…',catchKnight,'b4f4',{at:.60,path:true,speed:.57});
  shot(2.3,'И только тогда конь *исчезает*!',catchKnight,'b4f4',{at:-1.8,path:true,speed:.57});
  shot(4.15,'Можно остановиться и дальше, на любой *пустой клетке за конём*.',catchKnight,'b4h4',{at:1.56,path:true,targets:['e4','f4','g4','h4'],reset:true});
  chapter('Свои фигуры');
  shot(4.65,'Также Гребзбергер может проходить *сквозь собственные фигуры*.',ally,'b4f4',{at:1.62,path:true,reset:true});
  chapter('Две фигуры на пути');
  shot(2.35,'А как насчёт *двух фигур* сразу?',two,null,{pair:['d4','f4']});
  shot(2.6,'Через две за один ход *нельзя*.',two,null,{bad:['b4','g4'],stop:'f4'});
  shot(3.55,'*Между ними* есть место. Остановимся там!',two,'b4e4',{at:1.6,path:true});
  shot(3.2,'А если *места нет*, то и коня не взять.','7k/8/8/8/1O1np3/8/8/K7',null,{bad:['b4','f4'],stop:'e4',pair:['d4','e4'],reset:true});
  chapter('У края доски');
  shot(2.6,'А *этого коня* получится взять?',edge,null,{aim:'h4',from:'b4'});
  shot(2.9,'Нет! За ним *доска заканчивается*.',edge,null,{edge:true,bad:['b4','h4'],stop:'h4'});
  shot(2.1,'Сдвинем коня *на клетку*.','7k/8/8/8/1O4n1/8/8/K7',null,{shift:['h4','g4'],targets:['h4']});
  shot(2.15,'Вот теперь *можно*!','7k/8/8/8/1O4n1/8/8/K7','b4h4',{at:.2,path:true});
  chapter('Шах и защита');
  shot(3.6,'А теперь заберём коня и сразу дадим *шах*.',mateLine,'b4f4',{at:.79,path:true,check:['f4','f7','f8']});
  shot(2.55,'За королём есть *пустая клетка*.',check.after,null,{check:['f4','f7','f8']});
  shot(2.9,'Как спастись, *не двигая короля*?',check.after,null,{check:['f4','f7','f8'],question:true});
  shot(2.65,'Поставим ладью *за короля*.',check.after,'a8f8',{at:1.13,path:true,block:['f4','f7','f8']});
  shot(3.1,'Шаха нет! Башне *негде остановиться*.',save.after,null,{safe:['f7','f8']});
  shot(3.45,'Также королём можно просто отступить *на край доски*.',check.after,'f7f8',{at:1.8,path:true,block:['f4','f7','f8'],escape:true});

  shot(4,'Теперь попробуй поиграть за *Гребзбергера*.',open,null,{aim:'d4',end:true,intro:true});
  return finish([
    {name:'Забери коня',goal:'Нажми на пустую клетку выше чёрного коня.',
      fen:'7k/8/8/3n4/8/3O4/8/K7',answer:'d3d6',chapter:1,kind:'take',
      tip:'Нажми на любую зелёную галочку над конём.',success:'Гребзбергер прошёл сквозь коня и забрал его.'},
    {name:'Пройди сквозь слона',goal:'Нажми на пустую клетку слева от белого слона.',
      fen:'6k1/8/8/8/3B2O1/8/8/K7',answer:'g4b4',chapter:2,kind:'friend',
      tip:'Выбери зелёную клетку слева от слона.',success:'Слон остался на месте. Своих забирать нельзя!'},
    {name:'Какую пешку можно взять?',goal:'Найди пешку, за которой есть место. Нажми на клетку за ней.',
      fen:'3p3k/8/8/8/3O1p2/8/8/K7',answer:'d4g4',chapter:4,kind:'take',
      tip:'За верхней пешкой доска заканчивается. Забери правую пешку.',success:'За правой пешкой есть место для Гребзбергера.'},
    {name:'Остановись за конём',goal:'Пройди сквозь коня и остановись между ним и пешкой.',
      fen:'7k/3p4/8/3n4/8/3O4/8/K7',answer:'d3d6',chapter:3,kind:'take',
      tip:'Нажми на единственную пустую клетку между конём и пешкой.',success:'Конь твой! За ход можно пройти сквозь одну фигуру.'},
    {name:'Поставь шах',goal:'Встань в один ряд с королём или прямо под ним. За ним должно быть место.',
      fen:'8/5k2/8/8/1O6/8/8/K7',answer:'b4f4',chapter:5,kind:'check',
      tip:'Ходи вправо до линии короля или вверх до его ряда.',success:'Шах! За королём пусто. Теперь он под ударом.'},
    {name:'Конь и шах за один ход',goal:'Пройди сквозь коня и остановись в одном ряду с чёрным королём.',
      fen:file,answer:'d2d6',chapter:5,kind:'both',
      tip:'Нажми на вторую клетку над конём.',success:'Ты забрал коня и поставил шах одним ходом.'},
  ],(item,m,move,pos)=>{
    if(item.kind==='friend') return m.cross===move.cross;
    if(item.kind==='take') return !!m.captured;
    if(item.kind==='both' && !m.captured) return false;
    return rules.inCheck(rules.makeMove(pos,m));
  });
}

const svetogorHints={
  danger:'Эта клетка под боем. Светогора нужно беречь, как короля.',
  guard:'Ладья бьёт по правой пешке. Попробуй съесть левую.',
  direction:'Светогор ходит на одну клетку в любую сторону. Можно съесть даже свою фигуру.',
  step:'Под шахом Светогор может сделать только один шаг на безопасную клетку.',
  close:'Шах есть! Попробуй дать его, заняв место своего коня.',
  mate:'Это шах, но король может уйти. Перекрой ему оба выхода.'
};

function createSvetogorScript(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const open='7k/8/8/8/3S4/8/8/8';
  const knight='7k/8/8/4n3/3S4/8/8/8';
  const pawn='7k/8/8/3P4/3S4/8/8/8';
  const choice='4r2k/8/8/2P1P3/3S4/8/8/8';
  const check='3r3k/8/8/8/3S4/8/8/8';
  const rook='k7/8/3r4/4P3/3S4/8/8/8';
  const take=scene(rook,'d4e5');
  const reply=scene(take.after,'a8a7',{at:.25,path:true,royals:true});
  const king='8/8/8/5k2/3SN3/8/8/8';
  const adjacent=scene(king,'d4e4');
  const corner='7k/6N1/5S2/8/8/8/8/8';
  const mate=scene(corner,'f6g7');
  const steps=['d5','e5','e4','e3','d3','c3','c4','c5'];
  const escapes=['c3','c4','c5','e3','e4','e5'];

  chapter('Вместо короля');
  shot(4,'Знакомься, это *Светогор*! Он заменяет короля.',open,null,{aim:'d4',intro:true});
  shot(5.05,'Береги его! Если Светогору поставят мат, *партия проиграна*.',open,null,{aim:'d4'});
  shot(4.85,'Он может шагнуть на *любую соседнюю клетку*, если там безопасно.',open,null,{aim:'d4',targets:steps});
  shot(3.1,'Шаг по диагонали. *Конь наш*!',knight,'d4e5',{at:1.1,path:true});
  shot(3.2,'А вот *рокировки* у Светогора нет.','k7/8/8/8/8/8/8/4S2R w K -',null,{bad:['e1','g1'],stop:'g1'});

  chapter('Съесть свою фигуру');
  shot(3.75,'Впереди *своя пешка*. Как занять её клетку?',pawn,null,{pair:['d4','d5']});
  shot(4.2,'Светогор может *съесть свою фигуру* и встать на её место.',pawn,'d4d5',{at:1.65,path:true});
  shot(3.6,'Пешка исчезла. *Вернуть её уже нельзя*.',pawn,'d4d5',{at:-2,aim:'d5'});

  chapter('Безопасная клетка');
  shot(3,'А какую из этих пешек *можно съесть*?',choice,null,{pair:['c5','e5']});
  shot(4.55,'Справа бьёт ладья. На место этой пешки *вставать нельзя*.',choice,null,{bad:['d4','e5'],stop:'e5',pin:['e8','e5']});
  shot(3.8,'А слева безопасно. *Съедаем левую пешку*.',choice,'d4c5',{at:1.1,path:true});

  chapter('Под шахом');
  shot(3.2,'Ладья напала на Светогора. *Шах*!',check,null,{check:['d8','d4']});
  shot(4.6,'Шаг вверх тоже не спасёт. Ладья *бьёт по всей вертикали*.',check,null,{bad:['d4','d5'],stop:'d5',check:['d8','d4']});
  shot(3.2,'Видишь, куда можно *шагнуть*?',check,null,{aim:'d4',targets:escapes,check:['d8','d4']});
  shot(3.1,'Шаг вправо. *Шаха больше нет*!',check,'d4e4',{at:.88,path:true,block:['d8','d4'],escape:true});

  chapter('Спасение за пешку');
  shot(3.8,'Снова шах! А рядом с ладьёй *наша пешка*.',rook,null,{check:['d6','d4'],aim:'e5'});
  shot(3.6,'Съедим её и *уйдём из-под шаха*.',rook,'d4e5',{at:.85,path:true,block:['d6','d4'],escape:true});
  shot(3.2,'Чёрные ходят *королём*.',take.after,'a8a7',{at:1,path:true,royals:true});
  shot(3.6,'Теперь ладья рядом. *Забираем её*!',reply.after,'e5d6',{at:1.42,path:true});

  chapter('Рядом с королём');
  shot(3.6,'Могут ли два обычных короля *стоять рядом*?','8/8/8/5k2/3K4/8/8/8',null,{bad:['d4','e4'],stop:'e4',royals:true});
  shot(3.7,'Нет. А Светогор *не боится обычного короля*!',king,null,{aim:'d4',royals:true,targets:['e4']});
  shot(3.95,'Съедаем своего коня. *Шах* вплотную к королю!',king,'d4e4',{at:1.25,path:true,check:['e4','f5']});
  shot(4.2,'Король не может взять Светогора. Ему придётся *отойти*.',adjacent.after,'f5g6',{at:2,path:true,block:['e4','f5'],escape:true});

  chapter('Мат в углу');
  shot(3.7,'А можно поставить мат, *съев своего коня*?',corner,null,{aim:'f6',royals:true});
  shot(3.8,'Король в углу. У него есть *три соседние клетки*.',corner,null,{aim:'h8',steps:['g8','g7','h7'],royals:true});
  shot(3.3,'Займём место коня, *прямо у короля*!',corner,'f6g7',{at:1.42,path:true,check:['g7','h8']});
  shot(4.1,'Светогор держит обе клетки для отступления. *Мат*!',mate.after,null,{mate:'svetogor'});
  shot(3.75,'Теперь твой ход! *Попробуй сыграть за Светогора*.',open,null,{aim:'d4',intro:true,end:true});

  return finish([
    {name:'Шаг по диагонали',goal:'Забери чёрного коня одним шагом по диагонали.',
      fen:knight,chapter:0,answer:'d4e5',tip:'Нажми на коня справа вверху от Светогора.',
      action:'Шаг по диагонали!',success:'Конь твой! Светогор ходит и бьёт на соседних клетках, как король.'},
    {name:'Вместо пешки',goal:'Съешь свою пешку и встань на её место.',
      fen:pawn,chapter:1,answer:'d4d5',tip:'Нажми на белую пешку прямо над Светогором.',
      action:'Съедаем пешку!',success:'Пешка исчезла. Теперь на её клетке стоит Светогор.'},
    {name:'Какую пешку съесть?',goal:'Съешь свою пешку, не попадая под удар ладьи.',
      fen:choice,chapter:2,answer:'d4c5',tip:'Нажми на левую пешку. До неё ладья не достанет.',
      action:'Занимаем место левой пешки!',success:'Здесь безопасно. Ладья бьёт только по правой пешке.'},
    {name:'Уйди от шаха',goal:'Ладья даёт шах. Шагни на любую безопасную клетку.',
      fen:check,chapter:3,answer:'d4e4',kind:'escape',check:['d8','d4'],tip:'Шагни на одну клетку влево или вправо. Можно и по диагонали.',
      action:'Уходим с линии ладьи!',success:'Светогор в безопасности. Ладья больше не даёт шах.'},
    {name:'Спасение за пешку',goal:'Уйди из-под шаха, съев свою пешку.',
      fen:rook,chapter:4,answer:'d4e5',check:['d6','d4'],reply,replyText:'Чёрный король шагнул вниз. Теперь твой ход.',
      tip:'Шагни на белую пешку справа вверху.',action:'Пешка съедена. Шаха нет!',
      next:{name:'Забери ладью',goal:'Теперь забери чёрную ладью.',
        fen:reply.after,chapter:4,answer:'e5d6',tip:'Ладья слева вверху. Её никто не защищает.',
        action:'Ладья наша!',success:'Светогор отдал пешку за ладью и спасся от шаха.'}},
    {name:'Вплотную к королю',goal:'Дай шах, съев своего коня.',
      fen:king,chapter:5,answer:'d4e4',royals:true,kind:'check',tip:'Займи место белого коня справа от Светогора.',
      action:'Шах вплотную!',success:'Светогор бьёт короля, а обычный король Светогора взять не может.'},
    {name:'Поставь мат',goal:'Поставь мат чёрному королю за один ход.',
      fen:corner,chapter:6,answer:'f6g7',royals:true,kind:'mate',tip:'Займи место коня по диагонали от чёрного короля.',
      action:'Съедаем коня! Мат!',success:'Королю некуда отступить. Светогор поставил мат без помощи других фигур!'}
  ],(item,m,answer)=>item.kind==='escape' || m.to===answer.to);
}

// Keep the same Amazon on an otherwise empty board throughout the film.
// Each landing becomes the starting position for the next demonstration.
function createAmazonIntro(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const start={board:Array(64).fill(null),turn:'w',castling:'',ep:null,halfmove:0,fullmove:1};
  start.board[rules.sqIndex('d4')]='wÆ';
  const go=(pos,uci)=>({...scene(pos,uci).after,turn:'w'});
  const right=go(start,'d4g4'),up=go(right,'g4d7'),jump=go(up,'d7e5');
  function range(pos,kind) {
    const from=pos.board.indexOf('wÆ');
    const cells=rules.legalMoves(pos).filter(m=>{
      const dx=Math.abs(m.to%8-from%8),dy=Math.abs((m.to>>3)-(from>>3));
      return !kind || (kind==='straight' ? !dx || !dy : kind==='diagonal' ? dx===dy : dx*dy===2);
    });
    return {origin:from,range:cells.map(m=>m.to)};
  }
  const ring=pos=>({softRing:true,blind:[-8,-7,1,9,8,7,-1,-9].map(d=>pos.board.indexOf('wÆ')+d)});
  chapter('Соседние клетки');
  shot(2.2,'Знакомься, это *Амазонка*.',start,null,{aim:'d4',intro:true});
  shot(4.5,'Она сочетает ходы *ферзя и коня*. Но есть одно важное отличие.',start,null,range(start));
  shot(2.5,'Посмотри на *восемь клеток* вокруг неё.',start,null,ring(start));
  shot(4.5,'На эти клетки Амазонка *не ходит*. И взять фигуру на них тоже не может.',start,null,{...ring(start),holdRange:true});
  chapter('По прямой');
  shot(4.4,'Зато по горизонтали и по вертикали она ходит *на две клетки и дальше*.',start,null,range(start,'straight'));
  shot(2.6,'Например, пройдём на *три клетки вправо*.',start,'d4g4',{at:1.23,speed:.77,path:true});
  chapter('По диагонали');
  shot(4.3,'По диагонали действует то же правило. Начинаем *со второй клетки*.',right,null,range(right,'diagonal'));
  shot(2.5,'Пройдём на три клетки *вверх и влево*.',right,'g4d7',{at:1.1,speed:.77,path:true});
  shot(3.1,'Для таких ходов *весь путь* должен быть свободен.',up,null,{steps:['f5','e6']});
  chapter('Прыжок коня');
  shot(3.3,'А вот сюда по прямой или по диагонали не попасть.',up,null,{amazonGoal:'e5'});
  shot(4.4,'Здесь поможет *прыжок коня*. Две клетки вниз и одна вправо.',up,'d7e5',{at:3.18,speed:.85,horse:true,cornerAt:1.78});
  shot(3.3,'Так Амазонка может *перепрыгивать* через другие фигуры.',jump,null,range(jump,'knight'));
  chapter('Все ходы');
  shot(4.4,'А чтобы взять фигуру соперника, нужно закончить ход *на её клетке*.',jump,null,range(jump));
  shot(5.5,'Вот *все ходы* Амазонки. Обрати внимание, соседние клетки по-прежнему недоступны.',jump,null,
    {...range(jump),holdRange:true,...ring(jump),blindAt:1.8});
  shot(1.4,'Теперь *попробуй сам*.',jump,null,{...range(jump),aim:'e5',holdRange:true,...ring(jump),end:true});
  return finish([]);
}

const amazonHints={
  near:'На восемь соседних клеток Амазонка не ходит и не бьёт.',
  blocked:'Путь закрыт. Перепрыгнуть через фигуру можно только ходом коня.',
  friend:'Здесь своя фигура. Встать на её место нельзя.',
  direction:'Ходи по прямой, по диагонали или прыгай буквой «Г».',
  danger:'Эта клетка под боем. Подойди вплотную к Амазонке.',
  fork:'Шах есть! Теперь найди прыжок, после которого под боем окажется ещё и ладья.'
};

function createAmazonScript(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const open='1k6/8/8/8/3Æ4/8/8/K7';
  const straight='1k6/8/8/8/3Æ2n1/8/8/K7';
  const diagonal='1k6/8/5r2/8/3Æ4/8/8/K7';
  const close='1k6/8/8/3p4/3Æ4/8/8/K7';
  const blocked='6k1/8/1n3r2/4P3/3Æ4/8/8/K7';
  const jump='1k6/8/3rb3/3P4/3Æ4/8/8/K7';
  const danger='1k6/8/3K4/8/3æ4/8/8/8';
  const escape=scene(danger,'d6d5');
  const trap='8/8/7k/8/3Æ4/8/2r5/K7';
  const fork=scene(trap,'d4f5');
  const reply=scene(fork.after,'h6g5',{at:.25,path:true,royals:true});
  const threats=['f5','h6','c2'];
  const blind=['d5','e5','e4','e3','d3','c3','c4','c5'];
  const reach=rules.legalMoves(rules.parseFEN(open)).filter(m=>m.from===rules.sqIndex('d4')).map(m=>m.to);

  chapter('По прямой');
  shot(3.3,'Знакомься, это *Амазонка*!',open,null,{aim:'d4',intro:true});
  shot(3.7,'Она ходит как *ферзь* и прыгает как *конь*.',open,null,{aim:'d4',targets:reach});
  shot(4.45,'Только первый шаг надо пропустить. Начинай *со второй клетки*.',open,null,{aim:'d4',targets:['f4','g4','h4']});
  shot(3.1,'Пройдём *вправо* и заберём коня.',straight,'d4g4',{at:1.05,path:true});
  shot(3.3,'По прямой можно пройти *до края доски*.',open,'d4h4',{at:1.4,path:true});

  chapter('По диагонали');
  shot(3.8,'По диагонали тоже ходим *на две клетки или дальше*.',open,null,{aim:'d4',targets:['f6','g7','h8','b6','a7','b2','f2','g1']});
  shot(2.6,'Видишь *чёрную ладью*?',diagonal,null,{pair:['d4','f6']});
  shot(4.05,'Между нами *одна пустая клетка*. Этого хватает!',diagonal,null,{aim:'e5'});
  shot(3,'Забираем ладью и встаём *на её место*.',diagonal,'d4f6',{at:.86,path:true});

  chapter('Слепая зона');
  shot(3.3,'А что с *восемью клетками вокруг* Амазонки?',open,null,{aim:'d4',blind});
  shot(3,'На соседнюю клетку *шагнуть нельзя*.',open,null,{bad:['d4','e5'],stop:'e5'});
  shot(3.3,'И пешку прямо перед собой *не взять*.',close,null,{bad:['d4','d5'],stop:'d5'});
  shot(3,'Как же на неё *напасть*?',close,null,{aim:'d5',targets:['d2']});
  shot(4.1,'Отойдём на *две клетки назад*. Теперь пешка под боем!',close,'d4d2',{at:1.1,path:true,attackLine:['d2','d5']});

  chapter('Преграда на пути');
  shot(3.8,'Снова ладья. Но теперь на пути *своя пешка*.',blocked,null,{pair:['e5','f6']});
  shot(3.6,'По прямой и по диагонали *перепрыгивать нельзя*.',blocked,null,{bad:['d4','f6'],stop:'e5'});
  shot(3.2,'А вот *слева* путь свободен.',blocked,null,{aim:'d4',diagonals:['b6']});
  shot(2.5,'Забираем *коня*!',blocked,'d4b6',{at:.65,path:true});

  chapter('Прыжок конём');
  shot(3.7,'Пешка закрывает ладью. А как достать *слона*?',jump,null,{pair:['d6','e6']});
  shot(3.75,'Вспомним про *ход коня*. Ему пешка не помеха!',jump,null,{aim:'d4',targets:['b3','b5','c6','e6','f5','f3','e2','c2']});
  shot(3.5,'Две клетки вверх и *одна вправо*.',jump,'d4e6',{at:1.68,horse:true,speed:.73});
  shot(3.35,'Слон наш! А пешка *осталась на месте*.',jump,'d4e6',{at:-2,aim:'d5'});

  chapter('Как уйти от шаха');
  shot(3.9,'Теперь Амазонка у чёрных. Нашему королю *шах*!',danger,null,{check:['d4','d6']});
  shot(3.3,'Отступим назад? Там она *тоже достанет*.',danger,null,{bad:['d6','d7'],stop:'d7',royals:true});
  shot(3.3,'А помнишь про её *слепую зону*?',danger,null,{aim:'d4',blind,royals:true});
  shot(3.4,'Подойдём *вплотную* к Амазонке.',danger,'d6d5',{at:1.1,path:true,block:['d4','d6'],escape:true});
  shot(3,'Мы рядом. *Шаха больше нет!*',escape.after,null,{safe:['d5']});

  chapter('Двойной удар');
  shot(3.7,'Попробуем напасть сразу на *короля и ладью*.',trap,null,{pair:['c2','h6'],royals:true});
  shot(3.3,'Прыгнем конём *вправо и вверх*.',trap,'d4f5',{at:1.2,horse:true,royals:true,fork:threats});
  shot(4.8,'Королю шах *ходом коня*. А ладья под боем *по диагонали*!',fork.after,null,{fork:threats,royals:true});
  shot(3.3,'Сначала чёрным нужно *спасти короля*.',fork.after,'h6g5',{at:1.15,path:true,royals:true});
  shot(3.1,'А мы забираем *ладью*!',reply.after,'f5c2',{at:1,path:true,royals:true});
  shot(3.6,'Теперь твой ход! *Попробуй сыграть за Амазонку*.',open,null,{aim:'d4',intro:true,end:true});

  return finish([
    {name:'Забери коня',goal:'Пройди по прямой вправо и забери чёрного коня.',
      fen:straight,answer:'d4g4',chapter:0,tip:'Нажми на коня справа от Амазонки.',
      action:'Три клетки вправо!',success:'Конь твой! По прямой Амазонка ходит на две клетки и дальше.'},
    {name:'Возьми ладью',goal:'Забери чёрную ладью по диагонали.',
      fen:diagonal,answer:'d4f6',chapter:1,tip:'Отсчитай две клетки вправо вверх по диагонали.',
      action:'Берём ладью!',success:'Амазонка прошла через пустую клетку и заняла место ладьи.'},
    {name:'Напади на пешку',goal:'Пешка слишком близко. Отойди на две клетки вниз, чтобы напасть на неё.',
      fen:close,answer:'d4d2',chapter:2,attackLine:['d2','d5'],tip:'Нажми на вторую клетку под Амазонкой.',
      action:'Отходим назад!',success:'Теперь пешка под боем. Между ней и Амазонкой две свободные клетки.'},
    {name:'Выбери цель',goal:'Кого можно взять по диагонали? Забери фигуру, до которой путь свободен.',
      fen:blocked,answer:'d4b6',chapter:3,tip:'Пешка закрывает ладью. Посмотри на коня слева вверху.',
      action:'Забираем коня!',success:'На этой диагонали Амазонке никто не мешал.'},
    {name:'Перепрыгни пешку',goal:'Прыгни ходом коня через свою пешку и забери слона.',
      fen:jump,answer:'d4e6',chapter:4,horse:true,tip:'Две клетки вверх и одна вправо. Нажми на слона.',
      action:'Прыжок буквой «Г»!',success:'Слон взят. Ходом коня можно прыгать через свои и чужие фигуры.'},
    {name:'Спаси короля',goal:'Чёрная Амазонка дала шах. Подойди белым королём вплотную к ней.',
      fen:danger,answer:'d6d5',chapter:5,royals:true,kind:'escape',tip:'Выбери любую из трёх клеток прямо над Амазонкой.',
      action:'Прячемся в слепой зоне!',success:'Король в безопасности. Амазонка не бьёт соседние клетки.'},
    {name:'Поставь вилку',goal:'Прыгни конём так, чтобы дать шах и напасть на ладью по диагонали.',
      fen:trap,answer:'d4f5',chapter:6,horse:true,royals:true,fork:threats,tip:'Прыгни на две клетки вправо и одну вверх.',
      action:'Шах! И ладья под боем.',reply,replyText:'Король ушёл от шаха. Снова твой ход.',
      next:{name:'Забери ладью',goal:'Заверши двойной удар. Забери чёрную ладью.',
        fen:reply.after,answer:'f5c2',chapter:6,royals:true,tip:'Иди по диагонали влево вниз до ладьи.',
        action:'Ладья наша!',success:'Сначала прыжок конём, потом взятие по диагонали. Отличная вилка!'}}
  ],(item,m,answer)=>item.kind==='escape' ? rules.rowOf(m.to)===rules.rowOf(answer.to) : m.to===answer.to);
}

const sawHints={
  direction:'Прыгай по прямой или по диагонали.',
  near:'Слишком близко! Пила прыгает через соседнюю клетку.',
  armor:'Броня держит удар по диагонали. Бей по прямой.',
  range:'Слишком далеко! Пила ходит ровно на две клетки.',
  ally:'Свою фигуру можно перепрыгнуть, но занять её место нельзя.',
  missed:'Пешку забрать можно, но нам нужен шах. Бери коня!'
};
function createSawScript(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const open='1k6/8/8/8/3П4/8/8/1K6',step='1k6/8/8/8/3П1p2/8/8/1K6';
  const knight='k7/8/5n2/8/3П4/8/8/1K6',launch='7k/8/8/8/8/8/1P6/1П2K3';
  const fork='7k/8/8/8/3Пpr2/8/8/1K6',armor='7k/8/1р6/8/1р1П4/8/8/1K6';
  const back='k7/8/8/8/1K6/5П2/4p3/3r4',check='8/8/5П2/8/8/2p5/1k6/7K';
  const combo='8/8/1p3k2/8/1ПPn1r2/8/8/1K6';
  const cut=scene(combo,'b4d4');
  const reply=scene(cut.after,'f6e7',{at:.4,path:true,block:['d4','f6'],escape:true,royals:true});

  chapter('Две клетки');
  shot(3,'Знакомься, это *Пила*!',open,null,{aim:'d4',intro:true});
  shot(5,'Пила прыгает *ровно на две клетки* в любую сторону.',open,null,{aim:'d4',targets:['d6','f6','f4','f2','d2','b2','b4','b6']});
  shot(3.95,'Две клетки *вправо*, и пешка наша!',step,'d4f4',{at:1.1,path:true});
  chapter('По диагонали');
  shot(3,'На *одну клетку* прыгнуть нельзя.',open,null,{bad:['d4','e5'],stop:'e5',at:.7});
  shot(3,'И на *три клетки* тоже нельзя.',open,null,{bad:['d4','d7'],stop:'d7',at:.7});
  shot(3.8,'А вот *две по диагонали*. Забираем коня!',knight,'d4f6',{at:1.25,path:true});
  chapter('Через свою пешку');
  shot(3.5,'Своя пешка мешает выйти вперёд?',launch,null,{aim:'b1',pair:['b2','b3']});
  shot(4,'*Перепрыгни* её! Пешка останется на месте.',launch,'b1b3',{at:.55,path:true});
  chapter('Через чужую пешку');
  shot(4.25,'Рядом *пешка*. За ней стоит *ладья*.',fork,null,{aim:'d4',targets:['f4']});
  shot(3.6,'Пешка *слишком близко*. Её взять нельзя.',fork,null,{bad:['d4','e4'],stop:'e4',at:.6});
  shot(4.6,'Прыгаем через пешку и берём *только ладью*.',fork,'d4f4',{at:.95,path:true});
  chapter('Против брони');
  shot(4.65,'Пешка-рыцарь защищена *от удара по диагонали*.',armor,null,{bad:['d4','b6'],stop:'b6',at:.85});
  shot(3.35,'А вот эту берём *по прямой*. Броня не спасёт!',armor,'d4b4',{at:.8,path:true});
  chapter('Прыжок назад');
  shot(3.3,'За спиной у Пилы притаилась *ладья*.',back,null,{aim:'f3',targets:['d1']});
  shot(3.4,'Прыгаем *назад по диагонали* и берём ладью!',back,'f3d1',{at:.6,path:true});
  chapter('Шах через пешку');
  shot(4.55,'У короля есть прикрытие. А что, если встать *рядом с пешкой*?',check,null,{royals:true,aim:'f6',targets:['d4']});
  shot(4.95,'*Шах*! Пила перепрыгнет пешку. От такого шаха не закрыться.',check,'f6d4',{at:.25,path:true,royals:true,check:['d4','b2']});
  chapter('Вилка');
  shot(5.2,'Прыгаем через свою пешку, *берём коня с шахом* и нападаем на ладью.',combo,'b4d4',{at:.65,path:true,royals:true,check:['d4','f6']});
  shot(3,'Король *уходит* из-под удара.',cut.after,'f6e7',{at:.4,path:true,block:['d4','f6'],escape:true,royals:true});
  shot(3.3,'Теперь прыжок вправо, и *ладья наша*!',reply.after,'d4f4',{at:.8,path:true,royals:true});
  shot(3.45,'Теперь твой ход! *Попробуй сыграть за Пилу*.',open,null,{aim:'d4',intro:true,end:true});

  return finish([
    {name:'Две клетки',chapter:0,fen:step,answer:'d4f4',
      goal:'Забери пешку справа от Пилы.',tip:'Нажми на пешку в двух клетках справа.',
      action:'Две клетки вправо!',success:'Пила заняла место пешки.'},
    {name:'По диагонали',chapter:1,fen:knight,answer:'d4f6',
      goal:'Забери коня за один ход.',tip:'Прыгни на две клетки по диагонали вверх и вправо.',
      action:'По диагонали!',success:'Конь наш! По диагонали тоже ровно две клетки.'},
    {name:'Выход из-за пешки',chapter:2,fen:launch,answer:'b1b3',
      goal:'Выведи Пилу вперёд через свою пешку.',tip:'Нажми на клетку сразу за белой пешкой.',
      action:'Прыжок через свою пешку!',success:'Пила вышла вперёд, а пешка на месте.'},
    {name:'Через чужую пешку',chapter:3,fen:fork,answer:'d4f4',
      goal:'Забери ладью, оставив пешку на доске.',tip:'Перепрыгни чёрную пешку. Нажми сразу на ладью.',
      action:'Прыгаем через пешку!',success:'Ладья наша! Пешка осталась на месте.'},
    {name:'Удар по прямой',chapter:4,fen:armor,answer:'d4b4',
      goal:'Какую пешку-рыцаря можно забрать?',tip:'Бей по прямой на две клетки влево.',
      action:'Удар влево!',success:'От удара по прямой броня не защищает.'},
    {name:'Прыжок назад',chapter:5,fen:back,answer:'f3d1',
      goal:'Достань ладью позади Пилы.',tip:'Прыгни через пешку вниз и влево по диагонали.',
      action:'Прыжок назад!',success:'Пила бьёт назад так же, как вперёд.'},
    {name:'Шах через пешку',chapter:6,fen:check,answer:'f6d4',kind:'check',royals:true,
      goal:'Поставь шах через чёрную пешку.',tip:'Прыгни на две клетки вниз и влево. Король окажется на той же диагонали.',
      action:'Шах через пешку!',success:'Пешка не прикроет короля от прыжка.'},
    {name:'Вилка',chapter:7,fen:combo,answer:'b4d4',kind:'both',royals:true,
      goal:'Забери коня с шахом и напади на ладью.',tip:'Перепрыгни свою пешку и встань на место коня.',
      action:'Конь наш! Шах!',reply,replyText:'Король ушёл. Что теперь под ударом?',
      next:{name:'Забери ладью',chapter:7,fen:reply.after,answer:'d4f4',royals:true,
        goal:'Заверши вилку. Забери ладью.',tip:'Ладья на две клетки правее Пилы.',
        action:'Берём ладью!',success:'За два хода ты забрал коня и ладью!'}}
  ],(item,m,answer)=>m.to===answer.to);
}

// One continuous demonstration. Only the target enters the empty board.
function createTorpedoIntro(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const start={board:Array(64).fill(null),turn:'w',castling:'',ep:null,halfmove:0,fullmove:1};
  start.board[rules.sqIndex('d2')]='wT';
  const trap={...start,board:start.board.slice()};
  const queen=rules.sqIndex('e6');
  trap.board[queen]='bQ';
  const stunned=scene(trap,'d2d5').after;
  // The opponent moves elsewhere. The queen still cannot defend for one ply.
  const take={...stunned,turn:'w',stun:{[queen]:stunned.stun[queen]-1}};
  const last={...scene(take,'d5e6').after,turn:'w'};
  const promoted=scene(last,'e6e8q').after;
  const steps=pos=>[...new Set(rules.legalMoves(pos).filter(m=>!m.captured).map(m=>m.to))];
  const first=steps(start),later=steps(last);
  chapter('Первый ход');
  shot(2.5,'Знакомься, это *пешка-торпеда*.',start,null,{aim:'d2',intro:true});
  shot(2.2,'В первый ход у неё есть выбор.',start,null,{advance:first});
  shot(3.8,'Можно пройти вперёд на *одну, две или даже три клетки*.',start,null,{advance:first,countAt:[1.34,1.94,2.82]});
  shot(3.9,'Путь должен быть свободен. *Перепрыгивать через фигуры нельзя*.',start,null,{steps:first});

  chapter('Оглушение');
  shot(3.7,'А теперь посмотри на *чёрного ферзя*. Как его поймать?',trap,null,{aim:'e6'});
  shot(3.1,'Пройдём на *три клетки* и остановимся рядом с ним.',trap,'d2d5',{at:1.24,speed:.83,path:true});
  shot(4.2,'Видишь звёздочки над ферзём? Он *оглушён и пропускает ход*.',stunned,null,{area:'d5'});
  shot(5.1,'Первым ходом по прямой торпеда оглушает врагов *на всех восьми соседних клетках*.',stunned,null,{area:'d5',stunWave:2.35});
  shot(2.6,'Даже если пройти всего *одну клетку*.',stunned,null,{area:'d5'});
  shot(4.2,'Сопернику придётся сходить другой фигурой. А что сделаем мы?',stunned,null,{aim:'e6'});

  chapter('Взятие');
  shot(4.6,'Прямо торпеда только ходит. А бьёт на *одну клетку по диагонали вперёд*.',take,null,
    {advance:steps(take),captureAt:1.92,capture:['d5','e6']});
  shot(1.5,'Забираем *ферзя*!',take,'d5e6',{at:.36,path:true});
  shot(4.7,'Запомни, если первым ходом взять фигуру, *оглушение не сработает*.',last,null,{aim:'e6'});

  chapter('После первого хода');
  shot(6,'После первого хода торпеда идёт вперёд *на одну или две клетки*. Оглушать она больше не может.',last,null,
    {advance:later,countAt:[2.52,3.36]});
  chapter('Превращение');
  shot(4.9,'На последней линии торпеда превращается в другую фигуру. Выберем *ферзя*!',last,'e6e8q',{at:2.84,speed:.81,path:true});
  shot(1.4,'Теперь *попробуй сам*.',promoted,null,{aim:'e8',end:true});
  return finish([]);
}

function createTorpedoScript(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const start='7k/8/8/8/8/8/3T4/K7';
  const blocked='7k/8/8/8/3p4/8/3T4/K7';
  const group='7k/8/4n3/2p5/4B3/8/3T4/K7';
  const stunned=scene(group,'d2d5').after;
  const enemy='7k/8/8/2pp4/3L4/8/8/K7';
  const later='7k/8/4n3/8/3L4/8/8/K7';
  const noStun=scene(later,'d4d6').after;
  const queen='7k/8/4q3/8/8/8/3T4/K7';
  const reply=scene(scene(queen,'d2d5').after,'h8g8',{at:.74,path:true,royals:true});
  const last='8/7k/3L4/8/8/8/8/K7';
  const mate='7k/5K2/8/5BL1/8/8/8/8';
  const won=scene(mate,'g5g7').after;
  chapter('Первый ход');
  shot(2.95,'Знакомься, это *пешка-торпеда*.',start,null,{aim:'d2',intro:true});
  shot(4.75,'В первый ход она может пройти *одну, две или три* клетки вперёд.',start,null,{from:'d2',targets:['d3','d4','d5']});
  shot(2.5,'Давай сразу *на три*!',start,'d2d5',{at:.68,path:true});
  shot(4.2,'А если впереди стоит фигура, *перепрыгнуть* её нельзя.',blocked,null,{bad:['d2','d5'],stop:'d4'});
  chapter('Оглушение');
  shot(3.85,'Первым ходом пойдём *прямо на три клетки*.',group,'d2d5',{at:1.58,path:true});
  shot(4.35,'Она оглушает вражеские фигуры вокруг себя *на один ход*.',stunned,null,{area:'d5'});
  shot(3.6,'А на собственные фигуры оглушение *не действует*.',stunned,null,{aim:'e4'});
  chapter('Как забирать фигуры');
  shot(3.6,'Взять фигуру *прямо перед собой* торпеда не может.',enemy,null,{bad:['d4','d5'],stop:'d5'});
  shot(5,'Как и обычная пешка, она бьёт *на одну клетку по диагонали вперёд*.',enemy,null,{from:'d4',targets:['c5'],aim:'c5'});
  shot(4.65,'Заберём пешку слева. Торпеда встаёт *на её место*.',enemy,'d4c5',{at:.76,path:true});
  chapter('После первого хода');
  shot(4.8,'После первого хода торпеда ходит вперёд на *одну или две клетки*.',later,null,{from:'d4',targets:['d5','d6']});
  shot(2.55,'На три клетки *уже нельзя*.',later,null,{bad:['d4','d7'],stop:'d7'});
  shot(2.65,'Подойдём к коню. *Видишь?*',later,'d4d6',{at:.56,path:true});
  shot(4.8,'Торпеда оглушает, только если *первым ходом идёт прямо*.',noStun,null,{aim:'e6'});
  chapter('Как забрать ферзя');
  shot(3.45,'Оглушим чёрного ферзя *первым ходом*.',queen,'d2d5',{at:1.23,path:true,aim:'e6',royals:true});
  shot(4.15,'Ферзь не может ходить. Соперник ходит *королём*.',reply.pos,'h8g8',{at:2.42,path:true,royals:true});
  shot(3.3,'А теперь забираем оглушённого *ферзя*.',reply.after,'d5e6',{at:1.52,path:true,royals:true});
  chapter('Превращение');
  shot(4.5,'До края доски осталось *две клетки*. Хватит одного хода!',last,null,{from:'d6',targets:['d8']});
  shot(4.95,'Во что превратим торпеду? В *ферзя, ладью, слона или коня*?',last,null,{choices:true,aim:'d8'});
  shot(2.7,'Выберем *ферзя*!',last,'d6d8q',{at:.46,path:true});
  chapter('Мат в один ход');
  shot(3,'А теперь поставим мат *за один ход*.',mate,null,{aim:'g5',royals:true});
  shot(4.1,'Двигаем торпеду *на две клетки вперёд*. Шах!',mate,'g5g7',{at:1.84,path:true,mate:'check'});
  shot(5.2,'Наш король защищает торпеду и закрывает клетку *слева от короля*.',won,null,{mate:'king'});
  shot(3.45,'А вторую клетку под ударом держит *слон*.',won,null,{mate:'bishop'});
  shot(3.45,'Чёрному королю некуда идти. *Мат!*',won,null,{mate:'all'});
  shot(3.5,'Теперь попробуй поиграть за *пешку-торпеду*.',start,null,{aim:'d2',end:true,intro:true});

  return finish([
    {name:'Пройди три клетки',goal:'Сделай первый ход пешкой-торпедой. Пройди на три клетки вперёд.',
      fen:start,answer:'d2d5',chapter:0,
      tip:'Нажми на третью клетку над торпедой.',success:'Только в первый ход торпеда может пройти три клетки.'},
    {name:'Остановись перед пешкой',goal:'Подойди к чёрной пешке вплотную. Перепрыгивать через неё нельзя.',
      fen:blocked,answer:'d2d3',chapter:0,
      tip:'Нажми на клетку между торпедой и пешкой.',success:'Даже ход на одну клетку оглушил пешку!'},
    {name:'Оглуши коня и пешку',goal:'Поставь торпеду так, чтобы конь и пешка соперника оказались рядом с ней.',
      fen:group,answer:'d2d5',chapter:1,
      tip:'Остановись справа от чёрной пешки.',success:'Конь и пешка пропустят ход. Белый слон может ходить.'},
    {name:'Забери пешку по диагонали',goal:'Какую из двух чёрных пешек может забрать торпеда?',
      fen:enemy,answer:'d4c5',chapter:2,
      tip:'Нажми на пешку слева по диагонали от торпеды.',success:'Верно! Торпеда забрала пешку слева и встала на её место.'},
    {name:'Пройди две клетки',goal:'Торпеда уже ходила. Подойди к чёрному коню за один ход.',
      fen:later,answer:'d4d6',chapter:3,
      tip:'Нажми на клетку слева от коня.',success:'Торпеда прошла две клетки. Оглушение второй раз не сработало.'},
    {name:'Оглуши ферзя',goal:'Первым ходом поставь торпеду рядом с чёрным ферзём.',
      fen:queen,answer:'d2d5',chapter:4,reply,royals:true,replyText:'Ферзь оглушён. Соперник ходит *королём*.',
      tip:'Пройди три клетки вперёд. Ферзь окажется справа по диагонали.',
      next:{name:'Забери оглушённого ферзя',goal:'Соперник сходил королём. Теперь забери ферзя торпедой.',
        fen:reply.after,answer:'d5e6',chapter:4,royals:true,
        tip:'Нажми на ферзя справа по диагонали от торпеды.',success:'Ферзь пропустил ход, и ты успел его забрать.'}},
    {name:'Преврати торпеду',goal:'Дойди до края доски и выбери, в какую фигуру превратить торпеду.',
      fen:last,answer:'d6d8q',chapter:5,
      tip:'Нажми на верхнюю клетку над торпедой, затем выбери фигуру.',success:'Вместо торпеды у тебя теперь новая фигура!'},
    {name:'Поставь мат в один ход',goal:'Поставь мат чёрному королю пешкой-торпедой.',
      fen:mate,answer:'g5g7',chapter:6,kind:'mate',royals:true,
      tip:'Пройди на две клетки вперёд. Белый король защитит торпеду.',success:'Мат! Король не может ни уйти, ни забрать торпеду.'}
  ],(item,m,answer)=>m.to===answer.to);
}

function createPedestrianScript(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const open='7k/8/8/8/3I4/8/8/K7';
  const take='7k/8/8/4p3/3I1n2/8/8/K7';
  const retreat='7k/8/8/4I3/5n2/8/8/K7';
  const start='7k/8/8/8/8/8/3I4/K7';
  const blocked='7k/8/8/8/8/2P5/3I4/K7';
  const distant='7k/8/8/8/5n2/8/3I4/K7';
  const away='7k/8/8/8/8/4I3/8/K7';
  const home='7k/8/8/8/8/8/3I~4/K7';
  const last='8/3I3k/8/8/8/8/8/K7';
  const fork='8/8/3I4/8/3r1k2/8/8/K7';
  const checked=scene(fork,'d6e5').after;
  const reply=scene(checked,'f4g4',{at:.65,path:true,royals:true});
  chapter('Как ходит Пешеход');
  shot(2.4,'Знакомься, это *Пешеход*.',open,null,{aim:'d4',intro:true});
  shot(4.3,'Обычная пешка ходит прямо. А Пешеход *так не может*.',open,null,{bad:['d4','d5'],stop:'d5',at:1.5});
  shot(3.4,'Он ходит на одну клетку *по диагонали*.',open,null,{aim:'d4',diagonals:['c5','e5','c3','e3']});
  shot(3.2,'Можно пойти вперёд, а можно и *назад*.',open,null,{aim:'d4',diagonals:['c5','e5','c3','e3'],directions:true});
  chapter('Взятие вперёд и назад');
  shot(2.7,'А как Пешеход забирает фигуры?',take,null,{aim:'d4'});
  shot(3.85,'Тоже по диагонали. Заберём *пешку впереди*.',take,'d4e5',{path:true,at:1.78});
  shot(3.5,'А теперь отступим и заберём *коня позади*.',retreat,'e5f4',{path:true,at:1.12});
  chapter('Двойной шаг');
  shot(3.3,'Посмотри, что можно сделать *первым ходом*.',start,null,{aim:'d2',diagonals:['b4','f4']});
  shot(3.8,'Пройдём сразу *две клетки* по диагонали вперёд.',start,'d2f4',{path:true,at:1.58,steps:['e3','f4']});
  shot(3,'Обе клетки должны быть *свободны*.',start,null,{aim:'d2',steps:['e3','f4']});
  shot(3.2,'Через свою пешку *перепрыгнуть нельзя*.',blocked,null,{bad:['d2','b4'],stop:'c3'});
  shot(3.65,'И забрать фигуру за две клетки *тоже нельзя*.',distant,null,{bad:['d2','f4'],stop:'f4'});
  chapter('Возвращение на старт');
  shot(2.1,'А если сделать *один шаг*…',start,'d2e3',{path:true,at:.65});
  shot(2.4,'А потом *вернуться на старт*?',away,'e3d2',{path:true,at:.65});
  shot(4.15,'Это уже не первый ход. На две клетки *не получится*.',home,null,{bad:['d2','f4'],stop:'f4'});
  shot(2.6,'Остаётся шагнуть *на одну*.',home,'d2c3',{path:true,at:.85});
  chapter('Превращение');
  shot(2.95,'До края доски остался *один шаг*.',last,null,{aim:'d7',diagonals:['c8','e8']});
  shot(5.95,'Как и пешка, Пешеход может превратиться в *ферзя, ладью, слона или коня*.',last,null,{choices:true,aim:'d7'});
  shot(3.65,'Пойдём вправо по диагонали и выберем *ферзя*.',last,'d7e8q',{at:1.35,path:true});
  chapter('Шах и нападение на ладью');
  shot(3,'А теперь попробуем забрать *ладью*.',fork,null,{royals:true,aim:'d4'});
  shot(3.25,'Шагнём назад по диагонали. *Шах!*',fork,'d6e5',{at:1.14,path:true,royals:true,fork:true});
  shot(3.6,'Пешеход напал сразу на *короля и ладью*.',checked,null,{fork:true,royals:true});
  shot(3.35,'Король отступает. А что с ладьёй?',checked,'f4g4',{at:.56,path:true,aim:'d4',royals:true});
  shot(3.25,'Ещё один шаг назад, и *ладья наша*!',reply.after,'e5d4',{at:1.17,path:true,royals:true});
  shot(3.1,'Теперь попробуй поиграть за *Пешехода*.',open,null,{aim:'d4',intro:true,end:true});

  return finish([
    {name:'Шагни вперёд',goal:'Передвинь Пешехода на одну клетку вперёд по любой диагонали.',
      fen:open,answer:'d4e5',chapter:0,kind:'forward',
      tip:'Нажми на одну из двух точек выше Пешехода.',success:'Пешеход ходит по диагонали влево или вправо.'},
    {name:'Забери коня позади',goal:'Чёрный конь стоит ниже Пешехода. Забери его ходом назад.',
      fen:retreat,answer:'e5f4',chapter:1,
      tip:'Нажми на коня справа внизу.',success:'Пешеход может и ходить, и брать назад.'},
    {name:'Сделай двойной шаг',goal:'Это первый ход Пешехода. Пройди сразу две клетки вперёд по диагонали.',
      fen:start,answer:'d2f4',chapter:2,kind:'double',
      tip:'Выбери дальнюю точку слева или справа.',success:'Две клетки вперёд можно пройти только первым ходом.'},
    {name:'Обойди свою пешку',goal:'Пройди две клетки по свободной диагонали. Слева мешает белая пешка.',
      fen:blocked,answer:'d2f4',chapter:2,
      tip:'Нажми на дальнюю точку справа вверху.',success:'Обе клетки справа свободны. Через пешку прыгать нельзя.'},
    {name:'Вернись на старт',goal:'Отступи на одну клетку по диагонали влево. Затем снова иди вперёд.',
      fen:away,answer:'e3d2',chapter:3,reply:scene(scene(away,'e3d2').after,'h8g8',{at:.55,path:true}),
      replyText:'Пешеход вернулся на старт. Соперник ходит королём.',
      tip:'Нажми на точку слева внизу.',
      next:{name:'Шагни со старта ещё раз',goal:'Пешеход уже ходил. На сколько клеток теперь можно пойти вперёд?',
        fen:'6k1/8/8/8/8/8/3I~4/K7',answer:'d2e3',chapter:3,kind:'forward',
        tip:'Шагни на одну клетку вверх по любой диагонали.',success:'Даже после возвращения двойной шаг недоступен.'}},
    {name:'Преврати Пешехода',goal:'Дойди до верхнего края доски по диагонали. Выбери новую фигуру.',
      fen:last,answer:'d7e8q',chapter:4,kind:'promote',
      tip:'Нажми на любую точку в верхнем ряду.',success:'На последнем ряду Пешеход превращается, как обычная пешка.'},
    {name:'Напади на короля и ладью',goal:'Отступи по диагонали так, чтобы дать шах и напасть на ладью.',
      fen:fork,answer:'d6e5',chapter:5,reply,royals:true,kind:'fork',
      replyText:'Шах! Чёрный король отступает.',
      tip:'Встань над пустой клеткой между чёрным королём и ладьёй.',
      next:{name:'Забери ладью',goal:'Король ушёл. Забери чёрную ладью ходом назад.',
        fen:reply.after,answer:'e5d4',chapter:5,royals:true,
        tip:'Нажми на ладью слева внизу.',success:'Сначала ты дал шах, а затем забрал ладью!'}}
  ],(item,m,answer)=>{
    if(item.kind==='forward') return m.from-m.to===7 || m.from-m.to===9;
    if(item.kind==='double') return m.from-m.to>9;
    if(item.kind==='promote') return !!m.promo;
    return m.to===answer.to;
  });
}

// Two mobile demonstrations. The first isolates the copying rule, then
// the second asks the player to compare two captures in the same position.
function createJokerIntro(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const show=(seconds,caption,pos,move,options)=>
    shot(seconds,caption,pos,move,{study:true,...options});
  const solo='k7/8/8/8/3J4/8/8/K7';
  const target='k7/8/8/8/3J2p1/8/8/K7';
  const rook='k7/8/6n1/4p3/3J2p1/8/3R4/K7';
  const knight=scene(rook,'d4g4').after;
  const pawn=scene(knight,'g6e7').after;

  chapter('Как Джокер копирует ходы');
  show(2,'Знакомься, это *Джокер*.',solo,null,{intro:true,aim:'d4',noField:true});
  show(4.5,'Он всегда может шагнуть как король, на *одну клетку* в любую сторону.',solo,null,{reach:true,noField:true});
  show(3.6,'А как же тогда забрать пешку *в трёх клетках* от него?',target,null,{reach:true,noField:true,askTarget:'g4'});
  show(2.6,'Секрет в этом квадрате *пять на пять*.',target,null,{grow:true,fieldAt:.42});
  show(4.2,'Джокер копирует ходы фигур *в этом квадрате*. Даже чужих!',rook);
  show(2.6,'Смотри, в квадрат попала *наша ладья*.',rook,null,{copyLine:true});
  show(2.6,'Теперь Джокер тоже ходит *по прямой*.',rook,null,{reach:true});
  show(2.05,'Вот и заберём *пешку*!',rook,'d4g4',{path:true,at:.52,speed:.68});

  chapter('Что меняется после хода');
  show(2.8,'А вернуться тем же путём получится?',knight,null,{askTarget:'d4'});
  show(4,'Нет. Квадрат сдвинулся, и ладья осталась *за его границей*.',knight,null,{denied:'d4',outside:['d2']});
  show(4.3,'Зато внутри *чёрный конь*! Теперь Джокер прыгает буквой «Г».',knight,null,
    {copyLine:true,reach:true,copyAt:1.65,jumpTo:'e5',jumpAt:2.45});
  show(2,'А если конь уйдёт?',knight,'g6e7',{horse:true,at:.62,speed:.78});
  show(4.25,'Пешку Джокер *не копирует*, так что у него снова только один шаг.',pawn,null,
    {outside:['e5'],reach:true,stepAt:1.7});

  const choice='8/1q6/r7/2p5/4J1N1/6B1/1k6/6K1';
  const check=scene(choice,'e4b7').after;
  const retreat=scene(check,'b2a1').after;
  const end=scene(retreat,'b7a6').after;
  const threat=['b7','b2'];
  chapter('Конь или слон?');
  show(4.65,'А здесь в квадрате и *слон*, и *конь*. Чей ход получит Джокер?',choice,null,{grow:true});
  show(3.1,'Оба! Можно взять пешку *ходом коня*.',choice,null,{jumpTo:'c5',jumpAt:.88});
  show(1.85,'А можно пойти *как слон*.',choice,null,{askTarget:'b7'});
  show(2.35,'По диагонали забираем *ферзя*!',choice,'e4b7',{path:true,at:.85,speed:.71,royals:true,threat});
  show(2.05,'А откуда взялся *шах*?',check,null,{royals:true,threat});
  show(4.6,'В квадрат попала *чёрная ладья*, и Джокер тут же скопировал её ход.',check,null,
    {copyLine:true,royals:true,threat});
  show(1.7,'Король отступает.',check,'b2a1',{royals:true,path:true,at:.42,speed:.88});
  show(3.35,'А до ладьи всего *один шаг*. Забираем и её!',retreat,'b7a6',{path:true,at:1.83,speed:.75});
  show(4.05,'Теперь твоя очередь. Смотри, кто попадёт в квадрат *после хода*!',end,null,{aim:'a6',end:true});
  return finish([]);
}

// The purple square is evaluated from the current position, including after
// the opponent moves. Examples use the same moves as a real game.
function createJokerScript(rules) {
  const {scene,chapter,shot,skip,finish}=lessonScript(rules);
  const alone='7k/8/8/8/3J4/8/8/K7';
  const step='7k/8/8/4p3/3J4/8/8/K7';
  const far='7k/8/8/8/3J2p1/8/8/KR6';
  const corner='7k/8/8/8/3J2p1/8/1R6/K7';
  const blocked='7k/8/8/8/3J1Pp1/8/1R6/K7';
  const screen='7k/8/8/8/1RPJ2p1/8/8/K7';
  const edge='7k/8/8/8/2JR4/8/8/K7';
  const ride='7k/8/5n2/4P3/4p3/1R1J4/8/K7';
  const arrived=scene(ride,'d3d6').after;
  const escaped=scene(arrived,'f6h5').after;
  const wait=scene(arrived,'h8g8',{path:true,at:.42});
  const pair='k7/6p1/8/5p2/1N1J4/8/1B6/K7';
  const queen='k7/8/5q2/8/3J4/8/8/K7';
  const pawns='7k/8/8/8/3J1I2/2P5/3T4/K7';
  const chain='7k/8/8/8/RJ1J4/8/8/K7';
  const kings='8/8/5d2/8/3J4/8/1S6/8';
  const pass='7k/8/8/8/3J1p2/1O6/8/K7';
  const meal='7k/8/8/8/1n1J4/1M6/8/K7';
  const full=scene(meal,'b3b4').after;
  const trap='3k4/8/3J1N1r/6B1/5N2/8/8/K7 b - - 0 1';
  const combo='8/6q1/7r/8/3J4/1B6/6k1/1K6';
  const check=scene(combo,'d4g7').after;
  const reply=scene(check,'g2h1',{at:.54,path:true,royals:true});
  const threat=['g7','g2'];

  chapter('Свой ход Джокера');
  shot(2.4,'Знакомься, это *Джокер*!',alone,null,{aim:'d4',intro:true,noField:true});
  shot(4.95,'Даже в одиночку он ходит как король. *На одну клетку в любую сторону*.',alone,null,{reach:true,noField:true});
  shot(3.55,'По диагонали тоже можно. *Заберём пешку!*',step,'d4e5',{path:true,at:1.7,noField:true});
  shot(3.9,'А на две клетки? Пока *не получится*.',alone,null,{bad:['d4','d6'],stop:'d6',at:1,noField:true});
  shot(4.7,'Джокер сам *не король*. Его можно потерять и продолжить игру.','7k/8/8/4p3/3J4/8/8/K7 b - - 0 1','e5d4',{at:2,path:true,royals:true,noField:true});

  chapter('Квадрат пять на пять');
  shot(5.4,'Вокруг Джокера есть *фиолетовый квадрат*. По две клетки в каждую сторону.',alone,null,{grow:true});
  shot(3.8,'Посмотри на ладью. Она *за границей* квадрата.',far,null,{outside:['b1'],reach:true});
  shot(4.25,'Подвинем её на клетку выше. *Угол тоже считается!*',corner,null,{shift:['b1','b2']});
  shot(4.7,'Джокер скопировал *ход ладьи*. Сама ладья ходит как раньше.',corner,null,{reach:true});
  shot(4.25,'Пешка за квадратом. Можно её взять? *Конечно!*',corner,'d4g4',{path:true,at:2.35});
  shot(5.65,'А теперь на пути своя пешка. Как и ладья, Джокер *не перепрыгнет* через неё.',blocked,null,{bad:['d4','g4'],stop:'f4',at:1.8});

  shot(5.7,'А если своя пешка стоит *между Джокером и ладьёй*? Он всё равно видит ладью!',screen,null,{aim:'c4',reach:true});
  shot(3.85,'Справа путь свободен. *Заберём пешку!*',screen,'d4g4',{at:1.38,path:true});
  shot(3.65,'Теперь пойдём как ладья *до самого края*.',edge,'c4a4',{at:1.4,path:true});
  shot(5.55,'У края квадрат обрезается. До ладьи три клетки. *Она уже слишком далеко*.',scene(edge,'c4a4').after,null,{outside:['d4'],reach:true});

  chapter('Квадрат движется');
  shot(4.2,'Слева наша ладья. Поднимемся *на три клетки* вверх.',ride,'d3d6',{path:true,at:1.95});
  shot(3.6,'Квадрат переехал. Ладья *осталась снаружи*.',arrived,null,{outside:['b3']});
  shot(3.85,'Вернуться тем же путём уже *нельзя*.',arrived,null,{bad:['d6','d3'],stop:'d3',at:.8});
  shot(4.85,'Зато рядом *чёрный конь*! Джокер копирует и фигуры соперника.',arrived,null,{reach:true});
  shot(3.55,'Если конь уйдёт, *прыжки пропадут*.',arrived,'f6h5',{at:.83,path:true});
  shot(3.15,'Остался только шаг *на одну клетку*.',escaped,null,{reach:true});
  shot(3.5,'А если вместо коня соперник двинет *короля*?',arrived,'h8g8',{at:1.76,path:true,royals:true});
  shot(4.5,'Конь на месте! Прыгнем через свою пешку и *заберём чёрную*.',wait.after,'d6e4',{path:true,at:2.1});

  chapter('Две фигуры сразу');
  shot(4.6,'В квадрате *слон и конь*. Кого выберет Джокер? Обоих!',pair,null,{reach:true});
  shot(3.3,'Можно забрать эту пешку *прыжком коня*.',pair,'d4f5',{path:true,at:1.35});
  shot(3.65,'Или взять другую, *по диагонали*, как слон.',pair,'d4g7',{path:true,at:1.55});
  shot(4.55,'А прыгнуть и тут же пойти как слон? Нет. *Один ход за раз*.',pair,null,{bad:['d4','g6'],stop:'g6',at:1.6});
  shot(5,'Рядом чужой ферзь. Теперь можно ходить *по прямой и по диагонали*.',queen,null,{reach:true});
  shot(3.45,'А можно забрать и *самого ферзя*!',queen,'d4f6',{at:1.45,path:true});
  shot(3.65,'Ферзя больше нет. *Его ходы тоже исчезли*.',scene(queen,'d4f6').after,null,{reach:true});

  chapter('Кого нельзя копировать');
  shot(4.75,'Пешка, Пешеход и пешка-торпеда *не дают новых ходов*.',pawns,null,{outside:['c3','f4','d2'],reach:true});
  shot(4.35,'Джокер не может взять у торпеды *разгон или оглушение*.',pawns,null,{bad:['d4','d7'],stop:'d7',at:1.35});
  shot(4.9,'Королей он тоже не копирует. Даже *Светогора и Дубльдеда*.',kings,null,{outside:['b2','f6'],royals:true,reach:true});
  shot(5,'Левый Джокер видит ладью. А наш, справа, *видит только Джокера*.',chain,null,{aim:'d4',outside:['b4']});
  shot(4.05,'Передать ход ладьи *через другого Джокера нельзя*.',chain,null,{bad:['d4','h4'],stop:'h4',at:1.35});

  chapter('Особые фигуры');
  shot(5.1,'Рядом *Гребзбергер*. Чтобы забрать пешку, выберем клетку за ней.',pass,null,{from:'d4',targets:['g4','h4']});
  shot(4.45,'Проходим сквозь пешку… И только теперь *она исчезает*!',pass,'d4g4',{at:.85,path:true,speed:.74});
  shot(4.9,'А свой шаг у Джокера остался. Соседнюю пешку можно *взять прямо*.','7k/8/8/4p3/3J4/1O6/8/K7','d4e5',{path:true,at:2.1});
  skip(9.55);
  shot(4.1,'Смотри, наш *Межник проглотил коня*.',meal,'b3b4',{at:1.3,path:true,swallow:true});
  shot(5.25,'Теперь Джокер тоже *прыгает как конь*. Сам глотать фигуры он не может.',full,null,{stored:'b4',reach:true});

  chapter('Опасный ход соперника');
  shot(4.35,'Ход чёрных. Может ли ладья *забрать белого коня*?',trap,null,{royals:true,pair:['h6','f6']});
  shot(4.5,'Если она встанет на его место, то *попадёт в квадрат*.',trap,null,{royals:true,whatIf:true});
  shot(4.6,'Джокер тут же даст шах. *Так ходить нельзя!*',trap,null,{royals:true,whatIf:true,threat:['d6','d8'],reject:true});

  chapter('Ферзь, шах и ладья');
  shot(4.4,'А теперь заберём *ферзя и ладью*. Нам поможет белый слон.',combo,null,{royals:true,pair:['g7','h6']});
  shot(3.85,'Идём по диагонали. *Ферзь наш!*',combo,'d4g7',{path:true,at:1.15,royals:true,threat});
  shot(5.1,'Чёрная ладья попала в квадрат. Джокер скопировал её ход. *Шах!*',check,null,{royals:true,threat});
  shot(3.3,'Король отходит в угол.',check,'g2h1',{at:.85,path:true,royals:true});
  shot(4.05,'А ладью заберём *обычным шагом Джокера*.',reply.after,'g7h6',{at:1.55,path:true,royals:true});
  shot(3.3,'Теперь попробуй поиграть за *Джокера*.',alone,null,{aim:'d4',intro:true,end:true});

  return finish([
    {name:'Забери пешку',goal:'Рядом нет помощников. Забери чёрную пешку своим ходом Джокера.',
      fen:step,answer:'d4e5',chapter:0,tip:'Шагни на соседнюю клетку справа вверху.',
      action:'Один шаг по диагонали!',success:'Чтобы взять соседнюю фигуру, Джокеру не нужна помощь.'},
    {name:'Выйди за квадрат',goal:'Ладья в углу квадрата. Забери чёрную пешку ходом ладьи.',
      fen:corner,answer:'d4g4',chapter:1,tip:'Нажми на чёрную пешку справа за квадратом.',
      action:'Джокер идёт по прямой.',success:'Квадрат показывает, чьи ходы можно копировать. Выйти за него можно.'},
    {name:'Прыгни как чёрный конь',goal:'Забери чёрную пешку. Перепрыгни через свою ходом чёрного коня.',
      fen:wait.after,answer:'d6e4',chapter:2,tip:'Прыгни на две клетки вниз и одну вправо.',
      action:'Прыжок через белую пешку!',success:'Ты скопировал ход коня соперника. Твоя пешка осталась на месте.'},
    {name:'Выбери ход слона',goal:'В квадрате слон и конь. Забери дальнюю пешку по диагонали.',
      fen:pair,answer:'d4g7',chapter:3,tip:'Нужна пешка справа вверху, за квадратом.',
      action:'Идём по диагонали, как слон.',success:'Ты выбрал ход слона. Другую пешку можно было взять ходом коня.'},
    {name:'Забери ферзя',goal:'Чёрный ферзь в квадрате. Скопируй его ход и забери самого ферзя.',
      fen:queen,answer:'d4f6',chapter:3,tip:'Нажми на ферзя в правом верхнем углу квадрата.',
      action:'Забираем ферзя его же ходом!',success:'Теперь ферзя рядом нет. Остался шаг на одну клетку.'},
    {name:'Пройди сквозь пешку',goal:'Скопируй ход Гребзбергера. Забери чёрную пешку, пройдя сквозь неё.',
      fen:pass,answer:'d4g4',chapter:5,pass:true,tip:'Выбери любую из двух пустых клеток за пешкой справа.',
      action:'Джокер проходит сквозь пешку…',success:'Пешка исчезла, когда Джокер прошёл сквозь неё.'},
    {name:'Дай шах Джокером',goal:'Шагни на одну клетку так, чтобы скопировать ход чёрной ладьи и дать шах.',
      fen:'8/8/8/6r1/3J3k/8/8/K7',answer:'d4e4',royals:true,threat:['e4','h4'],chapter:6,
      tip:'Шагни вправо. Тогда ладья попадёт в квадрат, а Джокер останется в одном ряду с королём.',
      action:'Ладья в квадрате. Шах!',success:'Ты дал шах ходом ладьи соперника. Сама ладья даже не двигалась!'},
    {name:'Забери ферзя с шахом',goal:'Забери ферзя ходом белого слона. Что попадёт в квадрат Джокера?',
      fen:combo,answer:'d4g7',chapter:7,reply,royals:true,threat,
      action:'Джокер забирает ферзя!',replyText:'Теперь в квадрате ладья. Шах! Король отходит.',
      tip:'Нажми на чёрного ферзя справа вверху.',
      next:{name:'Забери ладью',goal:'Король ушёл. Забери чёрную ладью своим шагом Джокера.',
        fen:reply.after,answer:'g7h6',chapter:7,royals:true,
        tip:'Шагни на одну клетку по диагонали вправо вниз.',
        action:'Шаг по диагонали. Ладья наша!',success:'Сначала ты взял ферзя с шахом, а потом забрал ладью!'}}
  ],(item,m,answer)=>item.pass?m.captureAt===answer.captureAt:m.to===answer.to);
}

// Egg counters and upgrades come from the same positions as in a live match.
function createMezhnikScript(rules) {
  const {scene,chapter,shot,skip,finish}=lessonScript(rules);
  const play=(pos,uci)=>scene(pos,uci).after;
  function loaded(fen,square,...pieces) {
    const pos=rules.parseFEN(fen);
    pos.meals={[rules.sqIndex(square)]:pieces.map(piece=>typeof piece==='string'?{piece}:piece)};
    return pos;
  }
  const empty='7k/8/8/8/3M4/8/8/K7';
  const own='7k/8/8/8/3R4/3M4/8/K7';
  const rook=play(own,'d3d4');
  const ready=play(rook,'h8g8');
  const close=loaded('7k/8/8/4n3/3M4/8/8/K7','d4','wR');
  const entrance='7k/8/8/8/3M4/5N2/8/K7';
  const king='7k/8/8/8/3M4/3K4/8/8';
  const blocked=loaded('7k/8/3n4/3p4/3M4/8/8/K7','d4','wR');
  const combo='7r/p3k3/6n1/8/8/3Q4/3M4/K7';
  const queen=play(combo,'d2d3');
  const pawn=scene(queen,'a7a6',{path:true,at:.45,royals:true});
  const fork=play(pawn.after,'d3g6');
  const flee=scene(fork,'e7d7',{path:true,at:.52,royals:true});
  const prize=play(flee.after,'g6h8');
  const three=play(prize,'d7c6');
  const stepped=play(three,'h8g7');
  const threats=[['g6','e7'],['g6','h8']];
  const escape=loaded('3r4/7k/8/8/3M4/8/8/K7','d4','wN','wB');
  const lost={...escape,turn:'b'};
  const guarded=loaded('8/8/5k2/8/3M4/8/8/K7 b - - 0 1','d4','wN');
  const snack='7k/8/8/2p5/3M4/8/8/K7';
  const variants='7k/8/8/2it4/3M4/8/8/K7';
  const fed=loaded('7k/8/3p4/8/3M4/8/8/K7','d4','wR');
  const pass=loaded('7k/8/8/8/3M1n2/8/8/K7','d4','wO');
  const mimic='7k/8/8/8/3j1n2/2M5/8/K7';
  const afterJoker=play(play(mimic,'c3d4'),'h8g8');
  const nested=loaded('7k/8/8/8/3MM3/8/8/K7','e4','bR','wN');
  const packed=play(nested,'d4e4');
  const jumpReady=play(packed,'h8g8');
  const mate='R2M3k/4N1pp/7n/8/8/8/8/K7';
  const discovered=play(mate,'d8e7');
  const defence=scene(discovered,'h6g8',{at:.54,path:true,royals:true,cover:true});
  const line=[['a8','h8']],finishLine=[['f7','h8']];

  chapter('Кого можно проглотить');
  shot(2.55,'Знакомься, это *Межник*!',empty,null,{intro:true,aim:'d4'});
  shot(5.35,'Пока внутри никого нет, Межник ходит и бьёт *на одну клетку в любую сторону*.',empty,null,{marks:'d4'});
  shot(3.2,'Сразу на две клетки *нельзя*.',empty,null,{bad:['d4','d6'],stop:'d6',at:.5});
  shot(4.1,'А если перед ним стоит *наша ладья*? Как её обойти?',own,null,{aim:'d4'});
  shot(3.65,'Обходить не придётся. *Проглотим её!*',own,'d3d4',{path:true,at:1.5});
  shot(5.25,'Ладья не пропала. Видишь её значок над Межником? Теперь она *внутри*.',rook,null,{inspect:true});
  shot(3.7,'После нашего хода отвечает соперник.',rook,'h8g8',{path:true,at:.86,royals:true});
  shot(4.8,'Пока ладья внутри, Межник сам может *ходить и бить как ладья*.',ready,null,{marks:'d4'});
  shot(4.2,'Пройдём сразу три клетки. *Ладья едет вместе с ним*.',ready,'d4d7',{path:true,at:1.26});
  shot(4.3,'Но перепрыгнуть через пешку, как и обычная ладья, он *не сможет*.',blocked,null,{bad:['d4','d6'],stop:'d5',at:1.23});

  chapter('Шаги короля остаются');
  shot(5.4,'Поглощение *навсегда*. Вернуть ладью на доску уже нельзя.',ready,null,{inspect:true});
  shot(5.3,'А шаг короля остался? Проверим. *Шагнём по диагонали*.',ready,'d4e5',{path:true,at:2.3});
  shot(5.9,'Межник перешёл на соседнюю клетку и *сохранил ходы ладьи*.',play(ready,'d4e5'),null,{marks:'e5'});
  shot(4.8,'А если соседняя клетка *занята конём*?',close,null,{marks:'d4',aim:'e5'});
  shot(4.8,'Тогда Межник *проглотит коня*. Ладья тоже останется внутри.',close,'d4e5',{path:true,at:1.3});
  shot(4.75,'Есть и другой способ. *Своя фигура может сама зайти в Межника*.',entrance,null,{aim:'f3'});
  shot(5.55,'Прыгнем конём на клетку Межника. *Конь внутри*, а Межник не сдвинулся.',entrance,'f3d4',{path:true,at:1.53});
  shot(4.35,'Это тоже целый ход. Зато теперь *Межник прыгает как конь*.',play(entrance,'f3d4'),null,{marks:'d4'});

  chapter('Зачем глотать ферзя');
  shot(5.2,'Здесь можно просто забрать коня ферзём. А как выиграть *ещё и ладью*?',combo,null,{pair:['g6','h8'],royals:true});
  shot(3.85,'Сначала Межник проглотит *своего ферзя*.',combo,'d2d3',{at:1.52,path:true,royals:true});
  shot(3.4,'Чёрные двигают пешку. Теперь наш ход.',queen,'a7a6',{at:.5,path:true,royals:true});
  shot(4.25,'Пойдём как ферзь по диагонали и *заберём чёрного коня*.',pawn.after,'d3g6',{path:true,at:1.75,royals:true,rays:threats});
  shot(4.25,'Подожди, откуда шах? Ведь ферзь так не ходит!',fork,null,{rays:threats,royals:true});
  shot(4.9,'Внутри *и ферзь, и конь*. Межник получил ходы обоих сразу!',fork,null,{inspect:true,royals:true});
  shot(4.9,'И прямо сейчас он напал ходом коня *на короля и ладью*. Вилка!',fork,null,{rays:threats,royals:true});
  shot(3.1,'Король отступает. А ладья?',fork,'e7d7',{path:true,at:.52,royals:true});
  shot(3.75,'Прыгаем буквой «Г» и *забираем ладью*!',flee.after,'g6h8',{path:true,at:1.32,royals:true});

  chapter('Все ходы остаются');
  shot(4.7,'Король отступает. Посмотрим, что умеет Межник.',prize,'d7c6',{at:.6,path:true,royals:true});
  shot(5.4,'Внутри *ферзь, конь и ладья*. Все трое останутся с Межником.',three,null,{inspect:true});
  shot(4.8,'Сделаем короткий шаг *влево и вниз*.',three,'h8g7',{path:true,at:1.6});
  shot(5.6,'По-прежнему можно и *прыгнуть конём*, и пройти по прямой или диагонали.',stepped,null,{marks:'g7'});

  chapter('Как спасти Межника');
  shot(6.45,'Может ли чужой король подойти вплотную? *Нет*. Даже с конём внутри Межник бьёт рядом.',guarded,null,{royals:true,bad:['f6','e5'],stop:'e5',pin:['d4','e5']});
  shot(5.25,'А если соперник заберёт самого Межника? Внутри у нас *конь и слон*.',lost,null,{inspect:true,aim:'d8'});
  shot(4.3,'Ладья забрала Межника. *Обе фигуры тоже потеряны*.',lost,'d8d4',{at:1.23,path:true,drop:true});
  shot(5.2,'А если бы мы ходили первыми? *Прыгнем конём* из-под удара.',escape,'d4f5',{path:true,at:2.2,royals:true});
  shot(5.3,'Межник спасся и тут же *дал шах по диагонали*, как слон!',play(escape,'d4f5'),null,{royals:true,rays:[['f5','h7']]});

  chapter('Кто не останется внутри');
  shot(5.1,'Проглотим пешку. Где её значок? *Пешку Межник сразу переварил*.',snack,'d4c5',{path:true,at:.77});
  shot(4.2,'Своя пешка, Пешеход и пешка-торпеда *тоже исчезают*.',variants,'d4d5',{path:true,at:2.25,aim:'c5'});
  skip(4.8);
  shot(4.7,'А если внутри уже была ладья? Заберём пешку *ходом ладьи*.',fed,'d4d6',{path:true,at:2.08});
  shot(4.7,'Пешка исчезла. *Ладья осталась* и по-прежнему даёт свои ходы.',play(fed,'d4d6'),null,{inspect:true,marks:'d6'});
  skip(5.75);
  shot(4.55,'*Королей глотать нельзя*. Даже своего короля внутрь не спрячешь.',king,null,{bad:['d4','d3'],stop:'d3',royals:true,at:.65});

  chapter('Особые фигуры внутри');
  shot(4.35,'Внутри Гребзбергер. Выберем *пустую клетку за конём*.',pass,null,{from:'d4',targets:['g4','h4']});
  shot(4.6,'Проходим сквозь коня… Теперь *он тоже внутри*!',pass,'d4g4',{path:true,at:1,speed:.75});
  skip(11.85);
  shot(5.8,'Проглотим *Джокера*. Межник не получит его способность копировать ходы.',mimic,'c3d4',{at:1.15,path:true});
  shot(3.55,'Рядом конь, но *прыгнуть как он нельзя*.',afterJoker,null,{aim:'f4',bad:['d4','e6'],stop:'e6',at:1.25});
  shot(4.5,'А вот другой Межник. Внутри у него *ладья и конь*.',nested,null,{aim:'e4',inspect:true});
  shot(4.15,'Проглотим его. *Обе фигуры* перейдут к нам.',nested,'d4e4',{path:true,at:.85});
  shot(3.8,'Видишь два значка? Теперь у нас *ладья и конь*.',packed,'h8g8',{at:.45,royals:true,path:true,inspect:true});
  shot(4.35,'*Получилось!* Межник прыгает как конь.',jumpReady,'e4f6',{path:true,at:1.13});

  chapter('Мат в два хода');
  shot(5.15,'Попробуем поставить мат в два хода. Что мешает белой ладье дать шах?',mate,null,{royals:true,aim:'d8',rays:[['a8','d8']],quiet:true});
  shot(4.55,'Наш Межник! Уберём его с дороги и *проглотим своего коня*.',mate,'d8e7',{at:1.72,path:true,royals:true,rays:line});
  shot(4.5,'Шах от ладьи! У чёрных единственный ход — *закрыться конём*.',discovered,'h6g8',{at:2.15,path:true,royals:true,cover:true});
  shot(4.15,'Куда *шагнуть Межником*, чтобы дать шах?',defence.after,null,{royals:true,marks:'e7'});
  shot(4.1,'На клетку *f7*, справа от Межника. Шах!',defence.after,'e7f7',{at:1.71,path:true,royals:true,rays:finishLine});
  shot(5.45,'Межник бьёт как конь. Закрыться нельзя, а королю некуда бежать. *Мат!*',play(defence.after,'e7f7'),null,{royals:true,rays:finishLine,trapped:true});
  shot(3.8,'Теперь попробуй поиграть за *Межника*.',empty,null,{intro:true,aim:'d4',end:true});

  return finish([
    {name:'Проглоти свою ладью',goal:'Шагни Межником на клетку белой ладьи, чтобы получить её ходы.',
      fen:own,answer:'d3d4',chapter:0,tip:'Нажми на белую ладью прямо над Межником.',
      action:'Ладья внутри!',success:'Межник теперь ходит и бьёт по прямой, как ладья.'},
    {name:'Отправь коня внутрь',goal:'Теперь ходи белым конём. Прыгни на клетку своего Межника.',
      fen:entrance,answer:'f3d4',chapter:1,tip:'Конь уже выбран. Нажми на белого Межника.',
      action:'Конь сам прыгнул внутрь!',success:'Межник остался на месте и получил ходы коня.'},
    {name:'Забери коня с шахом',goal:'Внутри белый ферзь. Забери чёрного коня по диагонали и дай шах.',
      fen:pawn.after,answer:'d3g6',chapter:2,royals:true,reply:flee,rays:threats,
      action:'Межник проглотил коня. Шах!',replyText:'Король отступил. Ладья под ударом.',
      tip:'Нажми на чёрного коня справа вверху.',
      next:{name:'Забери ладью',goal:'Прыгни ходом проглоченного коня и забери чёрную ладью.',
        fen:flee.after,answer:'g6h8',chapter:2,royals:true,tip:'Ладья стоит в правом верхнем углу доски.',
        action:'Прыжок в угол!',success:'Ты добрался до коня ходом ферзя, а до ладьи ходом коня.'}},
    {name:'Шагни из угла',goal:'Шагни Межником из угла по диагонали на одну клетку.',
      fen:three,answer:'h8g7',chapter:3,tip:'Выбери клетку по диагонали слева внизу от Межника.',
      action:'Межник шагнул!',success:'Все три фигуры остались внутри. Их ходы по-прежнему доступны.'},
    {name:'Спасись с шахом',goal:'Уйди от ладьи прыжком коня и дай шах как слон.',
      fen:escape,answer:'d4f5',chapter:4,royals:true,rays:[['f5','h7']],tip:'Прыгни на две клетки вправо и одну вверх.',
      action:'Прыжок с шахом!',success:'Конь помог уйти от ладьи, а слон помог атаковать короля.'},
    {name:'Забери пешку',goal:'Внутри ладья. Забери чёрную пешку за две клетки по прямой.',
      fen:fed,answer:'d4d6',chapter:5,tip:'Нажми на пешку на две клетки выше Межника.',
      action:'Межник переварил пешку.',success:'Пешка исчезла, а ладья осталась внутри.'},
    {name:'Пройди сквозь коня',goal:'Внутри Гребзбергер. Пройди сквозь чёрного коня и проглоти его.',
      fen:pass,answer:'d4g4',chapter:6,pass:true,tip:'Нажми на любую пустую клетку справа за конём.',
      action:'Межник проходит сквозь коня…',success:'Внутри теперь Гребзбергер и конь. Межник умеет и проходить сквозь фигуры, и прыгать!'},
    {name:'Открой шах ладьёй',goal:'Убери Межника с пути белой ладьи. Проглоти своего коня.',
      fen:mate,answer:'d8e7',chapter:7,royals:true,reply:defence,rays:line,
      tip:'Нажми на белого коня справа внизу от Межника.',
      action:'Ладья даёт шах!',replyText:'Чёрный конь закрыл короля.',
      next:{name:'Поставь мат Межником',goal:'Шагни Межником на соседнюю клетку и дай шах ходом коня.',
        fen:defence.after,answer:'e7f7',chapter:7,royals:true,rays:finishLine,trapped:true,
        tip:'Выбери соседнюю клетку справа от Межника.',
        action:'Межник ставит мат!',success:'Ты открыл шах ладьёй, а затем поставил мат Межником!'}}
  ],(item,m,answer)=>item.pass?m.captureAt===answer.captureAt:m.to===answer.to);
}

function createDubldedScript(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const play=(p,u)=>scene(p,u).after;
  const open='7k/8/8/8/3D4/8/8/8';
  const knight='7k/8/8/4n3/3D4/8/8/8';
  const guarded='4r2k/8/8/4n3/3D4/8/8/8';
  const behind='7k/8/8/8/3DP3/8/8/8';
  const built=play(behind,'d4f4');
  const occupied='7k/8/8/8/3DPb2/8/8/8';
  const corner='7k/8/8/8/8/8/8/D7';
  const check='3r3k/8/8/8/3D4/8/8/8';
  const safe=play(check,'d4d6');
  const leap='7k/8/4n3/3W4/3D4/8/8/8';
  const near='7k/8/8/8/3DW3/8/8/8';
  const far='7k/8/8/8/3D2W1/8/8/8';
  const nearer=play(far,'d4e4');
  const enemy='7d/8/8/8/3Dw3/8/8/8';
  const path='8/8/8/8/R1W4k/8/4D3/8';
  const lock='7k/8/8/8/r1W1D3/8/8/8';
  const first=play(open,'d4f4'),again=play(first,'h8g8');
  const pawn='2d5/pp3p2/2p2n2/8/2P4P/1P2D3/P2N2p1/8';
  const stop=play(pawn,'e3g1'),approach=play(stop,'c8b8');
  const close=play(approach,'e3f2'),take=play(close,'b8a8');
  const trap='r6d/2p1pppp/8/3B4/7N/4P3/PP4PP/1RD5 b - - 0 1';
  const raid=play(trap,'a8a2'),caught=play(raid,'c1a3');
  const reply=scene(caught,'a2a3',{path:true,at:.52});
  const mate='5RWk/6pp/4D3/8/8/8/8/8';
  const won=play(mate,'e6g8');
  const checkLine=[['d8','d4']],blocked=[['d8','d6','safe']];
  const openLine=[['a4','h4']],cut=[['a4','c4','warn']];
  const closed=[['f8','g8','warn']],win=[['f8','h8']];
  const build={ring:true,path:true},delay={at:.58,path:true};

  chapter('Король с кирпичами');
  shot(4.15,'Знакомься, это *Дубльдед*! Он умеет строить стены.',open,null,{aim:'d4',intro:true});
  shot(5.05,'Он занимает место *короля*. Если ему поставят мат, мы проиграем.',open,null,{aim:'d4'});
  shot(4.2,'Дубльдед ходит на *одну клетку* в любую сторону.',open,null,{walk:true});
  shot(3.9,'И бьёт так же. Заберём коня *по диагонали*.',knight,'d4e5',{path:true,at:1.65});
  shot(5.65,'А если коня защищает ладья? Брать нельзя. Дубльдед попадёт *под шах*.',guarded,null,{lines:[['e8','e5']],bad:['d4','e5'],stop:'e5',at:1.7});

  chapter('Где можно строить');
  shot(4.2,'Вокруг Дубльдеда представь квадрат *пять на пять* клеток.',open,null,{frame:true});
  shot(4.55,'Строить можно на любой *пустой клетке по краю* этого квадрата.',open,null,{ring:true});
  shot(6,'Голубые точки показывают, куда он шагнёт. Кирпичики показывают, *где можно строить*.',open,null,{ring:true,walk:true});
  shot(4.55,'А если на пути своя пешка? Поставим кирпич *прямо за ней*.',behind,'d4f4',{...build,at:2.45});
  shot(5.6,'Пешка не помешала. На постройку ушёл *целый ход*. Теперь ходят чёрные.',built,'h8g8',{path:true,at:2.72,royals:true});
  shot(4.55,'А вот здесь уже стоит слон. *Заменить его кирпичом нельзя*.',occupied,null,{ring:true,denied:'f4'});
  shot(4.65,'Можно строить и наискосок. Две клетки вправо, *одна вверх*.',open,'d4f5',{...build,at:2.28});
  shot(4.7,'А из угла достанем только до *пяти клеток*. Остальные за доской.',corner,null,{ring:true});

  chapter('Как закрыться от шаха');
  shot(4.45,'Ладья даёт шах! Можно ли спастись, *оставаясь на месте*?',check,null,{lines:checkLine,dangerAt:'d4'});
  shot(4.2,'Поставим кирпич *между ладьёй и Дубльдедом*.',check,'d4d6',{...build,at:1.5,lines:checkLine,then:blocked});
  shot(5.4,'Шаха больше нет. Кирпич не ходит и никого не бьёт. Он *перекрывает путь*.',safe,null,{lines:blocked,aim:'d6'});
  shot(5.15,'Но его можно забрать. Вот ладья съела кирпич и *снова дала шах*.',safe,'d8d6',{path:true,at:1.44,then:[['d6','d4']],alarm:'d4'});
  shot(5.6,'А теперь шах от коня. Поможет ещё один кирпич? *Нет, конь перепрыгнет*.',leap,null,{lines:[['e6','d4']],dangerAt:'d4',denied:'d6'});
  shot(4.25,'Зато можно *уйти из-под шаха*. Шагнём влево и вниз.',leap,'d4c3',{path:true,at:1.92,lines:[['e6','d4']]});

  chapter('Как убрать кирпич');
  shot(5.45,'Своим фигурам кирпич тоже мешает. Он закрыл *нашей ладье* путь к королю.',path,null,{lines:cut,aim:'c4',royals:true});
  shot(5.2,'Выберем Дубльдеда. На краю квадрата наш кирпич. Нажмём *на него*.',path,null,{ring:true,aim:'e2',spot:'c4',royals:true});
  shot(4.65,'Кирпич исчез. Дубльдед не сдвинулся. *Ладья даёт шах!*',path,'e2c4',{at:.51,lines:cut,then:openLine,alarm:'h4',royals:true});
  shot(4.8,'Если свой кирпич стоит рядом, Дубльдед *шагает на его место*.',near,'d4e4',{path:true,at:2.26});
  shot(5.8,'А можно убрать чужой кирпич на краю квадрата? Нет, так можно убрать *только свой*.','7d/8/8/8/3D1w2/8/8/8',null,{ring:true,denied:'f4'});
  shot(4.95,'Соседний чужой кирпич тоже можно *забрать*. Здесь клетка безопасна.',enemy,'d4e4',{path:true,at:1.75});
  shot(5.6,'А сюда мы уже не дотянемся. Чтобы убрать дальний кирпич, надо *подойти ближе*.',far,null,{ring:true,denied:'g4'});
  shot(6.2,'Шагнём вправо. Квадрат *сдвигается вместе с Дубльдедом*, а кирпич остаётся на месте.',far,'d4e4',{frame:true,followWall:true,path:true,at:.72,aim:'g4'});
  shot(5.7,'Теперь кирпич на краю квадрата. Как только чёрные сходят, мы сможем *его убрать*.',nearer,'h8g8',{ring:true,aim:'g4',path:true,at:2.7,royals:true});
  shot(5.65,'А этот кирпич защищает нас от ладьи. Убирать его *нельзя*. Получится шах.',lock,null,{lines:cut,expose:['a4','e4'],denied:'c4'});

  chapter('Два кирпича');
  shot(5.05,'У каждого игрока может быть *два своих кирпича*. Ставим первый справа.',open,'d4f4',{path:true,at:2.4});
  shot(3.75,'Чёрные ходят королём. Теперь снова наш ход.',first,'h8g8',{...delay,royals:true});
  shot(3.3,'Поставим *второй* кирпич сверху.',again,'d4d6',{path:true,at:.92});

  chapter('Останови пешку');
  shot(4.65,'Чёрной пешке остался *один шаг до ферзя*. Как её остановить?',pawn,null,{lines:[['g2','g1']],spot:'g1'});
  shot(3.65,'Поставим кирпич *прямо перед пешкой*.',pawn,'e3g1',{...build,at:1.25});
  shot(5.95,'Вперёд идти некуда. А забрать кирпич пешка не может. Она бьёт *по диагонали*.',stop,null,{aim:'g2',denied:'g1',pawnHits:true});
  shot(3.9,'Чёрные ходят Дубльдедом. Пора подойти поближе.',stop,'c8b8',delay);
  shot(3.3,'Встанем *слева от пешки*.',approach,'e3f2',{path:true,at:.82});
  shot(4.6,'Соперник снова ходит Дубльдедом. Пешка всё ещё на месте.',close,'b8a8',delay);
  shot(3.25,'Теперь *заберём пешку*. Ферзя не будет!',take,'f2g2',{path:true,at:.91});

  chapter('Ловушка для ладьи');
  shot(4.35,'Чёрная ладья забрала нашу пешку. Как поймать ладью?',trap,'a8a2',{...delay});
  shot(4.45,'Наш слон уже напал на неё. Но ладья может *уйти наверх*.',raid,null,{lines:[['d5','a2'],['a2','a7','warn']],aim:'d5'});
  shot(3.85,'Закроем ей дорогу. Кирпич *прямо над ладьёй*!',raid,'c1a3',{...build,at:1.47});
  shot(4.6,'Что если ладья пойдёт вниз? Там её заберёт *наша ладья*.',caught,null,{lines:[['a2','a1'],['b1','a1','safe']],spot:'a1'});
  shot(4.35,'А пешку справа защищает *Дубльдед*. Туда тоже опасно.',caught,null,{lines:[['c1','b2','safe']],aim:'b2'});
  shot(4.1,'Попробует забрать кирпич? За ним следит *наша пешка*.',caught,null,{lines:[['b2','a3','safe']],aim:'b2'});
  shot(3.1,'Ладья всё-таки *забирает кирпич*…',caught,'a2a3',{path:true,at:.9});
  shot(3.85,'И мы забираем её *пешкой*! Ловушка сработала.',reply.after,'b2a3',{path:true,at:1.05});

  chapter('Мат ладьёй');
  shot(4.3,'Белой ладье мешает *свой кирпич*. За ним чёрный король.',mate,null,{royals:true,lines:closed,aim:'f8'});
  shot(4.2,'Нажми на *кирпич*, чтобы открыть путь ладье.',mate,null,{royals:true,ring:true,aim:'e6',spot:'g8'});
  shot(3.6,'Убираем кирпич. *Шах!*',mate,'e6g8',{royals:true,lines:closed,then:win,alarm:'h8',at:.7});
  shot(4.8,'Снизу свои пешки. Подойти к ладье нельзя. *Мат!*',won,null,{royals:true,lines:win,cage:['g7','h7','g8'],dangerAt:'h8'});
  shot(3.7,'Теперь попробуй поиграть за *Дубльдеда*.',open,null,{aim:'d4',intro:true,end:true});

  return finish([
    {name:'Забери коня',goal:'Забери чёрного коня. Сделай один шаг по диагонали.',
      fen:knight,chapter:0,answer:'d4e5',tip:'Нажми на коня справа вверху от Дубльдеда.',
      action:'Забираем коня!',success:'Дубльдед занял место коня. Он бьёт так же, как король.'},
    {name:'Построй за пешкой',goal:'Справа стоит твоя пешка. Поставь кирпич сразу за ней, в том же ряду.',
      fen:behind,chapter:1,answer:'d4f4',tip:'Отсчитай две клетки вправо от Дубльдеда.',
      action:'Кирпич за пешкой!',success:'Пешка и Дубльдед остались на месте. Строить можно через фигуры.'},
    {name:'Закройся от шаха',goal:'Чёрная ладья даёт шах. Закройся кирпичом, не двигая Дубльдеда.',
      fen:check,chapter:2,answer:'d4d6',lines:checkLine,then:blocked,tip:'Поставь кирпич на две клетки выше Дубльдеда.',
      action:'Закрываем путь ладье.',success:'Шаха больше нет. Ладье мешает кирпич.'},
    {name:'Открой шах',goal:'Нашей ладье мешает кирпич. Убери его, чтобы дать шах чёрному королю.',
      fen:path,chapter:3,answer:'e2c4',lines:cut,then:openLine,alarm:'h4',royals:true,tip:'Нажми на белый кирпич слева вверху от Дубльдеда.',
      action:'Кирпич убран. Шах!',success:'Дубльдед остался на месте, а ладья теперь бьёт по всему ряду.'},
    {name:'Два кирпича',goal:'Один кирпич уже справа. Поставь второй над Дубльдедом.',
      fen:again,chapter:4,answer:'d4d6',tip:'Нажми на клетку на два ряда выше Дубльдеда.',
      action:'Ставим второй кирпич!',success:'Теперь у тебя два кирпича.'},
    {name:'Останови пешку',goal:'Чёрная пешка идёт вниз. Поставь кирпич так, чтобы она не превратилась в ферзя.',
      fen:pawn,chapter:5,answer:'e3g1',tip:'Выбери пустую клетку прямо под чёрной пешкой.',
      action:'Дорога закрыта!',success:'Пешка бьёт по диагонали. Кирпич прямо перед собой она взять не может.'},
    {name:'Поймай ладью',goal:'Слон напал на чёрную ладью. Поставь кирпич так, чтобы ладья не ушла вверх.',
      fen:raid,chapter:6,answer:'c1a3',lines:[['d5','a2']],reply,replyText:'Ладья забрала кирпич. Теперь наш ход.',
      tip:'Поставь кирпич прямо над чёрной ладьёй.',action:'Ловушка готова!',
      next:{name:'Забери ладью',goal:'Теперь ходи белой пешкой. Забери ладью, которая съела кирпич.',
        fen:reply.after,chapter:6,answer:'b2a3',tip:'Нажми на чёрную ладью слева вверху от пешки.',
        action:'Ладья наша!',success:'Пешка защищала кирпич. За него мы получили целую ладью!'}},
    {name:'Поставь мат',goal:'Убери кирпич, чтобы поставить мат ладьёй.',
      fen:mate,chapter:7,answer:'e6g8',lines:closed,then:win,royals:true,alarm:'h8',
      tip:'Нажми на кирпич между ладьёй и королём.',
      action:'Открываем путь ладье!',success:'Ладья поставила мат!'}
  ],(item,m,answer)=>m.to===answer.to);
}

const specialPawnHints={
  stonePeace:'Камень не бьёт. Шагни вперёд или вбок на пустую клетку.',
  stoneStep:'Даже первым ходом Камень идёт только на одну клетку.',
  back:'Назад ходить нельзя. Попробуй другой ход.',
  straight:'Перед тобой фигура. Пешки берут наискосок.',
  diagonal:'Для хода наискосок нужна фигура соперника.',
  beside:'Вбок можно шагнуть только на пустую клетку.',
  occupied:'Через Камень можно пройти, но встать на него нельзя.',
  start:'Пешка-рыцарь всегда шагает только на одну клетку вперёд.',
  armor:'Броня защищает от удара по диагонали. Попробуй по прямой.'
};

function createStoneScript(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const open='7k/8/8/8/3К4/8/8/K7';
  const home='7k/8/8/8/8/8/3К4/K7';
  const beside='7k/8/2n5/3p4/3К4/8/8/K7';
  const capture='7k/8/8/8/3к4/2K5/8/8';
  const rook='7k/5n2/8/8/5К2/8/5R2/K7';
  const bishop='1k6/6r1/8/4К3/8/2B5/8/K7';
  const pawn='7k/8/8/8/8/4К3/4P3/K7';
  const wall='7k/1b6/8/8/3К4/8/6K1/8';
  const stopped=scene(wall,'d4e4').after;
  const line=['b7','g2'];
  const edge='r6K/3К4/8/8/8/8/8/k7';
  const last=scene(edge,'d7d8');
  const wait=scene(last.after,'a1b1',{at:.45,path:true,royals:true});
  const trap='3r2k1/7p/8/8/1R2К1n1/8/8/3K4';
  const answer=scene(scene(trap,'e4d4').after,'h7h6',{at:.55,path:true,royals:true});
  const file=['d8','d1'];

  chapter('Три направления');
  shot(4,'Знакомься, это *Камень*! Он занимает место пешки.',home,null,{aim:'d2',intro:true});
  shot(3.2,'Даже на старте у него *один шаг*.',home,null,{bad:['d2','d4'],stop:'d4'});
  shot(3,'Шагнём *вперёд* на одну клетку.',home,'d2d3',{at:1,path:true});
  shot(4.45,'В середине доски есть выбор. *Вперёд, влево или вправо*.',open,null,{aim:'d4',ways:['d5','c4','e4']});
  shot(2.8,'Назад ходить *нельзя*.',open,null,{bad:['d4','d3'],stop:'d3'});
  shot(2.7,'Давай отойдём *в сторону*!',open,'d4c4',{at:1,path:true});

  chapter('Кто кого берёт');
  shot(3.2,'Пешка прямо перед нами. *Заберём её*?',beside,null,{pair:['d4','d5']});
  shot(4.5,'Нет! Камень *никого не бьёт*. Ему нужна пустая клетка.',beside,null,{bad:['d4','d5'],stop:'d5'});
  shot(3.5,'А что будет, если пешка стоит *наискосок*?','7k/8/2n5/2p5/3К4/8/8/K7',null,{shift:['d5','c5'],aim:'c5'});
  shot(3.4,'Даже так *взять её нельзя*.','7k/8/2n5/2p5/3К4/8/8/K7',null,{bad:['d4','c5'],stop:'c5'});
  shot(3.4,'Зато и чёрный конь *не возьмёт Камень*!',beside+' b',null,{bad:['c6','d4'],stop:'d4'});
  shot(4.9,'Снять чужой Камень может *только король* или тот, кто его заменяет.',capture,'c3d4',{at:1.9,path:true,royals:true});

  chapter('Дорога для ладьи');
  shot(4.25,'Нашей ладье нужен *чёрный конь*. А между ними Камень.',rook,null,{pair:['f4','f7']});
  shot(3.1,'Встать на свой Камень *нельзя*.',rook,null,{bad:['f2','f4'],stop:'f4'});
  shot(3.6,'А вот пройти *сквозь него* можно! Смотри.',rook,'f2f7',{at:1.22,speed:.47,path:true,through:'f4'});
  shot(3.1,'Конь взят, а Камень *остался на месте*.',rook,'f2f7',{at:-2,aim:'f4'});

  chapter('По диагонали');
  shot(3.3,'А если Камень стоит *на пути слона*?',bishop,null,{aim:'e5',pair:['c3','g7']});
  shot(3.5,'Слон уже *нападает на ладью* через свой Камень.',bishop,null,{threatLine:['c3','g7']});
  shot(3.4,'Проходим по диагонали и *забираем ладью*!',bishop,'c3g7',{at:.95,speed:.5,path:true,through:'e5'});

  chapter('Первый ход пешки');
  shot(4.15,'А вот *обычная пешка*. Прямо перед ней наш Камень.',pawn,null,{aim:'e2',pair:['e3']});
  shot(2.8,'На одну клетку пойти *не выйдет*.',pawn,null,{bad:['e2','e3'],stop:'e3'});
  shot(4.35,'Зато первым ходом пешка может пройти *сразу две клетки*!',pawn,null,{from:'e2',targets:['e4']});
  shot(3.6,'Раз, два! Пешка уже *по ту сторону Камня*.',pawn,'e2e4',{at:.65,speed:.48,path:true,through:'e3'});

  chapter('Щит от шаха');
  shot(4,'Слон даёт *шах*. Хватит ли Камню одного шага?',wall,null,{threatLine:line,royals:true});
  shot(5.15,'Можно шагнуть *вперёд или вправо*. Обе клетки на диагонали слона.',wall,null,{aim:'d4',ways:['d5','e4'],threatLine:line,royals:true});
  shot(3.1,'Шаг вправо. *Король спасён*!',wall,'d4e4',{at:.87,path:true,guard:line,royals:true});
  shot(3.1,'Чужой слон *не пройдёт насквозь*.',stopped,null,{bad:['b7','f3'],stop:'e4',royals:true});
  shot(3.2,'И взять Камень *тоже не сможет*.',stopped,null,{bad:['b7','e4'],stop:'e4',royals:true});

  chapter('На краю доски');
  shot(4.05,'А теперь шах *на последнем ряду*. Успеем закрыться?',edge,null,{threatLine:['a8','h8'],royals:true});
  shot(3.55,'Шаг до края доски. *Путь ладье закрыт*!',edge,'d7d8',{at:1.1,path:true,guard:['a8','h8'],royals:true});
  shot(5.3,'Посмотри! Камень *ни в кого не превращается*. Он остаётся Камнем.',last.after,null,{aim:'d8',royals:true});
  shot(2.9,'Чёрные двигают *короля*.',last.after,'a1b1',{at:.9,path:true,royals:true});
  shot(4.3,'Впереди край доски. Зато *влево и вправо* ходить можно!',wait.after,null,{aim:'d8',ways:['c8','e8'],royals:true});
  shot(4.7,'Сдвинем Камень на клетку. Король *по-прежнему в безопасности*.',wait.after,'d8e8',{at:.95,path:true,royals:true});

  chapter('Защита и контрудар');
  shot(3.8,'Как закрыться от шаха и *поймать коня* за два хода?',trap,null,{threatLine:file,royals:true,aim:'g4'});
  shot(3.5,'Сначала Камень *останавливает чёрную ладью*.',trap,'e4d4',{at:1.15,path:true,guard:file,royals:true});
  shot(4.15,'Чёрные двинули пешку. Теперь ход *нашей ладьи*.',answer.pos,'h7h6',{at:.81,path:true,aim:'b4',royals:true});
  shot(3.95,'Проходим сквозь Камень, забираем коня и *даём шах*!',answer.after,'b4g4',{at:.84,path:true,speed:.52,through:'d4',check:['g4','g8']});
  shot(3.5,'Теперь твой ход! *Попробуй сыграть за Камень*.',open,null,{aim:'d4',intro:true,end:true});

  return finish([
    {name:'Шаг вбок',chapter:0,fen:open,answer:'d4e4',sideways:true,
      goal:'Шагни Камнем на одну клетку влево или вправо.',tip:'Нажми на соседнюю клетку слева или справа.',
      action:'Один шаг в сторону!',success:'Верно! Камень умеет ходить и влево, и вправо.'},
    {name:'Сними Камень',chapter:1,fen:capture,answer:'c3d4',royals:true,
      goal:'Забери чёрный Камень белым королём.',tip:'Шагни королём на Камень справа вверху.',
      action:'Камень снят!',success:'Взять Камень может только король или фигура, которая его заменяет.'},
    {name:'Проведи ладью',chapter:2,fen:rook,answer:'f2f7',through:'f4',
      goal:'Проведи ладью сквозь свой Камень и забери коня.',tip:'Нажми на чёрного коня вверху, на одной линии с ладьёй.',
      action:'Проходим сквозь Камень!',success:'Конь твой! Ладья прошла насквозь, а Камень остался на месте.'},
    {name:'Удар слоном',chapter:3,fen:bishop,answer:'c3g7',through:'e5',
      goal:'Найди на диагонали слона чёрную ладью и забери её.',tip:'Нажми на ладью справа вверху. Свой Камень пропустит слона.',
      action:'Берём ладью по диагонали!',success:'Своим фигурам Камень открывает путь в любом направлении.'},
    {name:'Перейди за Камень',chapter:4,fen:pawn,answer:'e2e4',through:'e3',
      goal:'Сделай первый ход белой пешкой. Пройди сразу за Камень.',tip:'Нажми на пустую клетку прямо над Камнем.',
      action:'Двойной шаг пешки!',success:'Пешка прошла две клетки и оставила Камень позади.'},
    {name:'Перекрой диагональ',chapter:5,fen:wall,answer:'d4e4',guard:line,royals:true,kind:'block',
      goal:'Слон объявил шах. Закрой короля Камнем. Найди любой из двух ходов.',tip:'Шагни на одну клетку вверх или вправо.',
      action:'Закрываем диагональ!',success:'Шаха больше нет! Вражеский слон не может ни пройти сквозь Камень, ни взять его.'},
    {name:'Дойди до края',chapter:6,fen:edge,answer:'d7d8',guard:['a8','h8'],royals:true,
      goal:'Спаси короля от шаха. Доведи Камень до последнего ряда.',tip:'Шагни вперёд на клетку между ладьёй и королём.',
      action:'Камень дошёл до края и не превратился!',reply:wait,replyText:'Чёрный король шагнул вправо. Снова твой ход.',
      next:{name:'Вдоль края',chapter:6,fen:wait.after,answer:'d8e8',sideways:true,royals:true,
        goal:'Камень остался Камнем. Сдвинь его вдоль края на одну клетку.',tip:'Выбери соседнюю клетку справа или слева на последнем ряду.',
        action:'Шаг вдоль края!',success:'На последнем ряду Камень ходит вбок и по-прежнему защищает короля.'}},
    {name:'Защита и контрудар',chapter:7,fen:trap,answer:'e4d4',guard:file,royals:true,
      goal:'Твоему королю шах. Останови чёрную ладью Камнем.',tip:'Сдвинь Камень на одну клетку влево, на линию ладьи.',
      action:'Путь чёрной ладье закрыт!',reply:answer,replyText:'Чёрные сходили пешкой. Время для ответного удара!',
      next:{name:'Забери коня с шахом',chapter:7,fen:answer.after,answer:'b4g4',through:'d4',royals:true,kind:'both',
        goal:'Пройди белой ладьёй сквозь Камень и забери коня с шахом.',tip:'Нажми на чёрного коня справа от Камня.',
        action:'Забираем коня. Шах!',success:'Один Камень остановил чужую ладью и пропустил твою. Отличный контрудар!'}}
  ],(item,m,answer)=>item.sideways ? rules.rowOf(m.from)===rules.rowOf(m.to) : m.to===answer.to || item.kind==='block');
}

function createKnightPawnScript(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const home='7k/8/8/8/8/8/3Р4/1K6';
  const open='7k/8/8/8/3Р4/8/8/1K6';
  const take='7k/8/8/2n1r3/3Р4/8/8/1K6';
  const slope='7k/8/5b2/8/3Р4/8/8/1K6 b - - 0 1';
  const standoff='7k/8/8/4p3/3Р4/8/8/1K6';
  const queen='7k/8/5q2/8/3Р4/8/8/1K6 b - - 0 1';
  const file='7k/8/3q4/8/3Р4/8/8/1K6 b - - 0 1';
  const kingDiagonal='8/8/8/8/3Р4/2k5/8/1K6 b';
  const kingSide='8/8/8/8/2kР4/8/8/1K6 b';
  const rookSide='7k/8/8/8/3Р3r/8/8/1K6 b';
  const pair='6k1/8/3р1р2/8/3Q4/8/8/1K6';
  const first=scene(pair,'d4d6');
  const kingReply=scene(first.after,'g8h8',{at:.32,path:true,royals:true});
  const jump='7k/8/4n3/8/3Р4/8/8/1K6 b - - 0 1';
  const block='7k/8/6b1/8/8/8/3Р4/1K6';
  const covered=scene(block,'d2d3').after;
  const race='7k/3Р4/8/8/8/8/8/1K6';
  const duel='7k/8/5b2/8/8/3Р4/8/1K6';
  const reply=scene(scene(duel,'d3d4').after,'f6e5',{at:.86,path:true,deflect:['e5','d4']});
  chapter('Пешка в шлеме');
  shot(3.4,'Знакомься, это *пешка-рыцарь*!',open,null,{intro:true,aim:'d4'});
  shot(3.3,'У неё есть шлем. А как она *ходит*?',home,null,{aim:'d2',ways:['d3']});
  shot(3.45,'Шагнуть на две клетки *нельзя* даже со старта.',home,null,{bad:['d2','d4'],stop:'d4',at:.86});
  shot(3.1,'Только *одна клетка вперёд*.',home,'d2d3',{at:1.14,path:true});
  chapter('Удар наискосок');
  shot(3.6,'Слева конь, справа ладья. Кого *можно взять*?',take,null,{aim:'d4',ways:['c5','e5']});
  shot(3.8,'Любого! Пешка бьёт по диагонали *вперёд*.',take,'d4e5',{at:1.74,path:true});
  shot(3.4,'А прямо перед ней фигура *закрывает путь*.','7k/8/8/3r4/3Р4/8/8/1K6',null,{bad:['d4','d5'],stop:'d5',at:.6});
  chapter('Как работает броня');
  shot(3.5,'Смотри! Слон забирает *обычную пешку*.',slope.replace('Р','P'),'f6d4',{at:1.32,path:true});
  shot(3.8,'А теперь на той же клетке стоит *пешка-рыцарь*.',slope,null,{aim:'d4',threatLine:['f6','d4']});
  shot(4.2,'Удар наискосок! *Броня* его остановила.',slope,null,{bad:['f6','d4'],stop:'d4',at:.73,armor:'d4'});
  shot(3.4,'Даже другая пешка *не пробьёт броню*.',standoff+' b - - 0 1',null,{bad:['e5','d4'],stop:'d4',at:.75,armor:'d4'});
  shot(3.6,'А вот наш рыцарь *может ответить*!',standoff,'d4e5',{at:1.28,path:true});
  shot(3.55,'Даже король не возьмёт рыцаря *по диагонали*.',kingDiagonal,null,{bad:['c3','d4'],stop:'d4',at:.81,armor:'d4',royals:true});
  shot(3.25,'А если король стоит *сбоку*?',kingSide,null,{shift:['c3','c4'],threatLine:['c4','d4'],royals:true});
  shot(3.55,'Шаг *по прямой*, и король забирает рыцаря!',kingSide,'c4d4',{at:.94,path:true,royals:true});
  chapter('Где броня не спасёт');
  shot(3.6,'Ферзь бьёт *по диагонали*. Броня держит!',queen,null,{bad:['f6','d4'],stop:'d4',at:.62,armor:'d4'});
  shot(3.3,'А если переставить ферзя *прямо над пешкой*?',file,null,{shift:['f6','d6'],threatLine:['d6','d4']});
  shot(3.95,'Теперь он берёт её *по прямой*. Так может и ладья.',file,'d6d4',{at:1.08,path:true});
  shot(3.95,'Ладья бьёт *по горизонтали*. Броня не спасает!',rookSide,'h4d4',{at:1.85,path:true});
  shot(4.15,'А конь прыгает *буквой «Г»*. Тут броня тоже не спасёт.',jump,'e6d4',{at:1.32,horse:true});
  shot(4.7,'Смотри на *правую пешку*. По диагонали ферзь её не возьмёт.',pair,null,{bad:['d4','f6'],stop:'f6',at:1.23,armor:'f6'});
  shot(3.5,'Сначала заберём левую пешку *по вертикали*.',pair,'d4d6',{at:1.44,path:true});
  shot(3.2,'Чёрный король отошёл. А теперь?',first.after,'g8h8',{at:.55,path:true,royals:true});
  shot(5.5,'Теперь берём ту же пешку *сбоку*! Броня защищает *только по диагонали*.',kingReply.after,'d6f6',{at:1.42,path:true});
  chapter('Щит для короля');
  shot(3.5,'Слон даёт *шах*. Как выручить короля?',block,null,{royals:true,threatLine:['g6','b1']});
  shot(3.6,'Шаг вперёд. Пешка *закрыла диагональ*!',block,'d2d3',{at:.98,path:true,royals:true,guard:['g6','b1']});
  shot(3.6,'Слон не может взять её. *Король спасён*!',covered,null,{royals:true,bad:['g6','d3'],stop:'d3',at:.52,armor:'d3',safe:['b1']});
  chapter('Новая фигура');
  shot(3.5,'А что ждёт рыцаря *на краю доски*?',race,null,{aim:'d7',choices:true});
  shot(4.05,'Превращение! Выберем *коня*. Теперь можно прыгать.',race,'d7d8n',{at:.95,path:true});
  chapter('Поединок со слоном');
  shot(3.4,'Видишь эту клетку *на диагонали слона*?',duel,null,{empty:'d4',threatLine:['f6','d4']});
  shot(3.5,'Смело шагай вперёд. *Броня защитит*.',duel,'d3d4',{at:1.1,path:true,deflect:['f6','d4']});
  shot(3.5,'Слон подошёл поближе. *Чей теперь ход*?',reply.pos,'f6e5',{at:.86,path:true,deflect:['e5','d4']});
  shot(3.55,'Наш! Бьём наискосок и *забираем слона*.',reply.after,'d4e5',{at:1.6,path:true});
  shot(3.35,'Готов? Попробуй сыграть за *пешку-рыцаря*!',open,null,{aim:'d4',intro:true,end:true});
  return finish([
    {name:'Первый шаг',chapter:0,fen:home,answer:'d2d3',
      goal:'Сделай первый ход пешкой-рыцарем.',tip:'Нажми на клетку прямо над пешкой.',
      action:'Один шаг вперёд!',success:'Даже в начале пешка-рыцарь ходит на одну клетку.'},
    {name:'Выбери цель',chapter:1,fen:take,answer:'d4e5',
      goal:'Из двух фигур забери ладью.',tip:'Ладья справа вверху. Нажми на неё.',
      action:'Удар по диагонали!',success:'Пешка-рыцарь забрала ладью.'},
    {name:'Ответный удар',chapter:2,fen:standoff,answer:'d4e5',
      goal:'Чёрная пешка не пробьёт броню. Забери её.',tip:'Нажми на чёрную пешку по диагонали.',
      action:'Рыцарь атакует!',success:'Броня защищает и не мешает бить в ответ.'},
    {name:'Обойди броню',chapter:3,fen:pair,answer:'d4d6',
      goal:'Забери ферзём одну из двух пешек-рыцарей.',tip:'По диагонали броня крепкая. Бей прямо вверх.',
      action:'Ферзь бьёт по прямой.',reply:kingReply,replyText:'Король отошёл. Снова твой ход.',
      next:{name:'Удар сбоку',chapter:3,fen:kingReply.after,answer:'d6f6',
        goal:'Теперь забери вторую пешку-рыцаря по горизонтали.',
        tip:'Веди ферзя на две клетки вправо.',
        action:'Удар сбоку!',success:'По диагонали броня держит. По прямой рыцаря можно взять!'}},
    {name:'Прыжок коня',chapter:3,fen:'7k/8/8/4р3/8/3N4/8/1K6',answer:'d3e5',horse:true,
      goal:'Забери пешку-рыцаря белым конём.',tip:'Две клетки вверх и одна вправо.',
      action:'Прыжок буквой «Г»!',success:'От прыжка коня броня не спасает.'},
    {name:'Закрой диагональ',chapter:4,fen:block,answer:'d2d3',royals:true,guard:['g6','b1'],
      goal:'Шах! Прикрой короля пешкой-рыцарем.',tip:'Встань на пути слона, прямо над пешкой.',
      action:'Удар остановлен!',success:'Слон не может взять защитника. Шаха нет.'},
    {name:'Превращение',chapter:5,fen:race,answer:'d7d8n',
      goal:'Дойди до верхнего ряда и выбери новую фигуру.',tip:'Шагни на последнюю клетку прямо перед пешкой.',
      action:'Новая фигура!',success:'На краю доски рыцарь превращается как обычная пешка.'},
    {name:'Поединок со слоном',chapter:6,fen:duel,answer:'d3d4',deflect:['f6','d4'],
      goal:'Шагни на диагональ чёрного слона.',tip:'Иди вперёд. Броня тебя защитит.',
      action:'Под защитой брони!',reply,replyText:'Слон подошёл ближе. Смотри, где он!',
      next:{name:'Забери слона',chapter:6,fen:reply.after,answer:'d4e5',
        goal:'Теперь твой ход. Забери слона!',tip:'Нажми на слона справа вверху.',
        action:'Слон взят!',success:'Ты воспользовался бронёй и выиграл поединок!'}}
  ],(item,m,answer)=>m.to===answer.to);
}
