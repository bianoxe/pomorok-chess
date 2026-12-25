'use strict';

function createProgression(root,source,tiles,sound,exit,openLesson) {
  const islands=[
    {kind:'grebzberger',intro:'enter',opening:'8/8/2b5/pp1pkp2/8/1O1p4/1P1P1P2/RKB2O2',
      steps:[['b3e3','bP','Возьми пешку с шахом']]},
    // The rook on d1 protects the landing square. After any king reply
    // the same pedestrian can take the pawn by stepping backwards.
    {kind:'pedestrian',intro:'ped-enter',opening:'8/8/2b5/ppk5/8/4p3/1II1I3/1K1R1B2',
      steps:[['b2d4','wI','Дай шах двойным шагом'],['d4e3','bP','Забери пешку ходом назад']]},
    {kind:'johnny',saveId:'jennifer',opponent:'Джони',portrait:'assets/bots/johnny.svg',size:7,
      opening:'8/obnknbo1/pipppip1/8/8/8/PIPPPIP1/OBNKNBO1',version:8,steps:[]},
    // A knight check forks the rook. All three king replies leave the diagonal open.
    {kind:'amazon',intro:'amazon-enter',opening:'8/8/r2b4/3pkp2/5p2/2P5/PÆ2P3/1K3B2',
      steps:[['b2d3','wÆ','Дай шах прыжком коня'],['d3a6','wÆ','Забери ладью по диагонали']]},
    // Stop one rank short of the rook. It cannot retreat, and the bishop
    // on f2 protects c5 even if the king steps closer.
    {kind:'torpedo',intro:'torpedo-enter',opening:'8/8/2b1k3/p1r1pp2/8/8/PT2PB2/K2N4',
      steps:[['b2b4','wT','Пройди две клетки и оглуши ладью'],['b4c5','wL','Забери ладью по диагонали']]},
    {kind:'sea-monster',opponent:'Чудище Морское',portrait:'assets/bots/sea-monster.svg',size:7,
      title:'Бой с Чудищем Морским',turn:'Ход Чудища Морского',mate:'Чудище Морское поставило мат',
      opening:'8/rnækænr1/pptptpp1/8/8/8/PPTPTPP1/RNÆKÆNR1',version:6,steps:[]},
    // The bishop on a1 gives the Joker its first capture. On d4 the enemy
    // knight supplies both the check and the jump to b5 after ...Kd6.
    {kind:'joker',intro:'joker-enter',opening:'8/8/np2k3/1b3p2/p2p1n2/8/PJP2P2/B1K2O2',
      steps:[['b2d4','wJ','Возьми пешку ходом слона'],['d4b5','wJ','Забери слона ходом коня']]},
    // Blocking the bishop checks the king. The armour prevents ...Bxd3,
    // and every king retreat leaves the bishop open to dxe4.
    {kind:'knightPawn',intro:'knightPawn-enter',opening:'8/8/r7/1p3p2/2kpb3/8/1PKРP3/5R2',
      steps:[['d2d3','wР','Закройся от слона и дай шах'],['d3e4','wР','Забери слона по диагонали']]},
    {kind:'prince',opponent:'Принц Чаминг',portrait:'assets/bots/prince.svg',size:7,version:6,
      title:'Бой с Принцем Чамингом',turn:'Ход Принца Чаминга',mate:'Принц Чаминг поставил мат',
      opening:'8/rnbqknr1/ppppppp1/8/8/8/PPРРРРP1/RNBJKNR1',steps:[]},
    // Step off the rook's file by taking our own knight. Every reply leaves c5 safe.
    {kind:'svetogor',intro:'svetogor-enter',opening:'8/8/5n2/2r1k3/3N1p2/2S5/1P1P1P2/R7',version:6,
      steps:[['c3d4','wS','Съешь своего коня и дай шах'],['d4c5','wS','Забери ладью по диагонали']]},
    // Jump over c3 with check, then over e4. The knight on d3 guards f4.
    {kind:'saw',intro:'saw-enter',opening:'8/8/b4k2/pp6/3npr2/2PN4/1П3P2/RK6',
      steps:[['b2d4','wП','Забери коня с шахом'],['d4f4','wП','Перепрыгни пешку и забери ладью']]},
    {kind:'pig',opponent:'Свинья',portrait:'assets/bots/pig.svg',size:7,
      title:'Бой со Свиньёй',turn:'Ход Свиньи',mate:'Свинья поставила мат',
      opening:'8/rnbkbnr1/ppppppp1/8/8/8/PPPPPPP1/RNПSПNR1',steps:[]},
    // Remove c6 to uncover the rook check. After ...Kd5 the rook on f6 is exposed.
    {kind:'dublded',intro:'dublded-enter',opening:'8/8/R1Wk1r2/8/pD1P1p2/8/1P3r2/1B6',version:6,
      steps:[['b4c6','wW','Убери кирпич и дай шах'],['a6f6','wR','Забери ладью в верхнем ряду']]},
    // Absorb the rook with check. After ...Kd6 use its movement to reach the knight.
    {kind:'mezhnik',intro:'mezhnik-enter',opening:'8/8/1pk5/1p2p3/4P3/2r2n2/PM1P4/1K2B3',
      steps:[['b2c3','bR','Проглоти ладью и дай шах'],['c3f3','bN','Забери коня ходом ладьи']]},
    {kind:'duel',opponent:'Финальная дуэль',portrait:'assets/bots/duel.svg',size:8,version:6,
      title:'Финальная дуэль',turn:'Ход соперника',mate:'Соперник поставил мат',
      opening:'oпnmknпo/iiрttрii/8/8/8/8/IIРTTРII/OПNMKNПO',steps:[]}
  ];

  // Lessons own their progress. Each island saves its match independently.
  let current;
  for (const island of islands) {
    island.version ??= 5;
    island.key='pomorok.chapter.'+(island.saveId || island.kind)+'.v2';
    island.moves=[];
    island.complete=false;
    try {
      const saved=JSON.parse(localStorage.getItem(island.key));
      island.gameId=saved?.gameId;
      island.complete=saved?.complete===true || saved?.count===3;
      if (saved?.version===island.version && Array.isArray(saved.moves)) island.moves=saved.moves;
    } catch {}
  }
  function save() {
    if (window.replayView) return;
    const {key,version,complete,moves}=current;
    try {localStorage.setItem(key,JSON.stringify({version,complete,moves,gameId:current.gameId}));globalThis.playerProfile?.change(key)} catch {}
  }

  let ui,rules,arena,board,session,scene,search,introVoice,recordBattle;
  const $=s=>ui.querySelector(s);
  const timers=new Set();
  function after(ms,fn) {
    const id=setTimeout(()=>{timers.delete(id);fn()},ms);
    timers.add(id);
    return id;
  }

  function stop() {
    introVoice.pause();
    timers.forEach(clearTimeout);
    timers.clear();
    board?.cancel();
    board?.suggest(null);
    $('.mini-promotion')?.remove();
  }
  function animate(el,frames,duration,delay=0) {
    if (!motion.reduced.matches) return el.animate(frames,{duration,delay,fill:'backwards',easing:'cubic-bezier(.21,.78,.24,1)'});
  }
  // Board input listeners are bound once per size, including on repeated visits.
  const boards=new Map();
  function useBoard(size) {
    if (rules?.size===size) return;
    const host=$('.mini-board');
    arena?.remove();
    host.querySelector('.board-tiles')?.remove();
    if (!boards.has(size)) {
      const rules=createRules(size);
      const search=new (createSearch(rules,createEvaluation(rules)).LocalSearch)();
      const arena=source.cloneNode(true);
      const squares=tiles.cloneNode(false);
      for (let row=0;row<size;row++) for (let col=1-row%2;col<size;col+=2) {
        const cell=document.createElement('i');
        cell.style.gridArea=(row+1)+' / '+(col+1);
        squares.append(cell);
      }
      const board=createBoard(arena,rules,playMatch,promote);
      boards.set(size,{rules,search,arena,squares,board});
    }
    const view=boards.get(size);
    ({rules,search,arena,board}=view);
    host.style.setProperty('--board-side',size);
    host.append(view.squares,arena);
  }
  // Chrome can drop the first synthetic click after scrolling or dragging.
  // Discard the entire gesture once it becomes a scroll, even if it reverses.
  function bindTap(container) {
    let touch;
    const moved=end=>!end || end.identifier!==touch.identifier ||
      Math.hypot(end.clientX-touch.clientX,end.clientY-touch.clientY)>12;
    container.addEventListener('touchstart',event=>{
      touch=event.touches.length===1 ? event.touches[0] : null;
    },{passive:true});
    container.addEventListener('touchmove',event=>{
      if(touch && moved(event.touches[0])) touch=null;
    },{passive:true});
    container.addEventListener('touchcancel',()=>{touch=null},{passive:true});
    container.addEventListener('touchend',event=>{
      const button=event.target.closest('button');
      const end=event.changedTouches[0];
      const tap=touch && !moved(end);
      touch=null;
      if (!tap || !event.cancelable || event.touches.length || !button || button.disabled ||
          !button.contains(document.elementFromPoint(end.clientX,end.clientY))) return;
      event.preventDefault();
      button.click();
    },{passive:false});
  }
  function mount() {
    ui=root.querySelector('#chapter-ui').content.firstElementChild.cloneNode(true);
    root.append(ui);

    introVoice=new Audio();
    const speaker=root.querySelector('.phone-sound');
    const silence=()=>introVoice.pause();
    new MutationObserver(()=>{
      if (speaker.getAttribute('aria-pressed')!=='true') silence();
    }).observe(speaker,{attributes:true,attributeFilter:['aria-pressed']});
    document.addEventListener('visibilitychange',()=>{if (document.hidden) silence()});
    motion.phone.addEventListener('change',silence);
    const kings=$('.island-versus').querySelectorAll('img');
    kings[1].src=pieceArt('b','king');
    $('.chapter-back').onclick=back;
    $('.island-start').onclick=()=>begin(false);
    $('.chapter-retry').onclick=()=>startMatch(true);
    $('.chapter-result').onclick=()=>map(true);
    $('.chapter-hint').onclick=guideMatch;
    $('.chapter-undo').onclick=undo;
    bindTap($('.chapter-actions'));
    bindTap($('.map-stops'));
    const viewport=$('.chapter-map'),practice=$('.practice-island');
    viewport.addEventListener('scroll',()=>{
      if (scene==='map' && viewport.clientHeight && practice.hidden && !armyKind) mapOffset=viewport.scrollTop;
      syncMapHints();
    },{passive:true});
    const mapResize=new ResizeObserver(()=>{
      if (armyKind && scene==='map' && !ui.hidden) {
        const target=$('.map-stop.army-target:focus');
        if (target) centerIsland(target);
      }
      syncMapHints();
    });
    mapResize.observe(viewport);
    mapResize.observe($('.map-art'));

    islands.forEach((island,i)=>{
      const {kind,opponent,portrait}=island;
      const node=document.createElement('button');
      const name=opponent || armyCatalog[kind].name;
      node.className='map-stop';
      node.dataset.island=kind;
      node.innerHTML='<i><img alt="" src="'+(portrait || pieceArt('w',kind))+'"></i><span>'+name+'</span>';
      island.node=node;
      island.route=ui.querySelectorAll('.chapter-route>path')[i];
      island.flag=ui.querySelectorAll('.island-flag')[i];
      node.onclick=()=>{
        current=island;
        if (opponent) return startMatch(false,true);
        introVoice.src='assets/sound/island/'+island.intro+'.mp3'+(kind==='dublded'?'?v=2':'');
        // Editor help always lets the player review the lesson. Starting the
        // battle from there restores any moves already saved for this island.
        return island.moves.length && kind!==armyKind?startMatch(false):openLesson(kind);
      };
      $('.map-stops').append(node);
    });
  }
  function show(view) {
    const previous=scene;
    scene=view;
    ui.dataset.scene=view;
    const next=$('.chapter-'+view);
    for (const el of ui.querySelectorAll('.chapter-map,.chapter-battle')) {
      el.inert=el!==next;
      el.getAnimations().forEach(a=>a.cancel());
      el.hidden=el!==next && !el.classList.contains('chapter-'+previous);
    }
    const mapView=view==='map';
    if (!mapView) syncMapHints();
    $('header b').hidden=!mapView;
    $('header b').textContent=ui.getAttribute('aria-label');
    $('.chapter-back').setAttribute('aria-label',mapView?'В главное меню':'К карте');
    if (previous && previous!==view) {
      const old=$('.chapter-'+previous);
      const leaving=animate(old,[{opacity:1,transform:'none'},
        {opacity:0,transform:mapView?'scale(.92)':'scale(1.22)'}],330);
      if (leaving) {
        leaving.effect.updateTiming({fill:'both'});
        leaving.onfinish=()=>{if (old.inert) old.hidden=true};
      } else old.hidden=true;
    }
    if (mapView && previous!==view) {
      animate(next,[{opacity:0,transform:'scale(1.12)'},
        {opacity:1,transform:'none'}],510,105);
    }
    if (document.activeElement===document.body || ui.contains(document.activeElement)) {
      $('.chapter-back').focus({preventScroll:true});
    }
  }
  let mapOffset,armyKind;
  function syncMapHints() {
    const viewport=$('.chapter-map');
    const top=viewport.scrollTop;
    const remaining=viewport.scrollHeight-viewport.clientHeight-top;
    const scrollable=scene==='map' && $('.practice-island').hidden && viewport.clientHeight>0;
    $('.map-scroll-up').hidden=!scrollable || top<=2;
    $('.map-scroll-down').hidden=!scrollable || remaining<=2;
  }
  function centerIsland(target) {
    const viewport=$('.chapter-map');
    viewport.scrollTop=$('.map-art').offsetTop+target.offsetTop-viewport.clientHeight/2;
  }
  function map(advance=false) {
    stop();
    show('map');
    window.demoLog?.emit('island','map');
    const viewport=$('.chapter-map');
    const target=armyKind ? islands.find(island=>island.kind===armyKind)?.node :
      advance ? current.node.nextElementSibling : null;
    const practice=$('.practice-island');
    practice.hidden=!armyKind || !!target;
    $('.map-window').hidden=!practice.hidden;
    for (const {node} of islands) node.classList.toggle('army-target',node===target);
    if (armyKind) $('.chapter-back').setAttribute('aria-label','К армии');
    if (!practice.hidden) {
      // Editor-only practice stops never add nodes to the saved chapter route.
      $('header b').textContent='Учебный остров';
      practice.dataset.island=armyKind;
      practice.querySelector('img').src=pieceArt('w',armyKind);
      practice.querySelector('strong').textContent=armyCatalog[armyKind].name;
      practice.querySelector('button').onclick=()=>openLesson(armyKind,true);
      viewport.scrollTop=0;
      syncMapHints();
      practice.querySelector('button').focus({preventScroll:true});
      return;
    }
    if (target) {
      centerIsland(target);
      target.focus({preventScroll:true});
      animate(target.querySelector('i'),[{scale:'.75'},{scale:'1.32'},{scale:'1'}],660,250);
    } else viewport.scrollTop=mapOffset ?? viewport.scrollHeight;
    syncMapHints();
    islands.forEach(({node,complete,flag,route},i)=>{
      node.dataset.state=complete?'done':'active';
      node.setAttribute('aria-description',complete?'Остров пройден':'Остров не пройден');
      route?.classList.toggle('complete',complete);
      flag.classList.toggle('complete',complete);
      animate(node.querySelector('span'),[{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],380,node===target?100:150+i*80);
    });
    if (advance && session.status.result==='1-0') {
      animate(current.node.querySelector('i'),[{scale:'.75'},{scale:'1.24',rotate:'-9deg'},{scale:'1',rotate:'0deg'}],690,355);
      animate(current.flag,[{transform:'translateY(21px)',opacity:0},{transform:'none',opacity:1}],580,420);
      if (current.route) animate(current.route,[{strokeDashoffset:'.5',opacity:.3},{strokeDashoffset:'0',opacity:1}],1400,440);
    }
  }
  function goal(piece,text) {
    const el=$('.chapter-objective');
    const src=current.portrait || board.image(piece);
    if (el.querySelector('strong').textContent===text && el.querySelector('img').getAttribute('src')===src) return;
    el.querySelector('img').src=src;
    el.querySelector('strong').textContent=text;
    animate(el,[{opacity:0,translate:'0 7px'},{opacity:1,translate:'0 0'}],340);
  }
  function say(text) {
    const el=$('.chapter-voice');
    el.textContent=text;
    if (text) animate(el,[{translate:'0 5px',opacity:0},{translate:'0',opacity:1}],240);
  }
  function prepare() {
    stop();
    delete ui.dataset.outcome;
    useBoard(current.size || 6);
    ui.dataset.island=current.kind;
    $('.island-versus img').src=pieceArt('w',armyCatalog[current.kind]?.category===2?current.kind:'king');
    show('battle');
    ui.dataset.state='ready';
    arena.inert=false;
    $('.island-versus').hidden=true;
    $('.island-start').hidden=true;
    $('.chapter-actions').hidden=false;
    $('header b').hidden=false;
    $('header b').textContent=current.title || 'Партия с '+(current.opponent || 'ботом');
    say('');
  }
  function moveSound(before,move,dragged) {
    const impact=board.play(before,move,dragged);
    if (move.eat || move.enter) return after(Math.max(0,impact-120),()=>sound('gulp'));
    const build=move.wall==='build';
    if (build) sound('fall');
    const cue=build?'brick':move.wall || move.captured?.[1]==='W'?'pop':
      before.board[move.from][1]==='S'?'svetogor':move.cross!=null?'pass':move.captured?'take':'move';
    after(impact,()=>sound(cue,before.turn,undefined,1.6));
  }
  // Use the regular match log for undo, repetitions and game endings. Only
  // the move list is persisted, so a reload cannot inject an invalid board.
  function startMatch(fresh,direct=false,initial) {
    prepare();
    const start=()=>createMatch(rules,{side:'white',local:false},performance.now(),initial || rules.parseFEN(current.opening));
    session=start();
    if (!fresh) for (const code of current.moves) {
      const move=session.status.moves?.find(m=>rules.moveToUci(m)===code);
      if (!move || session.play(move,performance.now())===null || session.status.over) {
        session=start();
        break;
      }
    }
    recordBattle=null;
    if (current.opponent && !window.replayView) {
      if (fresh || !current.moves.length) current.gameId=undefined;
      current.gameId??=crypto.randomUUID?.() || Date.now()+'-'+Math.random();
      recordBattle=gameArchive.track(session,{variant:'chapter',opponent:current.opponent,size:rules.size,time:null},current.gameId);
    }
    window.demoLog?.emit('islandStart',current.kind,session.log.map(e=>rules.moveToUci(e.move)).join(' '),+!direct,
      current.opponent?current.gameId:null);
    session.onWarning=()=>{
      if (ui.dataset.state!=='ready') return;
      board.suggest(null);
      say(rules.inCheck(session.pos)?kingMessage(true):'Так ходить нельзя');
    };
    updateMatch();
    const entering=!session.log.length && !fresh;
    if (entering && current.intro && !document.hidden && root.querySelector('.phone-sound').getAttribute('aria-pressed')==='true') {
      introVoice.currentTime=0;
      introVoice.play().catch(()=>{});
    }
    if (entering && !direct) {
      ui.dataset.state='intro';
      arena.inert=true;
      $('header b').hidden=true;
      $('.island-versus').hidden=false;
      $('.island-start').hidden=false;
      $('.chapter-actions').hidden=true;
      animate($('.island-versus'),[{opacity:0},{opacity:1}],500);
      animate($('.island-start'),[{opacity:0,translate:'0 12px'},{opacity:1,translate:'0 0'}],400,340);
    } else begin(fresh);
  }
  function begin(restart) {
    window.demoLog?.emit('island',restart?'restart':'begin');
    ui.dataset.state='ready';
    arena.inert=false;
    $('header b').hidden=false;
    $('.island-versus').hidden=true;
    $('.island-start').hidden=true;
    $('.chapter-actions').hidden=false;
    // Let the normal game board play its entrance only once the intro is gone.
    board.load(session,restart,session.log.at(-1)?.move);
    if (session.pos.turn==='b' && !window.replayView) reply();
    else describe();
  }
  function mateMove() {
    return session.status.moves?.find(m=>{
      const next=rules.makeMove(session.pos,m);
      return rules.inCheck(next) && !rules.hasLegalMove(next);
    });
  }
  function openingStep() {
    const turn=session.log.length/2;
    const step=current.steps[turn];
    if (!step || session.status.over) return;
    if (turn && rules.moveToUci(session.log[0].move)!==current.steps[0][0]) return;
    const move=session.status.moves.find(m=>rules.moveToUci(m)===step[0]);
    if (move) return {move,piece:step[1],text:step[2]};
  }
  function guideMatch() {
    if (ui.dataset.state!=='ready' || arena.inert || $('.mini-promotion')) return;
    const mate=mateMove();
    const move=mate || openingStep()?.move || searchMove(2);
    board.highlight(move.from);
    board.suggest(move);
  }
  function updateMatch() {
    if (!session.status.over) {
      const step=openingStep();
      if (step) goal(step.piece,step.text);
      else goal('bK','Поставь мат');
    }
    $('.chapter-undo').disabled=!session.canUndo;
    $('.chapter-hint').disabled=session.status.over || session.pos.turn!=='w';
    recordBattle?.();
    current.moves=session.status.over?[]:session.log.map(e=>rules.moveToUci(e.move));
    if (session.status.result==='1-0') current.complete=true;
    save();
  }
  function kingMessage(defend) {
    const kind=session.pos.board[rules.findKing(session.pos,'w')][1];
    if (kind==='S') return defend?'Защити Светогора':'Шах Светогору';
    if (kind==='D') return defend?'Защити Дубльдеда':'Шах Дубльдеду';
    return defend?'Защити короля':'Шах твоему королю';
  }
  function describe() {
    if (mateMove()) goal('bK','Мат в один ход');
    say(rules.inCheck(session.pos)?kingMessage(false):'Твой ход');
  }
  function undo() {
    if (!session?.canUndo) return;
    stop();
    $('.chapter-actions').hidden=false;
    const steps=session.undo(performance.now());
    window.demoLog?.emit('islandUndo');
    arena.inert=false;
    ui.dataset.state='ready';
    updateMatch();
    board.restore(steps,true);
    describe();
  }
  function promote(choices) {
    const picker=document.createElement('div');
    picker.className='mini-promotion';
    for (const move of choices) {
      const button=document.createElement('button');
      const piece='w'+move.promo.toUpperCase();
      const img=new Image();
      img.src=board.image(piece);
      img.alt=board.label(piece);
      button.append(img);
      button.onclick=()=>{picker.remove();playMatch(move,false)};
      picker.append(button);
    }
    $('.mini-board').append(picker);
    say('Выбери фигуру');
    picker.firstChild.focus({preventScroll:true});
  }
  function playMatch(move,dragged) {
    const before=session.pos;
    if (session.play(move,performance.now())===null) return;
    window.demoLog?.emit('islandMove',rules.moveToUci(move),+!!dragged);
    introVoice.pause();
    board.suggest(null);
    moveSound(before,move,dragged);
    updateMatch();
    if (session.status.over) {
      arena.inert=true;
      ui.dataset.state='moving';
      after(motion.reduced.matches?0:520,finishMatch);
    } else if (session.pos.turn==='b' && !window.replayView) reply();
    else {
      arena.inert=false;
      ui.dataset.state='ready';
      describe();
    }
  }
  function searchMove(depth) {
    const result=search.find(session.pos,{history:session.history,avoidRepeat:true,maxDepth:depth,movetime:45});
    return session.status.moves.find(m=>rules.moveToUci(m)===result.bestmove) ?? session.status.moves[0];
  }
  function reply() {
    arena.inert=true;
    ui.dataset.state='thinking';
    say(rules.inCheck(session.pos)?'Шах!':current.turn || 'Ход '+(current.opponent || 'бота'));
    after(motion.reduced.matches?360:920,()=>playMatch(trainingReply(rules,session,search),false));
  }
  function finishMatch() {
    const {reason,result}=session.status;
    window.demoLog?.emit('islandEnd',result);
    const outcome=result==='1-0'?'win':result==='0-1'?'loss':'draw';
    ui.dataset.outcome=outcome;
    ui.dataset.state=outcome==='win'?'won':'miss';
    const banner=$('.chapter-objective');
    banner.querySelector('strong').textContent={win:'Победа!',loss:'Поражение',draw:'Ничья'}[outcome];
    animate(banner,[{scale:'.75',opacity:0},{scale:'1.06',opacity:1},{scale:'1',opacity:1}],440);
    say(reason==='checkmate' ? (outcome==='win'?'Ты поставил мат':current.mate || (current.opponent || 'Бот')+' поставил мат')
      : gameReason(reason,false,session.pos.turn));
    sound(outcome);
  }
  function back() {
    if (scene==='map') exit();
    else map();
  }
  if (window.replayView) window.replayView.island={
    map,
    start(kind,codes,intro) {
      current=islands.find(item=>item.kind===kind);
      if (!current) return;
      current.moves=codes?codes.split(' '):[];
      startMatch(false,!intro);
    },
    begin(restart){if(ui?.dataset.state==='intro')begin(restart)},
    saved(game,initial) {
      const island=islands.find(item=>item.opponent===game.opponent) || islands.at(-1);
      current={...island,size:game.size || island.size,moves:[],title:game.opponent || island.title};
      startMatch(true,true,initial);
    },
    savedMove(move,fast){this.move(rules.moveToUci(move),false,fast)},
    move(code,dragged,fast) {
      const move=session?.status.moves?.find(move=>rules.moveToUci(move)===code);
      if (!move) return;
      if (!fast) return playMatch(move,dragged);
      session.play(move,performance.now());
      updateMatch();
      board.load(session,false,move);
      if (session.status.over) finishMatch();
    },
    undo,
    inspectRival(i){board?.inspectRival(i)},
    finish(){if (session?.status.over) finishMatch()}
  };
  return {
    open(finished=false,kind) {
      if (!ui) mount();
      armyKind=kind;
      ui.toggleAttribute('data-from-army',!!kind);
      ui.hidden=false;
      if (finished) startMatch(false,finished==='direct');
      else map();
    },
    close() {
      stop();
      scene=null;
      ui.hidden=true;
    },
    back,
    drawer(visible) {
      if (ui) ui.inert=visible;
      if (visible) introVoice?.pause();
    }
  };
}

// All islands use the easiest profile. Reuse the match's legal moves so
// forced replies and the special actions on smaller boards stay intact.
function trainingReply(rules,session,engine,random=Math.random) {
  const legal=session.status.moves;
  if (legal.length===1) return legal[0];
  const casual=engine.casualMove(session.pos,1,random,legal);
  if (casual) return legal.find(m=>rules.moveToUci(m)===casual);
  const {lines}=engine.find(session.pos,{
    history:session.history,avoidRepeat:true,movetime:45,
    maxDepth:legal.some(m=>m.captured)?1:0,candidates:5,maxLoss:135
  });
  const resolve=line=>legal.find(m=>rules.moveToUci(m)===line.move);
  const best=resolve(lines[0]);
  if (best.captured || best.promo || lines[0].score.mate || lines.length===1 || random()>=.58) return best;
  return resolve(lines[1+Math.floor(random()*(lines.length-1))]);
}

if (typeof module!=='undefined') module.exports=trainingReply;
