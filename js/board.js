'use strict';

// Legacy sprites are used only in archived games.
const prezidenMoves={
  n:{icon:'knight',now:'конь',next:'ладья'},
  r:{icon:'rook',now:'ладья',next:'слон'},
  b:{icon:'bishop',now:'слон',next:'конь'}
};

// Called only after a failed attempt. Ask the engine about check before
// explaining geometry so a pinned piece gets the actual reason for the miss.
function explainMove(rules,pos,from,to) {
  const {board,turn}=pos, piece=board[from], target=board[to];
  const kind=piece[1], name=rules.sqName(to);
  if (pos.stun?.[from]) return 'Фигура оглушена торпедой и пропускает ход.';
  if (kind==='E') return 'Яйцо не ходит. Дождитесь вылупления.';
  if (kind==='W') return 'Кирпичом управляет Дубльдед. Выберите его.';
  if (piece[0]!==turn) return turn==='w'?'Сейчас ход белых.':'Сейчас ход чёрных.';
  if (rules.pseudoMoves(pos).some(m=>m.from===from && m.to===to)) {
    if (kind==='S') return 'На '+name+' Светогор окажется под ударом.';
    if (rules.isRoyal(piece) && kind!=='D') return 'На '+name+' король окажется под ударом.';
    return rules.inCheck(pos)?'Шах! Этот ход не спасает короля.':'Этот ход оставит своего короля под шахом.';
  }
  if (rules.isFrozen(board,from)) return 'Замороженная фигура может только взять Фричиху, если позволяет её ход.';
  if (kind==='Ф') return 'Фричиха прыгает ровно на две клетки по прямой и только на пустое поле.';
  if (kind==='S' && !rules.isRoyal(target)) return 'Светогор может шагнуть только на соседнюю клетку, даже если там своя фигура.';
  if (target===turn+'К') return 'Сквозь свой Камень можно пройти, но остановиться на нём нельзя.';
  if (target?.[1]==='К' && !rules.isRoyal(piece)) return 'Камень может взять только вражеский король.';
  if (kind==='К') {
    if (rules.rowOf(from)===(turn==='w'?0:7)) return 'На краю доски Камень не превращается. Шагни на одну пустую клетку вбок.';
    return 'Камень не бьёт. Он шагает на одну клетку вперёд или вбок.';
  }
  if (target?.[0]===turn) return 'На '+name+' стоит своя фигура. Выберите другую клетку.';
  if (rules.isRoyal(target)) return 'Короля не берут. Чтобы победить, поставьте мат.';
  const dx=to%8-from%8, dy=(to>>3)-(from>>3);
  const x=Math.abs(dx), y=Math.abs(dy), distance=Math.max(x,y);
  const forward=dy*(turn==='w'?-1:1);
  const line=!x || !y, diagonal=x===y;
  if (diagonal && target?.[1]==='Р') return 'Броня защищает пешку-рыцаря от ударов по диагонали.';
  if (kind==='П') return 'Пила прыгает ровно на две клетки по прямой или диагонали.';
  if (kind==='D' && distance===2 && !target && pos.firstWall?.[turn]!=null) return 'У тебя уже два кирпича. Сначала убери один из них.';
  const castle=kind==='K' && !y && x===2 && from===(turn==='w'?60:4);
  if (castle) {
    if (rules.inCheck(pos)) return 'При шахе рокировка запрещена.';
    const side=dx>0?'K':'Q';
    if (!pos.castling.includes(turn==='w'?side:side.toLowerCase())) return 'Право на рокировку в эту сторону потеряно.';
    const rook=from+(dx>0?3:-4);
    if (board[rook]!==turn+'R' || pos.stun?.[rook] || rules.isFrozen(board,rook)) return 'Для рокировки нужна своя активная ладья в углу.';
    for(let i=from+Math.sign(dx);i!==rook;i+=Math.sign(dx)) {
      if (board[i]) return 'Рокировке мешает фигура на '+rules.sqName(i)+'.';
    }
    return 'При рокировке король не может пересекать битое поле.';
  }
  if (kind==='Æ' && distance===1) return 'Амазонка не ходит и не бьёт на восьми соседних клетках.';
  if (kind==='O' && target) return 'Гребзбергер должен остановиться на пустой клетке за фигурой.';
  if (kind==='Р' && !x && forward>1) return 'Пешка-рыцарь даже в начале шагает только на одну клетку.';
  if ('PTLР'.includes(kind)) {
    if (forward<=0) return 'Пешки ходят только вперёд.';
    if (x===1 && y===1 && !target) return 'Пешка идёт наискосок только при взятии. Здесь нет цели.';
    if (x) return 'Пешка бьёт на одну клетку по диагонали вперёд.';
    if (target) return 'Впереди фигура. Пешка не может взять её прямым ходом.';
    if (kind==='P' && y===2 && (from>>3)!==(turn==='w'?6:1)) return 'Двойной ход пешки возможен только с начального ряда.';
  }
  if ((line && 'PTLR'.includes(kind)) || (diagonal && 'BI'.includes(kind)) ||
      ((line || diagonal) && 'QÆ'.includes(kind))) {
    const step=Math.sign(dx)+8*Math.sign(dy);
    for (let at=from+step;at!==to;at+=step)
      if (board[at] && board[at]!==turn+'К') return 'Путь перекрыт на '+rules.sqName(at)+'. Перепрыгнуть эту фигуру нельзя.';
  }
  if (rules.birdLevel(piece)) {
    if (pos.brood?.[from] && (diagonal || x*y===2)) return 'Чикенбрежник пока не может отложить новое яйцо.';
    return ['','Первый уровень — шаг по прямой или яйцо по диагонали.','Второй уровень — до двух клеток по прямой или яйцо по диагонали.','Третий уровень — до двух клеток как ферзь или яйцо ходом коня.'][rules.birdLevel(piece)];
  }
  return ({
    P:'Пешка идёт на одну клетку, с начальной позиции — на одну или две.',
    T:'Торпеда начинает с хода на одну, две или три клетки вперёд.',
    L:'После старта торпеда идёт максимум на две клетки вперёд.',
    I:'Пешеход шагает по диагонали. Две клетки вперёд доступны только на старте без взятия.',
    K:'Король ходит на одну клетку в любом направлении.',
    N:'Конь ходит буквой «Г» — две клетки в одну сторону и одна вбок.',
    B:'Слон ходит только по диагонали.', R:'Ладья ходит по горизонтали или вертикали.',
    Q:'Ферзь ходит по прямой или по диагонали.', Æ:'Амазонка ходит как ферзь или конь, кроме соседних клеток.',
    D:'Дубльдед шагает как король и строит стену на пустой клетке через одну.',
    J:'Джокер ходит как король. Среди фигур в квадрате 5×5 нет подходящего хода для копирования.',
    M:'Межник шагает как король. Джокер, пешки и кирпичи не дают ему новых ходов.',
    O:'Гребзбергер идёт по прямой сквозь не более чем одну фигуру.'
  })[kind] ?? 'Для этой фигуры доступны только подсвеченные клетки.';
}

// Matches and the lesson canvas both use 100 units per square.
function jokerArc([x,y],[tx,ty],side=8) {
  const dx=tx-x,dy=ty-y,length=Math.hypot(dx,dy)||1;
  const mx=(x+tx)/2,my=(y+ty)/2;
  const bend=Math.min(136,38+.48*length)/length;
  const bx=dy*bend,by=-dx*bend;
  // The arc peaks halfway from the midpoint to the control point.
  const edge=side*100-15;
  const outside=v=>v<15 || v>edge;
  const sign=outside(mx+bx/2)||outside(my+by/2)?-1:1;
  return [mx+sign*bx,my+sign*by];
}

function createBoard(arena, rules, submit, promote, chooseAction, onSelect) {
  const grid=arena.querySelector('.squares');
  const layer=arena.querySelector('.pieces');
  const seal=arena.querySelector('.move-seal');
  const kinds={Ф:'frichikha',Æ:'amazon',O:'grebzberger',П:'saw',M:'mezhnik',U:'chikipibarunya',P:'pawn',К:'stone',Р:'knightPawn',I:'pedestrian',T:'torpedo',L:'torpedo',N:'knight',B:'bishop',R:'rook',Q:'queen',K:'king',J:'joker',S:'svetogor',D:'dublded',W:'brick',A:'chicken',F:'chicken2',V:'chicken3',E:'egg'};
  const phaseOf=piece=>rules.isPreziden(piece) && prezidenMoves[rules.movementType(piece)];
  const image=piece=>rules.isPreziden(piece) ? ('assets/chess/'+(piece[0]==='w'?'white':'black')+'-preziden.svg#')+phaseOf(piece).icon :
    pieceArt(piece[0],kinds[piece[1]]);
  const label=piece=>piece[1]==='W' ? 'Кирпич' : piece[1]==='E' ? 'Яйцо' :
    rules.isPreziden(piece) ? 'Президень' :
    rules.birdLevel(piece) ? armyCatalog.chicken.name+', уровень '+rules.birdLevel(piece) : armyCatalog[kinds[piece[1]]].name;
  const squares=[], men=new Map();
  let mate;
  const warning=document.createElement('div');
  warning.className='move-warning';
  warning.setAttribute('role','status');
  let warningTimer;
  // Keep the clocks still. Use the gap below the moves only when the
  // complete explanation fits between the opponent and the notation.
  new ResizeObserver(()=>{
    if (!warning.isConnected || motion.wide.matches) return;
    const seats=warning.parentElement;
    const gap=seats.querySelector('.opponent').getBoundingClientRect().top
      -seats.querySelector('.moves').getBoundingClientRect().bottom;
    warning.classList.toggle('below-moves',gap>=warning.offsetHeight+10);
  }).observe(warning);
  function warn(text) {
    if (game?.onWarning) return game.onWarning(text);
    clearTimeout(warningTimer);
    warning.textContent=text;
    arena.closest('.game-setup').querySelector('.player').before(warning);
    warningTimer=setTimeout(()=>warning.remove(),3800);
  }
  let game, focus, press, selected=null, options=[], hovered=null, pending=null;
  let rivalFrom=null;
  const rivalTargets=new Set();
  // Engine squares keep an eight-file stride even on a smaller training board.
  const side=rules.size,offset=(8-side)*8,corner=56+side-1;
  const view=i=>game.human==='w'?i-offset:corner-i;
  const square=i=>game.human==='w'?i+offset:corner-i;
  const x=i=>view(i)%8, y=i=>view(i)>>3;
  const mine=i=>(game.lessonFrom==null || game.lessonFrom===i) && !game.pos.stun?.[i] &&
    (!rules.isFrozen(game.pos.board,i) || game.status.moves?.some(m=>m.from===i)) && game.pos.board[i]?.[0]===(game.local?game.pos.turn:game.human) && !'WE'.includes(game.pos.board[i][1]);
  const stationary=move=>move.lay || move.wall==='build' || move.wall==='remove';
  const ready=()=>game && !game.status.over && (game.local || game.pos.turn===game.human) && !pending;
  function canInspectRival(i) {
    if (!submit || !game || game.status.over || pending || game.tryLesson || game.lessonFrom!=null || i===null) return false;
    const piece=game.pos.board[i];
    return !!piece && piece[0]!==(game.local?game.pos.turn:game.human);
  }
  const transform=(a,b)=>'translate('+a*100+'%,'+b*100+'%)';
  const place=i=>transform(x(i),y(i));

  for (let i=0;i<64;i++) {
    if (i<offset || i%8>=side) continue;
    const el=document.createElement('button');
    el.dataset.square=rules.sqName(i);
    el.tabIndex=-1;
    squares[i]=el;
    el.addEventListener('pointerenter',()=>{if(selected!==null && !press?.drag) previewBlast(i)});
    grid.append(el);
    el.addEventListener('focus',()=>focusAt(i));
    el.addEventListener('click',e=>{
      if (mate) return mate.pick(i);
      if (e.detail===0 && !press && (ready() || canInspectRival(i) || rivalFrom!==null)) pick(i);
    });
    el.addEventListener('keydown',e=>{
      const a=x(i), b=y(i);
      const to={ArrowLeft:a? -1:0,ArrowRight:a<side-1?1:0,ArrowUp:b?-8:0,ArrowDown:b<side-1?8:0,Home:-a,End:side-1-a}[e.key];
      if (to===undefined) return;
      e.preventDefault();
      squares[square(view(i)+to)].focus({preventScroll:true});
    });
  }
  function focusAt(i) {
    if (focus!=null) squares[focus].tabIndex=-1;
    if (selected!==null) previewBlast(i);
    focus=i;
    squares[i].tabIndex=0;
  }
  // The next laying turn counts as one. Both sides see the same number.
  const layingTurn=plies=>Math.floor(plies/2)+1;
  const mealName=piece=>label(piece)+(piece[0]==='w'?' (белые)':' (чёрные)');
  function clearMate() {
    mate?.remove();
    mate=null;
  }
  function refresh(last,stunDelay=0,mateDelay=0) {
    clearMate();
    syncStuns(stunDelay);
    const {targets,attackers}=syncIce(mateDelay);
    const check=rules.inCheck(game.pos) ? rules.findKing(game.pos,game.pos.turn) : -1;
    const movable=new Set(ready()?game.status.moves.map(m=>m.from):[]);
    squares.forEach((cell,i)=>{
      const piece=game.pos.board[i];
      cell.classList.toggle('can-move',movable.has(i) && mine(i));
      cell.classList.toggle('last',last?.from===i || last?.to===i || last?.captureAt===i && last.cross!=null);
      cell.classList.toggle('checked',check===i);
      cell.classList.toggle('playable',!!ready() && mine(i));
      const description=piece ? (piece[0]==='w'?'Белые, ':'Чёрные, ')+label(piece) : 'Пусто';
      cell.classList.toggle('bird-square',!!rules.birdLevel(piece));
      const left=game.pos.brood?.[i];
      const countdown=visibleStun(i) ? 'Оглушение на один ход' : !left ? '' : piece[1]==='E'
        ? 'До вылупления · ходов владельца осталось '+left
        : 'Следующая кладка · на '+layingTurn(left)+'-м ходу владельца';
      const stack=game.pos.meals?.[i];
      const contents=stack?'Поглощены · '+stack.map(item=>mealName(item.piece)).join(', '):'';
      const phase=phaseOf(piece);
      const cycle=phase?'Сейчас как '+phase.now+', затем как '+phase.next:'';
      const details=[countdown,contents,cycle].filter(Boolean).join('. ');
      if (details!==cell.title) {
        if (details) cell.title=details;
        else cell.removeAttribute('title');
      }
      const ice=(cell.classList.contains('frozen')?', заморожена':'')+
        (targets.has(i)?', под боем':'')+(attackers.has(i)?', может взять Фричиху':'');
      const name=cell.dataset.square+', '+description+ice+(details?', '+details:'')+(check===i?', шах':'');
      if (cell.getAttribute('aria-label')!==name) cell.setAttribute('aria-label',name);
    });
    if (side===8 && game.status.reason==='checkmate' && check>=0) {
      mate=createMateGuide(arena,rules,game.pos,squares,view,label,mateDelay);
      focusAt(check);
    }
  }
  // Each branch starts on a previous fracture. Segments share the egg's pivot.
  const fractures=[
    ['M49 55l-5 -7 8 1 -3 -9'],
    ['M49 55l9 -5 2 6 10 -6'],
    ['M44 48l-9 7 -1 -6 -11 6'],
    ['M49 40l9 -6 -6 -4 5 -11'],
    ['M49 55l-5 11 8 -2 -4 12'],
    ['M70 50l-2 -7 7 -5','M60 56l3 6'],
    ['M35 55l-3 9 4 4 -5 6','M49 40l-8 -4 -1 -7'],
    ['M48 76l-7 5 2 8','M48 76l6 6'],
    ['M63 62l8 2 -3 5 8 5','M68 43l-4 -6']
  ];
  function drawCracks(el,stage,animate) {
    let svg=el.querySelector('.fractures');
    if (!svg) {
      el.insertAdjacentHTML('afterbegin','<svg class="fractures" viewBox="0 0 100 100" aria-hidden="true"></svg>');
      svg=el.firstChild;
    }
    while (svg.childElementCount>stage) svg.lastChild.remove();
    while (svg.childElementCount<stage) {
      const branch=fractures[svg.childElementCount];
      svg.insertAdjacentHTML('beforeend','<g>'+branch.map(d=>'<path pathLength="1" d="'+d+'"/>').join('')+'</g>');
      if (animate) [...svg.lastChild.children].forEach((path,index)=>{
        path.animate([{strokeDashoffset:'1'},{strokeDashoffset:'0'}],
          {delay:90+index*95,duration:index?200:295,easing:'cubic-bezier(.3,.05,.18,1)',fill:'backwards'});
      });
    }
  }
  function paintBird(el,piece,i,animate=false,pos=game.pos) {
    const level=rules.birdLevel(piece), egg=piece[1]==='E';
    if (!level && !egg) return;
    const img=el.lastChild;
    const left=pos.brood?.[i] ?? (egg?rules.HATCH_TURNS:0);
    const wasEgg=el.hasAttribute('data-egg');
    const tick=animate && wasEgg && egg && +el.dataset.egg>left;
    const hatching=animate && wasEgg && level;
    if (wasEgg && (!egg || +el.dataset.egg!==left)) {
      for (const anim of el.getAnimations()) if (anim.id==='tick') anim.cancel();
      if (hatching) shellBurst(el,i);
      if (!egg) el.querySelector('.fractures')?.remove();
    }
    if (el.dataset.kind!==piece) img.src=image(piece);
    el.dataset.kind=piece;
    el.classList.toggle('resting',!!level && !!left);
    if (egg) {
      delete el.dataset.level;
      delete el.dataset.cooldown;
      el.dataset.egg=left;
      drawCracks(el,rules.HATCH_TURNS-left,tick);
      if (tick) {
        const angle=(10+(rules.HATCH_TURNS-left)*.8)*(left%2?1:-1);
        const beats=[0,-1,.88,-.68,.48,-.29,.16,-.06,0];
        el.animate(beats.map(a=>({'--wobble':angle*a+'deg',easing:'ease-in-out'})),
          {id:'tick',duration:540});
      }
    } else {
      delete el.dataset.egg;
      el.dataset.level=level;
      if (left) {
        el.dataset.cooldown=layingTurn(left);
        el.style.setProperty('--charge',(1-left/rules.LAY_INTERVAL)*100+'%');
      } else delete el.dataset.cooldown;
      if (hatching) img.animate([
        {scale:'.48 .32',opacity:.3,translate:'0 15%'},
        {scale:'1.13 1.18',opacity:1,translate:'0 -14%',offset:.44},
        {scale:'1.09 .91',translate:'0 3%',offset:.72},
        {scale:'1',translate:'0 0'}
      ],{id:'upgrade',duration:510,easing:'ease-out'});
    }
  }
  function effectAt(i,kind) {
    const el=document.createElement('i');
    el.className='landing '+kind;
    el.style.left=x(i)*100/side+'%';
    el.style.top=y(i)*100/side+'%';
    layer.append(el);
    return el;
  }
  function shellBurst(el,i) {
    const split='53% 7%,57% 19%,52% 30%,58% 34%,49% 40%,52% 49%,44% 48%,49% 55%,44% 66%,52% 64%,48% 76%,41% 81%,43% 100%';
    for (const sign of [-1,1]) {
      const chip=effectAt(i,'shell-chip');
      const edge=sign<0?'0%':'100%';
      chip.style.clipPath='polygon('+edge+' 0%,'+split+','+edge+' 100%)';
      chip.append(el.lastChild.cloneNode(),el.firstChild.cloneNode(true));
      chip.style.color=getComputedStyle(el.firstChild).color;
      chip.animate([
        {transform:'translate(0,0) rotate(0deg)',opacity:1},
        {transform:'translate('+sign*31+'%,-21%) rotate('+sign*42+'deg)',offset:.4,opacity:1},
        {transform:'translate('+sign*50+'%,30%) rotate('+sign*96+'deg) scale(.54)',opacity:0}
      ],{duration:530,easing:'ease-out',fill:'forwards'}).onfinish=()=>chip.remove();
    }
  }
  function showMeals(el,stack,delay=0) {
    const code=stack?.map(item=>item.piece).join('') || '';
    if ((el.dataset.meals || '')===code) return;
    el.querySelector('.meals')?.remove();
    if (!code) {delete el.dataset.meals;return}
    el.dataset.meals=code;
    const strip=document.createElement('span');
    strip.className='meals';
    if (stack.length>3) {
      const columns=Math.max(4,Math.ceil(Math.sqrt(stack.length*2)));
      strip.style.setProperty('--columns',columns);
      const rows=Math.ceil(stack.length/columns);
      strip.style.setProperty('--rows',rows);
      if (rows===2) strip.classList.add('split');
      strip.classList.add('many');
    }
    for(const {piece} of stack) {
      const icon=document.createElement('i');
      icon.style.backgroundImage='url("'+image(piece)+'")';
      strip.append(icon);
    }
    el.prepend(strip);
    strip.animate([{scale:'.2',opacity:0,translate:'0 65%'},{scale:'1.18',opacity:1,translate:'0 -10%',offset:.68},{scale:'1',translate:'0 0'}],
      {duration:240,delay,fill:'backwards',easing:'ease-out'});
  }
  function syncPieces(delay=0,beamDelay=delay) {
    for (const [i,el] of men) {
      if (game.pos.board[i]?.[1]==='M') showMeals(el,game.pos.meals?.[i],delay);
      if (el.dataset.kind) paintBird(el,game.pos.board[i],i,true);
    }
    syncJokers(beamDelay);
  }
  function createMan(piece,i,pos=game.pos) {
    const el=document.createElement('div');
    el.className='chessman';
    el.style.transform=place(i);
    const img=new Image();
    img.alt='';
    img.draggable=false;
    if (piece[1]==='П') {
      // Keep the two SVG layers mounted so starting a jump never swaps images.
      const body=document.createElement('span'),stand=img.cloneNode();
      body.className='saw-body';
      img.src=image(piece)+'#blade-only';
      stand.src=image(piece)+'#stand-only';
      body.append(img,stand);
      el.append(body);
    } else {
      img.src=image(piece);
      el.append(img);
    }
    if (piece[1]==='M') {
      el.classList.add('mezhnik');
      showMeals(el,pos.meals?.[i]);
    }
    if (piece[1]==='U') el.classList.add('jelly');
    paintBird(el,piece,i,false,pos);
    layer.append(el);
    men.set(i,el);
    return el;
  }
  // Randomise the landing order, never the position. Only the sprite falls:
  // the footprint stays on its square and the board remains interactive.
  const still=()=>{
    return motion.reduced.matches;
  };
  function pour(army) {
    if (still()) return 0;

    const duration=590;
    for (let i=army.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [army[i],army[j]]=[army[j],army[i]];
    }
    let end=0;
    army.forEach((el,i)=>{
      const delay=35+i*34+Math.random()*10;
      const lean=(Math.random()<.5?-1:1)*(.65+Math.random()*.35);
      const height=155+Math.random()*86;
      const bounce=height*.14;
      const tilt=lean*29;
      const pose=(dx,dy,angle,sx=1,sy=1)=>
        `translate(${dx}%,${dy}%) rotate(${angle}deg) scale(${sx},${sy})`;
      const fall='cubic-bezier(.43,0,.75,.45)';
      const timing={delay,duration,fill:'backwards'};
      const img=el.lastChild;
      el.style.setProperty('--contact',(delay+duration*.44)+'ms');
      el.classList.add('dropping');
      const compact=motion.phone.matches;
      if (!compact) el.animate([{opacity:0},{opacity:1,offset:.36},{opacity:1}],timing);
      const frames=[
        {transform:pose(-tilt,-height,tilt,1.09,1.09),easing:fall},
        {transform:pose(0,0,-tilt*.09,1,1.04),offset:.44},
        {transform:pose(0,0,0,1.10,.85),offset:.50,easing:'ease-out'},
        {transform:pose(tilt*.12,-bounce,-tilt*.28,.98,1.03),offset:.675,easing:fall},
        {transform:pose(0,0,tilt*.06,1.035,.96),offset:.82,easing:'ease-out'},
        {transform:pose(0,-bounce*.16,0),offset:.90,easing:'ease-in'},
        {transform:'none'}
      ];
      if (compact) {
        frames[0].opacity=0;
        frames[1].opacity=1;
      }
      const drop=img.animate(frames,timing);
      drop.onfinish=()=>{
        el.classList.remove('dropping');
        el.style.removeProperty('--contact');
      };
      end=Math.max(end,delay+duration);
    });
    return end;
  }
  function load(match,restart,lastMove,mateDelay=0) {
    clearRival();
    for (const a of seal.getAnimations()) a.cancel();
    warning.remove();
    game=match;
    grid.dataset.side=game.human;
    layer.replaceChildren();
    men.clear();
    if (!grid.contains(document.activeElement)) focusAt(game.human==='w'?52:offset+12);
    const army=[];
    game.pos.board.forEach((piece,i)=>{
      const cell=squares[i];
      if (!cell) return;
      cell.style.order=view(i);
      cell.dataset.rank=x(i)===0 ? cell.dataset.square[1] : '';
      cell.dataset.file=y(i)===side-1 ? cell.dataset.square[0] : '';
      if (!piece) return;
      const el=createMan(piece,i);
      if (piece[0]===game.bot && !lastMove) army.push(el);
      else if (restart && !still()) {
        const delay=65+Math.abs(3.5-x(i))*28+Math.abs(1-Math.min(y(i),7-y(i)))*48;
        el.animate([{opacity:0,translate:'0 38%'},{opacity:1,translate:'0 2%',offset:.77},
          {translate:'0 0'}],{duration:315,delay,fill:'backwards',easing:'cubic-bezier(.2,.72,.22,1)'});
      }
    });
    syncJokers(mateDelay);
    refresh(lastMove,0,mateDelay);
    return pour(army);
  }
  // Track identities across a skipped range so identical pieces never trade places.
  // Animate just the net displacement, even for a jump across a whole game.
  function jump(match,moves,positions,from,to) {
    const first=Math.min(from,to), end=Math.max(from,to);
    const origins=positions[first].board.map((piece,i)=>piece?i:null);
    for (let n=first;n<end;n++) {
      const pos=positions[n], {move}=moves[n];
      const removed=rules.capturedSquare(pos,move);
      if (removed!=null) origins[removed]=null;
      if (move.wall==='build') {
        const expired=pos.firstWall?.[pos.turn];
        if (expired!=null) origins[expired]=null;
      }
      if (move.wall==='remove') origins[move.to]=null;
      if (move.enter) {origins[move.from]=null;continue}
      if (stationary(move) || move.shot) continue;
      for (const part of [move,rules.castlingRookMove(move)]) {
        if (!part) continue;
        origins[part.to]=origins[part.from];
        origins[part.from]=null;
      }
    }
    const previous=new Map(men), sources=new Map();
    origins.forEach((origin,i)=>{
      if (origin!=null) sources.set(to>from?i:origin,to>from?origin:i);
    });
    load(match,false,moves[to-1]?.move,360);
    for (const [i,el] of men) {
      const start=sources.get(i);
      if (start==null) {
        el.animate([{opacity:0,scale:'.54'},{opacity:1,scale:'1'}],
          {duration:290,delay:120,fill:'backwards',easing:'ease-out'});
      } else {
        previous.delete(start);
        if (start===i) continue;
        el.style.transform=place(start);
        fly(el,i,460,true);
      }
    }
    for (const el of previous.values()) {
      el.classList.add('departing');
      layer.append(el);
      el.animate([{opacity:1},{opacity:0,scale:'.64'}],{duration:185,fill:'forwards'}).onfinish=()=>el.remove();
    }
    return 360;
  }
  // Follow each surviving piece back to its own square in the menu.
  // This also distinguishes identical pawns that changed files on a capture.
  function retire(formation) {
    if (still()) return;
    const homes=new Map();
    for (let i=48;i<64;i++) homes.set(view(i),i-48);
    for (const {move,before} of game.log) {
      const taken=rules.capturedSquare(before.pos,move);
      if (taken!==null) homes.delete(taken);
      if (move.enter) {homes.delete(move.from);continue}
      if (before.pos.turn!==game.human || stationary(move)) continue;
      for (const part of [move,rules.castlingRookMove(move)]) {
        if (!part) continue;
        homes.set(part.to,homes.get(part.from));
        homes.delete(part.from);
      }
    }
    const returned=new Set(), flights=[];
    for (const [i,el] of men) {
      if (game.pos.board[i]?.[0]!==game.human || 'WE'.includes(game.pos.board[i][1])) continue;
      const cell=formation.children[homes.get(i)];
      if (!cell) continue;
      returned.add(cell);
      const old=el.getBoundingClientRect(), home=cell.getBoundingClientRect();
      flights.push({el,cell,old,home});
    }
    for (const {el,cell,old,home} of flights) {
      el.style.visibility='hidden';
      if (Math.hypot(old.x-home.x,old.y-home.y)<1) continue;
      cell.animate([{translate:(old.x-home.x)+'px '+(old.y-home.y)+'px'},{translate:'0 0'}],
        {id:'retire',duration:340,easing:'cubic-bezier(.32,.04,.22,1)'});
    }
    for (const cell of formation.children) {
      if (!returned.has(cell)) cell.animate([{opacity:0,translate:'0 15%'},{opacity:1,translate:'0 0'}],
        {id:'retire',duration:210,delay:115,fill:'backwards',easing:'ease-out'});
    }
  }
  const travelTime=d=>Math.round(Math.min(490,220+78*Math.sqrt(d)+12*d));
  const sawTime=distance=>distance>2 ? 550 : 500;
  function sawFlight(el,a,b,to,duration) {
    const dx=x(to)-a,dy=y(to)-b;
    const path=[],spin=[];
    for(let i=0;i<=32;i++) {
      const {progress,lift,scale,turn}=motion.sawPose(i/32,dx,dy);
      path.push({transform:transform(a+dx*progress,b+dy*progress-lift)+' scale('+scale+')'});
      spin.push({rotate:turn+'turn'});
    }
    const flight=el.animate(path,{duration,id:'saw-flight'});
    const blade=el.lastChild.firstChild.animate(spin,{duration,id:'saw-spin'});
    if(document.timeline.currentTime!=null) blade.startTime=document.timeline.currentTime;
    flight.oncancel=()=>blade.cancel();
    return flight;
  }
  // Recover the painted position even if the previous move is still in flight.
  function fly(el,to,duration,arc=false,launch=false,walk=false,from=null) {
    if (still()) duration=0;
    const animations=el.getAnimations();
    // A settled piece already has a known origin. Drags, promotions and
    // interrupted flights still start at the exact painted position.
    let a,b;
    if (duration!==0) {
      if (from!==null && !animations.length && !el.classList.contains('held')) {
        a=x(from);
        b=y(from);
      } else {
        const rect=el.getBoundingClientRect(), base=layer.getBoundingClientRect();
        a=side*(rect.left-base.left)/base.width;
        b=side*(rect.top-base.top)/base.height;
      }
    }
    for (const anim of animations) anim.cancel();
    el.classList.remove('held');
    el.style.transform=place(to);
    if (duration===0) {el.style.zIndex='';return}
    const distance=Math.hypot(a-x(to),b-y(to));
    duration??=Math.min(395,185+Math.sqrt(distance)*78);
    el.style.zIndex=4;
    const saw=arc && el.lastChild.classList.contains('saw-body');
    const flight=saw ? sawFlight(el,a,b,to,duration) : launch ? el.animate([
      {transform:transform(a,b)},
      {transform:transform(a,b),offset:.17,easing:'cubic-bezier(.53,0,.81,.58)'},
      {transform:place(to),offset:.68},{transform:place(to)}
    ],{duration}) : el.animate([{transform:transform(a,b)},{transform:place(to)}],
      {duration,easing:walk?'cubic-bezier(.29,.04,.53,1)':arc?'cubic-bezier(.32,.04,.24,1)':'cubic-bezier(.2,.48,.24,1)'});
    // Anchor the flight to the input frame even if the compositor starts late.
    if (document.timeline.currentTime!=null) flight.startTime=document.timeline.currentTime;
    flight.onfinish=()=>{if(flight.playState==='finished') el.style.zIndex=''};
    const img=el.lastChild;
    for (const anim of img.getAnimations()) if (anim.id==='lift') anim.cancel();
    if (arc && !saw) {
      const lift=Math.min(19,7+distance*2.1);
      const tilt=Math.sign(x(to)-a)*Math.min(5,1+distance);
      img.animate([{transform:'none'},
        {transform:'translateY(-'+lift+'%) rotate('+tilt+'deg) scale(1.055)',offset:.41},
        {transform:'translateY(1.4%) scale(1.035,.956)',offset:.84},{transform:'none'}],
        {id:'lift',duration,easing:'ease-in-out'});
    }
  }
  // Use legal moves, including pass captures and pinned pieces, for both markers.
  function syncIce(delay) {
    const {pos,status}=game;
    const targets=new Set(), attackers=new Set(), pairs=new Set();
    const frozen=new Set();
    for (const el of layer.querySelectorAll('.ice-arrow,.ice-target')) el.remove();
    for (let i=0;i<64;i++) {
      if (!squares[i]) continue;
      const cold=rules.isFrozen(pos.board,i);
      squares[i].classList.toggle('frozen',cold);
      if (cold) frozen.add(i);
    }
    for (const el of layer.querySelectorAll('.ice-shell')) {
      if (frozen.delete(+el.dataset.at)) continue;
      el.remove();
    }
    function mark(i,kind) {
      const el=effectAt(i,kind);
      el.dataset.at=i;
      el.setAttribute('aria-hidden','true');
      if (delay && !motion.reduced.matches)
        el.animate([{opacity:0,scale:'.73'},{opacity:1,scale:'1'}],{delay,duration:175,fill:'backwards'});
      return el;
    }
    for (const i of frozen) mark(i,'ice-shell');
    if (pos.board.includes(rules.other(pos.turn)+'Ф')) {
      const moves=status.over?rules.legalMoves(pos):status.moves;
      for (const m of moves ?? []) {
        if (m.captured!==rules.other(pos.turn)+'Ф') continue;
        const to=rules.capturedSquare(pos,m), key=m.from*64+to;
        if (pairs.has(key)) continue;
        pairs.add(key);
        if (!targets.has(to)) mark(to,'ice-target');
        targets.add(to);
        attackers.add(m.from);
        const arrow=mark(m.from,'ice-arrow');
        const angle=Math.atan2(y(to)-y(m.from),x(to)-x(m.from));
        arrow.style.rotate=angle+'rad';
        arrow.style.setProperty('--reach',(43/Math.max(Math.abs(Math.cos(angle)),Math.abs(Math.sin(angle))))+'%');
      }
    }
    return {targets,attackers};
  }
  const visibleStun=i=>rules.visibleStun(game.pos,i);
  // Keep the orbit attached to the square, independent of sprite transforms.
  function syncStuns(delay) {
    const active=game.pos.stun ?? {};
    for (const halo of layer.querySelectorAll('.stun-halo')) {
      if (visibleStun(halo.dataset.at)) continue;
      halo.classList.replace('stun-halo','stun-fading');
      halo.animate([{opacity:1,scale:'1'},{opacity:0,translate:'0 -12%',scale:'.68'}],
        {duration:165,easing:'ease-out',fill:'forwards'}).onfinish=()=>halo.remove();
    }
    for (const key of Object.keys(active)) {
      const i=Number(key);
      if (!visibleStun(i) || layer.querySelector('.stun-halo[data-at="'+i+'"]')) continue;
      const halo=effectAt(i,'stun-halo');
      halo.dataset.at=key;
      if (y(i)===0) halo.classList.add('top-edge');
      halo.innerHTML='<span class="orbit"></span>'+('<svg viewBox="0 0 32 32"><path d="M16 2L20 11 30 12 22.5 19 24.5 29 16 24 7.5 29 9.5 19 2 12 12 11Z"/></svg>').repeat(3);
      halo.animate([{opacity:0,scale:'.35'},{opacity:1,scale:'1.15',offset:.62},{opacity:1,scale:'1'}],
        {duration:245,delay,fill:'backwards',easing:'ease-out'});
      halo.querySelectorAll('svg').forEach((star,n)=>{
        const frames=Array.from({length:25},(_,k)=>{
          const a=k*Math.PI/12, depth=Math.sin(a), side=Math.cos(a);
          const dx=side*126, dy=depth*35-side*14;
          return {transform:transform(dx/100,dy/100)+' rotate('+(side*19)+'deg) scale('+(.88+depth*.19)+')'};
        });
        if (still()) star.style.transform=frames[n*8].transform;
        else star.animate(frames,{duration:1250,delay:-1250*n/3-89*i,iterations:Infinity});
      });
      if (delay) {
        const victim=men.get(i);
        victim?.lastChild.animate([
          {transform:'none'},{transform:'rotate(-12deg) scale(1.08,.86)',offset:.22},
          {transform:'rotate(9deg) translateY(-5%)',offset:.47},
          {transform:'rotate(-4deg)',offset:.74},{transform:'none'}
        ],{id:'dizzy',duration:390,delay,easing:'ease-out'});
      }
    }
  }

  function walkEffects(el,from,to,duration,dragged) {
    const dx=x(to)-x(from),dy=y(to)-y(from);
    const strides=Math.abs(dx), tilt=Math.sign(dx)*11;
    // Alternating footprints stay on the board as the pawn rocks from heel to toe.
    for (let i=0;i<strides*2;i++) {
      const foot=effectAt(from,'footprint');
      const side=i%2?1:-1, t=(i+.42)/(strides*2);
      foot.style.transform=transform(dx*t-Math.sign(dy)*side*.09,dy*t+Math.sign(dx)*side*.09)
        +' rotate('+(Math.atan2(dx,-dy)*180/Math.PI+side*9)+'deg)';
      foot.animate([{opacity:0,scale:'.55'},{opacity:1,scale:'1.12',offset:.16},
        {opacity:.93,scale:'1',offset:.42},{opacity:0,scale:'.75'}],
        {duration:480,delay:duration*t*.8,easing:'ease-out'}).onfinish=()=>foot.remove();
    }
    const steps=dragged?1:strides;
    const frames=[{transform:'none',offset:0}];
    for (let j=0;j<steps;j++) {
      frames.push(
        {transform:'translateY(-14%) rotate('+tilt+'deg) scale(.97,1.06)',offset:(j+.38)/steps},
        {transform:'translateY(3%) rotate('+(-tilt*.61)+'deg) scale(1.09,.89)',offset:(j+.79)/steps},
        {transform:'none',offset:(j+1)/steps}
      );
    }
    el.lastChild.animate(frames,{id:'lift',duration,easing:'linear'});
  }

  function launchEffects(el,from,to,duration) {
    const dx=x(to)-x(from),dy=y(to)-y(from);
    const angle=Math.atan2(-dx,dy)*180/Math.PI;
    const trail=effectAt(from,'torpedo-trail');
    const jet=(w,h)=>'rotate('+angle+'deg) scale('+w+','+h+')';
    trail.style.setProperty('--run',Math.hypot(dx,dy)*100+'%');
    trail.animate([
      {opacity:0,transform:jet(1,0),offset:0},
      {opacity:.9,transform:jet(1,0),offset:.17,easing:'cubic-bezier(.53,0,.81,.58)'},
      {opacity:1,transform:jet(.93,1),offset:.68},
      {opacity:0,transform:jet(.11,1),offset:1}
    ],{duration}).onfinish=()=>trail.remove();
    const tilt=Math.atan2(dx,-dy)*180/Math.PI;
    const turn=dy>0?(tilt<0?-360:360):0;
    el.lastChild.animate([
      {transform:'none'},
      {transform:'translateY('+-dy*3+'%) rotate('+(dy>0?tilt*.66:-tilt*.28)+'deg) scale(1.12,.8)',offset:.17},
      {transform:'rotate('+tilt+'deg) scale(.81,1.22)',offset:.35},
      {transform:'rotate('+tilt+'deg) scale(.92,1.08)',offset:.59},
      {transform:'rotate('+turn+'deg) scale(1.2,.74)',offset:.73,easing:'ease-out'},
      {transform:'translateY(-7%) rotate('+turn+'deg) scale(.95,1.08)',offset:.85},
      {transform:'rotate('+turn+'deg)'}
    ],{id:'lift',duration});
    const impact=duration*.68;
    const wave=effectAt(to,'torpedo-wave');
    wave.animate([{opacity:0,scale:'.22'},{opacity:1,scale:'.91',offset:.22},
      {opacity:.74,scale:'2',offset:.52},{opacity:0,scale:'3.05'}],
      {delay:impact-35,duration:390,easing:'ease-out'}).onfinish=()=>wave.remove();
    burst(to,true,impact-15,'#ffbd25');
  }

  function jellyJump(el,from,to,duration) {
    const sign=Math.sign(x(to)-x(from))||1;
    el.lastChild.animate([
      {transform:'none'},
      {transform:'translateY(5%) scale(1.18,.78)',offset:.12},
      {transform:'translateY(-34%) rotate('+sign*15+'deg) scale(.92,1.12)',offset:.44},
      {transform:'translateY(5%) rotate('+(-sign*5)+'deg) scale(1.15,.8)',offset:.76},
      {transform:'translateY(-5%) scale(.98,1.04)',offset:.91},
      {transform:'none'}
    ],{id:'lift',duration});
    ripple(to,duration*.72,el);
  }
  function ripple(square,delay,el) {
    const tint=game.pos.board[square]?.[0]==='b'?'#b6a1ff':'#55fbe0';
    for (const [j,dx] of [-.42,.37,-.23,.54].entries()) {
      const bead=effectAt(square,'jelly-bead');
      bead.style.color=tint;
      const pose=(a,b,s)=>transform(a,b)+' scale('+s+')';
      bead.animate([
        {opacity:0,transform:pose(dx*.46,.22,.4)},
        {opacity:1,transform:pose(dx,.01-j*.085,1),offset:.46,easing:'ease-in'},
        {opacity:0,transform:pose(dx*1.39,.18,.31)}
      ],{delay:delay+j*20,duration:330+25*j,easing:'ease-out'}).onfinish=()=>bead.remove();
    }
    el.lastChild.animate([
      {scale:'1.22 .73',rotate:'-5deg'}, {scale:'.86 1.16',rotate:'5deg',offset:.24},
      {scale:'1.1 .92',rotate:'-3deg',offset:.44},{scale:'.95 1.06',rotate:'2deg',offset:.65},
      {scale:'1.02 .98',rotate:'-1deg',offset:.83},{scale:'1',rotate:'0deg'}
    ],{delay,duration:435,id:'lift'});
  }
  function relayFlight(el,move,duration,dragged) {
    const {from,via,to}=move;
    // With a drag the piece is already in the player's hand. Leave a trace
    // over the first leg and settle it at the destination without rewinding it.
    const start=dragged?el.style.transform:place(from);
    fly(el,to,0);
    el.style.zIndex=5;
    const host=men.get(via);
    host?.lastChild.animate([
      {transform:'none'},{transform:'translateY(8%) scale(1.22,.69)',offset:.38},
      {transform:'translateY(-19%) rotate(-9deg) scale(.93,1.12)',offset:.59},
      {transform:'translateY(2%) rotate(5deg) scale(1.06,.95)',offset:.83},{transform:'none'}
    ],{duration:426,delay:110,id:'lift'});
    if (host) ripple(via,330,host);
    const halo=effectAt(via,'relay-ring');
    halo.animate([{opacity:0,scale:'.3'},{opacity:1,scale:'.8',offset:.26},
      {opacity:0,scale:'1.53'}],{delay:176,duration:440}).onfinish=()=>halo.remove();
    burst(via,true,248,'#31f4ca');
    const flight=el.animate(dragged?[{transform:start},{transform:place(to)}]:[
      {transform:start,easing:'cubic-bezier(.3,.02,.7,.85)'},
      {transform:place(via),offset:.42,easing:'cubic-bezier(.22,.65,.41,1)'},
      {transform:place(to),offset:.89},{transform:place(to)}
    ],{duration:dragged?170:duration});
    flight.onfinish=()=>{el.style.zIndex=''};
    if (dragged) {
      const path=drawPath(move,'relay-trace');
      path.animate([{opacity:1},{opacity:0}],{duration,fill:'forwards'}).onfinish=()=>path.remove();
    } else el.lastChild.animate([
      {transform:'none'},{transform:'translateY(-18%) scale(.95)',offset:.23},
      {transform:'translateY(-28%) scale(.58)',offset:.41},
      {transform:'translateY(-44%) rotate(9deg) scale(1.09)',offset:.61},
      {transform:'translateY(3%) scale(1.1,.84)',offset:.89},{transform:'none'}
    ],{duration,id:'lift'});
    if (move.launch) {
      const wave=effectAt(to,'torpedo-wave');
      wave.animate([{opacity:1,scale:'.22'},{opacity:0,scale:'3'}],{delay:500,duration:390}).onfinish=()=>wave.remove();
      burst(to,true,520,'#ffbd25');
    }
  }
  function drawPath(move,kind) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 800 800');
    svg.setAttribute('class',kind);
    svg.setAttribute('aria-hidden','true');
    svg.dataset.to=move.to;
    const points=[move.from,move.via,move.to].map(i=>[(x(i)+.5)*100,(y(i)+.5)*100].join(',')).join(' ');
    svg.innerHTML='<polyline points="'+points+'" pathLength="1"/>';
    layer.prepend(svg);
    return svg;
  }
  function previewBlast(i) {
    if (game?.previewLesson) game.previewLesson(options.find(m=>m.to===i));
    const route=options.find(m=>m.via!=null && m.to===i);
    const path=layer.querySelector('.relay-path');
    if (!route || path?.dataset.to!==String(i)) {
      path?.remove();
      if (route) drawPath(route,'relay-path');
    }
    const target=options.find(m=>m.launch && m.to===i);
    const last=layer.querySelector('.blast-preview');
    if (last && target && +last.dataset.at===i) return;
    last?.remove();
    if (!target) return;
    const mark=document.createElement('div');
    mark.className='blast-preview';
    mark.dataset.at=i;
    mark.setAttribute('aria-hidden','true');
    for (const cell of rules.abilityArea('wT',i)) {
      const tile=document.createElement('i');
      tile.className='landing blast-cell';
      tile.style.left=x(cell)*100/side+'%';
      tile.style.top=y(cell)*100/side+'%';
      mark.append(tile);
    }
    layer.prepend(mark);
  }
  function wallAction(move) {
    if (move.wall==='step') return 'Шаг на кирпич';
    if (move.wall==='remove') return 'Убрать кирпич';
    return 'Поставить кирпич';
  }

  // Puff, starbursts and dust all live in the same square-relative effects layer.
  function burst(i,pop,delay=0,tint='#ffca50') {
    const count=pop?8:6;
    for (let j=0;j<count;j++) {
      const star=pop && j%2;
      const fx=effectAt(i,star?'spark':'puff');
      fx.style.color=star?tint:'#fff';
      const angle=j*Math.PI*2/count+.22;
      const dx=pop?Math.cos(angle)*.62:(j%2?1:-1)*(.34+.07*j);
      const dy=pop?Math.sin(angle)*.58:.29-.08*(j%3);
      const start=transform(0,pop?0:.34);
      fx.animate([
        {transform:start+' scale(.18)',opacity:0},
        {offset:.3,transform:transform(dx*.63,dy*.74)+' scale(1)',opacity:1},
        {offset:.62,transform:transform(dx*.86,dy-.04)+' scale(.88)',opacity:.9},
        {transform:transform(dx,dy-.18)+' rotate('+(j%2?-42:48)+'deg) scale(.12)',opacity:0}
      ],{duration:pop?380+j%3*45:260+j%3*35,delay:delay+j%3*12,easing:'ease-out'}).onfinish=()=>fx.remove();
    }
  }
  function vanishBrick(i,delay=0) {
    const el=men.get(i);
    men.delete(i);
    el.classList.add('departing');
    el.style.zIndex=3;
    const img=el.lastChild;
    for (const a of img.getAnimations()) a.cancel();
    img.animate([
      {transform:'scale(1)',filter:'brightness(1)'},
      {transform:'scale(.86,1.1) rotate(-5deg)',offset:.34},
      {transform:'scale(1.18,.97) rotate(3deg)',filter:'brightness(1.55)',opacity:1,offset:.59},
      {transform:'scale(.06) rotate(16deg)',filter:'brightness(2)',opacity:0}
    ],{duration:223,delay,fill:'forwards'}).onfinish=()=>el.remove();
    burst(i,true,delay+125);
  }
  function dropBrick(color,i) {
    const brick=createMan(color+'W',i);
    brick.classList.add('falling');
    const img=brick.lastChild;
    const height=160+100*y(i);
    const pose=(h,a,sx,sy)=>'translateY('+h+'%) rotate('+a+'deg) scale('+sx+','+sy+')';
    const fall='cubic-bezier(.43,.03,.77,.42)';
    img.animate([
      {transform:pose(-height,-21,.94,1.15),opacity:0,easing:fall},
      {opacity:1,offset:.13},
      {transform:pose(0,2,1,1),offset:.465,easing:'ease-out'},
      {transform:pose(3,0,1.22,.67),offset:.525,easing:'cubic-bezier(.17,.7,.42,1)'},
      {transform:pose(-43,-9,.94,1.08),offset:.68,easing:fall},
      {transform:pose(1,3,1.13,.82),offset:.81,easing:'ease-out'},
      {transform:pose(-12,-2,.98,1.04),offset:.90,easing:'ease-in'},
      {transform:pose(0,0,1.04,.95),offset:.975},
      {transform:'none'}
    ],{id:'brick',duration:860}).onfinish=()=>brick.classList.remove('falling');
    burst(i,false,393);
  }
  function brickChange(before,move,reverse=false) {
    const color=before.turn;
    const expired=move.wall==='build'?before.firstWall?.[color]:move.to;
    const added=move.wall==='build'?move.to:null;
    const outgoing=reverse?added:expired, incoming=reverse?expired:added;
    if (outgoing!=null) vanishBrick(outgoing);
    if (incoming!=null) dropBrick(color,incoming);
  }
  // Replay the identities in move order before painting. A pawn captured
  // immediately after moving, for example, must return to its original file.
  function restore(steps,reverse) {
    if (still()) return load(game,false,game.log.at(-1)?.move);
    for (const a of seal.getAnimations()) a.cancel();
    for (const el of layer.querySelectorAll('.landing,.departing')) el.remove();
    for (const anim of layer.getAnimations({subtree:true})) {
      if (anim.id==='dizzy' || anim.id==='reveal' || anim.id==='upgrade' || anim.id==='tick') anim.cancel();
    }
    const moved=new Set(), revived=new Set();
    let duration=0;
    function shift({from,to}) {
      if (reverse) [from,to]=[to,from];
      const el=men.get(from);
      men.delete(from);
      men.set(to,el);
      moved.add(el);
      const distance=Math.hypot(x(to)-x(from),y(to)-y(from));
      duration=Math.max(duration,el.lastChild.classList.contains('saw-body')?sawTime(distance):travelTime(distance));
    }
    for (const {before,move,after} of steps) {
      if (move.wall) {
        duration=Math.max(duration,travelTime(2));
        if (reverse && move.wall==='step') shift(move);
        brickChange(before.pos,move,reverse);
        if (!reverse && move.wall==='step') shift(move);
        continue;
      }
      const removed=move.merge ? move.to : rules.capturedSquare(before.pos,move);
      if (!reverse && removed!==null) {
        const victim=men.get(removed);
        men.delete(removed);
        victim.classList.add('departing');
        victim.animate([{opacity:1},{opacity:0}],{duration:220}).onfinish=()=>victim.remove();
      }
      if (move.enter || move.lay) {
        const square=move.enter?move.from:move.to;
        if (move.enter ? !reverse : reverse) {
          const el=men.get(square);
          men.delete(square);
          el.classList.add('departing');
          el.animate([{opacity:1},{opacity:0}],{duration:150}).onfinish=()=>el.remove();
        } else {
          const pos=reverse?before.pos:after.pos;
          revived.add(createMan(pos.board[square],square,pos));
        }
        duration=Math.max(duration,220);
      } else shift(move);
      if (move.castle) shift(rules.castlingRookMove(move));
      if (reverse && removed!==null) revived.add(createMan(before.pos.board[removed],removed,before.pos));
    }
    for (const [i,el] of men) {
      if (!moved.has(el) && !revived.has(el)) continue;
      if (el.children.length>1 && el.firstChild.tagName==='IMG') el.firstChild.remove();
      const img=el.lastChild;
      if (img.tagName==='IMG') img.src=image(game.pos.board[i]);
      for (const anim of img.getAnimations()) anim.cancel();
      if (moved.has(el)) fly(el,i,duration,true);
      if (revived.has(el)) img.animate([
        {opacity:0,scale:'.55',rotate:'-9deg'},{opacity:1,scale:'1',rotate:'0deg'}
      ],{duration:230,delay:moved.has(el)?0:100,fill:'backwards',easing:'cubic-bezier(.2,.82,.3,1.18)'});
    }
    syncPieces(0,duration*.8);
    refresh(game.log.at(-1)?.move,0,duration*.8);
    return duration*.8;
  }
  const guide=arena.querySelector('.guide');
  if (side!==8) guide.setAttribute('viewBox','0 0 '+side*100+' '+side*100);
  function suggest(move) {
    layer.querySelector('.relay-hint')?.remove();
    guide.toggleAttribute('hidden',!move || move.via!=null);
    for (const cell of arena.querySelectorAll('.recommended')) cell.classList.remove('recommended');
    if (!move) return;
    const {from,to}=move;
    squares[from].classList.add('recommended');
    squares[to].classList.add('recommended');
    if (move.via!=null) {drawPath(move,'relay-hint');return}
    const dx=x(to)-x(from),dy=y(to)-y(from),d=Math.hypot(dx,dy);
    const point=(r,w=0)=>[(x(from)+.5)*100+(dx*r-dy*w)/d,(y(from)+.5)*100+(dy*r+dx*w)/d].join(' ');
    const end=d*100-12;
    guide.querySelector('.trail').setAttribute('d','M'+point(29)+' Q'+point(d*50,-Math.min(26,d*5))+' '+point(end-7));
    guide.querySelector('.tip').setAttribute('d','M'+point(end-18,-15)+' L'+point(end)+' '+point(end-18,15));
  }
  function feathers(to,level,delay) {
    const count=level===3?8:5;
    const tint=level===3?'#ffce55':'#6ce6b0';
    for (let j=0;j<count;j++) {
      const plume=effectAt(to,'plume');
      plume.style.opacity=0;
      plume.style.color=j%3 ? '#fffdf4' : tint;
      plume.innerHTML='<svg viewBox="0 0 16 30" aria-hidden="true"><path d="M3 24C0 18 2 8 13 2Q16 7 13 13L9 16L13 15Q11 23 3 24Z" fill="currentColor" stroke="#20314b" stroke-width="1.7" stroke-linejoin="round"/><path d="M1 28Q5 17 10 10" fill="none" stroke="#20314b" stroke-width="1.4" stroke-linecap="round"/></svg>';
      const angle=j*2*Math.PI/count-.32;
      const reach=(level===3?1.05:.84)*(j%2?.82:1);
      const dx=Math.sin(angle)*reach,dy=-Math.cos(angle)*reach*.78;
      const spin=j%2?1:-1;
      const pose=(a,b,deg,size)=>transform(a,b)+' rotate('+deg+'deg) scale('+size+')';
      const tilt=angle*180/Math.PI-26;
      plume.animate([
        {transform:pose(0,0,tilt,.28),opacity:0,easing:'ease-out'},
        {transform:pose(dx*.64,dy*.64-.24,tilt+spin*42,1),opacity:1,offset:.21,easing:'ease-out'},
        {transform:pose(dx,dy-.17,tilt+spin*115,.86),opacity:.98,offset:.53,easing:'ease-in-out'},
        {transform:pose(dx-spin*.14,dy+.29,tilt+spin*59,.58),opacity:0}
      ],{duration:560+j%3*83,delay:delay+j%3*14}).onfinish=()=>plume.remove();
    }
  }
  function mergeBirds(from,to) {
    const piece=game.pos.board[to], level=rules.birdLevel(piece);
    const orbit=level===3;
    const contact=orbit?580:435;
    const base=layer.getBoundingClientRect();
    const axis=Math.atan2(y(from)-y(to),x(from)-x(to));
    for (const i of [from,to]) {
      const el=men.get(i), rect=el.getBoundingClientRect();
      const a=8*(rect.left-base.left)/base.width, b=8*(rect.top-base.top)/base.height;
      men.delete(i);
      el.className='chessman fusing departing';
      delete el.dataset.level;
      delete el.dataset.kind;
      el.style.zIndex=4;
      for (const anim of el.getAnimations({subtree:true})) anim.cancel();
      const sign=i===from ? 1 : -1;
      const pose=(x0,y0,angle,size)=>transform(x0,y0)+' rotate('+angle+'deg) scale('+size+')';
      const path=[{transform:pose(a,b,0,1),opacity:1,easing:'ease-in-out'}];
      // First pair rebounds off a short hop. Second pair spirals around the new square.
      if (orbit) {
        for (let k=0;k<=12;k++) {
          const t=k/12, theta=axis+Math.PI*(.14+1.14*t);
          const r=sign*(.49-.38*t*t);
          path.push({offset:.32+.62*t,opacity:1-t**5*.38,
            transform:pose(x(to)+Math.cos(theta)*r,y(to)+Math.sin(theta)*r-.1,
              sign*(15-41*t),.74-.31*t*t)});
        }
      } else {
        const dx=sign*Math.cos(axis), dy=sign*Math.sin(axis);
        path.push(
          {offset:.36,transform:pose((a+x(to))/2+dx*.22,(b+y(to))/2+dy*.22-.05,sign*13,.87),easing:'ease-out'},
          {offset:.64,opacity:1,transform:pose(x(to)+dx*.31,y(to)+dy*.31-.22,-sign*9,.76),easing:'ease-in'}
        );
      }
      path.push({transform:pose(x(to),y(to),-sign*25,.32),opacity:0});
      el.animate(path,
        {duration:contact,fill:'forwards'}).onfinish=()=>el.remove();
    }
    const joined=createMan(piece,to);
    syncPieces();
    joined.animate([{opacity:0},{opacity:1}],
      {id:'reveal',delay:contact-54,duration:98,fill:'backwards'});
    const lift=orbit?23:13, tilt=orbit?12:-7;
    joined.lastChild.animate([
      {transform:'translateY(9%) rotate('+tilt+'deg) scale(.52,.34)',easing:'cubic-bezier(.2,.7,.3,1)'},
      {offset:.39,transform:'translateY(-'+lift+'%) rotate('+(-tilt*.55)+'deg) scale(1.08,1.14)',easing:'ease-in'},
      {offset:.68,transform:'translateY(5%) rotate(2deg) scale(1.1,.89)',easing:'ease-out'},
      {offset:.86,transform:'translateY(-2%) rotate(-1deg) scale(.98,1.04)'},
      {transform:'translateY(0) rotate(0deg) scale(1)'}
    ],{id:'upgrade',duration:orbit?470:390,delay:contact-35,fill:'backwards'});
    feathers(to,level,contact-10);
    return contact+(orbit?148:117);
  }
  // The clipped 5×5 field stays behind the pieces and never intercepts input.
  // The quiet field belongs to the position, independently of selection effects.
  let jokerLayout;
  function syncJokers(duration) {
    const previous=layer.querySelector('.joker-aura:not(.leaving)');
    const board=game.pos.board;
    const fields=[],donors=new Set();
    board.forEach((piece,i)=>{
      if (piece?.[1]!=='J') return;
      const cx=(x(i)+.5)*100,cy=(y(i)+.5)*100;
      const left=Math.max(2,cx-250),top=Math.max(2,cy-250);
      const width=Math.min(side*100-2,cx+250)-left,height=Math.min(side*100-2,cy+250)-top;
      fields.push(`<rect x="${left}" y="${top}" width="${width}" height="${height}" rx="13"/>`);
      for(const j of rules.jokerDonors(board,i)) {
        donors.add(j);
        const start=[(x(j)+.5)*100,(y(j)+.5)*100];
        const d=`M${start}Q${jokerArc(start,[cx,cy],side)} ${cx} ${cy}`;
        fields.push(`<g data-donor="${rules.sqName(j)}"><path d="${d}"/><path d="${d}"/><path d="${d}"/><path d="${d}" pathLength="100"/></g>`);
      }
    });
    // Only one gem per piece, even when multiple Jokers borrow its moves.
    // Attach it to the piece so that a drag or a replay carries the gem along.
    if (previous || donors.size) for (const [i,el] of men) {
      let gem=el.querySelector('.copy-gem');
      if (!donors.has(i)) {gem?.remove();continue}
      if (!gem) {
        gem=document.createElement('i');
        gem.className='copy-gem';
        gem.setAttribute('aria-hidden','true');
        el.lastChild.before(gem);
      }
      gem.dataset.source=rules.sqName(i);
    }
    if(!fields.length) {previous?.remove();return}
    const markup=fields.join('');
    if(previous && jokerLayout===markup) return;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class','joker-aura');
    svg.setAttribute('viewBox',`0 0 ${side*100} ${side*100}`);
    svg.setAttribute('aria-hidden','true');
    jokerLayout=markup;
    svg.innerHTML=markup;
    layer.prepend(svg);
    if(previous && duration && !still()) {
      previous.classList.add('leaving');
      previous.animate([{opacity:1},{opacity:0}],duration).onfinish=()=>previous.remove();
      svg.animate([{opacity:0},{opacity:1}],duration);
    } else previous?.remove();
  }
  function jokerField(i,delay=0,temporary=false) {
    const frame=effectAt(i,'joker-field');
    const loX=Math.max(0,x(i)-2), loY=Math.max(0,y(i)-2);
    const cell=100/side;
    frame.style.left=loX*cell+'%';
    frame.style.top=loY*cell+'%';
    frame.style.width=(Math.min(side,x(i)+3)-loX)*cell+'%';
    frame.style.height=(Math.min(side,y(i)+3)-loY)*cell+'%';
    frame.style.transformOrigin=(x(i)-loX+.5)*cell+'cqw '+(y(i)-loY+.5)*cell+'cqw';
    layer.prepend(frame);
    const keys=[{opacity:0,scale:'.32'},{opacity:1,scale:'1.025',offset:temporary ? .38 : .77},
      {opacity:1,scale:'1',offset:temporary ? .58 : 1}];
    if (temporary) keys.push({opacity:0,scale:'1'});
    const show=frame.animate(keys,{delay,duration:temporary?680:275,fill:'backwards',easing:'cubic-bezier(.2,.66,.28,1)'});
    if (temporary) show.onfinish=()=>frame.remove();
    else frame.classList.add('selection-fx');
  }
  // Draw the ally into the helmet before the flash on landing.
  function absorbAlly(el,to,duration,impact) {
    const halo=effectAt(to,'sun-seal');
    halo.animate([
      {opacity:0,scale:'1.12'}, {opacity:1,scale:'.92',offset:.3},
      {opacity:1,scale:'.2',offset:.63}, {opacity:0,scale:'1.28'}
    ],{duration}).onfinish=()=>halo.remove();
    for(let j=0;j<6;j++) {
      const spark=effectAt(to,'spark');
      spark.style.color=j%2?'#ffb01d':'#fff6b0';
      const a=j*Math.PI/3;
      const orbit=(r,t)=>transform(r*Math.cos(a+t),r*Math.sin(a+t));
      spark.animate([
        {opacity:0,transform:orbit(.56,0)+' scale(.3)'},
        {opacity:1,transform:orbit(.44,.6)+' scale(.88)',offset:.48},
        {opacity:0,transform:orbit(.05,1.35)+' scale(.2)'}
      ],{duration:impact+20}).onfinish=()=>spark.remove();
    }
    el.lastChild.animate([
      {transform:'none'},
      {transform:'translateY(-6%) scale(1.17)',offset:.44},
      {transform:'translateY(6%) scale(1.17,.83)',filter:'brightness(1.6)',offset:.64},
      {transform:'translateY(-3%) scale(.98,1.05)',offset:.84},
      {transform:'none'}
    ],{id:'lift',duration});
    burst(to,true,impact,'#ffb82b');
  }
  function heroMove(el,kind,from,to,duration,dragged) {
    const dir=x(to)>=x(from)?1:-1;
    const joker=kind==='J';
    const height=dragged?9:joker?25:8;
    const tilt=dir*(joker?19:4);
    const pose=(y,a,w,h)=>'translateY('+y+'%) rotate('+a+'deg) scale('+w+','+h+')';
    el.lastChild.animate([
      {transform:'none',easing:'ease-out'},
      {transform:pose(5,-tilt*.52,1.12,.8),offset:.14,easing:'cubic-bezier(.17,.69,.41,1)'},
      {transform:pose(-height,tilt,.91,1.08),offset:.48,easing:'ease-in'},
      {transform:pose(4,-tilt*.23,1.14,.83),offset:.79,easing:'ease-out'},
      {transform:pose(-4,tilt*.14,.98,1.04),offset:.92},
      {transform:'none'}
    ],{id:'lift',duration});
    if (joker) jokerField(to,duration*.52,true);
    else {
      const ring=effectAt(to,'viking-ring');
      ring.animate([{opacity:0,scale:'.35'},{opacity:1,scale:'.67',offset:.23},{opacity:0,scale:'1.2'}],
        {delay:duration*.7,duration:345,easing:'ease-out'}).onfinish=()=>ring.remove();
      for(const sign of [-1,1]) {
        const glint=effectAt(to,'spark');
        glint.style.color=sign===1?'#ffce3d':'#a7faff';
        glint.animate([{opacity:0,transform:transform(.19*sign,-.2)+' scale(.1)'},
          {opacity:1,offset:.35,transform:transform(.32*sign,-.29)+' scale(.94)'},
          {opacity:0,transform:transform(.45*sign,-.45)+' scale(.1) rotate(55deg)'}],
          {duration:390,delay:duration*.66+sign*40}).onfinish=()=>glint.remove();
      }
    }
  }
  function passFlight(el,move,duration,impact,dragged) {
    const {from,to,cross}=move;
    const dx=Math.sign(x(to)-x(from)),dy=Math.sign(y(to)-y(from));
    const horizontal=dx!==0;
    const stretch=horizontal?'1.28 .76':'.76 1.28';
    const squash=horizontal?'.86 1.11':'1.11 .86';
    if (dragged) fly(el,to,175);
    else {
      const rect=el.getBoundingClientRect(), base=layer.getBoundingClientRect();
      const start=transform(side*(rect.left-base.left)/base.width,side*(rect.top-base.top)/base.height);
      fly(el,to,0);
      el.style.zIndex=5;
      const flight=el.animate([
        {transform:start},
        {transform:transform(x(from)-dx*.085,y(from)-dy*.085),offset:.12,easing:'cubic-bezier(.54,0,.86,.64)'},
        {transform:place(cross),offset:impact/duration,easing:'cubic-bezier(.16,.57,.52,1)'},
        {transform:transform(x(to)+dx*.065,y(to)+dy*.065),offset:.88},
        {transform:place(to)}
      ],{duration});
      flight.onfinish=()=>{el.style.zIndex=''};
    }
    const t=impact/duration;
    el.lastChild.animate([
      {scale:'1'},{scale:squash,offset:.12},
      {scale:stretch,opacity:.56,offset:t},
      {scale:'1',opacity:1,offset:t+.14},
      {scale:squash,offset:.88},{scale:'1'}
    ],{id:'lift',duration});
    // Sweep through the crossed piece even when a drag already placed the sprite.
    const tint=move.captured?'#ffc35d':'#46f1d1';
    for (const side of [-1,0,1]) {
      const streak=effectAt(cross,'pass-streak');
      streak.style.color=tint;
      const pose=(n,s)=>transform(n*dx-side*dy*.21,n*dy+side*dx*.21)+
        ' rotate('+Math.atan2(dy,dx)+'rad) scaleX('+s+')';
      streak.animate([{transform:pose(-.63,.1),opacity:0},
        {transform:pose(0,side?.88:1.35),opacity:1,offset:.42},
        {transform:pose(.8,.06),opacity:0}],
        {duration:235,delay:Math.max(0,impact-106+Math.abs(side)*22)}).onfinish=()=>streak.remove();
    }
    if (!motion.phone.matches || game.pos.board[to]?.[1]!=='O') {
      const ring=effectAt(cross,'pass-ring');
      ring.style.color=tint;
      ring.animate([{opacity:0,scale:'.25'},{opacity:1,scale:'.75',offset:.24},{opacity:0,scale:'1.35'}],
        {duration:320,delay:Math.max(0,impact-45)}).onfinish=()=>ring.remove();
    }
    if (move.captured && move.captured[1]!=='W') burst(cross,true,impact,tint);
  }
  // Make the stone recede as the travelling piece passes over its square.
  function stonePassage(before,from,to,duration,delay=0) {
    const dx=to%8-from%8,dy=(to>>3)-(from>>3);
    if (dx && dy && Math.abs(dx)!==Math.abs(dy)) return;
    const steps=Math.max(Math.abs(dx),Math.abs(dy)),step=Math.sign(dx)+8*Math.sign(dy);
    for (let n=1;n<steps;n++) {
      const at=from+n*step;
      if (before.board[at]!==before.turn+'К') continue;
      men.get(at)?.lastChild.animate([
        {opacity:1,scale:'1'},
        {opacity:.26,scale:'.78',offset:.36},
        {opacity:.98,scale:'1.08',offset:.78},
        {opacity:1,scale:'1'}
      ],{duration:360,delay:Math.max(0,delay+duration*n/steps-130),easing:'ease-in-out'});
    }
  }
  function play(before,move,dragged) {
    pending=null;
    clear();
    if (still()) return load(game,false,move);
    // Resolve the destination colour in the same style change as deselection,
    // before measuring the departing piece for an interrupted flight.
    const {from,to}=move;
    const distance=Math.hypot(x(to)-x(from),y(to)-y(from));
    const relay=move.via!=null, jelly=before.board[from][1]==='U';
    const passing=!relay && move.cross!=null;
    const hero=!relay && !passing && 'JS'.includes(before.board[from][1]);
    const absorb=move.eat && before.board[from][1]==='S';
    const walk=before.board[from][1]==='I';
    const saw=!relay && !passing && before.board[from][1]==='П';
    const duration=saw ? (dragged?210:sawTime(distance)) :
      passing?(dragged?310:390+distance*25):move.eat?490:relay?620:jelly?(dragged?280:440):walk ? (dragged?225:distance>2?480:320) : move.launch ? 540 : move.lay ? 440 : hero ? (dragged?340:460) : dragged?185:travelTime(distance);
    const impact=saw ? Math.round(duration*(dragged ? .52 : .85)) :
      passing?Math.round(duration*(dragged?.38:.22+.53*Math.hypot(x(move.cross)-x(from),y(move.cross)-y(from))/distance)):move.eat?302:relay?535:move.launch ? Math.round(duration*.68) : move.wall==='build'?400:move.wall || move.captured?.[1]==='W'?155:Math.round(duration*.8);
    refresh(move,move.launch?impact:0,impact);
    if (before.board.includes(before.turn+'К') && !arena.closest('.learning.quiet-lessons')) {
      if (relay) {
        stonePassage(before,from,move.via,duration/2);
        stonePassage(before,move.via,to,duration/2,duration/2);
      } else if (!move.lay && !move.wall) stonePassage(before,from,to,duration);
    }
    // A brief impression of the piece identifies where the bot moved from.
    for (const a of seal.getAnimations()) a.cancel();
    if (move.merge) return mergeBirds(from,to);
    if (!game.local && before.turn===game.bot && !stationary(move)) {
      seal.src=image(before.board[from]);
      seal.style.left=(x(from)+.5)*100/side+'%';
      seal.style.top=(y(from)+.5)*100/side+'%';
      seal.animate([{opacity:0,scale:'.72',rotate:'-12deg'},
        {opacity:.42,scale:'1',rotate:'0deg',offset:.18},
        {opacity:.28,scale:'1',rotate:'0deg',offset:.55},
        {opacity:0,scale:'1.05',rotate:'0deg'}],
        {duration:1050,delay:duration*.3,easing:'ease-out'});
    }
    const removed=rules.capturedSquare(before,move);
    if (move.captured?.[1]==='W') vanishBrick(removed,passing?Math.max(0,impact-125):0);
    else if (removed!==null) {
      const victim=men.get(removed);
      men.delete(removed);
      victim.classList.add('departing');
      if (move.captured[1]==='E') {
        delete victim.dataset.egg;
        victim.querySelector('.fractures')?.remove();
      }
      victim.style.zIndex=1;
      const timing={delay:passing?impact-66:move.eat?70:relay?402:dragged?0:Math.round(duration*.43),duration:passing?157:move.eat?225:relay?170:duration*.46,fill:'forwards',easing:'ease-in'};
      const fade=victim.animate([{opacity:getComputedStyle(victim).opacity},{opacity:0}],timing);
      victim.lastChild.animate(absorb?[
        {scale:'1'}, {scale:'.83 1.15',filter:'brightness(1.8)',offset:.44},
        {scale:'.04',filter:'brightness(3)'}
      ]:move.eat?[
        {scale:'1',rotate:'0deg'}, {scale:'.89 1.13',rotate:'-16deg',translate:'0 -26%',offset:.36},
        {scale:'.1',rotate:'89deg',translate:'0 10%'}
      ]:[{scale:'1',rotate:'0deg'},
        {scale:'.96 1.06',rotate:'-4deg',offset:.27},{scale:'.4',rotate:'11deg',translate:'0 14%'}],timing);
      fade.onfinish=()=>victim.remove();
    }
    const moveMan=({from,to},jump)=>{
      const el=men.get(from);
      men.delete(from);
      men.set(to,el);
      if (passing) passFlight(el,move,duration,impact,dragged);
      else if (relay) relayFlight(el,move,duration,dragged);
      else {
        fly(el,to,duration,jump && !move.eat && !hero && !move.launch && !walk && !jelly,
          move.launch,walk,move.promo || dragged ? null : from);
        if (move.eat && !absorb) {
          const tilt=x(to)>=x(from)?1:-1;
          el.lastChild.animate([
            {transform:'none'},
            {transform:'translateY(-31%) rotate('+(-11*tilt)+'deg) scale(.95,1.23)',offset:.37},
            {transform:'translateY(9%) rotate('+(5*tilt)+'deg) scale(1.3,.74)',offset:.61},
            {transform:'translateY(-6%) scale(.92,1.12)',offset:.78},
            {transform:'none'}
          ],{id:'lift',duration,easing:'cubic-bezier(.4,.15,.6,.92)'});
          burst(to,true,impact-32,'#d090ff');
        }
        if (walk) walkEffects(el,from,to,duration,dragged);
        if (jelly) jellyJump(el,from,to,duration);
        if (move.launch) launchEffects(el,from,to,duration);
      }
      if (absorb) absorbAlly(el,to,duration,impact);
      else if (hero) heroMove(el,before.board[from][1],from,to,duration,dragged);
      if (rules.isPreziden(before.board[from])) {
        const img=el.lastChild;
        img.src=image(game.pos.board[to]);
        if (!arena.closest('.learning.quiet-lessons') && !motion.reduced.matches) {
          img.animate([{scale:'1'},{scale:'1.12',rotate:'6deg'},{scale:'1',rotate:'0deg'}],
            {duration:230,delay:impact,easing:'ease-out'});
        }
      }
      if (move.promo) {
        const pawn=el.firstChild;
        pawn.animate([{opacity:1},{opacity:0}],{duration:impact,fill:'forwards'});
        const next=new Image();
        next.alt='';
        next.src=image(game.pos.board[to]);
        el.append(next);
        next.animate([{opacity:0,scale:'.7'},{opacity:1,scale:'1'}],
          {delay:impact*.6,duration:145,fill:'backwards'}).onfinish=()=>pawn.remove();
      }
    };
    if (move.wall) brickChange(before,move);
    if (move.lay) {
      const egg=createMan(before.turn+'E',to);
      const dx=x(from)-x(to),dy=y(from)-y(to);
      egg.lastChild.animate([
        {translate:dx*86+'% '+dy*86+'%',rotate:-dx*31+'deg',opacity:0,easing:'ease-out'},
        {translate:dx*44+'% '+(dy*44-35)+'%',rotate:dx*9+'deg',opacity:1,offset:.4,easing:'ease-in'},
        {translate:'0 2%',rotate:dx*15+'deg',offset:.72,easing:'ease-out'},
        {translate:'0 -4%',rotate:-dx*7+'deg',offset:.87},
        {translate:'0 0',rotate:'0deg'}
      ],{duration});
    }
    if (move.enter) {
      const el=men.get(from);
      men.delete(from);
      el.classList.add('departing');
      if (relay) relayFlight(el,move,duration,dragged);
      else if (passing) passFlight(el,move,duration,impact,dragged);
      else fly(el,to,duration,!dragged);
      const gulp=Math.round(duration*.85);
      el.animate([
        {scale:'1',rotate:'0deg',opacity:1},
        {scale:'.12',rotate:'65deg',opacity:0}
      ],{delay:gulp-150,duration:150,easing:'ease-in',fill:'forwards'}).onfinish=()=>el.remove();
      men.get(to).lastChild.animate([
        {scale:'1'},{scale:'.91 1.18',offset:.34},{scale:'1.24 .78',offset:.62},{scale:'1'}
      ],{delay:gulp-150,duration:250,easing:'ease-in-out'});
      burst(to,true,gulp-35,'#d090ff');
      syncPieces(gulp);
      return gulp;
    }
    if (stationary(move)) {
      const source=men.get(from);
      if (dragged) fly(source,from,duration);
      source.lastChild.animate([
        {scale:'1'}, {scale:'1.09 .87',offset:.3}, {scale:'.96 1.06',offset:.58}, {scale:'1'}
      ],{duration,easing:'ease-in-out'});
    } else moveMan(move,!dragged);
    if (move.castle) moveMan(rules.castlingRookMove(move),false);
    syncPieces(move.eat?impact:0,impact);
    if (!hero && !move.wall && !move.launch) {
      const wake=effectAt(to,'');
      wake.animate([{opacity:0,scale:'.4'},{opacity:.68,scale:'.65',offset:.18},{opacity:0,scale:'1.12'}],
        {duration:310,delay:passing?duration*.72:impact*.72,easing:'ease-out'}).onfinish=()=>wake.remove();
    }
    return impact;
  }
  function hint(i) {
    if (i!==null && hovered===i) return;
    previewBlast(i);
    if (hovered!==null) squares[hovered].classList.remove('aim');
    hovered=i;
    if (i!==null) squares[i].classList.add('aim');
  }
  function clearRival() {
    if (rivalFrom===null) return;
    const origin=squares[rivalFrom];
    origin.classList.remove('rival-selected');
    origin.removeAttribute('aria-pressed');
    origin.removeAttribute('aria-description');
    for (const i of rivalTargets) {
      squares[i].classList.remove('rival-legal','rival-take');
      squares[i].removeAttribute('aria-description');
    }
    rivalFrom=null;
    rivalTargets.clear();
    window.demoLog?.emit('choice','rivalMoves',null,null);
    onSelect?.(null);
  }
  function pieceInfo(piece) {
    const key=rules.birdLevel(piece)?'chicken':kinds[piece[1]];
    return {name:label(piece),src:image(piece),rule:pieceNotes[key]};
  }
  function inspectRival(i) {
    const same=rivalFrom===i;
    clear();
    if (same) return;
    rivalFrom=i;
    const {pos,status}=game;
    const piece=pos.board[i];
    // En passant only belongs to the side that is actually to move.
    const moves=piece[0]===pos.turn ? status.moves : rules.legalMoves({...pos,turn:piece[0],ep:null});
    const origin=squares[i];
    origin.classList.add('rival-selected');
    origin.setAttribute('aria-pressed','true');
    for (const move of moves) {
      if (move.from!==i || stationary(move) || move.shot) continue;
      const target=squares[move.to];
      const take=!!move.captured;
      if (take) target.classList.remove('rival-legal');
      if (take || !rivalTargets.has(move.to)) {
        target.classList.add(take?'rival-take':'rival-legal');
        target.setAttribute('aria-description',take?'Соперник может взять на этом поле':'Соперник может пойти на это поле');
      }
      rivalTargets.add(move.to);
    }
    if (!rivalTargets.size) origin.setAttribute('aria-description','Фигура соперника не может переместиться');
    const info=pieceInfo(piece);
    if (info.rule) onSelect?.(info);
    window.demoLog?.emit('choice','rivalMoves',i,null);
  }
  function clear() {
    warning.remove();
    clearRival();
    hint(null);
    if (selected===null) return;
    grid.classList.remove('grebzberger-selected');
    if(!game?.tryLesson)window.demoLog?.emit('unselect');
    for(const el of layer.querySelectorAll('.selection-fx')) el.remove();
    for(const cell of grid.querySelectorAll('.relay-source,.relay-target')) cell.classList.remove('relay-source','relay-target');
    squares[selected].classList.remove('selected');
    squares[selected].removeAttribute('aria-pressed');
    men.get(selected)?.classList.remove('chosen');
    for (const m of options) {
      squares[m.to].classList.remove('legal','take','ice-risk');
      if (m.cross!=null) {
        delete squares[m.cross].dataset.crossed;
        delete squares[m.to].dataset.pass;
        squares[m.to].removeAttribute('title');
      }
      if (m.eat || m.enter) {
        delete squares[m.to].dataset.meal;
        if (squares[m.to].dataset.oldTitle) squares[m.to].title=squares[m.to].dataset.oldTitle;
        else squares[m.to].removeAttribute('title');
        delete squares[m.to].dataset.oldTitle;
      }
      delete squares[m.to].dataset.launch;
      delete squares[m.to].dataset.wall;
      delete squares[m.to].dataset.bird;
      if (m.wall || m.merge || m.lay) squares[m.to].removeAttribute('title');
      squares[m.to].removeAttribute('aria-description');
    }
    selected=null;
    options=[];
    onSelect?.(null);
  }
  function select(i) {
    clear();
    selected=i;
    if(!game.tryLesson)window.demoLog?.emit('select',i);
    squares[i].classList.add('selected');
    squares[i].setAttribute('aria-pressed','true');
    men.get(i).classList.add('chosen');
    const piece=game.pos.board[i];
    const kind=piece[1];
    grid.classList.toggle('grebzberger-selected',kind==='O');
    if (onSelect) onSelect(pieceInfo(piece));
    if (kind==='J') jokerField(i);
    options=game.status.moves.filter(m=>m.from===i);
    for (const m of options) {
      squares[m.to].classList.add(m.captured || m.enter?'take':'legal');
      if (kind==='Ф') {
        const next=rules.makeMove(game.pos,m);
        const danger=rules.legalMoves(next).some(reply=>reply.captured && rules.capturedSquare(next,reply)===m.to);
        squares[m.to].classList.toggle('ice-risk',danger);
      }
      if (m.cross!=null) {
        const mode=m.captured?'capture':'through';
        squares[m.cross].dataset.crossed=mode;
        squares[m.to].dataset.pass=mode;
        if (!m.enter) squares[m.to].title=(m.captured?'Взятие на ':'Проход через ')+rules.sqName(m.cross)+' → '+rules.sqName(m.to);
      }
      if (m.eat || m.enter) {
        const cell=squares[m.to];
        cell.dataset.oldTitle=cell.title;
        cell.dataset.meal=kind==='S'?'sun':'eat';
        cell.title=kind==='S'?'Съесть свою фигуру и занять её место':m.enter?'Залететь в пасть Межнику':'Съесть · '+mealName(m.captured);
      }
      if (m.lay || m.merge) {
        squares[m.to].dataset.bird=m.lay?'lay':'merge';
        squares[m.to].title=m.lay?'Отложить яйцо':'Объединить';
      }
      if (m.launch) squares[m.to].dataset.launch='true';
      if (m.via!=null) {
        squares[m.via].classList.add('relay-source');
        squares[m.to].classList.add('relay-target');
      }
      if (m.wall) {
        squares[m.to].dataset.wall=m.wall;
        squares[m.to].title=wallAction(m);
      }
      squares[m.to].setAttribute('aria-description',m.via!=null?'Через Чикипибаруню на '+rules.sqName(m.via):m.launch?'Первый ход с оглушением в квадрате 3×3':m.cross!=null || m.eat || m.enter || m.lay || m.merge || m.wall?squares[m.to].title:m.captured?'Взятие':'Можно пойти');
    }
  }
  function pick(i,dragged=false) {
    const choices=options.filter(m=>m.to===i);
    if (!dragged && !choices.length && canInspectRival(i)) return inspectRival(i);
    if (!ready()) return clearRival();
    if (!game.tryLesson && i!==null && !choices.length) {
      const piece=game.pos.board[i];
      if (selected!==null && selected!==i && (dragged || !mine(i))) {
        window.demoLog?.emit('illegal',selected,i);
        warn(explainMove(rules,game.pos,selected,i));
        if (piece?.[1]==='Р' && piece[0]!==game.pos.turn &&
            Math.abs(x(selected)-x(i))===Math.abs(y(selected)-y(i))) {
          men.get(i)?.lastChild.animate([
            {rotate:'0deg',scale:'1'},
            {rotate:'-7deg',scale:'1.1 .91',filter:'drop-shadow(0 0 4px #ffca45)',offset:.22},
            {rotate:'4deg',scale:'.96 1.05',offset:.54},
            {rotate:'0deg',scale:'1'}
          ],{duration:390,easing:'ease-out'});
        }
        if (dragged) fly(men.get(selected),selected);
        hint(null);
        return;
      }
      if (selected===null && piece && !mine(i)) {
        if (piece[0]===game.pos.turn && rules.isFrozen(game.pos.board,i)) {
          const ice=layer.querySelector('.ice-shell[data-at="'+i+'"]');
          if (!motion.reduced.matches)
            ice?.animate([{scale:'1'},{scale:'.89'},{scale:'1'}],{duration:210});
          return;
        }
        warn(explainMove(rules,game.pos,i,i));
        return;
      }
    }
    if (game.tryLesson && selected!==null && !game.tryLesson(i,choices[0])) {
      if (dragged) fly(men.get(selected),selected);
      hint(null);
      return;
    }
    if (choices.length) {
      if (choices.length>1 && choices.some(m=>m.alternate)) {
        if (dragged) fly(men.get(selected),selected,140);
        clear();
        chooseAction(choices);
      } else if (choices[0].promo) {
        pending=choices[0];
        clear();
        men.get(i)?.classList.add('waiting');
        fly(men.get(pending.from),i,dragged?175:275,!dragged);
        promote(choices);
      } else submit(choices[0],dragged);
      return;
    }
    if (dragged) fly(men.get(selected),selected);
    // A lesson has a single movable piece. Keep its destinations on a miss.
    if (game.lessonFrom!=null && selected!==null) {hint(null);return}
    if (!dragged && i!==null && mine(i) && selected!==i) select(i);
    else clear();
  }
  function squareAt(e,rect) {
    const a=Math.floor(side*(e.clientX-rect.left)/rect.width);
    const b=Math.floor(side*(e.clientY-rect.top)/rect.height);
    return a>=0 && a<side && b>=0 && b<side ? square(a+8*b) : null;
  }
  function cancel() {
    const active=!!press || selected!==null || rivalFrom!==null || !!pending;
    const held=men.get(selected);
    if (held?.classList.contains('held')) fly(held,selected);
    press=null;
    if (pending) {
      men.get(pending.to)?.classList.remove('waiting');
      fly(men.get(pending.from),pending.from);
      pending=null;
    }
    clear();
    return active;
  }
  grid.addEventListener('pointerdown',e=>{
    if (e.button!==0 || !e.isPrimary || press) return;
    if (!game) return;
    const rect=grid.getBoundingClientRect();
    const i=squareAt(e,rect);
    if (i===null) return;
    if (!ready() && !canInspectRival(i)) {
      if (rivalFrom!==null) clearRival();
      else if (!game.local && !game.status.over && game.pos.turn===game.bot) warn(game.wifi?'Ход соперника':'Ход бота');
      return;
    }
    e.preventDefault();
    squares[i].focus({preventScroll:true});
    grid.setPointerCapture(e.pointerId);
    press={rect,i,id:e.pointerId,x:e.clientX,y:e.clientY,same:selected===i,drag:false,
      entering:arena.getAnimations().length>0};
    press.action=options.some(m=>m.to===i && (m.merge || m.eat || m.enter));
    if (mine(i) && !press.same && !press.action) select(i);
  });
  grid.addEventListener('pointermove',e=>{
    const p=press;
    if (!p || p.id!==e.pointerId || p.action || !mine(p.i)) return;
    const dx=e.clientX-p.x, dy=e.clientY-p.y;
    if (!p.drag && Math.hypot(dx,dy)<(e.pointerType==='touch'?7:4)) return;
    if (p.entering) p.rect=grid.getBoundingClientRect();
    const size=p.rect.width/side;
    const el=men.get(p.i);
    if (!p.drag) {
      p.drag=true;
      window.demoLog?.emit('drag',p.i);
      for (const anim of el.getAnimations()) anim.cancel();
      for (const anim of el.lastChild.getAnimations()) if (anim.id==='lift') anim.cancel();
      el.classList.add('held');
      el.style.zIndex=8;
    }
    const clamp=n=>Math.min(side-.35,Math.max(-.65,n));
    el.style.transform=transform(clamp((e.clientX-p.rect.left)/size-.5),clamp((e.clientY-p.rect.top)/size-.5));
    hint(squareAt(e,p.rect));
  });
  grid.addEventListener('pointerup',e=>{
    const p=press;
    if (!p || p.id!==e.pointerId) return;
    press=null;
    const i=squareAt(e,p.entering && p.drag ? grid.getBoundingClientRect() : p.rect);
    if (p.drag) pick(i,true);
    else if (p.i===i && (!mine(i) || p.same || p.action)) pick(i);
    else if (p.i!==i && !game.tryLesson) clear();
  });
  function cancelPress() {
    cancel();
    if (ready() && game.tryLesson) select(game.lessonFrom);
  }
  for (const type of ['pointercancel','lostpointercapture']) {
    grid.addEventListener(type,e=>{if (press?.id===e.pointerId) cancelPress()});
  }
  grid.addEventListener('pointerleave',()=>previewBlast(null));
  grid.addEventListener('contextmenu',e=>{e.preventDefault();if (!game?.tryLesson) cancel()});
  for (const type of ['blur','resize']) addEventListener(type,()=>{if(press) cancelPress()});
  return {load,play,jump,retire,restore,suggest,cancel,image,label,wallAction,clearMate,
    mateCaption(container){mate?.caption(container)},
    highlight(i){focusAt(i);select(i)},
    inspectRival(i){if (i===null) clearRival();else if (canInspectRival(i)) inspectRival(i)},
    focus(){squares[focus].focus({preventScroll:true})},
    stop(){cancel(); squares.forEach(s=>s.classList.remove('playable','can-move'))}
  };
}
