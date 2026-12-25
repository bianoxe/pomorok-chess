'use strict';

function createPieceGuide(root,preview,source,sound) {
  const panel=root.querySelector('.piece-guide');
  const $=selector=>panel.querySelector(selector);
  const roster=root.querySelector('.guide-roster'), heading=$('.guide-heading h3');
  const copy=$('.guide-copy'), hint=$('.guide-try span'), play=$('.guide-play');
  const dots=$('.guide-dots'), title=$('.guide-current h4');
  // Clone the empty board before the game creates its own squares.
  const arena=source.cloneNode(true);
  arena.classList.add('lesson-arena');
  const rules=createRules();
  const narration=createPracticeVoice(root);
  const board=createBoard(arena,rules,finish,promote);
  const reduced=motion.reduced;
  const library=root.querySelector('.guide-library');
  const coursePanel=root.querySelector('.pass-course');
  const $lib=s=>library.querySelector(s);
  const unique={
    grebzberger:['Проходит сквозь фигуры','#7cbffd'],
    torpedo:['Оглушает при старте','#ffb376'],
    pedestrian:['Ходит по диагонали','#66dace'],
    knightPawn:['Броня от диагоналей','#ff927e'],
    stone:['Берёт только король','#b5bfd1'],
    joker:['Копирует ходы фигур','#c59aff'],
    mezhnik:['Поглощает фигуры','#fd95af'],
    saw:['Прыгает ровно на 2 клетки в любую сторону','#ff987d'],
    frichikha:['Замораживает врагов','#74e4ff'],
    amazon:['Бьёт только издалека','#9cb5d7'],
    svetogor:['Может съесть своих','#89d3ff'],
    dublded:['Строит стены','#9fdaa1']
  };
  const names=Object.keys(unique).filter(k=>armyCatalog[k].enabled!==false);
  const pieces=[], gestures={};
  // One figure at a time gets a turn, including on touch screens.
  let idleTimer,beat=0;
  function idle() {
    clearTimeout(idleTimer);
    if (!active || library.hidden || library.inert || document.hidden || reduced.matches || library.classList.contains('quick')) return;
    const button=pieces[beat++%pieces.length];
    if (!button.matches(':hover,:focus-visible') && !library.closest('[inert],[hidden]')) gestures[button.dataset.guide].play();
    // One greeting, then wait for a gesture.
  }
  function stopIdle() {
    clearTimeout(idleTimer);
    Object.values(gestures).forEach(g=>g.clear());
  }
  function restartIdle() {
    clearTimeout(idleTimer);
    idleTimer=setTimeout(idle,640);
  }
  document.addEventListener('visibilitychange',()=>document.hidden?stopIdle():restartIdle());
  function syncMotion() {
    root.classList.toggle('quiet-lessons',reduced.matches);
    if (reduced.matches) {
      stopIdle();
      for (const anim of library.getAnimations({subtree:true})) anim.cancel();
    } else restartIdle();
  }
  reduced.addEventListener('change',syncMotion);
  syncMotion();
  const memory='pomorok.learn.examples.v1';
  let learned={};
  try {learned=JSON.parse(localStorage.getItem(memory))||{}} catch {}
  let shown=false;
  function changePage(dir,render) {
    render();
    if (dir==='open') appear((coursePanel.hidden ? panel : coursePanel).querySelector('.course-head'));
  }
  function completion(button,kind) {
    const count=pieceLessons[kind]?.length;
    if (!count) return;
    const done=(learned[kind] & ((1<<count)-1))===(1<<count)-1;
    button.classList.toggle('mastered',done);
    button.setAttribute('aria-label',armyCatalog[kind].name+(done?', пройдено':''));
  }
  let index=0, step=0, active=false, session, demo, timer, popup, phase;
  const current=()=>pieceLessons[names[index]][step];
  const target=document.createElement('span');
  target.className='lesson-target';
  target.setAttribute('aria-hidden','true');
  function appear(el,dir=1) {
    if (reduced.matches) return;
    for (const a of el.getAnimations()) if (a.id==='lesson') a.cancel();
    el.animate([{opacity:0,translate:(dir*36)+'px 0'},{opacity:1,translate:(dir*-3)+'px 0',offset:.76},{translate:'0 0'}],
      {id:'lesson',duration:430,easing:'cubic-bezier(.22,.76,.3,1)'});
  }
  for (const [i,kind] of names.entries()) {
    const info=armyCatalog[kind], style=unique[kind];
    const button=document.createElement('button');
    button.type='button';
    button.dataset.guide=kind;
    button.setAttribute('aria-label',info.name);
    button.innerHTML='<span class="piece-art"><img alt="" draggable="false"></span><strong>'+info.name+'</strong>';
    button.querySelector('img').src=pieceArt('w',kind);
    const gesture=gestures[kind]=bindPieceMotion(button.firstChild,kind);
    const tilt=motion.spring(v=>button.style.setProperty('--lean',v.toFixed(3)),270,22);
    button.addEventListener('pointermove',e=>{
      if (reduced.matches || e.pointerType==='touch') return;
      const r=button.getBoundingClientRect();
      tilt.aim(Math.max(-1,Math.min(1,(e.clientX-r.left)*2/r.width-1)));
    });
    button.addEventListener('pointerleave',()=>tilt.aim(0));
    button.addEventListener('pointerdown',()=>tilt.aim(0));
    motion.hover(button,over=>over && !reduced.matches?gesture.play():gesture.settle());
    button.style.setProperty('--sky',style[1]);
    button.insertAdjacentHTML('beforeend','<span class="ability-caption">'+style[0]+'</span>');
    if(!pieceLessons[kind]) button.insertAdjacentHTML('beforeend','<span class="pass-badge"></span>');
    button.style.setProperty('--delay',i*41+'ms');
    button.style.setProperty('--float-delay',(-i*.53)+'s');
    button.onclick=()=>open(i);
    completion(button,kind);
    button.onkeydown=e=>{
      const dir={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key];
      if (!dir) return;
      e.preventDefault();
      let next=pieces[(i+dir+pieces.length)%pieces.length];
      if (e.key==='ArrowUp' || e.key==='ArrowDown') {
        // Rows have different lengths. Keep the focus near the same horizontal position.
        const rows=[...new Set(pieces.map(b=>b.offsetTop))];
        const y=rows[(rows.indexOf(button.offsetTop)+dir+rows.length)%rows.length];
        const center=b=>b.offsetLeft+b.offsetWidth/2;
        const distance=b=>Math.abs(center(b)-center(button));
        next=pieces.filter(b=>b.offsetTop===y).reduce((a,b)=>distance(a)<=distance(b)?a:b);
      }
      next.focus();
    };
    roster.append(button);
    pieces.push(button);
  }
  // Classic moves are available from the editor only, outside the special-piece roster.
  names.push(...new Set(classicArmy));
  let returnToArmy,returnToIsland;
  function back(finished=false) {
    if (returnToIsland) return returnToIsland(finished);
    if (returnToArmy) return returnToArmy();
    changePage('back',()=>browse(true));
  }
  // Count from the result, after the player has finished the entire example.
  let pendingNext, nextButton;
  function autoNext(button,advance) {
    clearTimeout(pendingNext);
    nextButton?.classList.remove('auto-next');
    nextButton=button;
    if(!button||window.replayView) return;
    button.classList.add('auto-next');
    pendingNext=setTimeout(function advanceWhenQuiet(){
      if(narration.busy || root.querySelector('#step-menu[open]')) {
        pendingNext=setTimeout(advanceWhenQuiet,100);
        return;
      }
      autoNext();
      if(active && !button.closest('[hidden],[inert]')) advance();
    },3000);
  }
  const course=createPassCourse(root,arena,board,rules,sound,back,reduced,autoNext,narration);
  course.connect(i=>open(names.indexOf('grebzberger'),i));
  for(const b of root.querySelectorAll('.guide-back')) {
    b.title='К фигурам';
    b.setAttribute('aria-label',b.title);
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12H3m8-8-8 8 8 8"/></svg>';
    b.onclick=()=>coursePanel.hidden?back():course.escape();
  }
  const tabs=library.querySelectorAll('[data-library]');
  function tab(quick) {
    window.demoLog?.emit('library',+quick);
    if (quick) stopIdle();else restartIdle();
    library.classList.toggle('quick',quick);
    $lib('.quick-start').hidden=!quick;
    $lib('.library-figures').hidden=quick;
    tabs.forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.library==='quick')===quick)));
    library.scrollTop=0;
    const page=$lib(quick?'.quick-start':'.library-figures');
    appear(page,quick?1:-1);
  }
  tabs.forEach((b,i)=>{
    b.onclick=()=>{
      if (b.getAttribute('aria-pressed')==='true') return;
      changePage(i?'quick':'roster',()=>tab(i===1));
    };
    b.onkeydown=e=>{
      if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      tabs[1-i].focus();
      tabs[1-i].click();
    };
  });
  function browse(restore=false) {
    stopIdle();
    clear();
    course.close();
    panel.hidden=true;
    arena.remove();
    arena.querySelector('.pieces').replaceChildren();
    root.classList.toggle('browsing',active);
    library.hidden=!active;
    if (!active) return;
    const list=$lib('.library-figures');
    const scroll=list.scrollTop;
    tab(false);
    if(restore) {
      list.scrollTop=scroll;
      const b=pieces[index] || pieces[0];
      b.focus({preventScroll:true});
      b.scrollIntoView({block:'nearest'});
    }
  }
  function open(i,part) {
    pieces.forEach((b,j)=>b.classList.toggle('chosen',j===i));
    changePage('open',()=>show(i,part));
  }
  if(window.replayView)Object.assign(window.replayView,{
    openLesson(id){if(names.includes(id))show(names.indexOf(id),'start')},browse:()=>browse(),tab
  });
  function show(i,part) {
    window.demoLog?.emit('lesson',names[i]);
    stopIdle();
    index=i;
    step=0;
    root.classList.remove('browsing');
    library.hidden=true;
    preview.setAttribute('role','group');
    preview.append(arena);
    root.scrollTop=0;
    const training=course.supports(names[i]);
    panel.hidden=training;
    if(training) {
      preview.setAttribute('aria-label','Учебная доска · '+armyCatalog[names[i]].name);
      course.open(names[i],part);
    } else {
      panel.scrollTop=0;
      reset();
    }
    (training?coursePanel:panel).querySelector('.guide-back').focus({preventScroll:true});
  }

  function clear() {
    narration.stop();
    autoNext();
    clearTimeout(timer);
    target.remove();
    popup?.remove();
    popup=null;
    board.cancel();
    board.suggest(null);
    arena.inert=false;
  }
  function update(mode,text,caption) {
    phase=mode;
    panel.dataset.phase=mode;
    target.remove();
    if (mode==='ready') arena.querySelector('[data-square="'+rules.sqName(demo.to)+'"]').append(target);
    play.setAttribute('aria-disabled',String(mode==='playing' || mode==='promotion'));
    const last=step+1===pieceLessons[names[index]].length;
    const retry=mode==='done' && shown;
    $('.guide-next path').setAttribute('d',last?'M2 14l4-4 5 5L22 4l4 4-15 15Z':'M3 11h12V5l10 9-10 9v-6H3Z');
    const exitTitle=returnToArmy?'К армии':'К фигурам';
    play.title=retry?'Попробовать самому':mode==='done'?(last?exitTitle:'Дальше'):mode==='promotion'?'Выбери фигуру':mode==='playing'?'Смотри…':'Показать ход';
    play.setAttribute('aria-label',play.title);
    play.querySelector('span').textContent=play.title;
    play.classList.toggle('retry',retry);
    appear(play.querySelector('span'));
    // Keep the original recording key while showing just the outcome.
    copy.textContent=text.replace(' Нажми «Сначала», чтобы попробовать другой ход.','');
    copy.scrollTop=0;
    if(mode==='playing' || !pieces[index]) narration.stop();
    else narration.speak(text);
    hint.textContent=caption;
    appear(copy);
    appear(hint,-1);
  }
  function reset(dir=1) {
    clear();
    shown=false;
    const kind=names[index], info=armyCatalog[kind];
    const [name,description,fen,uci]=current();
    const pos=rules.parseFEN(fen);
    demo=rules.moveFromUci(pos,uci);
    const moves=rules.legalMoves(pos).filter(m=>m.from===demo.from);
    session={pos,local:true,human:'w',bot:'b',lessonFrom:demo.from,status:{moves,over:false},
      tryLesson(to,move) {
        if (move) return true;
        if (to===demo.from || to==null) return false;
        hint.textContent='Цель · '+rules.sqName(demo.to);
        copy.textContent=explainMove(rules,pos,demo.from,to);
        copy.scrollTop=0;
        // The explanation is position-specific. Only the prompt has a recording.
        narration.speak('Нажми на клетку в рамке');
        appear(hint);
        if (!reduced.matches) {
          target.animate([{scale:.7},{scale:1.04,offset:.7},{scale:1}],{duration:420,easing:'ease-out'});
          const el=arena.querySelector('[data-square="'+rules.sqName(to)+'"]');
          el?.animate([{boxShadow:'inset 0 0 0 .5cqw #fca12e'},{boxShadow:'inset 0 0 0 .2cqw transparent'}],{duration:440});
        }
        return false;
      }
    };
    panel.classList.toggle('single',pieceLessons[kind].length===1);
    heading.textContent=info.name;
    $('.lesson-hero').src=pieceArt('w',kind);
    title.textContent=name;
    dots.replaceChildren(...pieceLessons[kind].map((_,i)=>{
      const dot=document.createElement('i');
      if (i===step) dot.className='current';
      return dot;
    }));
    $('.guide-current').setAttribute('aria-label',name+', '+(step+1)+' из '+dots.childElementCount);
    appear($('.guide-current'),dir);
    update('ready',description,'Твой ход');
    board.load(session,true);
    if (!reduced.matches) {
      const men=arena.querySelectorAll('.chessman');
      men.forEach((piece,n)=>piece.animate([
        {translate:(dir*45)+'% -72%',rotate:(dir*11)+'deg',opacity:0,scale:'.75'},
        {translate:'0 5%',rotate:'-2deg',opacity:1,scale:'1.12 .88',offset:.63},
        {translate:'0 -5%',rotate:'1deg',scale:'.96 1.04',offset:.83},
        {translate:'0 0',rotate:'0deg',scale:'1'}
      ],{id:'arrive',duration:475,delay:Math.min(n,6)*43,fill:'backwards',easing:'cubic-bezier(.27,.57,.44,1)'}));
    }
    board.highlight(demo.from);
    preview.setAttribute('aria-label',info.name+'. '+name+'. '+description);
  }
  function advance(dir) {
    step=(step+dir+pieceLessons[names[index]].length)%pieceLessons[names[index]].length;
    reset(dir);
  }
  function outcome(before,move) {
    if (rules.moveToUci(move)===current()[3]) return current()[4];
    if (move.promo) return 'Теперь на '+rules.sqName(move.to)+' стоит '+board.label(session.pos.board[move.to]).toLowerCase()+'.';
    if (move.eat && move.captured[0]===before.turn && before.board[move.from][1]==='S') return 'Светогор съел свою фигуру и занял её место.';
    if ((move.eat && move.captured[1]==='J') || (move.enter && before.board[move.from][1]==='J')) return 'Межник не получает способность Джокера.';
    if (move.eat && move.captured[1]==='M') return before.meals?.[move.captureAt??move.to]?'Все фигуры из другого Межника перешли к твоему.':'Внутри другого Межника было пусто.';
    if (move.eat) return move.swallow?'Межник запомнил ходы поглощённой фигуры.':'Эта фигура не остаётся внутри Межника.';
    if (move.wall) return {step:'Дубльдед шагнул на свой кирпич и убрал его.',build:'На доске появился кирпич.',remove:'Дубльдед разобрал кирпич.'}[move.wall];
    if (move.cross!=null) return move.captured?'Фигура соперника снята при проходе.':'Союзник остался на месте.';
    if (move.launch) return session.pos.stun?'Фигуры со звёздочками пропустят ход.':'В зоне оглушения не оказалось соперников.';
    const jump=Math.abs((move.from%8-move.to%8)*((move.from>>3)-(move.to>>3)));
    if (jump===2) return heading.textContent==='Конь'?'Конь прыгнул буквой «Г». Теперь попробуй забрать слона.':heading.textContent+' прыгнул как конь.';
    if (rules.inCheck(before)) return 'Шаха больше нет. Твой король в безопасности.';
    return (move.captured?'Взятие на ':'Ход на ')+rules.sqName(move.to)+'. Нажми «Сначала», чтобы попробовать другой ход.';
  }
  function finish(move,dragged=false) {
    if (!active) return;
    if (!coursePanel.hidden) return course.play(move,dragged);
    if (phase==='done') return;
    clearTimeout(timer);
    for (const a of arena.getAnimations({subtree:true})) if (a.id==='arrive') a.cancel();
    popup?.remove();
    popup=null;
    board.suggest(null);
    const before=session.pos;
    session.pos=rules.makeMove(before,move);
    session.status.over=true;
    const impact=board.play(before,move,dragged);
    arena.inert=false;
    if (move.launch) sound('ignite');
    const cue=move.eat?'gulp':move.launch?'blast':move.promo?'promo':
      move.wall==='build'?'brick':move.wall?'pop':move.cross!=null?'pass':move.captured?'take':'move';
    timer=setTimeout(()=>{
      if (!root.closest('[hidden],[inert]')) sound(cue,'w',move.launch?!!session.pos.stun:undefined);
    },impact);
    const own=phase!=='playing';
    shown=!own;
    if (own) {
      if (!reduced.matches) $('.lesson-hero').animate([
        {transform:'scale(1.08,.89)'},{transform:'translateY(-14%) rotate(6deg)',offset:.44},
        {transform:'translateY(1%) scale(1.04,.96)',offset:.78},{transform:'none'}
      ],{duration:480,easing:'ease-out'});
      if (pieces[index]) {
        const kind=names[index];
        learned[kind]=(learned[kind]||0)|(1<<step);
        completion(pieces[index],kind);
        try {localStorage.setItem(memory,JSON.stringify(learned));globalThis.playerProfile?.change(memory)} catch {}
      }
    }
    update('done',outcome(before,move),own?'Получилось!':'Теперь попробуй сам');
    if(own && step+1<pieceLessons[names[index]].length && rules.moveToUci(move)===current()[3]) {
      autoNext(play,()=>advance(1));
    }
  }
  function promote(moves) {
    if(coursePanel.hidden) update('promotion','Выбери фигуру для превращения.','Превращение');
    popup=document.createElement('div');
    popup.className='lesson-promo';
    popup.setAttribute('role','group');
    popup.setAttribute('aria-label','Превращение');
    for (const move of moves) {
      const code='w'+move.promo.toUpperCase();
      const b=document.createElement('button');
      const img=new Image();
      img.src=board.image(code);
      img.alt=board.label(code);
      b.append(img);
      b.onclick=()=>{finish(move);if(coursePanel.hidden) board.focus()};
      popup.append(b);
    }
    if(!coursePanel.hidden) course.promote(popup);
    arena.append(popup);
    popup.firstChild.focus({preventScroll:true});
  }
  $('.guide-reset').onclick=()=>reset();
  const arrows=[...panel.querySelectorAll('[data-step]')];
  arrows.forEach(b=>{
    b.title=b.getAttribute('aria-label');
    b.onclick=()=>{
      advance(+b.dataset.step);

    };
  });
  play.onclick=()=>{
    if (phase==='done') {
      if (shown) return reset();
      if (step+1===pieceLessons[names[index]].length) back();
      else advance(1);
      return;
    }
    if (phase!=='ready') return;
    board.cancel();
    board.highlight(demo.from);
    board.suggest(demo);
    arena.inert=true;
    update('playing',current()[1],rules.sqName(demo.from)+' → '+rules.sqName(demo.to));
    timer=setTimeout(()=>finish(demo),850);
  };
  return {
    fromIsland(kind,done) {
      returnToIsland=done;
      root.classList.add('island-lesson');
      const backButton=coursePanel.querySelector('.guide-back');
      backButton.title='К карте';
      backButton.setAttribute('aria-label',backButton.title);
      show(names.indexOf(kind),'start');
    },
    fromArmy(kind,done) {
      returnToArmy=done;
      for (const b of root.querySelectorAll('.guide-back')) {
        b.title='К армии';
        b.setAttribute('aria-label',b.title);
      }
      open(names.indexOf(kind));
    },
    enable(on) {
      if (!on && (returnToArmy || returnToIsland)) {
        returnToIsland=null;
        root.classList.remove('island-lesson');
        returnToArmy=null;
        for(const b of root.querySelectorAll('.guide-back')) {
          b.title='К фигурам';
          b.setAttribute('aria-label',b.title);
        }
      }
      if (active===on) {
        if (on && library.hidden) back();
        return;
      }
      active=on;
      browse();
    },
    drawer(open) {
      if(open) {course.suspend();stopIdle()}
      else if (active && !library.hidden) restartIdle();
      panel.inert=library.inert=coursePanel.inert=open || !active;
      preview.inert=open;
    },
    escape() {
      if (library.inert) return false;
      if (!coursePanel.hidden) {course.escape();return true}
      if (!panel.hidden) {
        if (popup || phase==='playing') reset();
        else back();
        return true;
      }
      if (library.classList.contains('quick')) {changePage('roster',()=>tab(false));return true}
      return false;
    }
  };
}
