'use strict';

// Time to hold a target (ms), travel x/y (%), angle (deg), width and height (%).
// The feet stay anchored during a bow or a landing. The last pose eases into rest.
const pieceGestures = {
  // Lean back, rear up, then take a short running jump to the left.
  knight: [
    [100,  3,  0, -10, 108, 83],
    [145,  4, -6,  28,  97,110],
    [100,  1,-20,  14, 100,104],
    [100,-10,-13,  -3, 104, 95],
    [ 90, -6,  1, -10, 111, 82],
    [  0, -2, -3,   5,  98,106]
  ],
  // A diagonal glide, then a counter-lean as the base catches up.
  bishop: [
    [115, -8, -1,  -8, 103, 92],
    [135,  2,-10,  15,  96,105],
    [130, 14,-17,   2,  94,102],
    [150,  4, -7, -14, 101, 98],
    [105, -8,  0,   3, 105, 93],
    [  0,  1, -2,   4,  99,103]
  ],
  // Rock on the two corners of the plinth, then land with weight.
  rook: [
    [145, -7, -6, -17, 100,100],
    [ 85, -6,  1,   0, 110, 85],
    [150,  7, -6,  17, 100,100],
    [ 90,  5,  1,   0, 110, 84],
    [100,  0,-10,   0,  98,101],
    [  0,  0,  1,   0, 112, 84]
  ],
  // The crown traces a slow arc while the base swings in the opposite direction.
  queen: [
    [125, -4,  0,  -5, 105, 91],
    [175, -7, -5,  16,  98,101],
    [170,  3,-12,   8, 100, 98],
    [180,  9, -7, -15, 100, 97],
    [130,  0, -3,  -7, 105, 98],
    [  0, -1,  0,   3,  99,103]
  ],
  frichikha: [
    [110,0,2,4,108,90],[160,-4,-18,-7,95,109],
    [130,-1,-9,5,99,104],[86,0,1,0,109,86],[0,0,0,0,98,103]
  ],
  amazon: [
    [115,4,1,9,106,86],[146,-6,-17,-12,94,110],
    [112,-12,-10,-5,102,96],[86,-8,1,7,113,84],
    [106,1,-3,3,98,105],[0,0,0,0,100,100]
  ],
  stone: [
    [110,-5,0,-11,100,99],[125,5,-3,11,99,100],
    [106,0,2,0,111,86],[145,0,-6,0,95,106],
    [90,0,2,0,106,94],[0,0,0,0,100,100]
  ],
  knightPawn: [
    [125,-3,1,-8,103,93],[122,4,-12,6,95,108],
    [95,6,1,12,108,89],[112,0,-3,-3,98,104],
    [120,0,0,2,100,100],[0,0,0,0,100,100]
  ],
  pedestrian: [
    [76,-2,2,-8,107,89],[111,-9,-12,-14,97,105],
    [85,-5,1,2,108,88],[126,9,-15,13,97,106],
    [85,6,1,6,109,88],[0,0,-3,-3,98,102]
  ],
  torpedo: [
    [100,0,4,-5,112,81],[62,0,2,4,108,86],
    [145,0,-21,0,89,117],[88,0,3,0,117,76],
    [92,0,-5,0,96,106],[0,0,0,0,102,98]
  ],
  pawn: [
    [ 85,  0,  2,   0, 116, 75],
    [145,  3,-30, -10,  93,111],
    [ 85,  2,  1,   0, 116, 79],
    [120, -3,-15,  10,  96,106],
    [ 75,  0,  1,   0, 108, 88],
    [  0,  0, -3,   0,  98,105]
  ],
  grebzberger: [
    [110,-4,3,-6,107,86],[85,-8,1,-11,102,96],
    [116,12,-9,10,121,81],[86,7,1,-5,87,113],
    [84,-2,1,2,105,94],[0,0,0,0,100,100]
  ],
  saw: [
    [105,-4,2,-12,108,91],[110,5,-11,19,99,103],
    [85,-3,-6,-15,99,103],[75,2,1,8,107,92],[0,0,0,0,100,100]
  ],
  mezhnik: [
    [95,-3,3,-4,114,79],[128,4,-15,9,94,116],
    [78,3,2,3,116,77],[92,0,-5,-4,95,109],
    [70,-2,1,-3,106,95],[0,0,0,0,100,100]
  ],
  chikipibarunya: [
    [100,-2,4,-6,115,79],[155,6,-16,10,92,109],[87,4,2,-3,111,85],
    [105,-5,-7,-9,96,104],[105,-2,0,4,104,93],[0,0,-2,0,98,104]
  ],
  joker: [
    [100,-4,1,-12,106,91],[155,4,-10,17,93,110],
    [120,-2,-4,-9,103,98],[100,0,0,4,105,94],[0,0,0,0,100,100]
  ],
  svetogor: [
    [120,0,2,0,112,85],[135,0,-5,0,96,115],
    [95,0,2,0,119,79],[145,0,-2,0,98,106],[0,0,0,0,100,100]
  ],
  dublded: [
    [110, -3,  0, -10, 104, 93],
    [155,  2,-10,  10,  95,106],
    [ 95,  0,  1,   2, 113, 80],
    [110,  0, -4,  -4,  98,104],
    [  0,  0,  0,   0, 103, 95]
  ],
  king: [
    [150,  0, -4,  -6,  97,106],
    [130, -2, -1,   8, 102, 94],
    [210, -4,  0,  21, 105, 75],
    [160,  0, -2,  -5,  98,107],
    [  0,  0,  0,   2, 102, 98]
  ]
};

function bindPieceMotion(art,kind) {
  const {spring}=motion;
  const rest=[0,0,0,0,100,100];
  const rate={knight:29,bishop:23,rook:33,queen:19,frichikha:31,amazon:28,torpedo:39,pedestrian:33,pawn:34,stone:29,knightPawn:35,king:22,dublded:31,grebzberger:32,saw:35,mezhnik:34,chikipibarunya:31,joker:34,svetogor:30}[kind];
  const channel=draw=>spring(draw,rate*rate,rate*1.55);
  const axes=[
    channel(x=>art.style.setProperty('--shift',x+'%')),
    channel(y=>{
      art.style.setProperty('--altitude',y+'%');
      art.style.setProperty('--contact',Math.max(.2,1+Math.min(0,y)*.033));
    }),
    channel(a=>art.style.setProperty('--turn',a+'deg')),
    channel(x=>art.style.setProperty('--wide',1+x/100)),
    channel(y=>art.style.setProperty('--tall',1+y/100))
  ];
  // The same poses run as one compositor animation on a phone. Keep
  // the card's shadow on the ground while the sprite moves above it.
  let timer,flight,shadow;
  function animateCard() {
    flight?.cancel();
    shadow?.cancel();
    const beats=pieceGestures[kind];
    const duration=beats.reduce((sum,[ms])=>sum+(ms||110),0)+160;
    let elapsed=0;
    const keys=[rest,...beats,rest].map(([ms,x,y,a,w,h],i)=>{
      if (i) elapsed+=i>beats.length ? 160 : ms||110;
      return {offset:elapsed/duration,x,y,a,w:w/100,h:h/100,easing:'cubic-bezier(.23,.71,.34,1.08)'};
    });
    flight=art.querySelector('img').animate(keys.map(({offset,easing,x,y,a,w,h})=>({
      offset,easing,transform:'translate('+x+'%,'+y+'%) rotate('+a+'deg) scale('+w+','+h+')'
    })),duration);
    shadow=art.animate(keys.map(({offset,easing,x,y,w})=>({
      offset,easing,transform:'translateX('+x+'%) scaleX('+w+')',opacity:Math.max(.2,1+Math.min(0,y)*.033)
    })),{duration,pseudoElement:'::before'});
    flight.onfinish=()=>art.classList.remove('performing');
  }
  function pose([,x,y,turn,width,height]) {
    const strength=1;
    const targets=[x,y,turn,width-100,height-100];
    axes.forEach((axis,i)=>{
      const target=targets[i]*strength;
      if (axis.goal!==target) axis.aim(target);
    });
  }
  // Interrupt only the upcoming beats. Each spring keeps its position and velocity.
  function play(index=0) {
    clearTimeout(timer);
    art.classList.add('performing');
    if (motion.phone.matches && art.classList.contains('piece-art')) return animateCard();
    const step=pieceGestures[kind][index];
    pose(step);
    timer=setTimeout(step[0] ? ()=>play(index+1) : settle,step[0] || 110);
  }
  function settle() {
    clearTimeout(timer);
    pose(rest);
    art.classList.remove('performing');
  }
  // Only reset instantly when the artwork is removed, hidden or handed to a drag.
  function clear() {
    clearTimeout(timer);
    flight?.cancel();
    shadow?.cancel();
    flight=shadow=null;
    if (timer!==undefined) axes.forEach(axis=>axis.snap(0));
    timer=undefined;
    art.classList.remove('performing');
  }
  return {kind,play,settle,clear};
}

function addArmyButtons(group) {
  for (const [i,color] of ['#6bc6ff','#ffb668','#af94ff'].entries()) {
    const button = document.createElement('button');
    button.innerHTML=`<svg viewBox="0 0 24 26" aria-hidden="true">
      <path fill="${color}" stroke="#162f4d" stroke-width="1.8" stroke-linejoin="round" d="m12 2 10 3v8q0 7-10 11Q2 20 2 13V5Z"/>
      <path fill="#183355" opacity=".17" d="M12 3v20q9-4 9-10V6Z"/>
      <path fill="white" d="${['m12 6 2 5 4 1-4 2-2 5-2-5-4-2 4-1Z','m6 9 4 3 2-5 2 5 4-3-2 8H8Z','m12 6 5 6-5 7-5-7Z'][i]}"/></svg>`;
    button.type='button';
    if (group.hasAttribute('data-army')) {
      button.dataset.slot=i;
      button.setAttribute('aria-label','Армия '+(i+1));
      const label=document.createElement('span');
      label.innerHTML='<span>Армия </span>'+(i+1);
      button.append(label);
    } else button.append('Армия '+(i+1));
    group.append(button);
  }
}

const pawnRules={
  stone:'Шаг вперёд или вбок. Не бьёт. Пропускает своих. Взять может только король. На краю не превращается.',
  knightPawn:'Шаг вперёд, даже в начале. Бьёт наискосок. По диагонали её взять нельзя.',
  pawn:'Ходит прямо на клетку вперёд, первым ходом можно на две. Бьёт наискосок.',
  pedestrian:'Ходит и бьёт на одну клетку по диагонали вперёд или назад. Первым ходом может пройти две свободные клетки по диагонали вперёд.',
  torpedo:'Первым ходом прямо проходит до 3 клеток и оглушает соседних врагов на ход. При взятии не оглушает. Дальше ходит до 2 клеток.'
};
const pieceNotes={
  knight:'Прыгает буквой «Г» через любые фигуры.',
  rook:'Ходит по вертикали и горизонтали на любое расстояние.',
  bishop:'Ходит по диагонали на любое расстояние.',
  grebzberger:'Проходит по прямой сквозь одну фигуру. Вражескую забирает.',
  saw:'Прыгает ровно на две клетки в любом направлении. Бьёт на клетке приземления.',
  mezhnik:'Шагает как король. Получает ходы съеденных фигур, кроме пешек и Джокера.',
  frichikha:'Прыгает на две клетки по прямой и замораживает соседних врагов.',
  queen:'Ходит по прямой и диагонали на любое расстояние.',
  amazon:'Ходит как ферзь и конь, кроме восьми соседних клеток.',
  joker:'Копирует ходы фигур обоих цветов в квадрате 5×5.',
  king:'Ходит на одну клетку в любом направлении.',
  svetogor:'Может съесть свою фигуру на соседней клетке и занять её место. Не боится обычного короля.',
  dublded:'Ставит до двух кирпичей. Свой кирпич можно убрать.',
  ...pawnRules
};
// Keep the two-row phone picker readable even at 320px.
const shortNotes={
  pedestrian:'Ходит и бьёт по диагонали на 1 клетку. В первый ход может пройти на 2 вперёд по диагонали.',
  torpedo:'Первый ход вперёд до 3 клеток оглушает соседних врагов на ход. Далее до 2 клеток.',
  knightPawn:'Идёт на 1 вперёд, бьёт по диагонали. По диагонали её взять нельзя.'
};

function createArmyEditor({root,army,model,paint,guidePicker,finishHint,openIsland,onChange}) {
  const {spring} = motion;
  const $ = s=>root.querySelector(s);
  const squads = $('.squads');
  const budget = $('.budget'), total = $('.budget-label b'), track = $('.budget-track');
  const deck = $('.deck');
  const gem = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 8 6 3h8l4 5-8 10Z" fill="#ffce58" stroke="#8e591e" stroke-width="1.6" stroke-linejoin="round"/><path d="M4 9h12l-6 7Z" fill="#f59d32"/><path d="M6 7 8 5h4" stroke="white" stroke-width="2" fill="none"/></svg>';
  // Air is an editor action. Saved armies, matches and rooms use a real empty square.
  const catalog={...armyCatalog,air:{name:'Воздух',cost:0}};
  const canClear=i=>i>=8 && i!==12;
  const hasLesson=kind=>!!kind && !classicArmy.includes(kind) && kind!=='air';
  const entries = [...Object.values(armyGroups).flatMap(group=>group.pieces),'air'];
  const cards = {};
  const gestures = new Map();
  let performing=null;
  function playGesture(el,kind) {
    if (performing && performing!==el) gestures.get(performing)?.settle();
    if (gestures.get(el)?.kind!==kind) {
      clearGesture(el);
      gestures.set(el,bindPieceMotion(el.querySelector('.piece-art') || el,kind));
    }
    performing=el;
    gestures.get(el).play();
  }
  function clearGesture(el) {
    gestures.get(el)?.clear();
    gestures.delete(el);
    if (performing===el) performing=null;
  }
  // A five-by-five motif for each piece. Dots show movement, squares the brick range.
  const patterns = {
    grebzberger: ['..o..','..e..','oe+eo','..e..','..o..'],
    saw: ['o.o.o','.....','o.+.o','.....','o.o.o'],
    mezhnik: ['.....','.ooo.','.o+o.','.ooo.','.....'],
    chikipibarunya: ['o.o.o','.ooo.','oo+oo','.ooo.','o.o.o'],
    joker: ['#####','#ooo#','#o+o#','#ooo#','#####'],
    svetogor: ['.....','.ooo.','.o+o.','.ooo.','.....'],
    bishop:  ['o...o','.o.o.','..+..','.o.o.','o...o'],
    knight:  ['.o.o.','o...o','..+..','o...o','.o.o.'],
    rook:    ['..o..','..o..','oo+oo','..o..','..o..'],
    queen:   ['o.o.o','.ooo.','oo+oo','.ooo.','o.o.o'],
    frichikha: ['..o..','.###.','o#+#o','.###.','..o..'],
    amazon:  ['ooooo','o...o','o.+.o','o...o','ooooo'],
    stone: ['.....','..o..','.o+o.','.....','.....'],
    knightPawn: ['.....','.ooo.','..+..','.....','.....'],
    pedestrian: ['o...o','.o.o.','..+..','.o.o.','.....'],
    torpedo: ['..o..','..o..','.ooo.','..+..','.....'],
    pawn:    ['..o..','..o..','..+..','.....','.....'],
    king:    ['.....','.ooo.','.o+o.','.ooo.','.....'],
    dublded: ['#####','#ooo#','#o+o#','#ooo#','#####']
  };
  function moveGlyph(kind) {
    if (!patterns[kind]) return '';
    // Draw the same 5×5 movement map with one path per paint, instead
    // of laying out 25 separate SVG elements on every card.
    const paths={'.':'',o:'',e:'','#':'','+':''};
    [...patterns[kind].join('')].forEach((mark,i)=>{
      const x=i%5*5+2.5, y=Math.floor(i/5)*5+2.5;
      if (mark==='+') paths[mark]='M12.5 10 15 12.5 12.5 15 10 12.5Z';
      else if (mark==='#') paths[mark]+=`M${x-1} ${y-1}h2v2h-2Z`;
      else {
        const rx=mark==='e'?1.45:mark==='o'?1.55:.75,ry=mark==='e'?1.95:rx;
        paths[mark]+=`M${x} ${y}m-${rx} 0a${rx} ${ry} 0 1 0 ${2*rx} 0a${rx} ${ry} 0 1 0 -${2*rx} 0Z`;
      }
    });
    const paint={'.':' opacity=".42"',o:'',e:' fill="#ffd26a"','#':' opacity=".65"','+':' fill="white"'};
    const marks=Object.entries(paths).filter(([,d])=>d).map(([mark,d])=>`<path d="${d}"${paint[mark]}/>`);
    return `<svg class="move-glyph" viewBox="0 0 25 25" fill="currentColor" aria-hidden="true">${marks.join('')}</svg>`;
  }
  // Tilt only the face so pointer capture and the drop area stay fixed.
  function bindCardTilt(card) {
    const axis=key=>spring(v=>card.style.setProperty(key,v.toFixed(3)),410,32);
    const x=axis('--tilt-x'), y=axis('--tilt-y');
    function center() {
      x.aim(0);
      y.aim(0);
    }
    card.addEventListener('pointermove',e=>{
      if (e.pointerType==='touch' || e.buttons) return;
      const r=card.getBoundingClientRect();
      x.aim(2*(e.clientX-r.left)/r.width-1);
      y.aim(2*(e.clientY-r.top)/r.height-1);
    });
    card.addEventListener('pointerleave',center);
    card.addEventListener('pointerdown',center);
  }
  for (const kind of entries) {
    const {name}=catalog[kind];
    const cost=piecePrice(kind,0,catalog);
    const art=kind==='air'?'':'<img src="'+pieceArt('w',kind)+'" draggable="false" alt="">';
    const card = document.createElement('button');
    card.className='piece-card';
    card.dataset.piece=kind;
    card.setAttribute('aria-label',name+', стоимость '+cost);
    card.innerHTML=`<span class="card-face">
      <span class="card-ground" aria-hidden="true"></span>
      <span class="price">${gem}${cost}</span>
      ${moveGlyph(kind)}
      ${kind==='stone'?'<span class="stone-count">1/1</span>':''}
      <span class="piece-art">${art}</span>
      <strong>${name}</strong>
    </span>`;
    bindCardTilt(card);
    cards[kind]=card;
  }

  for (const [kind,rule] of Object.entries(pawnRules)) cards[kind]?.setAttribute('aria-description',rule);
  cards.grebzberger.title='Ходит по прямой, как ладья. Может пройти сквозь одну фигуру и остановиться на любой свободной клетке за ней до следующей фигуры. Союзник остаётся, противник снимается. На занятую клетку встать нельзя.';
  cards.saw.title=pieceNotes.saw;
  cards.mezhnik.title='Всегда может шагнуть на одну клетку в любую сторону, как король. Поглощает своих и чужих и навсегда получает их ходы. Своя фигура может сама зайти в пасть обычным ходом. Вернуть её на доску нельзя. Королей глотать нельзя. От другого Межника получает все фигуры внутри. Джокер, пешки и кирпичи не дают ходов.';
  cards.joker.title='Ходит как король и копирует ходы фигур обоих цветов в квадрате 5×5, кроме пешек, королей и других Джокеров.';
  if (cards.frichikha) cards.frichikha.title='Прыгает на две клетки по прямой, только на пустое поле. Замораживает соседних врагов, кроме короля. В ледяном плену можно только взять саму Фричиху.';
  cards.amazon.title='Ходит и бьёт как ферзь или конь, кроме восьми соседних клеток. По прямой и диагонали путь должен быть свободен. Конём можно прыгать через фигуры.';
  cards.svetogor.title='Заменяет короля. Может подойти к обычному королю вплотную. Может съесть свою фигуру и занять её клетку одним шагом.';
  cards.dublded.title=pieceNotes.dublded;
  for (const card of [cards.dublded,cards.svetogor,cards.joker,cards.mezhnik,cards.grebzberger,cards.saw,cards.frichikha,cards.amazon]) card?.setAttribute('aria-description',card.title);
  addArmyButtons(squads);
  $('.budget-label').insertAdjacentHTML('afterbegin',gem);
  const delta=document.createElement('em');
  total.parentNode.before(delta);
  const meter = spring(v=>{
    track.lastElementChild.style.transform='scaleX('+Math.max(0,Math.min(1,v/model.limit))+')';
  },360,34);
  const formatPrice=new Intl.NumberFormat('ru-RU').format;
  let warning;
  function showCost(proposal=null) {
    clearTimeout(warning);
    const n=proposal?.total ?? model.total;
    budget.classList.toggle('over',!!proposal?.blocked);
    budget.classList.toggle('forecast',n!==model.total);
    const change=n-model.total;
    delta.textContent=change ? (change>0?'+':'−')+formatPrice(Math.abs(change)) : '';
    track.setAttribute('aria-valuenow',n);
    track.setAttribute('aria-valuetext',formatPrice(n)+' из '+model.limit);
    track.firstElementChild.style.transform='scaleX('+(change<0?model.total/model.limit:0)+')';
    if (meter.goal!==n) meter.aim(n);
    total.textContent=formatPrice(n);
  }
  meter.snap(model.total);
  const shake = spring(v=>budget.style.translate=Math.tanh(v)*(6)+'px 0',520,15);

  function switcher(group,initial,choose) {
    const buttons=[...group.children];
    const slide=spring((v,speed)=>{
      group.style.setProperty('--slot',v*100+'%');
      group.style.setProperty('--span',1+(.12*Math.tanh(Math.abs(speed)/10)));
    },355,31);
    function mark(i) {
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    }
    mark(initial);
    slide.snap(initial);
    buttons.forEach((button,i)=>{
      button.addEventListener('click',()=>{
        if (slide.goal===i) return;
        choose(i);
        mark(i);
        if (motion.phone.matches) slide.snap(i);
        else slide.aim(i);
      });
      button.addEventListener('keydown',e=>{
        if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
        e.preventDefault();
        const next=buttons[(i+(e.key==='ArrowLeft'?-1:1)+buttons.length)%buttons.length];
        next.focus();
        next.click();
      });
    });
    return i=>{mark(i);slide.snap(i)};
  }
  switcher(squads,model.current,i=>{
    model.choose(i);
    picked=false;
    refresh(true);
  });
  const picker=document.createElement('div');
  picker.className='shelf slot-picker';
  picker.setAttribute('role','group');
  picker.setAttribute('aria-labelledby','slot-group');
  const info=document.createElement('div');
  info.className='slot-info';
  info.setAttribute('role','status');
  const focus=$('.slot-focus'),remove=$('.slot-remove'),lesson=$('.slot-lesson');
  const help=document.createElement('button');
  help.type='button';
  help.className='slot-help';
  help.textContent='?';
  help.onclick=lesson.onclick=event=>{
    const kind=model.cells[selected];
    if (enabled && hasLesson(kind)) openIsland(kind,event.currentTarget);
  };
  const notice=document.createElement('span');
  notice.className='slot-warning';
  $('.slot-heading').append(notice);

  remove.onclick=()=>{if(selected!==12 && model.cells[selected]) choosePiece(model.cells[selected])};
  const heading=$('#slot-group'), coordinate=$('.slot-coordinate');
  const reduced=motion.reduced;

  let enabled=false,selected=8,group=null,choices=[],picked=false;
  const square=i=>'abcdefgh'[i%8]+(i<8?'2':'1');
  // Keep hit targets stationary. Only the copy flies, and the new piece is
  // already in place if navigation or another edit interrupts the flight.
  let flight;
  function flyToBoard(art,from,index) {
    const piece=army[index].pieces[0];
    const to=piece.getBoundingClientRect();
    const copy=art.querySelector('img').cloneNode();
    copy.className='army-flight';
    Object.assign(copy.style,{width:to.width+'px',height:to.height+'px',left:to.x+'px',top:to.y+'px'});
    root.append(copy);
    const x=from.x+from.width/2-to.x-to.width/2;
    const y=from.y+from.height/2-to.y-to.height/2;
    const size=Math.min(from.width,from.height)/to.width;
    const travel=copy.animate([
      {transform:'translate('+x+'px,'+y+'px) scale('+size+')',opacity:.45},
      {transform:'translate('+x*.65+'px,'+y*.34+'px) scale(1.32) rotate('+(x>0?-10:10)+'deg)',opacity:1,offset:.55},
      {transform:'none',opacity:1}
    ],{duration:300,easing:'cubic-bezier(.22,.64,.38,1)'});
    const land=piece.animate([{opacity:0,scale:1},{opacity:0,scale:1,offset:.62},
      {opacity:1,scale:1,offset:.63},{opacity:1,scale:1.18,offset:.78},{opacity:1,scale:1}],480);
    travel.onfinish=()=>copy.remove();
    land.onfinish=()=>{flight=null};
    flight=()=>{travel.cancel();land.cancel();copy.remove();flight=null};
  }
  function describe(kind=model.cells[selected],error='') {
    const current=model.cells[selected];
    if (!kind && canClear(selected)) kind='air';
    picker.classList.toggle('empty-slot',!current && !canClear(selected));
    notice.textContent=!current?error:'';
    const title=document.createElement('strong');
    title.textContent=kind?catalog[kind].name:'Свободная клетка';
    const text=document.createElement('span');
    text.textContent=error || (kind==='air'?'Клетка останется пустой.':shortNotes[kind] || pieceNotes[kind] || '');
    info.classList.toggle('error',!!error);
    info.replaceChildren(title,text);
    if (hasLesson(current) && kind===current && !error) {
      help.setAttribute('aria-label','На остров · '+armyCatalog[current].name);
      info.append(help);
    }
    if (error) return;
    lesson.hidden=!hasLesson(current);
    remove.hidden=!current || selected===12;
    remove.setAttribute('aria-label','Снять с '+square(selected));
    focus.querySelector('strong').textContent=square(selected)+' · '+(current?armyCatalog[current].name:canClear(selected)?'Воздух':'Пусто');
    const img=focus.querySelector('img');
    img.hidden=!current;
    if (current && img.dataset.kind!==current) {
      img.dataset.kind=current;
      img.src=pieceArt('w',current);
      img.pop?.cancel();
      if (!reduced.matches) img.pop=img.animate([{scale:.73,rotate:'-10deg'},{scale:1.07,rotate:'4deg'},{scale:1,rotate:'0deg'}],
        {duration:320,easing:'ease-out'});
    }
  }
  function proposal(kind) {
    if (kind==='air') {
      const source={kind:model.cells[selected],from:selected};
      return {source,target:null,result:source.kind?model.preview(source,null):null,error:''};
    }
    const remove=kind===model.cells[selected] && selected!==12;
    const source={kind,from:remove?selected:null};
    const target=remove?null:selected;
    const result=model.preview(source,target);
    const error=!result?'Фигура не подходит для этой клетки.':
      result.blocked?'Не хватает очков. Выбери фигуру дешевле.':'';
    return {source,target,result,error};
  }
  function renderPicker() {
    const next=armyGroup(selected);
    coordinate.textContent=square(selected);
    if (next!==group) {
      group=next;
      if (performing) clearGesture(performing);
      choices=canClear(selected)?[...group.pieces,'air']:group.pieces;
      picker.dataset.count=choices.length;
      picker.classList.toggle('two-rows',choices.length>3);
      picker.replaceChildren(...choices.map((kind,i)=>{
        cards[kind].style.setProperty('--pick-lag',i*38+'ms');
        return cards[kind];
      }),info);
      if (picker.parentNode!==deck) deck.replaceChildren(picker);
    }
    for (const kind of choices) {
      const card=cards[kind],equipped=kind===(model.cells[selected] || 'air');
      const {error}=proposal(kind);
      const copies=model.cells.filter((piece,i)=>piece===kind && i!==selected).length;
      const price=formatPrice(piecePrice(kind,copies,catalog));
      card.querySelector('.price').lastChild.textContent=price;
      card.setAttribute('aria-label',catalog[kind].name+', стоимость '+price);
      card.setAttribute('aria-pressed',String(equipped));
      card.setAttribute('aria-disabled',String(!!error));
      card.classList.toggle('equipped',equipped);
      card.classList.toggle('unavailable',!!error);
    }
    heading.textContent=guidePicker(picker,picked?selected:null) || next.name;
    describe();
    showCost();
  }
  function refresh(animate=false) {
    flight?.();
    paint(animate && !reduced.matches);
    army.forEach(({cell},i)=>{
      const kind=model.cells[i];
      cell.setAttribute('aria-label',[square(i),armyGroup(i).name,kind?armyCatalog[kind].name:'пусто'].join(', '));
      cell.setAttribute('aria-pressed',String(selected===i));
      cell.tabIndex=i===selected?0:-1;
    });
    $('.save-error').hidden=model.saved;
    renderPicker();
    onChange?.();
  }
  function selectCell(i) {
    if (!enabled) return;
    picked=true;
    const prev=army[selected].cell;
    prev.setAttribute('aria-pressed','false');
    prev.tabIndex=-1;
    selected=i;
    window.demoLog?.emit('cell',i);
    const cell=army[i].cell;
    cell.tabIndex=0;
    cell.setAttribute('aria-pressed','true');
    renderPicker();
    if (!motion.phone.matches && !reduced.matches) coordinate.animate([{scale:.85},{scale:1.07},{scale:1}],{duration:220});
  }
  function choosePiece(kind) {
    if (!enabled || !choices.includes(kind)) return;
    const {source,target,result,error}=proposal(kind);
    window.demoLog?.emit('piece',kind,+!!error);
    if (error) {
      describe(kind,error);
      showCost(result);
      if (!reduced.matches) shake.aim(0,30);
      warning=setTimeout(()=>{showCost();describe()},2300);
      return;
    }
    if (kind==='air' && !result) return;
    if (!reduced.matches && kind!=='air') playGesture(cards[kind],kind);
    if (model.apply(source,target)) {
      if (target!==null) finishHint();
      else picked=true;
      // The description reappears on the first placement. Measure the card
      // before the rows resize so the flight starts under the player's finger.
      const art=!reduced.matches && target!==null
        ? cards[kind].querySelector('.piece-art') : null;
      const from=art?.getBoundingClientRect();
      refresh(!art);
      if (art) flyToBoard(art,from,target);
      if (!reduced.matches) {
        track.flash?.cancel();
        track.flash=track.animate([{scale:'1 1.55'},{scale:'1 1'}],{duration:340,easing:'ease-out'});
      }
    }
  }
  for (const [i,{cell}] of army.entries()) {
    cell.dataset.cell=i;
    cell.insertAdjacentHTML('beforeend','<svg class="slot-plus" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 6v20M6 16h20"/></svg>');
    cell.addEventListener('click',()=>selectCell(i));
    cell.addEventListener('keydown',e=>{
      if (!enabled || e.ctrlKey || e.metaKey || e.altKey) return;
      const next={ArrowLeft:i%8?i-1:i,ArrowRight:i%8===7?i:i+1,
        ArrowUp:i%8,ArrowDown:i%8+8,Home:i-i%8,End:i-i%8+7}[e.key];
      if (next!==undefined) {
        e.preventDefault();
        selectCell(next);
        army[next].cell.focus({preventScroll:true});
      } else if (e.key==='Enter' || e.key===' ') {
        e.preventDefault();
        selectCell(i);
        picker.querySelector('button').focus({preventScroll:true});
      }
    });
  }
  for (const [kind,card] of Object.entries(cards)) {
    card.addEventListener('click',()=>choosePiece(kind));
    // A card can slide under the stationary cursor when Play opens a saved army.
    let previewing=false;
    card.addEventListener('pointermove',e=>{
      if (previewing || !enabled || motion.phone.matches || e.pointerType!=='mouse' || e.buttons) return;
      previewing=true;
      const {result,error}=proposal(kind);
      describe(kind,error);
      showCost(kind===model.cells[selected]?null:result);
    });
    card.addEventListener('pointerleave',()=>{
      if (!previewing) return;
      previewing=false;
      if (enabled) {describe();showCost()}
    });
  }
  window.addEventListener('keydown',e=>{
    if (!enabled || root.closest('[hidden],[inert]')) return;
    if ((e.ctrlKey || e.metaKey) && e.code==='KeyZ' && !e.shiftKey) {
      e.preventDefault();
      if (model.undo()) refresh(true);
    } else if (e.key==='Delete' && !e.repeat && selected!==12 && model.cells[selected]) {
      e.preventDefault();
      choosePiece(model.cells[selected]);
    }
  });
  return {
    refresh,
    enable(active) {
      if (enabled===active) return;
      enabled=active;
      if (!active) {picked=false;flight?.()}
      clearTimeout(warning);
      for (const {cell} of army) {
        if (active) cell.setAttribute('role','button');
        else for (const attr of ['role','tabindex','aria-pressed']) cell.removeAttribute(attr);
      }
      if (active) refresh();
      else for (const el of gestures.keys()) clearGesture(el);
    }
  };
}
