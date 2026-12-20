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
  const chapters=[],shots=[];
  let length=0;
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
    return {chapters,shots,drills,length};
  }
  return {scene,chapter,shot,finish};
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
  jump:'Светогору объявили шах. Сейчас он не может прыгнуть конём.',
  danger:'Эта клетка под боем. Светогора нужно беречь, как короля.',
  guard:'Правого слона защищает ладья. Посмотри на слона слева.',
  friend:'Это твоя пешка. Перепрыгни через неё ходом коня.',
  direction:'Сделай один шаг в любую сторону или прыгни буквой «Г».',
  step:'Под шахом Светогор может сделать только один шаг на безопасную клетку.',
  close:'Шах есть! А теперь попробуй встать вплотную к королю.',
  mate:'Это шах, но король может уйти. Прыгни поближе к нему.'
};

function createSvetogorScript(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const open='7k/8/8/8/3S4/8/8/8';
  const knight='7k/8/8/4n3/3S4/8/8/8';
  const jump='7k/8/4b3/3P4/3S4/8/8/8';
  const bishops='4r2k/8/2b1b3/8/3S4/8/8/8';
  const check='3r3k/8/8/8/3S4/8/8/8';
  const rook='k7/8/5p2/3r4/3S4/8/8/8';
  const take=scene(rook,'d4d5');
  const reply=scene(take.after,'a8a7',{at:.25,path:true,royals:true});
  const king='8/8/8/5k2/8/2S5/8/8';
  const adjacent=scene(king,'c3e4');
  const corner='7k/8/4S3/8/8/8/8/8';
  const mate=scene(corner,'e6g7');
  const steps=['d5','e5','e4','e3','d3','c3','c4','c5'];
  const jumps=['e6','f5','f3','e2','c2','b3','b5','c6'];
  const escapes=['c3','c4','c5','e3','e4','e5'];

  chapter('Вместо короля');
  shot(4,'Знакомься, это *Светогор*! Он заменяет короля.',open,null,{aim:'d4',intro:true});
  shot(5.05,'Береги его! Если Светогору поставят мат, *партия проиграна*.',open,null,{aim:'d4'});
  shot(4.85,'Он может шагнуть на *любую соседнюю клетку*, если там безопасно.',open,null,{aim:'d4',targets:steps});
  shot(3.1,'Шаг по диагонали. *Конь наш*!',knight,'d4e5',{at:1.1,path:true});
  shot(3.2,'А вот *рокировки* у Светогора нет.','k7/8/8/8/8/8/8/4S2R w K -',null,{bad:['e1','g1'],stop:'g1'});

  chapter('Прыжок конём');
  shot(4.15,'Когда шаха нет, Светогор может ещё и *прыгать конём*.',open,null,{aim:'d4',targets:jumps});
  shot(3.7,'Как добраться до слона? Впереди *своя пешка*.',jump,null,{pair:['d5','e6']});
  shot(4.4,'Прыгаем буквой «Г». *Две клетки вверх и одна вправо*!',jump,'d4e6',{at:1.72,horse:true,speed:.74});
  shot(3.4,'Слона забрали. Пешка *осталась на месте*.',jump,'d4e6',{at:-2,aim:'d5'});

  chapter('Безопасная клетка');
  shot(3.3,'Теперь слонов два. *Какого можно взять*?',bishops,null,{pair:['c6','e6']});
  shot(3.3,'Правого слона *защищает ладья*.',bishops,null,{threatLine:['e8','e6']});
  shot(4.2,'Прыгать *под удар* нельзя. Светогор ведь у нас за короля!',bishops,null,{bad:['d4','e6'],stop:'e6',pin:['e8','e6']});
  shot(3,'А слева безопасно. *Берём слона*!',bishops,'d4c6',{at:1.1,horse:true});

  chapter('Под шахом');
  shot(3.2,'Ладья напала на Светогора. *Шах*!',check,null,{check:['d8','d4']});
  shot(3.5,'Пока Светогор под шахом, *прыгать нельзя*.',check,null,{bad:['d4','f5'],stop:'f5',check:['d8','d4']});
  shot(4.6,'Шаг вверх тоже не спасёт. Ладья *бьёт по всей вертикали*.',check,null,{bad:['d4','d5'],stop:'d5',check:['d8','d4']});
  shot(3.2,'Видишь, куда можно *шагнуть*?',check,null,{aim:'d4',targets:escapes,check:['d8','d4']});
  shot(3.1,'Шаг вправо. *Шаха больше нет*!',check,'d4e4',{at:.88,path:true,block:['d8','d4'],escape:true});

  chapter('Когда вернётся прыжок?');
  shot(3.85,'Снова шах! На этот раз ладья *совсем рядом*.',rook,null,{check:['d5','d4']});
  shot(3.45,'Её никто не защищает. *Заберём ладью*!',rook,'d4d5',{at:1.46,path:true,block:['d5','d4'],escape:true});
  shot(3.2,'Чёрные ходят *королём*.',take.after,'a8a7',{at:1,path:true,royals:true});
  shot(3.3,'Шаха нет. Значит, *снова можно прыгать*!',reply.after,null,{pair:['d5','f6']});
  shot(4,'Две клетки вправо, одна вверх. *Пешка наша*!',reply.after,'d5f6',{at:1.28,horse:true});

  chapter('Рядом с королём');
  shot(3.6,'Могут ли два обычных короля *стоять рядом*?','8/8/8/5k2/3K4/8/8/8',null,{bad:['d4','e4'],stop:'e4',royals:true});
  shot(3.7,'Нет. А Светогор *не боится обычного короля*!',king,null,{aim:'c3',royals:true,targets:['e4']});
  shot(3.4,'Прыгнем *вплотную к королю*. Шах!',king,'c3e4',{at:1.25,horse:true,check:['e4','f5']});
  shot(4.2,'Король не может взять Светогора. Ему придётся *отойти*.',adjacent.after,'f5g6',{at:2,path:true,block:['e4','f5'],escape:true});
  shot(4.1,'Но если клетку защищает *ладья*, прыгать туда нельзя.','4r3/8/8/5k2/8/2S5/8/8',null,{bad:['c3','e4'],stop:'e4',pin:['e8','e4'],royals:true});

  chapter('Мат в углу');
  shot(3.7,'А может Светогор *в одиночку* поставить мат?',corner,null,{aim:'e6',royals:true});
  shot(3.8,'Король в углу. У него есть *три соседние клетки*.',corner,null,{aim:'h8',steps:['g8','g7','h7'],royals:true});
  shot(3.3,'Прыгнем на среднюю, *прямо к королю*!',corner,'e6g7',{at:1.42,horse:true,check:['g7','h8']});
  shot(4.1,'Светогор держит обе клетки для отступления. *Мат*!',mate.after,null,{mate:'svetogor'});
  shot(3.75,'Теперь твой ход! *Попробуй сыграть за Светогора*.',open,null,{aim:'d4',intro:true,end:true});

  return finish([
    {name:'Шаг по диагонали',goal:'Забери чёрного коня одним шагом по диагонали.',
      fen:knight,chapter:0,answer:'d4e5',tip:'Нажми на коня справа вверху от Светогора.',
      action:'Шаг по диагонали!',success:'Конь твой! Светогор ходит и бьёт на соседних клетках, как король.'},
    {name:'Перепрыгни пешку',goal:'Прыгни конём через свою пешку и забери слона.',
      fen:jump,chapter:1,answer:'d4e6',horse:true,tip:'Отсчитай две клетки вверх и одну вправо.',
      action:'Прыжок через пешку!',success:'Светогор забрал слона. Своя пешка осталась на месте.'},
    {name:'Какого слона взять?',goal:'Один из слонов под защитой. Забери другого прыжком коня.',
      fen:bishops,chapter:2,answer:'d4c6',horse:true,tip:'Нажми на слона слева вверху. До него ладья не достанет.',
      action:'Забираем левого слона!',success:'Здесь безопасно. Ладья защищала только правого слона.'},
    {name:'Уйди от шаха',goal:'Ладья даёт шах. Шагни на любую безопасную клетку.',
      fen:check,chapter:3,answer:'d4e4',kind:'escape',check:['d8','d4'],tip:'Шагни на одну клетку влево или вправо. Можно и по диагонали.',
      action:'Уходим с линии ладьи!',success:'Светогор в безопасности. Под шахом он может шагать, но не прыгать.'},
    {name:'Забери ладью',goal:'Ладья объявила шах. Избавься от шаха, забрав ладью.',
      fen:rook,chapter:4,answer:'d4d5',check:['d5','d4'],reply,replyText:'Чёрный король шагнул вниз. Теперь твой ход.',
      tip:'Шагни прямо на ладью. Её никто не защищает.',action:'Ладья взята. Шаха нет!',
      next:{name:'Теперь прыгни',goal:'Теперь забери чёрную пешку прыжком коня.',
        fen:reply.after,chapter:4,answer:'d5f6',horse:true,tip:'Две клетки вправо и одна вверх. Нажми на пешку.',
        action:'Снова прыгаем!',success:'Стоило выйти из-под шаха, и на следующем ходу Светогор снова смог прыгнуть.'}},
    {name:'Вплотную к королю',goal:'Прыгни вплотную к чёрному королю и объяви шах.',
      fen:king,chapter:5,answer:'c3e4',horse:true,royals:true,kind:'check',tip:'Встань на клетку слева внизу от чёрного короля.',
      action:'Прыжок с шахом!',success:'Светогор бьёт короля, а обычный король Светогора взять не может.'},
    {name:'Поставь мат',goal:'Поставь мат чёрному королю за один ход.',
      fen:corner,chapter:6,answer:'e6g7',horse:true,royals:true,kind:'mate',tip:'Прыгни на две клетки вправо и одну вверх, вплотную к королю.',
      action:'Прыжок! И сразу мат!',success:'Королю некуда отступить. Светогор поставил мат без помощи других фигур!'}
  ],(item,m,answer)=>item.kind==='escape' || m.to===answer.to);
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

const prezidenHints={
  n:'На значке конь. Прыгни буквой «Г».',
  r:'На значке ладья. Иди по прямой.',
  b:'На значке слон. Иди по диагонали.',
  blocked:'Путь закрыт. Ладья не прыгает.',
  friend:'На этой клетке своя фигура. Выбери другую клетку.',
  check:'Прыгни на одну линию с королём.'
};

function createPrezidenScript(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const open='7k/p4p2/8/8/3X4/8/8/K7';
  const jump=scene(open,'d4f5');
  const rook=scene(jump.after,'a7a6').after;
  const take=scene(rook,'f5f7');
  const bishop=scene(take.after,'a6a5').after;
  const circle=scene(bishop,'f7d5');
  const leap='7k/8/4n3/3P4/3X4/8/8/K7';
  const blocked='7k/3r4/8/3P4/3Y2n1/8/8/K7';
  const pair='7k/p7/6n1/8/5X2/1Y6/8/K7';
  const left=scene(pair,'b3b5');
  const right=scene(left.after,'a7a6').after;
  const line='5k2/8/8/8/3X4/8/8/K7';
  const check=scene(line,'d4f5');
  const combo='3k4/8/8/5Yp1/8/8/8/1K6';
  const first=scene(combo,'f5g5');
  const reply=scene(first.after,'d8c8',{at:.28,path:true,block:['g5','d8'],escape:true});

  chapter('Сначала конь');
  shot(3,'Знакомься, это *Президень*!',open,null,{intro:true,aim:'d4'});
  shot(4.25,'После каждого своего хода он *меняет способ движения*.',open,null,{aim:'d4'});
  shot(3.5,'Посмотри на значок в центре. Сначала там *конь*.',open,null,{aim:'d4',targets:['b3','b5','c6','e6','f5','f3','e2','c2']});
  shot(4.65,'Прыгнем буквой «Г». *Две клетки вправо и одну вверх*.',open,'d4f5',{at:1.6,horse:true});
  shot(3.15,'Видишь? На значке уже *ладья*!',jump.after,null,{aim:'f5'});

  chapter('Затем ладья');
  shot(4.3,'Чёрные двинули пешку. Наш значок *остался прежним*.',jump.after,'a7a6',{at:.6,path:true,aim:'f5'});
  shot(4.65,'Теперь ходим *по прямой*. Вверх, вниз, вправо или влево.',rook,null,{aim:'f5',diagonals:['f7','f1','h5','a5']});
  shot(2.9,'Ещё раз прыгнуть конём *не получится*.',rook,null,{bad:['f5','d4'],stop:'d4'});
  shot(3,'Пройдём *вверх* и заберём пешку.',rook,'f5f7',{at:1.05,path:true});
  shot(4.2,'После взятия значок тоже меняется. Теперь там *слон*.',take.after,null,{aim:'f7'});

  chapter('Теперь слон');
  shot(2.65,'Чёрные снова ходят *пешкой*.',take.after,'a6a5',{at:.75,path:true,aim:'f7'});
  shot(3,'Слон ходит и бьёт *по диагонали*.',bishop,null,{aim:'f7',diagonals:['e8','g8','h5','a2']});
  shot(3,'Отойдём на *две клетки влево вниз*.',bishop,'f7d5',{at:1.25,path:true});
  shot(4.15,'Круг замкнулся! *Конь, ладья, слон* и снова *конь*.',circle.after,null,{aim:'d5',targets:['b4','b6','c7','e7','f6','f4','e3','c3']});

  chapter('Кто перепрыгнет?');
  shot(3.65,'На пути своя пешка. *Коню она не мешает*.',leap,null,{aim:'d4',pair:['d5','e6']});
  shot(2.8,'Перепрыгнем пешку и *заберём коня*!',leap,'d4e6',{at:1.1,horse:true});
  shot(4.05,'А если на значке *ладья*? Достанем чёрную ладью?',blocked,null,{pair:['d4','d7']});
  shot(4.75,'Пешка мешает! *Ладья и слон* не перепрыгивают через фигуры.',blocked,null,{bad:['d4','d7'],stop:'d5'});
  shot(3.7,'Зато справа путь свободен. *Забираем коня*!',blocked,'d4g4',{at:1.55,path:true});

  chapter('У каждого свой значок');
  shot(4.05,'Здесь два Президеня. Слева *ладья*, справа *конь*.',pair,null,{steps:['b3','f4']});
  shot(3.25,'Продвинем левого *на две клетки вверх*.',pair,'b3b5',{at:1.12,path:true});
  shot(3.8,'У него появился *слон*. А справа по-прежнему *конь*.',left.after,null,{steps:['b5','f4']});
  shot(2.6,'Чёрные отвечают *пешкой*.',left.after,'a7a6',{at:.7,path:true});
  shot(3.3,'Прыгнем правым Президенем и *заберём коня*!',right,'f4g6',{at:1.2,horse:true});

  chapter('Шах после прыжка');
  shot(3.3,'Можно ли дать шах *за один прыжок*?',line,null,{pair:['d4','f8'],royals:true});
  shot(3.55,'После прыжка появится *ладья*. Куда ей встать?',line,null,{aim:'d4',targets:['f3','f5'],royals:true});
  shot(3.2,'Прыгнем прямо *под короля*. Шах!',line,'d4f5',{at:1.3,horse:true,check:['f5','f8']});
  shot(3.9,'Прыгнули конём, а шах дали *по прямой*, как ладья!',check.after,null,{check:['f5','f8']});

  chapter('Два шаха подряд');
  shot(3.25,'Теперь на значке ладья. *Как дать шах*?',combo,null,{aim:'f5',royals:true});
  shot(4.55,'Берём пешку по прямой. *Слон даёт шах по диагонали*!',combo,'f5g5',{at:.75,path:true,check:['g5','d8']});
  shot(3.3,'Король отошёл. *Дадим ещё один шах*?',first.after,'d8c8',{at:.55,path:true,block:['g5','d8'],escape:true});
  shot(3.55,'Идём по диагонали. На значке снова *конь*!',reply.after,'g5e7',{at:.95,path:true,check:['e7','c8']});
  shot(4.15,'И он сразу бьёт короля буквой «Г». *Снова шах*!',scene(reply.after,'g5e7').after,null,{check:['e7','c8']});
  shot(3.8,'Теперь твой ход! *Попробуй сыграть за Президеня*.',open,null,{intro:true,aim:'d4',end:true});

  return finish([
    {name:'Сначала конь',goal:'Прыгни конём на две клетки вправо и одну вверх.',
      fen:open,answer:'d4f5',chapter:0,tip:'Отсчитай две клетки вправо и одну вверх.',
      action:'Прыжок буквой «Г»!',success:'На значке появилась ладья!'},
    {name:'Затем ладья',goal:'Пройди прямо вверх и забери чёрную пешку.',
      fen:rook,answer:'f5f7',chapter:1,tip:'Нажми на пешку над Президенем.',
      action:'Забираем пешку!',success:'Теперь Президень ходит как слон.'},
    {name:'Теперь слон',goal:'Пройди две клетки по диагонали влево вниз.',
      fen:bishop,answer:'f7d5',chapter:2,tip:'Отсчитай две клетки по диагонали влево вниз.',
      action:'Идём по диагонали!',success:'Круг замкнулся! Снова конь.'},
    {name:'Выбери цель',goal:'Кого достанет ладья? Забери эту фигуру.',
      fen:blocked,answer:'d4g4',chapter:3,tip:'Пешка закрывает ладью. Забери коня справа.',
      action:'Забираем коня!',success:'Конь взят! Дальше ходим слоном.'},
    {name:'Два Президеня',goal:'Забери коня правым Президенем.',
      fen:right,answer:'f4g6',chapter:4,tip:'Прыгни на две клетки вверх и одну вправо.',
      action:'Прыгаем и берём коня!',success:'Справа ладья, а слева всё ещё слон.'},
    {name:'Прыгни с шахом',goal:'Прыгни конём так, чтобы сразу дать шах ладьёй.',
      fen:line,answer:'d4f5',chapter:5,kind:'check',royals:true,tip:'Выбери одну из двух клеток под чёрным королём.',
      action:'Шах по прямой!',success:'Прыгнул конём, дал шах ладьёй!'},
    {name:'Два шаха подряд',goal:'Забери пешку и дай шах по диагонали.',
      fen:combo,answer:'f5g5',chapter:6,kind:'both',royals:true,tip:'Забери пешку справа. На значке появится слон.',
      action:'Шах по диагонали!',reply,replyText:'Король отступил влево. Снова твой ход.',
      next:{name:'Ещё один шах',goal:'Пойди слоном так, чтобы дать шах конём.',
        fen:reply.after,answer:'g5e7',chapter:6,kind:'check',royals:true,tip:'Иди на две клетки по диагонали влево вверх.',
        action:'И снова шах!',success:'Два шаха подряд!'}}
  ],(item,m,answer,pos)=>item.kind==='check'?rules.inCheck(rules.makeMove(pos,m)):m.to===answer.to);
}

const sawHints={
  passed:'Ты проехал сквозь коня. Можно было и встать на его место!',
  direction:'Дальше одного шага можно только по диагонали.',
  edge:'За левой пешкой доска заканчивается.',
  blocked:'На пути две фигуры. Остановись перед второй.',
  occupied:'Издалека нужно пройти насквозь. Выбери пустую клетку за фигурой.',
  ally:'На свою пешку вставать нельзя. Выбери пустую клетку за ней.',
  missed:'Так ты не поставишь шах. Остановись ближе к коню.'
};

function createSawScript(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const open='1k6/8/8/8/3П4/8/8/1K6';
  const step='1k6/8/8/8/3Пp3/8/8/1K6';
  const near='1k6/8/8/4n3/3П4/8/8/1K6';
  const far='1k6/8/5n2/8/3П4/8/8/1K6';
  const ally='7k/8/8/8/4P3/8/6П1/1K6';
  const two='1k6/8/5r2/8/3n4/8/1П6/1K6';
  const tight='1k6/8/8/4r3/3n4/8/1П6/1K6';
  const edge='2k5/p7/5p2/8/3П4/8/8/1K6';
  const side='2k5/p7/1П6/8/8/8/8/1K6';
  const close='8/8/8/8/3П1k2/8/8/1K2R3';
  const line='r7/2k5/8/8/8/8/1П6/7K';
  const threat=['e5','c7','b8'];
  const check=scene(line,'b2e5');
  const block=scene(check.after,'a8b8');
  const combo='8/2k5/8/8/3n4/6r1/1П6/7K';
  const cut=scene(combo,'b2e5');
  const reply=scene(cut.after,'c7b8',{at:.65,path:true,block:threat,escape:true,royals:true});

  chapter('Один шаг');
  shot(3,'Знакомься, это *Пила*!',open,null,{aim:'d4',intro:true});
  shot(3.4,'Вблизи она ходит и бьёт *как король*.',open,null,{aim:'d4',targets:['d5','e5','e4','e3','d3','c3','c4','c5']});
  shot(3.95,'Пешка справа. *Шаг на её место* и пешка наша!',step,'d4e4',{at:1.1,path:true});
  shot(3,'По прямой дальше одной клетки *нельзя*.',open,null,{bad:['d4','d6'],stop:'d6'});
  shot(3.35,'Зато по диагонали можно *из угла в угол*!','1k6/8/8/8/8/8/8/ПK6','a1h8',{at:1.17,path:true,speed:.65});

  chapter('Два способа взять');
  shot(5.05,'Конь рядом по диагонали. Как его забрать? Есть *два способа*!',near,null,{pair:['d4','e5']});
  shot(3.65,'Первый ты уже знаешь. *Встанем на место коня*.',near,'d4e5',{at:1.35,path:true});
  shot(3.6,'Вернём коня. Теперь выберем *клетку за ним*.',near,null,{reset:'d4',from:'d4',targets:['f6']});
  shot(3.9,'Пила проходит *сквозь коня* и снимает его с доски!',near,'d4f6',{at:.72,path:true,speed:.58});
  shot(3.85,'Можно остановиться и дальше. *Коня всё равно заберём*!',near,'d4h8',{at:1.55,reset:'d4',path:true,targets:['f6','g7','h8']});

  chapter('Взятие издалека');
  shot(4.1,'Отодвинем коня. Теперь между нами *пустая клетка*.',far,null,{aim:'e5',pair:['d4','f6']});
  shot(3.2,'Издалека встать на место коня *уже нельзя*.',far,null,{bad:['d4','f6'],stop:'f6'});
  shot(3.65,'Посмотри *за коня*. Там две свободные клетки.',far,null,{from:'d4',aim:'f6',targets:['g7','h8']});
  shot(3.8,'Выбираем первую. *Проезжаем насквозь*!',far,'d4g7',{at:1,path:true,speed:.55});

  chapter('Своя пешка');
  shot(3.3,'А если на пути *своя пешка*?',ally,null,{pair:['g2','e4']});
  shot(2.8,'Встать на неё *нельзя*.',ally,null,{bad:['g2','e4'],stop:'e4'});
  shot(3.15,'Зато можно выбрать *любую клетку за ней*.',ally,null,{from:'g2',targets:['d5','c6','b7','a8']});
  shot(3.8,'Проехали! Своя пешка *осталась на месте*.',ally,'g2c6',{at:.78,path:true,speed:.56});

  chapter('Между фигурами');
  shot(4.15,'Конь и ладья на одной диагонали. Можно взять *обоих*?',two,null,{pair:['d4','f6']});
  shot(3.6,'Нет! За ход проходим *сквозь одну фигуру*.',two,null,{bad:['b2','g7'],stop:'f6'});
  shot(3.3,'Но между ними есть *ровно одна клетка*.',two,null,{from:'b2',targets:['e5']});
  shot(3.65,'Забираем коня и *останавливаемся перед ладьёй*.',two,'b2e5',{at:.75,path:true,speed:.65});
  shot(3.6,'Сдвинем ладью. Теперь за конём *нет места*.',tight,null,{pair:['d4','e5'],bad:['b2','f6'],stop:'e5',at:.65});

  chapter('У края доски');
  shot(3.2,'Две пешки. *Какую можно забрать*?',edge,null,{pair:['a7','f6']});
  shot(4.25,'За левой пешкой *доска заканчивается*. Проехать некуда.',edge,null,{bad:['d4','a7'],stop:'a7',edge:true});
  shot(3.35,'За правой есть место. *Забираем её*!',edge,'d4g7',{at:1.15,path:true,targets:['g7','h8']});
  shot(3.4,'А если подойти к левой пешке *вплотную*?',side,null,{pair:['b6','a7']});
  shot(3.6,'Тогда хватит *одного шага*. Даже на краю!',side,'b6a7',{at:1.2,path:true});

  chapter('Два вида шаха');
  shot(4.25,'Начнём вблизи. Ладья *защищает эти три клетки*.',close,null,{aim:'e1',targets:['e3','e4','e5'],royals:true});
  shot(3.95,'Шагнём под её защиту. *Шах с соседней клетки*!',close,'d4e4',{at:1.05,path:true,check:['e4','f4']});
  shot(3.8,'А теперь дадим шах *издалека*, по диагонали.',line,'b2e5',{at:1.25,path:true,check:threat});
  shot(4.7,'Видишь *пустую клетку за королём*? Туда могла бы проехать Пила.',check.after,null,{check:threat});
  shot(3.4,'Чёрные закрывают эту клетку *ладьёй*.',check.after,'a8b8',{at:1.05,path:true,block:threat});
  shot(3.55,'Пиле негде остановиться. *Шаха больше нет*!',block.after,null,{safe:['c7','b8']});

  chapter('Двойной удар');
  shot(3.6,'Попробуем забрать *коня и ладью* за два хода.',combo,null,{pair:['d4','g3'],royals:true});
  shot(3.55,'Сразу за конём пересекаются *две диагонали*.',combo,null,{aim:'e5',diagonals:['b8','h2'],royals:true});
  shot(3.9,'Проходим сквозь коня. *Шах*!',combo,'b2e5',{at:.76,speed:.62,path:true,check:threat});
  shot(3.6,'А на другой диагонали под ударом *ладья*.',cut.after,null,{check:threat,from:'e5',targets:['h2'],aim:'g3'});
  shot(3.3,'Король уходит *на край доски*.',cut.after,'c7b8',{at:1.08,path:true,block:threat,escape:true});
  shot(3.65,'Выбираем клетку за ладьёй. *Ладья наша*!',reply.after,'e5h2',{at:1.2,path:true,speed:.72,royals:true});
  shot(3.45,'Теперь твой ход! *Попробуй сыграть за Пилу*.',open,null,{aim:'d4',intro:true,end:true});

  return finish([
    {name:'Шаг вправо',chapter:0,fen:step,answer:'d4e4',
      goal:'Забери пешку справа от Пилы. Сделай один шаг.',tip:'Нажми на соседнюю пешку справа.',
      action:'Один шаг вправо!',success:'Пила заняла место пешки. Вблизи она бьёт как король.'},
    {name:'Выбери способ',chapter:1,fen:near,answer:'d4e5',kind:'capture',passSuccess:sawHints.passed,
      goal:'Забери коня шагом или пройди сквозь него.',tip:'Нажми на коня или на любую клетку за ним по диагонали.',
      action:'Конь твой!',success:'Ты занял место коня. Можно было и проехать сквозь него!'},
    {name:'Пройди сквозь коня',chapter:2,fen:far,answer:'d4g7',kind:'capture',
      goal:'Конь уже далеко. Забери его на проходе.',tip:'Нажми на одну из двух пустых клеток за конём.',
      action:'Проходим сквозь коня!',success:'За конём было две клетки. Обе подходят!'},
    {name:'Сохрани пешку',chapter:3,fen:ally,answer:'g2c6',kind:'friend',
      goal:'Пройди по диагонали сквозь белую пешку.',tip:'Выбери любую пустую клетку левее и выше своей пешки.',
      action:'Пешку проехали!',success:'Своя пешка цела. Пила может пройти сквозь союзника.'},
    {name:'Между конём и ладьёй',chapter:4,fen:two,answer:'b2e5',
      goal:'Забери коня и остановись перед ладьёй.',tip:'Нажми на единственную пустую клетку между конём и ладьёй.',
      action:'Останавливаемся за конём!',success:'Конь снят. Чтобы забрать ладью, понадобится ещё один ход.'},
    {name:'Выбери пешку',chapter:5,fen:edge,answer:'d4g7',kind:'capture',
      goal:'Забери пешку, за которой Пиле хватит места.',tip:'Выбери любую из двух клеток за правой пешкой.',
      action:'Правая пешка наша!',success:'За правой пешкой нашлось место для Пилы.'},
    {name:'Шах под защитой',chapter:6,fen:close,answer:'d4e4',kind:'check',royals:true,
      goal:'Подойди вплотную к королю и дай шах под защитой белой ладьи.',tip:'Шагни вправо, вправо вверх или вправо вниз.',
      action:'Шах вблизи!',success:'Шах! Король не может взять Пилу из-за ладьи.'},
    {name:'Забери коня с шахом',chapter:7,fen:combo,answer:'b2e5',kind:'both',royals:true,
      goal:'Забери коня и одновременно дай шах чёрному королю.',tip:'Нажми на первую клетку за конём. Там пересекаются две диагонали.',
      action:'Конь взят. Шах!',reply,replyText:'Король ушёл на край доски. Теперь посмотри на ладью.',
      next:{name:'Забери ладью',chapter:7,fen:reply.after,answer:'e5h2',royals:true,
        goal:'Заверши двойной удар. Пройди сквозь чёрную ладью.',tip:'Выбери пустую клетку справа внизу за ладьёй.',
        action:'Забираем ладью!',success:'Две диагонали, два взятия!'}}
  ],(item,m,answer,pos)=>{
    if(item.kind==='capture') return rules.capturedSquare(pos,m)===rules.capturedSquare(pos,answer);
    if(item.kind==='friend') return m.cross===answer.cross;
    if(item.kind==='check') return rules.inCheck(rules.makeMove(pos,m));
    return m.to===answer.to;
  });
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

// The purple square is evaluated from the current position, including after
// the opponent moves. Examples use the same moves as a real game.
function createJokerScript(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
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
  const bird='7k/8/8/8/1F1J1p2/8/8/K7';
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
  shot(5.65,'Чикенбрежник второго уровня ходит *до двух клеток по прямой*. Джокер тоже!',bird,'d4f4',{path:true,at:2.25});
  shot(3.9,'А вот расти и откладывать яйца Джокер *не умеет*.',scene(bird,'d4f4').after,null,{aim:'f4'});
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
function createChickenScript(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
  const first='7k/8/8/8/3A4/8/8/K7';
  const take='7k/8/8/3p4/3A4/8/8/K7';
  const busy='7k/8/8/2p1P3/3A4/8/8/K7';
  const laid=scene(first,'d4e5').after;
  const waiting=scene(laid,'h8g8').after;
  const danger='4r2k/8/8/8/3A4/8/8/K7';
  const exposed=scene(danger,'d4e5').after;
  const hatch='7k/8/8/4E3/3A4/8/8/K7 w - - 0 1 - d410,e51';
  const chicks=scene(hatch,'d4d5').after;
  const siblings=scene(chicks,'h8g8').after;
  const parent='3r3k/8/8/4E3/3A4/8/8/K7 b - - 0 1 - d411,e51';
  const shield='7k/1r6/8/8/8/8/A7/K2r4 w - - 0 1';
  const pair='7k/8/8/8/3AA3/8/8/K7';
  const unlike='7k/8/8/8/3AF3/8/8/K7';
  const rival='7k/8/8/8/3Aa3/8/8/K7';
  const second='7k/8/8/8/3F4/8/8/K7';
  const rook='7k/8/3r4/8/3F4/8/8/K7';
  const wall='7k/8/3r4/3P4/3F4/8/8/K7';
  const upgrade='7k/8/8/8/3F1F2/8/8/K7';
  const third='7k/8/8/8/3V4/8/8/K7';
  const high='7k/8/8/3P4/3V4/8/8/K7';
  const max='7k/8/8/8/3VV3/8/8/K7';
  const fork='8/6k1/8/2F1F3/8/6r1/8/K7';
  const check=scene(fork,'c5e5').after;
  const reply=scene(check,'g7h8',{at:.55,path:true,royals:true});
  const attack=[['e5','g7'],['e5','g3']];
  const save={royals:true,shield:true};

  chapter('Первый уровень');
  shot(2.8,'Знакомься, это *Чикенбрежник*!',first,null,{intro:true,aim:'d4'});
  shot(4.3,'В начале партии у тебя может быть только *один* Чикенбрежник.',first,null,{aim:'d4'});
  shot(4.2,'Видишь голубую полоску? Это *первый уровень*.',first,null,{focus:'d4',rank:true});
  shot(5,'Он ходит на одну клетку. *Вверх, вниз, влево или вправо*.',first,null,{show:'walk'});
  shot(3.85,'И так же бьёт. Шаг вперёд, и *пешка наша*!',take,'d4d5',{path:true,at:1.65});
  shot(3.35,'Сразу на две клетки *пока нельзя*.',first,null,{bad:['d4','d6'],stop:'d6',at:.7});

  chapter('Как отложить яйцо');
  shot(4.6,'А что за значки по диагонали? Здесь можно *отложить яйцо*!',first,null,{show:'eggs'});
  shot(4.3,'Выберем клетку справа вверху. Смотри, *вот и яйцо*!',first,'d4e5',{path:true,at:1.67});
  shot(5.55,'Чикенбрежник остался на месте. Свой ход мы уже сделали. *Ход чёрных*.',laid,null,{aim:'d4'});
  shot(6.15,'А можно отложить яйцо на чёрную пешку? *Нет*. И забрать её по диагонали нельзя.',busy,null,{bad:['d4','c5'],stop:'c5',at:1.4});
  shot(5.4,'Справа своя пешка. Эта клетка тоже занята. *Выберем свободную*.',busy,'d4e3',{aim:'e5',show:'eggs',path:true,at:2.55});

  chapter('Два счётчика');
  shot(5.3,'На яйце число *десять*. Через десять твоих ходов из него вылупится птенец.',laid,null,{focus:'e5'});
  shot(4.2,'Соперник двинул короля. На яйце *по-прежнему десять*.',laid,'h8g8',{royals:true,at:.57,path:true,focus:'e5'});
  shot(4.3,'А теперь сходим своим королём. Осталось *девять*!',waiting,'a1b1',{royals:true,at:1.68,path:true,focus:'e5'});
  shot(4.8,'Можно ходить *любой своей фигурой*. Ходы соперника не считаются.',scene(waiting,'a1b1').after,null,{focus:'e5'});
  shot(6.8,'А число на Чикенбрежнике? Следующее яйцо он отложит *на твоём пятнадцатом ходу после кладки*.',waiting,null,{focus:'d4'});
  shot(4.15,'Пока число не исчезло, *второе яйцо отложить нельзя*.',waiting,null,{bad:['d4','c5'],stop:'c5',at:1.35});
  shot(3.9,'А ходить и забирать фигуры *можно как обычно*.',waiting,'d4d5',{path:true,at:1.24});
  shot(4.75,'Перенесёмся вперёд. На яйце *единица*. Остался один ход!',hatch,null,{focus:'e5'});
  shot(4.3,'Шагнём вперёд… Скорлупа треснула! Теперь у нас *двое*!',hatch,'d4d5',{at:.74,path:true});
  shot(5.1,'Малыш всегда начинает с *первого уровня*. Даже если родитель уже вырос.',chicks,null,{focus:'e5',rank:true});
  shot(3.85,'Чёрные ходят. А кто теперь может отложить яйцо?',chicks,'h8g8',{at:.5,royals:true,path:true});
  shot(4.8,'У каждого свой счётчик. Родитель ещё ждёт, а *малыш уже может*!',siblings,'e5f6',{path:true,at:2.75});

  shot(6,'Прошло ещё несколько ходов. *Счётчик исчез*. Родитель снова может отложить яйцо!', '6k1/8/5E2/3AA3/8/8/8/K7 w - - 0 1 - f66,e520','d5c6',{path:true,at:2.9});

  chapter('Яйцо под ударом');
  shot(4.8,'Яйцо *не ходит и не бьёт*. Что будет, если оставить его под ударом?',danger,'d4e5',{path:true,at:.82});
  shot(4.25,'Ладья забирает яйцо. Птенец из него *уже не вылупится*.',exposed,'e8e5',{at:1.08,path:true});
  shot(5.05,'А если заберут *самого Чикенбрежника*? Смотри, яйцо осталось!',parent,'d8d4',{at:1.74,path:true,focus:'e5'});
  shot(5.15,'Остался один ход. Подвинем короля. *Птенец всё равно вылупился!*',scene(parent,'d8d4').after,'a1b1',{at:1.75,path:true,royals:true});
  shot(4.5,'И свои фигуры через яйцо не пройдут. *Не закрой себе дорогу!*','7k/8/8/8/3FEp2/8/8/K7',null,{bad:['d4','f4'],stop:'e4',at:1.12});
  shot(4.15,'А может ли яйцо спасти короля? *Шах от ладьи*!',shield,null,save);
  shot(4.8,'Королю некуда идти. Но между ним и ладьёй есть *пустая клетка*.',shield,null,{...save,empty:'b1'});
  shot(4.8,'Отложим туда яйцо. Оно перекрыло путь ладье. *Шаха нет!*',shield,'a2b1',{...save,at:1.18,path:true});

  chapter('Как объединить двоих');
  shot(5,'Поставим одного Чикенбрежника на клетку другого. *Они объединились!*',pair,'d4e4',{path:true,at:2.28});
  shot(4,'Две зелёные полоски. Это уже *второй уровень*!',scene(pair,'d4e4').after,null,{focus:'e4',rank:true});
  shot(4.45,'Первый и второй? *Не получится*. Уровни должны совпадать.',unlike,null,{bad:['d4','e4'],stop:'e4',at:.84});
  shot(5.2,'А если рядом чёрный? Мы просто *заберём его*. Уровень не изменится.',rival,'d4e4',{path:true,at:1.8});
  shot(4.15,'Помнишь наших птенца и родителя? Давай *объединим их*.',siblings,'d5e5',{at:2.24,path:true});
  shot(6.25,'У птенца счётчика не было. Но *ждать всё равно придётся*. Всегда остаётся большее число.',scene(siblings,'d5e5').after,null,{focus:'e5'});

  chapter('Второй уровень');
  shot(4.4,'Теперь можно ходить и бить по прямой *на одну или две клетки*.',second,null,{show:'walk'});
  shot(3.65,'До ладьи две клетки. *Заберём её!*',rook,'d4d6',{at:1.52,path:true});
  shot(4.2,'А если на пути пешка? *Перепрыгнуть через неё нельзя*.',wall,null,{bad:['d4','d6'],stop:'d5',at:1.35});
  shot(5,'По диагонали всё как раньше. На соседней клетке можно *отложить яйцо*.',second,'d4c3',{path:true,at:2.68,show:'eggs'});
  shot(4.7,'Соединим двух Чикенбрежников второго уровня. Получим *третий*!',upgrade,'d4f4',{path:true,at:2.14});
  shot(3.75,'Выше уже некуда. *Четвёртого уровня нет*.',max,null,{bad:['d4','e4'],stop:'e4',at:.85});

  chapter('Третий уровень');
  shot(4.4,'Три золотые полоски! Теперь можно ходить и *по диагонали*.',third,null,{show:'walk'});
  shot(3.8,'Но по-прежнему не дальше *двух клеток*.',third,null,{bad:['d4','g7'],stop:'g7',at:.72});
  shot(4.9,'Нажмём на соседнюю диагональ. Чикенбрежник *сам перейдёт туда*.',third,'d4e5',{path:true,at:1.85});
  shot(4.65,'А куда делись яйца? Теперь их можно откладывать *ходом коня*!',third,null,{show:'eggs'});
  shot(4.55,'Две клетки вверх и одна вправо. Даже пешка *не помешает*.',high,'d4e6',{path:true,at:2.26,elbow:'d6'});
  shot(5.35,'Через пешку перелетело *яйцо*. Сам Чикенбрежник так прыгать не умеет.',scene(high,'d4e6').after,null,{aim:'d4',focus:'e6'});

  shot(4.9,'А вот на пути слон. При обычном ходе *перепрыгнуть через него нельзя*.','k7/8/5p2/4B3/3V4/8/8/K7',null,{bad:['d4','f6'],stop:'e5',at:1.12});

  chapter('Шах и выигрыш ладьи');
  shot(5,'Можно ли дать шах и напасть на ладью? Пока у обоих *второй уровень*.',fork,null,{royals:true,pair:['g7','g3']});
  shot(4.2,'Объединим их. Теперь можно бить по диагонали. *Шах!*',fork,'c5e5',{at:1.16,path:true,royals:true,attack});
  shot(3.9,'Под ударом сразу *король и ладья*.',check,null,{royals:true,attack});
  shot(3.15,'Король уходит в угол.',check,'g7h8',{royals:true,at:.68,path:true});
  shot(4,'А мы идём на две клетки по диагонали и *забираем ладью*!',reply.after,'e5g3',{royals:true,at:1.63,path:true});
  shot(3.75,'Теперь попробуй поиграть за *Чикенбрежника*.',first,null,{intro:true,aim:'d4',end:true});

  return finish([
    {name:'Забери пешку',goal:'Забери чёрную пешку. Шагни на одну клетку по прямой.',
      fen:take,answer:'d4d5',chapter:0,tip:'Нажми на чёрную пешку прямо над Чикенбрежником.',
      action:'Шаг вперёд!',success:'На первом уровне Чикенбрежник бьёт на одну клетку по прямой.'},
    {name:'Отложи яйцо',goal:'Обе верхние диагонали заняты. Отложи яйцо на свободную клетку.',
      fen:busy,answer:'d4e3',chapter:1,anyEgg:true,tip:'Нажми на любой из двух значков яйца внизу.',
      action:'Появилось яйцо!',success:'Чикенбрежник остался на месте. Теперь ход соперника.'},
    {name:'Помоги птенцу вылупиться',goal:'На яйце осталась единица. Шагни вперёд, чтобы встать слева от птенца.',
      fen:hatch,answer:'d4d5',chapter:2,tip:'Нажми на голубую точку прямо над Чикенбрежником.',
      action:'Скорлупа треснула!',success:'Десятый ход! Вылупился ещё один Чикенбрежник первого уровня.'},
    {name:'Спаси короля',goal:'Ладья дала шах. Отложи яйцо между ладьёй и белым королём.',
      fen:shield,answer:'a2b1',chapter:3,...save,tip:'Нажми на клетку справа от белого короля.',
      action:'Яйцо закрыло короля!',success:'Ладья не может бить сквозь яйцо. Шаха больше нет!'},
    {name:'Получи второй уровень',goal:'Объедини двух белых Чикенбрежников первого уровня.',
      fen:pair,answer:'d4e4',chapter:4,tip:'Нажми на второго белого Чикенбрежника справа.',
      action:'Двое стали одним!',success:'Две зелёные полоски! Теперь можно ходить на две клетки.'},
    {name:'Забери ладью',goal:'Забери чёрную ладью за один ход Чикенбрежником второго уровня.',
      fen:rook,answer:'d4d6',chapter:5,tip:'Нажми на ладью на две клетки выше Чикенбрежника.',
      action:'Две клетки вперёд!',success:'Путь был свободен. Чикенбрежник добрался до ладьи.'},
    {name:'Перебрось яйцо',goal:'Отложи яйцо через пешку. Отсчитай две клетки вверх и одну вправо.',
      fen:high,answer:'d4e6',chapter:6,elbow:'d6',tip:'Выбери верхний значок яйца справа от пешки.',
      action:'Яйцо перелетело через пешку!',success:'На третьем уровне яйцо можно отложить ходом коня.'},
    {name:'Дай шах объединением',goal:'Объедини двух белых Чикенбрежников, чтобы дать шах и напасть на ладью.',
      fen:fork,answer:'c5e5',chapter:7,reply,attack,royals:true,
      action:'Третий уровень. Шах!',replyText:'Чёрный король уходит в угол.',
      tip:'Перемести левого Чикенбрежника на клетку правого.',
      next:{name:'Забери ладью по диагонали',goal:'Король ушёл. Забери чёрную ладью ходом по диагонали.',
        fen:reply.after,answer:'e5g3',chapter:7,royals:true,tip:'Нажми на ладью справа внизу.',
        action:'Забираем ладью!',success:'Ты дал шах объединением и выиграл ладью!'}}
  ],(item,m,answer)=>item.anyEgg?!!m.lay:m.to===answer.to);
}

function createMezhnikScript(rules) {
  const {scene,chapter,shot,finish}=lessonScript(rules);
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
  const bird=loaded('7k/8/8/8/3M4/8/8/K7','d4',{piece:'wF',brood:8});
  const mimic=loaded('7k/8/8/8/3M1n2/8/8/K7','d4','wJ');
  const nested=loaded('7k/8/8/8/3MM3/8/8/K7','e4','wN');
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
  shot(4.8,'А вот чёрное яйцо. Проглотим его. *Птенца уже не будет*.','7k/8/8/4e3/3M4/8/8/K7','d4e5',{at:1.71,path:true});
  shot(4.7,'А если внутри уже была ладья? Заберём пешку *ходом ладьи*.',fed,'d4d6',{path:true,at:2.08});
  shot(4.7,'Пешка исчезла. *Ладья осталась* и по-прежнему даёт свои ходы.',play(fed,'d4d6'),null,{inspect:true,marks:'d6'});
  shot(5.75,'Кирпич соперника тоже можно съесть. *Ни кирпич, ни яйцо внутри не останутся*.','7d/8/8/4w3/3M4/8/8/K7','d4e5',{at:1.56,path:true});
  shot(4.55,'*Королей глотать нельзя*. Даже своего короля внутрь не спрячешь.',king,null,{bad:['d4','d3'],stop:'d3',royals:true,at:.65});

  chapter('Особые фигуры внутри');
  shot(4.35,'Внутри Гребзбергер. Выберем *пустую клетку за конём*.',pass,null,{from:'d4',targets:['g4','h4']});
  shot(4.6,'Проходим сквозь коня… Теперь *он тоже внутри*!',pass,'d4g4',{path:true,at:1,speed:.75});
  shot(6.7,'А вот Чикенбрежник второго уровня. Можно ходить на две клетки, но *откладывать яйца нельзя*.',bird,null,{marks:'d4'});
  shot(5.15,'Шагнём вправо. *Чикенбрежник остаётся внутри*.',bird,'d4e4',{path:true,at:1.25});
  shot(5.8,'С Джокером внутри смотрим, кто рядом с самим Межником. В квадрате *чёрный конь*.',mimic,null,{field:true});
  shot(3.55,'Значит, Межник тоже может *прыгнуть как конь*.',mimic,'d4e6',{at:1.52,path:true});
  shot(4.5,'А можно проглотить *другого Межника*? В правом уже сидит конь.',nested,null,{aim:'e4'});
  shot(4.15,'Можно! Теперь левый Межник *получил и ходы коня*.',nested,'d4e4',{path:true,at:.78});
  shot(3.8,'Чёрные отвечают. Попробуем прыгнуть.',packed,'h8g8',{at:.45,royals:true,path:true});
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
  const castle='k7/8/8/8/8/8/8/4D2R';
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
  const second=play(again,'d4d6'),two=play(second,'g8h8');
  const third=play(two,'d4b4');
  const danger='7k/8/8/8/r1W1D1W1/8/8/8 w - - 0 1 - - c4';
  // Three positions from the Dublded film. Each response is played by the match rules.
  const pawn='2d5/pp3p2/2p2n2/8/2P4P/1P2D3/P2N2p1/8';
  const stop=play(pawn,'e3g1'),approach=play(stop,'c8b8');
  const close=play(approach,'e3f2'),take=play(close,'b8a8');
  const trap='r6d/2p1pppp/8/3B4/7N/4P3/PP4PP/1RD5 b - - 0 1';
  const raid=play(trap,'a8a2'),caught=play(raid,'c1a3');
  const reply=scene(caught,'a2a3',{path:true,at:.52});
  const mate='5RWd/1p4pp/2p5/3p4/1P1P4/r1P1W3/5PPP/6D1 b - - 0 1 - - g8';
  const last=play(mate,'a3a1'),won=play(last,'g1e1');
  const checkLine=[['d8','d4']],blocked=[['d8','d6','safe']];
  const openLine=[['a4','h4']],cut=[['a4','c4','warn']];
  const attack=[['a1','g1']],cover=[['a1','e1','safe']],win=[['f8','h8']];
  const build={ring:true,path:true},delay={at:.58,path:true};

  chapter('Король с кирпичами');
  shot(4.8,'Можно ли поставить мат кирпичом? Смотри, как это делает *Дубльдед*!',mate,null,{aim:'g1',order:true});
  shot(5.05,'Он занимает место *короля*. Если ему поставят мат, мы проиграем.',open,null,{aim:'d4',intro:true});
  shot(4.2,'Дубльдед ходит на *одну клетку* в любую сторону.',open,null,{walk:true});
  shot(3.9,'И бьёт так же. Заберём коня *по диагонали*.',knight,'d4e5',{path:true,at:1.65});
  shot(5.65,'А если коня защищает ладья? Брать нельзя. Дубльдед попадёт *под шах*.',guarded,null,{lines:[['e8','e5']],bad:['d4','e5'],stop:'e5',at:1.7});
  shot(4.95,'А можно сделать рокировку? Посмотри, что будет, если нажать *сюда*.',castle,null,{aim:'e1',spot:'g1'});
  shot(4.9,'Вместо рокировки появился *кирпич*! Дубльдед остался на месте.',castle,'e1g1',{path:true,at:.32});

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

  chapter('Какой кирпич исчезнет');
  shot(5.05,'У каждого игрока может быть *два своих кирпича*. Ставим первый справа.',open,'d4f4',{path:true,at:2.4});
  shot(3.75,'Чёрные ходят королём. Теперь снова наш ход.',first,'h8g8',{...delay,royals:true});
  shot(3.3,'Поставим *второй* кирпич сверху.',again,'d4d6',{path:true,at:.92,order:true});
  shot(3.85,'Король вернулся. Какой кирпич мы поставили *раньше*?',second,'g8h8',{...delay,order:true,royals:true});
  shot(4.2,'Правый! Он отмечен *единицей*. Следи за ним.',two,null,{aim:'f4',order:true});
  shot(4.6,'Ставим *третий* кирпич слева. Первый рассыпается!',two,'d4b4',{path:true,at:1.21,order:true});
  shot(4.45,'Верхний теперь самый старый. В следующий раз исчезнет *он*.',third,null,{order:true,aim:'d6'});
  shot(6,'А здесь первый кирпич закрывает нас от ладьи. Третий ставить *нельзя*. Откроется шах.',danger,null,{order:true,lines:cut,expose:['a4','e4'],denied:'e6'});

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

  chapter('Мат кирпичом');
  shot(5.15,'А теперь тот самый мат. Наверху наш *первый кирпич*. Второй внизу.',mate,null,{order:true,aim:'g8'});
  shot(4.5,'Посмотри на белую ладью. Ей мешает *наш же кирпич*.',mate,null,{order:true,lines:[['f8','g8','warn']],aim:'f8'});
  shot(3.75,'Ход чёрных. Ладья спускается вниз. *Шах!*',mate,'a3a1',{path:true,at:.93,then:attack,alarm:'g1'});
  shot(5.4,'Сверху свои пешки. А слева и справа бьёт ладья. *Уйти некуда*.',last,null,{lines:[['a1','h1']],cage:['f2','g2','h2'],dangerAt:'g1'});
  shot(4.65,'Есть *единственный ход*. Куда поставить кирпич, чтобы закрыться?',last,null,{ring:true,lines:attack,order:true});
  shot(4.85,'На две клетки влево! *Третий кирпич* закрывает нас от ладьи.',last,'g1e1',{path:true,at:1.52,order:true,lines:attack,then:cover});
  shot(4.8,'А наверху исчез самый первый кирпич. *Белая ладья даёт шах!*',won,null,{lines:win,missing:'g8',dangerAt:'h8'});
  shot(6.1,'Почему чёрные не поставят кирпич между ними? Эта клетка *слишком близко* к Дубльдеду.',won,null,{ring:'h8',lines:win,denied:'g8'});
  shot(4.8,'Снизу свои пешки. Подойти к ладье нельзя. *Мат!*',won,null,{lines:win,cage:['g7','h7','g8'],dangerAt:'h8',finishWall:true});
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
    {name:'Замени первый кирпич',goal:'Поставь третий кирпич на две клетки влево. Следи за кирпичом с единицей.',
      fen:two,chapter:4,answer:'d4b4',order:true,tip:'Нажми на второй квадрат слева от Дубльдеда.',
      action:'Первый кирпич исчез!',success:'Осталось два кирпича. Теперь самый старый стоит сверху.'},
    {name:'Останови пешку',goal:'Чёрная пешка идёт вниз. Поставь кирпич так, чтобы она не превратилась в ферзя.',
      fen:pawn,chapter:5,answer:'e3g1',tip:'Выбери пустую клетку прямо под чёрной пешкой.',
      action:'Дорога закрыта!',success:'Пешка бьёт по диагонали. Кирпич прямо перед собой она взять не может.'},
    {name:'Поймай ладью',goal:'Слон напал на чёрную ладью. Поставь кирпич так, чтобы ладья не ушла вверх.',
      fen:raid,chapter:6,answer:'c1a3',lines:[['d5','a2']],reply,replyText:'Ладья забрала кирпич. Теперь наш ход.',
      tip:'Поставь кирпич прямо над чёрной ладьёй.',action:'Ловушка готова!',
      next:{name:'Забери ладью',goal:'Теперь ходи белой пешкой. Забери ладью, которая съела кирпич.',
        fen:reply.after,chapter:6,answer:'b2a3',tip:'Нажми на чёрную ладью слева вверху от пешки.',
        action:'Ладья наша!',success:'Пешка защищала кирпич. За него мы получили целую ладью!'}},
    {name:'Поставь мат',goal:'Ладья даёт шах. Закройся третьим кирпичом и открой путь своей ладье наверху.',
      fen:last,chapter:7,answer:'g1e1',lines:attack,then:[...cover,...win],order:true,alarm:'h8',finishWall:true,
      tip:'Выбери клетку на две клетки левее белого Дубльдеда.',
      action:'Закрываемся. А наверху мат!',success:'Старый кирпич исчез. Твоя ладья поставила мат!'}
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
  chapter('Где броня не спасёт');
  shot(3.6,'Ферзь бьёт *по диагонали*. Броня держит!',queen,null,{bad:['f6','d4'],stop:'d4',at:.62,armor:'d4'});
  shot(3.3,'А если переставить ферзя *прямо над пешкой*?',file,null,{shift:['f6','d6'],threatLine:['d6','d4']});
  shot(3.95,'Теперь он берёт её *по прямой*. Так может и ладья.',file,'d6d4',{at:1.08,path:true});
  shot(4.15,'А конь прыгает *буквой «Г»*. Тут броня тоже не спасёт.',jump,'e6d4',{at:1.32,horse:true});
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
    {name:'Обойди броню',chapter:3,fen:'6k1/8/3р1р2/8/3Q4/8/8/1K6',answer:'d4d6',
      goal:'Забери ферзём одну из двух пешек-рыцарей.',tip:'По диагонали броня крепкая. Бей прямо вверх.',
      action:'Ферзь бьёт по прямой.',success:'Ты нашёл слабое место в броне!'},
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
