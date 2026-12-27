'use strict';

function gameReason(reason,local,turn) {
  if (reason==='connectionDraw') return 'Ничья · связь потеряна у обоих';
  if (reason==='disconnect') return 'Связь потеряна';
  if (reason==='resign') return local?(turn==='w'?'Белые сдались':'Чёрные сдались'):'Вы сдались';
  return {
    checkmate:'Мат',stalemate:'Пат',material:'Недостаточно фигур для мата',
    repetition:'Троекратное повторение позиции',fifty:'50 ходов без взятий и ходов пешками',
    timeout:'Время вышло',flagDraw:'Время вышло, материала для мата недостаточно'
  }[reason] || '';
}

const gameArchive=(()=>{
  // Read just the summaries when opening the list. Update both stores atomically.
  const pending=new Map();
  let database;
  const modified=new Map();
  function open() {
    return database ??= new Promise((resolve,reject)=>{
      const request=indexedDB.open('pomorok.beta.history',1);
      request.onupgradeneeded=()=>{
        request.result.createObjectStore('games');
        request.result.createObjectStore('lines');
      };
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>resolve(request.result);
    });
  }
  async function read(store,id) {
    const db=await open();
    return new Promise((resolve,reject)=>{
      const table=db.transaction(store).objectStore(store);
      const request=id==null?table.getAll():table.get(id);
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
  }
  async function write(id,record,importing=false) {
    if (clearing)return;
    if (!importing) {
      modified.set(id,record?.games.at ?? Date.now());
      // Live online moves are saved locally. Only the server archives
      // completed rated games, so do not rescan the cloud archive per move.
      if (!record?.games.online || record.games.result!=='*') {
        window.playerProfile?.game(id,!record,record?.games.result==='*');
      }
    }
    pending.set(id,record);
    try {
      const db=await open();
      if(clearing)return;
      const tx=db.transaction(['games','lines'],'readwrite');
      for (const key of ['games','lines']) {
        const table=tx.objectStore(key);
        if (record) table.put(record[key],id);
        else table.delete(id);
      }
      await new Promise((resolve,reject)=>{
        tx.onabort=()=>reject(tx.error);
        tx.oncomplete=()=>{
          if (pending.get(id)===record) pending.delete(id);
          resolve();
        };
      });
      // On abort the latest version remains available for this session.
    } catch { /* Browser storage is disabled. Keep the in-memory version. */ }
  }
  function track(match,options,id=crypto.randomUUID?.() ?? Date.now()+'-'+Math.random()) {
    const initial=match.log[0]?.before.pos ?? match.pos;
    const {local,human}=match;
    const {variant,level,time}=options;
    let saved=false;
    return ()=>{
      const {log,status,pos}=match;
      if (!log.length && !status.over && !options.online) {
        if (saved) write(id,null);
        saved=false;
        return;
      }
      saved=true;
      const {reason,result}=status;
      const games={id,local,human,variant,level,time,at:Date.now(),result,reason,turn:pos.turn,
        count:log.length?log.at(-1).before.pos.fullmove:0};
      if (options.online) games.online=true;
      if (variant==='chapter') Object.assign(games,{opponent:options.opponent,size:options.size});
      // Keep the actual move objects, including variant actions with identical endpoints.
      const now=performance.now();
      const clocks=time==null?null:{w:match.remaining('w',now),b:match.remaining('b',now)};
      const lines={initial,clocks,moves:log.map(({san,move,review,after})=>
        ({san,move,review,balance:clocks?after.balance:undefined}))};
      write(id,{games,lines});
    };
  }
  async function list() {
    const games=new Map();
    let temporary=false;
    try {
      for (const game of await read('games')) games.set(game.id,game);
    } catch {temporary=true}
    for (const [id,record] of pending) {
      if (record) games.set(id,record.games);
      else games.delete(id);
    }
    return {items:[...games.values()].sort((a,b)=>b.at-a.at),temporary:temporary || pending.size>0};
  }
  let clearing=false;
  async function clear() {
    clearing=true;
    pending.clear();
    modified.clear();
    const db=await open();
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(['games','lines'],'readwrite');
      tx.objectStore('games').clear();
      tx.objectStore('lines').clear();
      tx.oncomplete=resolve;
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error);
    });
  }
  return {track,list,clear,restore:(id,record)=>write(id,record,true),modified:id=>modified.get(id) || 0,line:id=>pending.get(id)?.lines ?? read('lines',id)};
})();

function gameRatingText(game) {
  if (Number.isInteger(game?.ratingChange)) {
    return (game.ratingChange>0?'+':'')+game.ratingChange+' MMR';
  }
  return game?.ratingLimited?'0 MMR':'';
}

function createHistory(root,preview,source,play,resume) {
  const $=selector=>root.querySelector(selector);
  const archive=$('.archive'), list=$('.archive-list'), empty=$('.archive-empty');
  const notice=$('.archive-notice'), panel=$('.replay'), sheet=$('.replay-moves');
  const back=$('.replay-back'), controls=[...panel.querySelectorAll('.replay-controls button:not(.autoplay)')];
  const auto=$('.autoplay'), speed=$('.replay-speed'), continueGame=$('.replay .resume-game');
  const note=$('.resume-note');
  let session,timer,playing=false;
  const date=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
  const modes={chapter:'Прогрессия',wifi:'По сети',army:'Своя армия',classic:'Классика',unlimited:'Безграничный'};
  const plural=new Intl.PluralRules('ru');
  const ratingText=gameRatingText;

  const score={'1-0':'1–0','0-1':'0–1','1/2-1/2':'½–½'};
  let board,arena,rules,marks,active=false,version=0,selected,ply=0,positions,buttons,current;
  function opponent(game) {
    if (game.online) return 'Онлайн';
    if (game.variant==='chapter') return game.opponent;
    if (game.variant==='wifi') return 'С другом';
    return game.local?'С другом':'С ботом · ур. '+game.level;
  }
  function info(game) {
    if (game.online) return game.time+' мин · '+(game.human==='w'?'Белые':'Чёрные');
    if (game.variant==='wifi') return 'По сети · '+(game.human==='w'?'Белые':'Чёрные');
    const details=game.local?(game.time==null?'Без времени':game.time+' мин'):
      'Вы играли '+(game.human==='w'?'белыми':'чёрными');
    return modes[game.variant]+' · '+details;
  }
  function outcome(game) {
    if (game.result==='*') return 'Не завершена';
    if (game.result==='1/2-1/2') return 'Ничья';
    const white=game.result==='1-0';
    if (game.local) return white?'Победа белых':'Победа чёрных';
    return white===(game.human==='w')?'Победа':'Поражение';
  }
  // Keep legacy recordings intact, including positions before a capture.
  const retired=new Set(Object.keys(armyCodes).filter(k=>armyCatalog[k]?.enabled===false).map(k=>armyCodes[k]));
  for (const code of 'XYZAFVE') retired.add(code);
  const replayOnly=line=>line?.initial?.board?.some(piece=>piece && retired.has(piece[1]));
  function row(game) {
    const button=document.createElement('button');
    button.className='archive-game';
    button.innerHTML='<span class="archive-icon"></span><span><strong></strong><small></small></span>'+
      '<span><time></time><small></small></span><span><strong></strong><small></small></span>'+
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
    const [icon,who,when,result]=button.children;
    icon.append($(game.local || game.variant==='wifi'?'[data-mode=friend] svg':'[data-mode=bot] svg').cloneNode(true));
    who.firstChild.textContent=opponent(game);
    who.lastChild.textContent=info(game);
    when.firstChild.dateTime=new Date(game.at).toISOString();
    when.firstChild.textContent=date.format(game.at);
    when.lastChild.textContent=game.count+' '+({one:'ход',few:'хода'}[plural.select(game.count)]||'ходов');
    result.firstChild.textContent=[outcome(game),ratingText(game)].filter(Boolean).join(' · ');
    const reason=game.variant==='wifi' && game.reason==='resign'?'Сдача партии':gameReason(game.reason,game.local,game.turn);
    result.lastChild.textContent=[score[game.result],reason].filter(Boolean).join(' · ');
    if (!game.local && game.result in score && game.result!=='1/2-1/2')
      result.dataset.win=String((game.result==='1-0')===(game.human==='w'));
    button.setAttribute('aria-label','Смотреть запись · '+[opponent(game),date.format(game.at),result.firstChild.textContent,info(game)].join(' · '));
    button.onclick=()=>openGame(game,button);
    if (game.result!=='*' || ['wifi','chapter'].includes(game.variant)) return button;
    const row=document.createElement('div');
    row.className='archive-unfinished';
    const go=document.createElement('button');
    go.className='resume-game';
    go.textContent='Продолжить';
    go.onclick=()=>openGame(game,button,true);
    row.append(button,go);
    if (retired.size && game.variant!=='classic') {
      gameArchive.line(game.id).then(line=>{
        if (replayOnly(line)) row.replaceWith(button);
      }).catch(()=>{}); // Opening the recording retries the read and reports any error.
    }
    return row;
  }
  // Large archives can contain hundreds of SVG icons. Keep all summaries
  // available, but mount the next rows only as the user approaches them.
  let more;
  function renderRows(items) {
    const batch=12;
    if (!motion.phone.matches || items.length<=batch || !window.IntersectionObserver) {
      list.replaceChildren(...items.map(row));
      return;
    }
    let offset=0;
    function append() {
      more.disconnect();
      list.append(...items.slice(offset,offset+batch).map(row));
      offset+=batch;
      if (offset<items.length) more.observe(list.lastElementChild);
    }
    more=new IntersectionObserver(entries=>{
      if (active && entries.some(e=>e.isIntersecting && e.target===list.lastElementChild)) append();
    },{root:archive,rootMargin:'0px 0px 600px'});
    append();
  }
  async function showList() {
    const request=++version;
    notice.textContent='Загрузка…';
    empty.hidden=true;
    list.replaceChildren();
    $('.archive-count').textContent='';
    const {items,temporary}=await gameArchive.list();
    if (request!==version) return;
    notice.textContent=temporary?'Записи могут исчезнуть при обновлении. Разреши хранение данных.':'';
    empty.hidden=items.length!==0;
    $('.archive-count').textContent=items.length || '';
    const counts={completed:0,wins:0,draws:0,losses:0};
    for (const game of items) {
      if (!['1-0','0-1','1/2-1/2'].includes(game.result)) continue;
      counts.completed++;
      if (game.result==='1/2-1/2') counts.draws++;
      else if (!game.local || game.variant==='wifi') {
        counts[(game.result==='1-0')===(game.human==='w')?'wins':'losses']++;
      }
    }
    for (const [key,value] of Object.entries(counts)) $('[data-stat='+key+']').textContent=value;
    renderRows(items);
  }
  addEventListener('profile-games-restored',()=>{if (active && !current) void showList()});
  function closeGame() {
    if(current)window.demoLog?.emit('archiveEnd');
    pause();
    marks?.stop();
    marks=null;
    panel.hidden=true;
    root.classList.remove('replaying');
    arena?.remove();
    sheet.replaceChildren();
    positions=buttons=current=session=null;
    archive.hidden=!active;
    if (active) selected?.focus({preventScroll:true});
    selected=null;
  }
  function continueFromEnd() {
    pause();
    try {resume(current)}
    catch {
      note.hidden=false;
      note.textContent='Не удалось восстановить партию. Запись доступна для просмотра.';
    }
  }
  continueGame.onclick=continueFromEnd;
  async function openGame(game,button,direct=false) {
    const request=++version;
    try {
      const line=await gameArchive.line(game.id);
      if (request!==version) return;
      if (!line) throw new Error('Нет записи ходов');
      window.demoLog?.emit('archive',game.id,line.moves.length);
      current={...game,...line};
      const locked=['wifi','chapter'].includes(game.variant) || replayOnly(line);
      if (direct && !locked) {
        resume(current);
        return;
      }
      const size=game.size || 8;
      if (!board || rules.size!==size) {
        rules=createRules(size,{archive:true});
        arena=source.cloneNode(true);
        arena.classList.add('replay-arena');
        arena.style.setProperty('--board-side',size);
        arena.classList.toggle('compact-replay',size!==8);
        if (size!==8) {
          const tiles=document.createElement('div');
          tiles.className='board-tiles';
          for (let r=0;r<size;r++) for (let c=1-r%2;c<size;c+=2) {
            const tile=document.createElement('i');
            tile.style.gridArea=(r+1)+' / '+(c+1);
            tiles.append(tile);
          }
          arena.prepend(tiles);
        }
        board=createBoard(arena,rules);
      }
      session={human:game.human,local:true,status:{over:true}};
      marks=createMoveMarks(rules,arena,game.human);
      positions=[line.initial];
      buttons=[];
      sheet.replaceChildren();
      for (const entry of line.moves) {
        const {move,san}=entry;
        const pos=positions.at(-1);
        if (pos.turn==='w' || !buttons.length) {
          const number=document.createElement('span');
          number.textContent=pos.fullmove+'.';
          sheet.append(number);
        }
        const cell=document.createElement('button');
        const index=buttons.push(cell);
        cell.style.gridColumn=pos.turn==='w'?2:3;
        cell.textContent=san;
        cell.setAttribute('aria-label',pos.fullmove+'. '+(pos.turn==='w'?'Белые':'Чёрные')+', '+san);
        cell.onclick=()=>seek(index);
        sheet.append(cell);
        marks.add(entry,pos,cell);
        positions.push(rules.makeMove(pos,move));
      }
      if (!buttons.length) sheet.textContent='В партии не было ходов';
      $('.replay h2').textContent=[outcome(game),ratingText(game)].filter(Boolean).join(' · ');
      $('.replay-result').textContent=[score[game.result],game.variant==='wifi' && game.reason==='resign'?'Сдача партии':gameReason(game.reason,game.local,game.turn)].filter(Boolean).join(' · ');
      $('.replay-info').textContent=opponent(game)+' · '+info(game);
      $('.replay-date').textContent=date.format(game.at);
      continueGame.hidden=game.result!=='*' || locked;
      note.hidden=continueGame.hidden || game.time==null || !!line.clocks;
      note.textContent='В этой записи нет показаний часов. Оба игрока начнут с '+game.time+' мин.';
      if (locked && game.result==='*') {
        note.hidden=false;
        note.textContent=game.variant==='chapter'?'Продолжить бой можно на его острове.':game.variant==='wifi'?'Запись партии по сети.':'В этой партии есть отключённая фигура. Доступен только просмотр.';
      }
      auto.hidden=speed.hidden=!buttons.length;
      selected=button;
      archive.hidden=true;
      panel.hidden=false;
      root.classList.add('replaying');
      preview.setAttribute('role','group');
      preview.append(arena);
      ply=null;
      seek(buttons.length);
      (buttons.length?auto:back).focus({preventScroll:true});
    } catch {
      if (request!==version) return;
      closeGame();
      notice.textContent='Запись не открылась. Попробуй ещё раз.';
    }
  }
  function pause() {
    clearTimeout(timer);
    playing=false;
    auto.setAttribute('aria-pressed','false');
    auto.setAttribute('aria-label','Воспроизвести партию');
    auto.title='Воспроизвести партию';
  }
  function schedule(delay=1420) {
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if (!playing) return;
      seek(ply+1,true);
      if (ply===buttons.length) pause();
      else schedule();
    },delay/Number(speed.value));
  }
  function togglePlayback() {
    if (playing) return pause();
    if (!buttons?.length) return;
    playing=true;
    auto.setAttribute('aria-pressed','true');
    auto.setAttribute('aria-label','Пауза');
    auto.title='Пауза';
    if (ply===buttons.length) {
      seek(0,true);
      schedule(900);
    } else schedule(100);
  }
  auto.onclick=togglePlayback;
  speed.onchange=()=>{if (playing) schedule()};
  document.addEventListener('visibilitychange',()=>{if (document.hidden) pause()});
  function seek(index,automatic=false) {
    if (!automatic) pause();
    if (index===ply || index<0 || index>buttons.length) return;
    window.demoLog?.emit('replayPly',index,+automatic);
    const previous=ply;
    buttons[ply-1]?.removeAttribute('aria-current');
    ply=index;
    const entry=current.moves[ply-1];
    const caption=entry?positions[ply-1].fullmove+(positions[ply-1].turn==='w'?'. ':'… ')+entry.san:'Начальная позиция';
    const status='Запись · '+caption+' · '+ply+' из '+buttons.length;
    $('.replay footer p').textContent=status;
    preview.setAttribute('aria-label',status);
    session.pos=positions[ply];
    window.demoLog?.emit('archivePos',rules.toFEN(session.pos),session.human,ply);
    session.status.reason=ply===buttons.length ? current.reason : null;
    session.log=entry?[entry]:[];
    let impact=0;
    if (previous===null) {
      board.load(session,false,entry?.move);
    } else if (ply===previous+1) {
      impact=board.play(positions[previous],entry.move,false);
    } else if (ply===previous-1) {
      impact=board.restore([{move:current.moves[ply].move,before:{pos:session.pos},after:{pos:positions[previous]}}],true);
    } else {
      impact=board.jump(session,current.moves,positions,previous,ply);
    }
    const rate=automatic?Number(speed.value):1;
    if (rate!==1) {
      for (const anim of arena.querySelector('.pieces').getAnimations({subtree:true})) {
        if (anim.effect.getTiming().iterations!==Infinity) anim.updatePlaybackRate(rate);
      }
    }
    marks.select(ply,session,impact/rate);
    controls[0].disabled=controls[1].disabled=ply===0;
    controls[2].disabled=controls[3].disabled=ply===buttons.length;
    const cell=buttons[ply-1];
    cell?.setAttribute('aria-current','step');
    const top=cell?cell.offsetTop-(sheet.clientHeight-cell.offsetHeight)/2:0;
    const left=cell?cell.offsetLeft+(cell.offsetWidth-sheet.clientWidth)/2:0;
    sheet.scrollTo({top:!motion.wide.matches?0:top,left:!motion.wide.matches?left:0,behavior:previous===null?'instant':'smooth'});
  }
  controls[0].onclick=()=>seek(0);
  controls[1].onclick=()=>seek(ply-1);
  controls[2].onclick=()=>seek(ply+1);
  controls[3].onclick=()=>seek(buttons.length);
  back.onclick=closeGame;
  $('.archive-empty button').onclick=play;
  addEventListener('keydown',event=>{
    if (!current || panel.closest('[inert],[hidden]') || event.defaultPrevented || event.target===speed ||
        event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key===' ' && !event.target.closest('button')) {
      event.preventDefault();
      if (!event.repeat) togglePlayback();
      return;
    }
    const target={ArrowLeft:ply-1,ArrowRight:ply+1,Home:0,End:buttons.length}[event.key];
    if (target===undefined) return;
    event.preventDefault();
    seek(target);
  });
  return {
    get active(){return active},
    enable(on) {
      if (!on && !active) return;
      more?.disconnect();
      more=null;
      active=on;
      version++;
      root.classList.toggle('viewing-history',on);
      closeGame();
      if (on) {window.playerProfile?.refresh();showList()}
    },
    drawer(open){if (open) pause();panel.inert=archive.inert=open},
    escape(){
      if (!current) return false;
      closeGame();
      return true;
    }
  };
}
