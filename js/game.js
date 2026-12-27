'use strict';

function createGame(lobby,sound,onExit) {
  const room=lobby.querySelector('.game-room');
  const $=selector=>room.querySelector(selector);
  const sidebar=lobby.querySelector('.sidebar'), setup=lobby.querySelector('.game-setup');
  const arena=$('.arena'), sheet=$('.scoresheet');
  const turn=$('.turn'), dialog=$('dialog');
  const loss=$('.loss-panel'), rematch=$('.rematch'), summary=$('.show-loss');
  const king=$('.fallen img');
  king.onanimationstart=()=>king.classList.remove('settled');
  king.onanimationend=()=>king.classList.add('settled');
  const ownRating=document.createElement('span');
  ownRating.className='own-rating';
  $('.player strong').after(ownRating);
  const title=$('#loss-title');
  title.setAttribute('aria-label',title.textContent);
  title.replaceChildren(...Array.from(title.textContent,(char,i)=>{
    const letter=document.createElement('span');
    letter.textContent=char;
    letter.style.setProperty('--lag',Math.abs(i-5)*28+'ms');
    return letter;
  }));
  const ok=$('.confirm'), back=$('.dismiss'), inspect=$('.inspect'), choices=$('.promote');
  const mateTip=document.createElement('p');
  mateTip.className='mate-tip';
  const mateIntro=document.createElement('span');
  mateTip.append(mateIntro);
  function positionMateTip() {
    mateTip.remove();
    if (network?.online || !ended || match?.status.reason!=='checkmate' || reviewing || (loss.inert && !dialog.open)) return;
    const king=rules.findKing(match.pos,match.pos.turn);
    const hint=match.pos.stun?.[king]?'Оглушение мешает уйти.':
      match.pos.board[king][1]==='S'?'У Светогора нет безопасного шага.':'';
    mateIntro.textContent=hint || (loss.inert?'Поля под боем':'Мат · поля под боем');
    if (motion.wide.matches) (loss.inert ? $('dialog p') : title).after(mateTip);
    else $('.moves').before(mateTip);
    board.mateCaption(mateTip);
  }
  motion.wide.addEventListener('change',positionMateTip);
  const help=$('.piece-help'), ability=$('#ability');
  function showPiece(info) {
    help.hidden=!info;
    if (ability.matches(':popover-open')) ability.hidePopover();
    if (!info) return;
    help.setAttribute('aria-label','Как ходит '+info.name+'?');
    ability.querySelector('strong').textContent=info.name;
    ability.querySelector('img').src=info.src;
    ability.querySelector('p').textContent=info.rule;
  }
  const rules=createRules(), board=createBoard(arena,rules,submit,promote,chooseAction,showPiece);
  const tools=$('.duel-tools'), best=$('.best'), undo=$('.undo'), redo=$('.redo');
  const extraTime=$('.extra-time');
  const advice=$('.advice'), preview=setup.querySelector('.army-preview');
  const menu=[...lobby.querySelectorAll('.sections,.brand,.idea,.match,.open-nav')];
  const avatar=setup.querySelector('[data-mode=bot] svg').cloneNode(true);
  $('.opponent .identity').prepend(avatar);
  let analyst, leaving, previewLabel,marks;
  function placeTools() {
    (motion.wide.matches ? sidebar.querySelector('.nav-stack') : room).append(tools);
  }
  motion.wide.addEventListener('change',()=>{if (match) placeTools()});
  // Online moves are shown immediately; the server confirms them in the background.
  let network=null, pendingMove=null;
  const restart=tools.querySelector('.restart');
  const friendIcon=setup.querySelector('[data-mode=friend] svg').cloneNode(true);
  function seatName(label,name,verified) {
    if (label.dataset.nickname===name && label.classList.contains('verified-seat')===verified) return;
    label.dataset.nickname=name;
    label.classList.toggle('verified-seat',verified);
    label.textContent=name;
    if (!verified) return;
    const cat=document.createElement('span');
    cat.className='seat-cat';
    cat.setAttribute('role','img');
    cat.setAttribute('aria-label','Кот');
    cat.textContent='🐱';
    const check=document.createElement('span');
    check.className='rating-verified';
    check.setAttribute('role','img');
    check.setAttribute('aria-label','Подтверждённый профиль');
    check.title='Подтверждённый профиль';
    check.textContent='✓';
    const text=document.createElement('span');
    text.className='seat-nickname';
    text.textContent=name;
    label.replaceChildren(text,cat,check);
  }
  function networkStatus(message) {
    if (!network) return;
    $('.rival-level').textContent=message || (network.rivalRating!=null?network.rivalRating+' MMR':network.online?'Онлайн':'По сети · '+network.code);
  }
  function dropPending() {
    if (pendingMove?.timer) clearTimeout(pendingMove.timer);
    pendingMove=null;
  }
  function sendPending() {
    const pending=pendingMove;
    if (!pending || !network?.sendMove) return;
    clearTimeout(pending.timer); pending.timer=0;
    network.sendMove(pending.ply,pending.uci).then(result=>{
      if (pendingMove!==pending) return;
      if (result.ok) {pendingMove=null;return}
      if (result.rejected) {dropPending();return}
      pending.timer=setTimeout(sendPending,1500);
    }).catch(()=>{
      if (pendingMove!==pending) return;
      pending.timer=setTimeout(sendPending,1500);
    });
  }
  function roomMatch(channel,state) {
    const opts={variant:'wifi',online:state.online,local:false,side:state.side==='w'?'white':'black',
      army:state.army,botArmy:state.opponent,acceptedLineups:true,network:channel,time:state.time,analysis:state.analysis};
    const restored=createMatch(rules,opts,performance.now());
    for (const code of state.moves) {
      const move=restored.status.moves.find(m=>rules.moveToUci(m)===code);
      restored.play(move,performance.now());
    }
    restored.syncClocks(state.clocks,performance.now());
    return {opts,restored};
  }
  function syncRoom(channel,state) {
    channel.ready=state.ready;
    let rebuild=!match || network?.id!==state.id;
    if (!rebuild) {
      // The first server state that contains our optimistic move confirms it.
      if (pendingMove && state.moves.length>pendingMove.ply) {
        if (state.moves[pendingMove.ply]===pendingMove.uci) dropPending();
        else {dropPending();rebuild=true}
      } else if (pendingMove && state.result) {dropPending();rebuild=true}
      if (!rebuild && !pendingMove) {
        if (match.log.length>state.moves.length) rebuild=true;
        else for (let i=0;i<match.log.length;i++)
          if (rules.moveToUci(match.log[i].move)!==state.moves[i]) {rebuild=true;break}
      }
    }
    if (rebuild) {
      dropPending();
      if (channel.id!==state.id) {
        channel.myVerifiedCat=false;
        channel.rivalVerifiedCat=false;
      }
      channel.id=state.id;
      const {opts,restored}=roomMatch(channel,state);
      start(opts,restored,state.id+'-'+state.side,true);
    }
    if (state.ready && !state.result && Number.isFinite(state.openingMs) && state.moves.length<2) {
      const ply=state.moves.length;
      const until=performance.now()+state.openingMs;
      openingClock={ply,until:openingClock?.ply===ply?Math.min(openingClock.until,until):until};
    } else openingClock=null;
    for (const code of state.moves.slice(match.log.length)) {
      const move=match.status.moves.find(m=>rules.moveToUci(m)===code);
      submit(move,false,true);
    }
    if (state.clocks) {
      match.syncClocks(state.clocks,performance.now());
      refreshClocks();
      scheduleClock();
    }
    if (state.result && !ended) {
      channel.firstMoveTimeout=!!state.result.firstMove;
      match.remoteEnd(state.result.reason,state.result.result,performance.now());
      conclude(0);
    }
    const nickname=state.nickname || window.playerProfile?.nickname || window.demoLog?.nick || 'Вы';
    channel.myVerifiedCat=state.myVerifiedCat ?? channel.myVerifiedCat ?? false;
    channel.rivalVerifiedCat=state.rival?.verified_cat ?? channel.rivalVerifiedCat ?? false;
    best.hidden=!hasOnlineTools();
    extraTime.hidden=!hasOnlineTools() || state.time==null;
    controls();
    seatName($('.player strong'),nickname,channel.myVerifiedCat);
    seatName($('.opponent strong'),state.rival?.nickname || 'Соперник',channel.rivalVerifiedCat);
    network.rivalRating=state.rival?.rating;
    const rating=state.myRating ?? window.playerProfile?.cachedRating?.rating;
    ownRating.textContent=Number.isInteger(rating)?rating+' MMR':'';
    networkStatus(!state.ready?'Подключаем соперника…':state.departed?'Соперник вышел':'');
    if (state.ready && !ended) renderTurn();
    if (ended) {
      const text=network.online?'К режимам':state.departed?'Соперник вышел':state.again.includes(state.side)?'Ждём соперника…':
        state.again.length?'Принять реванш':'Реванш';
      rematch.querySelector('span').textContent=text;
      rematch.disabled=!network.online && (!!state.departed || state.again.includes(state.side));
      if (dialog.dataset.kind==='result') {
        ok.disabled=rematch.disabled;
        ok.textContent=text;
      }
    }
  }
  function networkClosed() {
    if (!network) return;
    dropPending();
    networkStatus('Комната закрыта');
    if (!ended) modal('error','Комната закрыта','Подключение потеряно.','В меню',leave,'Закрыть',leave);
    rematch.disabled=true;
    if (dialog.dataset.kind==='result') ok.disabled=true;
  }
  let match, settings, worker, ended, seats, reviewing, saveGame, armyReady=0;
  const timers=new Set();
  let ticker, openingClock=null, past=null;
  const historyBar=$('.past-position');
  // The match, clocks and bot stay live. Only the board sees a read-only snapshot.
  const cells=[];
  const reducedMotion=motion.reduced;
  function showPosition(position,from,to) {
    const {log}=match;
    if(reducedMotion.matches || !log.length || from===to) {
      board.load(position,false,log[to-1]?.move);
      return;
    }
    const states=[log[0].before.pos,...log.map(entry=>entry.after.pos)];
    board.jump(position,log,states,from,to);
  }
  function closePast() {
    if (past===null) return;
    window.demoLog?.emit('past',0);
    const from=past;
    cells[past-1]?.removeAttribute('aria-current');
    past=null;
    historyBar.hidden=true;
    room.classList.remove('in-past');
    arena.inert=false;
    if (!match.status.over) renderTurn();
    showPosition(match,from,match.log.length);
    marks?.select(match.log.length,match);
    controls();
    scroll();
  }
  function inspectMove(ply) {
    if (!match || dialog.open) return;
    if (ply===match.log.length) return closePast();
    if (past===ply) return;
    const from=past??match.log.length;
    const entry=match.log[ply-1];
    board.cancel();
    clearHint();
    if (past!==null) cells[past-1].removeAttribute('aria-current');
    past=ply;
    window.demoLog?.emit('past',ply);
    cells[ply-1].setAttribute('aria-current','step');
    historyBar.hidden=false;
    room.classList.add('in-past');
    const {fullmove,turn}=entry.before.pos;
    historyBar.querySelector('span').textContent='Просмотр · '+fullmove+(turn==='w'?'. ':'… ')+entry.san;
    arena.inert=true;
    if (!match.status.over) renderTurn();
    showPosition({human:match.human,bot:match.bot,pos:entry.after.pos,status:{over:true}},from,ply);
    marks?.select(ply,entry.after);
    controls();
    scroll(true);
  }
  historyBar.querySelector('button').onclick=closePast;
  function refreshClocks() {
    if (!match || (!match.local && !network)) return;
    const now=performance.now();
    for (const side of ['w','b']) {
      const seat=seats[side], clock=seat.querySelector('time');
      seat.classList.toggle('on-move',!match.status.over && side===match.pos.turn);
      if (!clock) continue;
      if (openingClock && !ended && (openingClock.ply===0 || side==='b')) {
        const running=side===(openingClock.ply===0?'w':'b');
        const seconds=running?Math.max(0,Math.ceil((openingClock.until-now)/1000)):60;
        const label=seconds+' с';
        if (clock.textContent!==label) clock.textContent=label;
        clock.setAttribute('data-opening','');
        clock.setAttribute('aria-label','Первый ход: '+label);
        clock.classList.remove('low');
        clock.classList.toggle('opening-low',seconds<10);
        continue;
      }
      clock.removeAttribute('data-opening');
      clock.removeAttribute('aria-label');
      clock.classList.remove('opening-low');
      const left=Math.ceil(match.remaining(side,now)/1000);
      const label=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
      if (clock.textContent!==label) clock.textContent=label;
      clock.classList.toggle('low',left<=60);
    }
  }
  function pollClocks() {
    const now=performance.now();
    if (!match || ended) return;
    if (!network && match.tick(now)) return conclude(0);
    refreshClocks();
    scheduleClock();
  }
  function scheduleClock() {
    clearTimeout(ticker);
    if (settings.time==null || ended || network && !network.ready) return;
    const now=performance.now();
    const left=match.remaining(match.pos.turn,now);
    const openingLeft=openingClock?openingClock.until-now:0;
    // Re-arm on a turn change and at the next displayed second.
    const delays=[left>0?(left%1000 || 1000)+1:Infinity,openingLeft>0?(openingLeft%1000 || 1000)+1:Infinity];
    const delay=left===0 && !network?0:Math.min(...delays);
    if (Number.isFinite(delay)) ticker=setTimeout(pollClocks,delay);
  }
  function later(fn,delay) {
    const id=setTimeout(()=>{timers.delete(id);fn()},delay);
    timers.add(id);
  }
  function stop() {
    clearTimeout(ticker);
    worker?.terminate();
    worker=null;
  }
  function reset(keepBar=false) {
    dropPending();
    openingClock=null;
    closePast();
    board.clearMate();
    if (keepBar) marks.clear();
    else {
      marks?.stop();
      marks=null;
    }
    sound('silence');
    stop();
    hideLoss();
    for (const id of timers) clearTimeout(id);
    timers.clear();
    board.stop();
    showPiece(null);
    dialog.close();
    clearHint();
    clearTimeout(leaving);
  }

  function checkpoint() {
    if (match && !match.status.over && settings.time!=null && match.log.length) saveGame();
  }
  function resume(saved,enter) {
    const {local,human,variant,time,level,initial}=saved;
    const options={local,variant,time,level,initial,side:human==='w'?'white':'black'};
    const restored=createMatch(rules,options,performance.now(),initial,saved);
    enter();
    start(options,restored,saved.id);
  }
  function demoClocks(){
    if(settings.time==null)return null;
    const t=performance.now();
    return ['w','b'].map(s=>Math.round(match.remaining(s,t)));
  }
  function start(options,restored,id,silent=false) {
    if(match)window.demoLog?.emit('leave','restart');
    const entering=!match;
    const local=options.local ?? !!options.secondArmy;
    checkpoint();
    reset();
    // The first game uses the preview. A rematch draws a fresh random army.
    settings=options.randomBotArmy ? {...options,botArmy:null} : options;
    network=options.network || null;
    ownRating.textContent='';
    delete title.dataset.mmr;
    ratingDelta='';
    arena.inert=false;
    lobby.classList.toggle('wifi-game',!!network);
    lobby.classList.toggle('no-analysis',!!network && !options.analysis);
    rematch.disabled=ok.disabled=false;
    rematch.querySelector('span').textContent='Реванш';
    reviewing=ended=false;
    if (entering) {
      for (const cell of preview.querySelectorAll('.formation,.soldier')) {
        for (const a of cell.getAnimations()) if (a.id==='retire') a.cancel();
      }
      previewLabel=preview.getAttribute('aria-label');
      preview.setAttribute('role','group');
      const name=local || network?'Партия с другом':'Партия с ботом';
      preview.setAttribute('aria-label',name);
      room.setAttribute('aria-label',name);
      preview.append(arena);
      sidebar.inert=false;
      for (const item of menu) item.inert=true;
      placeTools();
      for (const el of [arena,room,tools]) el.hidden=el.inert=false;
      lobby.classList.add('in-game');
    }
    lobby.classList.toggle('local-game',local);
    const theme=local || network?null:botLevels[options.level-1];
    $('.rival-level').textContent=theme?theme.name+' · '+options.level+'/10':'';
    if (network) avatar.replaceWith(friendIcon);
    else friendIcon.replaceWith(avatar);
    seatName($('.opponent strong'),network?(options.online?'Соперник':'Друг'):local?'Чёрные':'Meowing Balls',false);
    seatName($('.player strong'),local?'Белые':'Вы · '+(options.side==='black'?'чёрные':'белые'),false);
    tools.querySelector('.exit span').textContent='Пауза';
    room.dataset.color=options.side;
    $('.opponent .taken').setAttribute('aria-label',network?'Взято другом':local?'Взято чёрными':'Взято ботом');
    $('.player .taken').setAttribute('aria-label',local?'Взято белыми':'Взято вами');
    for (const identity of room.querySelectorAll('.identity')) {
      identity.querySelector('time')?.remove();
      if ((local || network) && options.time!=null) identity.prepend(document.createElement('time'));
    }
    best.hidden=local || !!network;
    extraTime.hidden=true;
    extraTime.removeAttribute('aria-busy');
    undo.hidden=redo.hidden=restart.hidden=!!network;
    room.style.setProperty('--rival',theme?.ink ?? '#183753');
    sheet.scrollTop=0;
    match=restored ?? createMatch(rules,options,performance.now(),options.initial);
    match.wifi=!!network;
    id??=crypto.randomUUID?.()??Date.now()+'-'+Math.random();
    if(window.demoLog){
      window.demoLog.emit('network',options.online?'online':network?'room':'local');
      const initial=match.log[0]?.before.pos??match.pos;
      window.demoLog.start(rules.toFEN(initial),match.human,local,options.level,options.time,!!restored,id,
        match.log.map(e=>rules.moveToUci(e.move)),demoClocks());
    }
    saveGame=window.replayView?()=>{}:gameArchive.track(match,options,id);
    if (options.online && network.ready) saveGame();
    seats={[match.human]:$('.player'),[match.bot]:$('.opponent')};
    armyReady=performance.now()+board.load(match,!entering,match.log.at(-1)?.move)+35;
    rebuildScores();
    board.focus();
    if(window.replayView){renderTurn();controls();return}
    if (!silent) sound('start');
    showTurn();
    if (!ended) connect();
  }
  function leave() {
    if (network && !ended && network.ready) {
      match.remoteEnd('resign',match.human==='w'?'0-1':'1-0',performance.now());
      saveGame();
    }
    network?.leave();
    network=null;
    window.demoLog?.emit('leave','menu');
    checkpoint();
    reset();
    for (const item of menu) item.inert=false;
    for (const el of [arena,room,tools]) el.inert=true;
    preview.setAttribute('role','img');
    preview.setAttribute('aria-label',previewLabel);
    board.retire(preview.querySelector('.formation'));
    lobby.classList.remove('in-game','local-game','wifi-game','no-analysis');
    match=null;
    onExit();
    leaving=setTimeout(()=>{
      for (const el of [arena,room,tools]) el.hidden=true;
    },reducedMotion.matches?0:520);
  }
  function clearHint() {
    analyst?.terminate();
    analyst=null;
    best.removeAttribute('aria-busy');
    best.setAttribute('aria-pressed','false');
    advice.textContent='';
    board.suggest(null);
  }
  function hasOnlineTools() {
    return !!(network?.online && network.ready && network.myVerifiedCat);
  }
  function controls() {
    best.disabled=(!!network && !hasOnlineTools()) || past!==null || ended || match.pos.turn!==match.human;
    extraTime.disabled=extraTime.hidden || ended || extraTime.hasAttribute('aria-busy');
    undo.disabled=!!network || past!==null || !match.canUndo;
    redo.disabled=!!network || past!==null || !match.canRedo;
  }
  best.onclick=()=>{
    if (best.disabled || best.hidden) return;
    if (best.getAttribute('aria-pressed')==='true') return clearHint();
    board.cancel();
    window.demoLog?.emit('hint');
    best.setAttribute('aria-pressed','true');
    best.setAttribute('aria-busy','true');
    advice.textContent='Meowing Balls ищет ход…';
    const unavailable=(message='Расчёт прерван. Попробуйте ещё раз')=>{
      clearHint();
      advice.textContent=message;
    };
    try {
      const engine=analyst=startMeowing();
      engine.onerror=()=>{if (analyst===engine) unavailable()};
      engine.onmessage=({data})=>{
        if (analyst!==engine) return;
        engine.terminate();
        analyst=null;
        if (!data.move) return unavailable('Не хватило времени проверить ход');
        const move=match.status.moves.find(m=>rules.moveToUci(m)===data.move);
        if (!move) return unavailable();
        best.removeAttribute('aria-busy');
        advice.textContent=move.enter ?
          'В пасть Межнику · '+rules.sqName(move.from)+' → '+rules.sqName(move.to) :
          move.cross!=null ?
          rules.sqName(move.from)+' → '+rules.sqName(move.to)+(move.captured?' · взятие на ':' · через ')+rules.sqName(move.cross) :
          move.eat ?
          'Съесть · '+board.label(move.captured)+' · '+rules.sqName(move.from)+' → '+rules.sqName(move.to) :
          move.lay || move.merge ?
          (move.lay?'Яйцо':'Слияние')+' · '+rules.sqName(move.from)+' → '+rules.sqName(move.to) :
          move.wall ? board.wallAction(move)+' · '+rules.sqName(move.to) :
          rules.sqName(move.from)+' → '+rules.sqName(move.to)+
          (move.promo?' · '+board.label(match.human+move.promo.toUpperCase()):'');
        window.demoLog?.emit('advice',rules.moveToUci(move));
        board.suggest(move);
      };
      engine.postMessage({pos:match.pos,history:match.history,hint:true,
        fastHint:hasOnlineTools(),
        remaining:match.remaining(match.human,performance.now())});
    } catch { unavailable(); }
  };
  extraTime.onclick=async()=>{
    if (!hasOnlineTools() || extraTime.disabled || extraTime.hidden) return;
    const playerMatch=match;
    extraTime.setAttribute('aria-busy','true');
    controls();
    try {
      const granted=await network.send('add_minute');
      if (!granted && match===playerMatch && !ended) networkStatus('Не удалось подтвердить +1 мин.');
    } finally {
      if (match===playerMatch) {
        extraTime.removeAttribute('aria-busy');
        controls();
      }
    }
  };
  function travel(reverse) {
    if (network) return;
    if (reverse?!match.canUndo:!match.canRedo) return;
    const now=performance.now();
    reset(true);
    const steps=reverse?match.undo(now):match.redo(now);
    window.demoLog?.travel(reverse,steps.length,demoClocks());
    ended=reviewing=false;
    const impact=board.restore(steps,reverse);
    rebuildScores(impact);
    showTurn(impact);
    const side=steps.at(-1).before.pos.turn;
    later(()=>sound('move',side),impact);
    if (!ended) connect();
  }
  function rebuildScores(impact=0) {
    if (!network || settings.analysis) marks??=createMoveMarks(rules,arena,match.human,saveGame);
    sheet.replaceChildren();
    cells.length=0;
    for (const seat of Object.values(seats)) seat.querySelector('.taken').replaceChildren();
    for (const entry of match.log) {
      const {before,move}=entry;
      record(entry);
      if (move.captured && move.captured[0]!==before.pos.turn) capture(before.pos.turn,move.captured,false);
    }
    marks?.select(match.log.length,match,impact);
    scroll();
  }
  undo.onclick=()=>travel(true);
  redo.onclick=()=>travel(false);
  function failed() {
    stop();
    board.stop();
    ended=true;
    modal('error','Не удалось запустить бота','Попробуй заново.',
      'Начать заново',()=>start(settings),'В меню',leave);
  }

  function connect() {
    if (match.local || network) return;
    try {
      const current=worker=startMeowing();
      current.onerror=()=>{if (worker===current) failed()};
      if (match.pos.turn===match.bot) think();
    } catch { failed(); }
  }
  function think(minDelay=510) {
    const now=performance.now();
    const remaining=match.remaining(match.bot,now);
    const earliest=Math.max(armyReady,now+(match.history.length?minDelay:720));
    const current=worker;
    const ply=match.history.length;
    current.onmessage=({data})=>{
      if (worker!==current || match.history.length!==ply) return;
      const move=match.status.moves.find(m=>rules.moveToUci(m)===data.move);
      if (!move) return failed();
      later(()=>{
        if (worker===current && match.history.length===ply) submit(move,false);
      },Math.max(0,earliest-performance.now()));
    };
    current.postMessage({pos:match.pos,history:match.history,level:settings.level,remaining});
  }
  function showTurn(impact=0,check=rules.inCheck(match.pos)) {
    if (match.status.over) return conclude(impact);
    saveGame();
    controls();
    refreshClocks();
    scheduleClock();
    renderTurn(check);
  }
  function renderTurn(check=rules.inCheck(match.pos)) {
    const mine=match.pos.turn===match.human;
    turn.classList.toggle('danger',check);
    for (const [side,seat] of Object.entries(seats)) seat.classList.toggle('active-side',past===null && side===match.pos.turn);
    const label=match.local?(match.pos.turn==='w'?'Ход белых':'Ход чёрных'):mine?'Ваш ход':network?(network.online?'Ход соперника':'Ход друга'):'Бот думает';
    turn.textContent=check?'Шах · '+label:past!==null?'Сейчас '+label.toLowerCase():label;
    room.classList.toggle('thinking',!match.local && !mine);
  }
  document.addEventListener('visibilitychange',()=>{
    room.classList.toggle('asleep',document.hidden);
    if (document.hidden) checkpoint();
    else if (match && settings.time!=null) pollClocks();
  });
  addEventListener('pagehide',checkpoint);

  function record(entry) {
    const {before:{pos},san}=entry;
    if (pos.turn==='w' || !sheet.childElementCount) {
      const number=document.createElement('span');
      number.textContent=pos.fullmove+'.';
      sheet.append(number);
    }
    const cell=document.createElement('b');
    cell.style.gridColumn=pos.turn==='w'?2:3;
    cell.textContent=san;
    const ply=cells.push(cell);
    cell.tabIndex=0;
    cell.setAttribute('role','button');
    cell.setAttribute('aria-label',pos.fullmove+'. '+(pos.turn==='w'?'Белые':'Чёрные')+', '+san);
    cell.onclick=()=>inspectMove(ply);
    cell.onkeydown=e=>{
      if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
        e.preventDefault();
        const target=ply+(e.key==='ArrowLeft'?-1:1);
        if (!cells[target-1]) return;
        cells[target-1].focus({preventScroll:true});
        inspectMove(target);
      } else if (['Enter',' '].includes(e.key)) {
        e.preventDefault();
        inspectMove(ply);
      }
    };
    sheet.append(cell);
    marks?.add(entry,pos,cell);
  }
  function scroll(smooth=false) {
    const cell=past===null?null:cells[past-1];
    const left=cell ? cell.offsetLeft+(cell.offsetWidth-sheet.clientWidth)/2 : sheet.scrollWidth;
    const top=cell ? cell.offsetTop+(cell.offsetHeight-sheet.clientHeight)/2 : sheet.scrollHeight;
    sheet.scrollTo({left:!motion.wide.matches?left:0,top:!motion.wide.matches?0:top,
      behavior:smooth && !reducedMotion.matches?'smooth':'instant'});
  }
  new ResizeObserver(()=>scroll()).observe(sheet);
  sheet.addEventListener('scroll',()=>sheet.classList.toggle('scrolled',sheet.scrollTop>0));
  function capture(side,piece,animate=true) {
    const icon=new Image();
    icon.src=board.image(piece);
    icon.alt=board.label(piece);
    if (animate) icon.className='caught';
    seats[side].querySelector('.taken').append(icon);
  }
  function submit(move,dragged,confirmed=false) {
    if (ended) return;
    const optimistic=!!network && !confirmed;
    if (optimistic) {
      if (!network.ready || !network.sendMove || pendingMove || match.pos.turn!==match.human) return;
    }
    const before=match.pos;
    const decided=performance.now();
    if (optimistic) pendingMove={ply:match.log.length,uci:rules.moveToUci(move),timer:0};
    const san=match.play(move,decided);
    if (!san) {dropPending();if (match.status.over) conclude(0);return}
    if (optimistic) sendPending();
    if (network && confirmed && before.turn!==match.human && document.hidden)
      sound('online-move',before.turn);
    clearHint();
    window.demoLog?.move(rules.moveToUci(move),san,before.turn,!match.local&&before.turn===match.bot,dragged,demoClocks(),decided);
    const impact=past===null?board.play(before,move,dragged):0;
    record(match.log.at(-1));
    if (past===null) marks?.select(match.log.length,match,impact);
    const check=rules.inCheck(match.pos);
    showTurn(impact,check);
    scroll(true);
    const type=before.board[move.from][1];
    const build=move.wall==='build';
    if (move.via!=null) later(()=>sound('relay'),235);
    if (move.cross!=null) later(()=>sound('pass'),Math.max(0,impact-105));
    if (move.eat || move.enter) later(()=>sound('gulp'),impact-120);
    if (type==='U') sound('jelly');
    if (move.launch) sound('ignite');
    if (build) sound('fall');
    later(()=>{
      if (move.captured && move.captured[0]!==before.turn) capture(before.turn,move.captured);
      if (move.merge) sound('merge',before.turn,rules.birdLevel(before.board[move.from])+1);
      else if (move.launch) sound('blast',before.turn,!!match.pos.stun);
      else if (build) sound('brick');
      else if (move.wall || move.captured?.[1]==='W') sound('pop');
      else if (type==='J' || type==='S') sound(type==='J'?'joker':'svetogor');
      else if (!move.enter && !move.eat && (!check || move.promo)) sound(move.promo?'promo':move.captured?'take':move.castle?'castle':'move',before.turn);
      if (check && !move.promo) sound('check',before.turn);
    },impact);
    if (!ended && !network && !match.local && match.pos.turn===match.bot) think(move.via!=null?810:move.launch ? 940 : build ? 880 : move.merge ? impact+245 : 510);
  }

  // A tap on a destination opens the dialog on pointerup. Chrome may then
  // dispatch its synthetic click to the newly opened choice under the finger.
  let pressedInDialog=false;
  dialog.addEventListener('pointerdown',()=>{pressedInDialog=true},true);
  dialog.addEventListener('click',event=>{
    if (event.detail && event.pointerType==='touch' && !pressedInDialog) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    pressedInDialog=false;
  },true);
  function modal(kind,title,description,yes,accept,no,cancel) {
    window.demoLog?.emit('modal',kind);
    pressedInDialog=false;
    ok.disabled=false;
    dialog.dataset.kind=kind;
    if (kind==='result') dialog.dataset.outcome=outcome()[0];
    else delete dialog.dataset.outcome;
    if (kind==='exit') ok.before(back);
    else back.before(ok);
    $('dialog h2').textContent=title;
    $('dialog p').textContent=description;
    choices.replaceChildren();
    ok.hidden=!yes;
    ok.textContent=yes;
    back.textContent=no;
    inspect.hidden=kind!=='result';
    const close=fn=>()=>{dialog.close(); fn?.()};
    ok.onclick=close(accept);
    back.onclick=close(cancel);
    inspect.onclick=close(()=>{reviewing=true;board.mateCaption(null);mateTip.remove();board.focus()});
    dialog.oncancel=e=>{
      e.preventDefault();
      if (kind==='result') inspect.click();
      else if (kind!=='error') back.click();
    };
    const mate=kind==='result' && match.status.reason==='checkmate';
    inspect.textContent=mate && match.log.length?'Ходы':'Посмотреть доску';
    dialog.classList.toggle('mate-result',mate);
    if (!dialog.open) {
      if (mate) dialog.show();
      else dialog.showModal();
    }
    (kind==='result'||kind==='error'?ok:back).focus({preventScroll:true});
  }
  function chooseAction(moves) {
    const action=moves.find(m=>m.lay || m.wall);
    const via=moves.find(m=>m.via!=null);
    modal('action','Ход на '+rules.sqName(via.to),'','Через Чикипибаруню',()=>submit(via,false),'Отмена',()=>board.focus());
    const special=document.createElement('button');
    special.textContent=action.lay?'Отложить яйцо':board.wallAction(action);
    special.onclick=()=>{dialog.close();submit(action,false);board.focus()};
    choices.append(special);
  }
  function promote(moves) {
    modal('promotion','Превращение пешки','','',null,'Отмена',()=>{board.cancel();board.focus()});
    for (const move of moves) {
      const button=document.createElement('button');
      const piece=match.pos.turn+move.promo.toUpperCase();
      const icon=new Image();
      icon.src=board.image(piece);
      icon.alt=board.label(piece);
      button.append(icon);
      button.onclick=()=>{
        dialog.close();
        submit(move,true);
        board.focus();
      };
      choices.append(button);
    }
    choices.firstChild.focus();
  }
  function outcome() {
    const {result}=match.status;
    if (result==='1/2-1/2') return ['draw','Ничья'];
    if (match.local) return ['win',result==='1-0'?'Победа белых':'Победа чёрных'];
    return (result==='1-0')===(match.human==='w')?['win','Победа!']:['loss','Поражение'];
  }
  // Keep the board and undo available. Only the score area changes hands.
  function hideLoss(review=false) {
    if(!loss.inert)window.demoLog?.emit('modal','dismissLoss');
    board.mateCaption(null);
    mateTip.remove();
    loss.inert=true;
    $('.moves').inert=$('.player').inert=false;
    summary.hidden=!review;
    if (review) {
      reviewing=true;
      board.focus();
    }
  }
  function showLoss() {
    window.demoLog?.emit('modal','loss');
    closePast();
    reviewing=false;
    summary.hidden=true;
    king.src=board.image(match.pos.board[rules.findKing(match.pos,match.human)]);
    $('.history').hidden=!match.log.length;
    $('.moves').inert=$('.player').inert=true;
    loss.inert=false;
    rematch.focus({preventScroll:true});
  }
  function again(){
    if (!network) return start(settings);
    if (network.online) return leave();
    if (rematch.disabled) return;
    network.send('again');
    result();
  }
  rematch.onclick=again;
  $('.to-menu').onclick=leave;
  $('.history').onclick=()=>hideLoss(true);
  summary.onclick=result;
  let ratingDelta='';
  addEventListener('profile-games-restored',({detail:game})=>{
    if (!game?.online || game.id!==network?.id+'-'+game.human) return;
    ratingDelta=gameRatingText(game);
    if (!ratingDelta) return;
    title.dataset.mmr=ratingDelta;
    if (dialog.open && dialog.dataset.kind==='result') {
      $('dialog h2').textContent=outcome()[1]+' · '+ratingDelta;
    }
    if (Number.isInteger(game.rating)) ownRating.textContent=game.rating+' MMR';
  });
  function result() {
    reviewing=false;
    if (outcome()[0]==='loss') {
      showLoss();
      positionMateTip();
      return;
    }
    const {reason}=match.status;
    const description=network?.firstMoveTimeout
      ? (outcome()[0]==='win'?'Соперник не сделал первый ход за минуту.':'Ты не сделал первый ход за минуту.')
      : network && reason==='resign'?(outcome()[0]==='win'?(network.online?'Соперник сдался':'Друг сдался'):'Вы сдались'):gameReason(reason,match.local,match.pos.turn);
    modal('result',[outcome()[1],ratingDelta].filter(Boolean).join(' · '),description,rematch.querySelector('span').textContent,again,'В меню',leave);
    ok.disabled=rematch.disabled;
    positionMateTip();
  }
  function conclude(impact) {
    window.demoLog?.emit('result',match.status.reason,match.status.result,demoClocks());
    if(!match.local)window.demoLog?.emit('outcome',outcome()[0]);
    closePast();
    stop();
    ended=true;
    tools.querySelector('.exit span').textContent='В меню';
    saveGame();
    refreshClocks();
    board.stop();
    dialog.close();
    room.classList.remove('thinking');
    turn.classList.toggle('danger',outcome()[0]==='loss');
    for (const seat of Object.values(seats)) seat.classList.remove('active-side');
    turn.textContent=outcome()[1];
    clearHint();
    controls();
    later(()=>{
      sound(outcome()[0]);
      if (!dialog.open && loss.inert && !reviewing) result();
    },impact+(430));
  }
  function requestEnd() {
    if (ended) return result();
    board.cancel();
    modal('exit','Меню партии','', 'Сдаться',surrender,'Продолжить',()=>board.focus());
  }
  function surrender() {
    if (network) return network.send('resign');
    match.resign(performance.now());
    conclude(0);
  }
  tools.querySelector('.exit').onclick=()=>ended?leave():requestEnd();
  restart.onclick=()=>{
    if (network) return;
    board.cancel();
    if (ended || !match.history.length) return start(settings);
    const message=match.local?'Та же расстановка и время.':
      settings.variant==='army' && !settings.botArmy && !settings.initial?
        'У бота будет новая случайная армия.':
        'Та же расстановка и сложность.';
    modal('restart','Начать заново?',message+' Партия останется в истории.',
      'Заново',()=>start(settings),'К партии',()=>board.focus());
  };
  dialog.addEventListener('close',()=>window.demoLog?.emit('modal','closed'));
  if(window.replayView)window.replayView.attachGame({rules,board,start,leave,closePast,inspectMove,
    get match(){return match},
    prompt(kind){
      if(kind==='closed')dialog.close();
      else if(kind==='exit')requestEnd();
      else if(kind==='restart')modal(kind,'Начать заново?','Партия останется в истории.','Заново',null,'Отмена');
      else if(kind==='loss')showLoss();
      else if(kind==='dismissLoss')hideLoss(true);
      else if(kind==='result'&&match.status.over)result();
      else if(kind==='result')modal('result','Партия завершена',turn.textContent,'Реванш',null,'В меню');
    },
    refresh(){marks.clear();board.load(match,false,match.log.at(-1)?.move);rebuildScores();renderTurn();controls()},
    moved(move,before,fast){
      if(past===null){
        if(fast)board.load(match,false,move);
        else board.play(before,move,false);
      }
      record(match.log.at(-1));
      if(move.captured&&move.captured[0]!==before.turn)capture(before.turn,move.captured,false);
      marks?.select(match.log.length,match);scroll();renderTurn();controls();
    },
    result(reason){turn.textContent=gameReason(reason,match.local,match.pos.turn)||'Партия завершена';board.stop()},
    clocks(values,elapsed){
      if(!match||!values)return;
      for(const [i,side] of ['w','b'].entries()){
        const el=seats[side].querySelector('time');
        const left=Math.max(0,Math.ceil((values[i]-(match.pos.turn===side?elapsed:0))/1000));
        if(el)el.textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
      }
    }
  });
  return {start,resume,syncRoom,networkStatus,networkClosed,
    matchFound(){sound('match-found')},
    closeUnstartedRoom(channel){if (network===channel && !channel.ready) leave()},
    get active(){return !!match},escape(event){
    if (ability.matches(':popover-open')) return true;
    if (dialog.open && dialog.classList.contains('mate-result')) {
      event.preventDefault();
      inspect.click();
      return true;
    }
    if (!dialog.open && !board.cancel()) {
      event.preventDefault();
      if (past!==null) closePast();
      else if (best.getAttribute('aria-pressed')==='true') clearHint();
      else if (!event.repeat) {
        if (!loss.inert) hideLoss(true);
        else requestEnd();
      }
    }
    return true;
  }};
}
