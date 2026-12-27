'use strict';

function createWifi(picker,model,game,showFriends,openLocal,openGame,prepareArmy) {
  const $=s=>picker.querySelector(s);
  const opponents=$('.opponents'), friends=$('.friends'), join=$('.room-join'), wait=$('.room-wait');
  const search=$('.room-search'), searchStatus=$('.search-status');
  const pin=$('#room-pin'), connect=join.querySelector('button');
  const setup=$('.room-create'),create=setup.querySelector('button');
  // Use the same choices and artwork as the existing match setup, with independent values.
  for (const group of setup.querySelectorAll('[data-options]')) {
    const name=group.dataset.options;
    for (const source of document.querySelectorAll('.match [data-'+name+']')) {
      const label=document.createElement('label'),radio=document.createElement('input');
      radio.type='radio';
      radio.name=name;
      radio.value=source.dataset[name];
      radio.defaultChecked=source.getAttribute('aria-pressed')==='true';
      label.append(radio,...source.cloneNode(true).childNodes);
      group.append(label);
    }
  }
  const key='pomorok.online.v1';
  let channel=null,view='opponents',attempt=0,latestAuth,realtime,pendingQueue,lastArmy;
  const pinLength=3;
  const activeKey=key+'.active';
  const searchKey=key+'.search';
  const elapsed=search.querySelector('.search-elapsed'), estimate=search.querySelector('.search-estimate');
  const searchCancel=search.querySelector('.search-cancel'),searchHint=search.querySelector('.search-hint');
  const searchRetry=search.querySelector('.search-retry');
  let clock,searchStarted;
  function setTime(element,seconds) {
    element.dateTime='PT'+seconds+'S';
    element.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  }
  function searchPhase(seconds) {
    estimate.textContent=seconds<8?'Близкий уровень':seconds<45?'Расширяем диапазон':'Любой доступный';
    searchHint.hidden=seconds<25||!searchStatus.hidden;
  }
  function startSearchClock(resume=false) {
    clearInterval(clock);
    let at;
    if (resume) {
      try {at=JSON.parse(sessionStorage.getItem(searchKey))?.at} catch {}
    }
    searchStarted=performance.now()-Math.max(0,Number.isFinite(at)?Date.now()-at:0);
    try {sessionStorage.setItem(searchKey,JSON.stringify({at:Date.now()}))} catch {}
    window.demoLog?.emit('choice','searchStart',Math.floor((performance.now()-searchStarted)/1000),null);
    const tick=()=>{
      const seconds=Math.max(0,Math.floor((performance.now()-searchStarted)/1000));
      if (elapsed.dateTime!=='PT'+seconds+'S') setTime(elapsed,seconds);
      searchPhase(seconds);
    };
    tick();
    search.dataset.searching='';
    clock=setInterval(tick,250);
  }
  function syncSearchClock(state) {
    if (!Number.isFinite(state.waitMs)) return;
    searchStarted=performance.now()-state.waitMs;
    try {sessionStorage.setItem(searchKey,JSON.stringify({at:Date.now()-state.waitMs}))} catch {}
    window.demoLog?.emit('choice','searchStart',Math.floor(state.waitMs/1000),null);
  }
  function stopSearchClock() {
    clearInterval(clock);
    searchHint.hidden=true;
    delete search.dataset.searching;
    try {sessionStorage.removeItem(searchKey)} catch {}
  }

  function realtimeClient() {
    if (realtime) return realtime;
    const {endpoint,key}=window.pomorokReplayConfig;
    realtime=window.supabase.createClient(endpoint,key,{accessToken:()=>window.playerProfile.accessToken()});
    return realtime;
  }
  function remember(value,active=false) {
    try {
      if (value) sessionStorage.setItem(key,value);
      else sessionStorage.removeItem(key);
      if (active && value) localStorage.setItem(activeKey,value);
      else if (!value) localStorage.removeItem(activeKey);
    } catch {}
  }
  function error(message='') {
    if (view==='search') {
      searchStatus.textContent=message;
      searchStatus.hidden=!message;
      if(!message)searchRetry.hidden=true;
      if (message) searchHint.hidden=true;
      return;
    }
    const line=view==='create'?setup.querySelector('p'):view==='join'?join.querySelector('p'):$('.room-error');
    line.textContent=message;
    line.hidden=!message;
  }
  function show(next) {
    if (view==='search' && next!=='search') stopSearchClock();
    view=next;
    picker.dataset.view=next;
    window.demoLog?.emit('choice','pickerView',next,null);
    for (const [key,el] of Object.entries({opponents,friends,create:setup,join,wait,search})) el.hidden=key!==next;
    error();
    if (next==='join') {
      pin.value='';
      connect.disabled=true;
      pin.focus({preventScroll:true});
    }
  }
  function drawWaiting(state) {
    const board=$('.room-board');
    board.querySelectorAll('img').forEach(img=>img.remove());
    state.army.forEach((kind,i)=>{
      if (!kind) return;
      const img=new Image();
      img.src=pieceArt(state.side,kind);
      img.alt=armyCatalog[kind].name;
      img.style.gridArea=(i<8?7:8)+' / '+(state.side==='w'?i%8+1:8-i%8);
      board.append(img);
    });
    $('.room-ticket strong').textContent=state.code;
    $('.room-info b').textContent='Введи код на втором устройстве';
    wait.querySelector('.room-share').textContent='Поделиться ссылкой';
    show('wait');
  }
  const instruction='Не удалось подключиться к Supabase. Проверь интернет.';
  // Keep the rules worker near Postgres for its multiple reads and commit.
  // After a gateway failure route subsequent requests automatically. Never
  // duplicate an outstanding move or room creation on a second edge worker.
  let autoRegionUntil=0;
  async function request(ticket,action,args={},timeout=8000,auth) {
    const {endpoint,key}=window.pomorokReplayConfig;
    if (!endpoint || !key) throw Error(instruction);
    const token=ticket.slice(-32);
    const code=ticket.length>32?ticket.slice(0,-32):args.code;
    const profile=window.playerProfile;
    auth??=await profile.accessToken();
    const region=Date.now()<autoRegionUntil?'':'?forceFunctionRegion=eu-west-1';
    const send=credential=>fetch(endpoint+'/functions/v1/chess-room'+region,{
      method:'POST',signal:AbortSignal.timeout(timeout),keepalive:['leave','cancel','resign'].includes(action),
      headers:{apikey:key,Authorization:'Bearer '+credential,'Content-Type':'application/json'},
      body:JSON.stringify({...args,action,code,token})
    });
    let response;
    try {
      response=await send(auth);
    } catch(error) {
      if (region) autoRegionUntil=Date.now()+60000;
      throw error;
    }
    if (response.status>=500 && region) autoRegionUntil=Date.now()+60000;
    if (response.status===401) {
      auth=await profile.accessToken(auth);
      response=await send(auth);
    }
    if (latestAuth && latestAuth!==auth && realtime) void realtime.realtime.setAuth(auth).catch(()=>{});
    latestAuth=auth;
    const data=await response.json().catch(()=>({}));
    if (data.code==='profile_blocked') void profile.resetBlocked?.();
    if (!response.ok) throw Object.assign(Error(data.error || instruction),{status:response.status,code:data.code});
    return data;
  }
  const temporaryFailure=e=>!e.status || e.status>=500 || [408,429].includes(e.status);
  // Only the game server determines a forfeiture.
  const RECONNECT_LIMIT=60000, RECONNECT_RETRY=3000;
  // Only the authenticated seat can read its board. The rules service
  // still handles expired clocks, disconnects, moves and results.
  async function syncSeat(link,token,heartbeat) {
    const action=heartbeat?'ping':'watch';
    const fallback=()=>request(link.code+token,action,{},8000);
    if (!link.id || !link.ready) return fallback();
    const {endpoint,key}=window.pomorokReplayConfig;
    const credential=await window.playerProfile.accessToken();
    const response=await fetch(endpoint+'/rest/v1/rpc/chess_sync_seat',{
      method:'POST',signal:AbortSignal.timeout(6000),
      headers:{apikey:key,Authorization:'Bearer '+credential,'Content-Type':'application/json'},
      body:JSON.stringify({pin:link.code,ticket:token,match_id:link.id,heartbeat})
    }).catch(()=>null);
    // A slow database must not turn every read into a second rules request.
    // Only a successful null response or an unavailable RPC needs the legacy path.
    if (!response) throw Error('Seat sync timed out');
    if (!response.ok && (response.status>=500 || [408,429].includes(response.status)))
      throw Object.assign(Error('Seat sync unavailable'),{status:response.status});
    if (!response.ok) return fallback();
    const state=await response.json();
    return state ?? fallback();
  }
  function attach(ticket,first,fromSearch) {
    let version=-1,started=false,readyFor,lease,fallback,watching=false,refreshAgain=false,lost=false,renewing=false;
    let lostAt=0,watchdog=0,reconnect=0;
    let finished=false, snapshot=null, announcedMatch=null;
    const link={code:first.code,online:first.online,send,sendMove,leave,cancel:cancelTicket,resume,offline:markLost};
    const token=first.seatTicket || ticket.slice(-32);
    let client,subscription;
    try {
      client=realtimeClient();
      subscription=client.channel('chess:'+token);
    } catch {enableFallback()}
    channel=link;
    remember(first.code+token,first.online && first.ready);
    if(link.online&&Array.isArray(first.army))lastArmy=first.army.slice();
    if (link.online && !first.ready && view!=='search') {
      show('search');
      startSearchClock(true);
    }
    function detach() {
      if (channel!==link) return false;
      channel=null;
      remember(null);
      clearInterval(lease);
      stopWatch();
      disableFallback();
      if (subscription) void client.removeChannel(subscription).catch(()=>{});
      return true;
    }
    function cancelTicket(auth) {
      if (detach()) return cancelSearch(token,auth);
    }
    function leave(auth) {
      if (detach()) return request(link.code+token,'leave',{},6500,auth).catch(()=>{});
    }
    function resume() {
      if (started) void refresh();
      else if (link.online && view==='search') void heartbeat();
      else void refresh();
    }
    function setLease(delay) {
      clearInterval(lease);
      lease=setInterval(heartbeat,delay);
    }
    function renewSearch() {
      if (!detach()) return;
      if (started) {
        game.closeUnstartedRoom(link);
        show('search');
        startSearchClock(true);
      }
      void enter('queue',token,first.army);
    }
    function status(message) {
      if (started) game.networkStatus(message);
      else if (link.online) error(message);
      else $('.room-ticket [role=status] span').textContent=message || 'Ждём друга…';
    }
    function stopWatch() {
      clearInterval(watchdog);watchdog=0;
      clearInterval(reconnect);reconnect=0;
    }
    function recover() {
      if (!lost && !lostAt) return;
      lost=false;lostAt=0;
      stopWatch();
    }
    function showRestoring() {
      const left=Math.max(0,Math.ceil((RECONNECT_LIMIT-(Date.now()-lostAt))/1000));
      status(started?(left?'Восстанавливаем связь… '+left+' с':'Ждём ответа сервера…'):'Восстанавливаем связь…');
    }
    function markLost() {
      if (channel!==link || lost) return;
      lost=true;
      if (!lostAt) lostAt=Date.now();
      if (!watchdog) watchdog=setInterval(tickLoss,500);
      if (!reconnect) reconnect=setInterval(()=>{if (!watching && !renewing && !fallback) resume()},RECONNECT_RETRY);
      showRestoring();
    }
    function tickLoss() {
      if (channel!==link) return;
      if (!lost) {stopWatch();return}
      if (started || Date.now()-lostAt<RECONNECT_LIMIT) {showRestoring();return}
      const online=link.online;
      detach();
      if (online) {stopSearchClock();searchRetry.hidden=false}
      status(online?'Не удалось восстановить связь. Попробуй ещё раз.':'Не удалось восстановить связь.');
    }
    // Only consume a committed move from the server's seat-specific feed.
    // Pairing, results, rematches and gaps still require the full server state.
    function onUpdate(event) {
      if (channel!==link || (finished && link.online)) return;
      const delta=event.new?.move_delta;
      if (!delta || !snapshot?.ready || snapshot.result || delta.id!==snapshot.id ||
          !Number.isInteger(delta.version) || !Number.isInteger(delta.ply) ||
          typeof delta.uci!=='string') return refresh();
      if (delta.version<=version) return;
      if (delta.version!==version+1 || delta.ply!==snapshot.moves.length ||
          (snapshot.time!=null && (!Number.isFinite(delta.clocks?.w) || !Number.isFinite(delta.clocks?.b))))
        return refresh();
      const state={...snapshot,version:delta.version,moves:[...snapshot.moves,delta.uci],
        clocks:delta.clocks,openingMs:delta.openingMs ?? null};
      apply(state);
    }
    function apply(state,forceSync=false) {
      if (!state || link!==channel) return;
      const wasLost=lost;
      if (state.code!==link.code) version=-1;
      if (state.version<version) return;
      recover();
      const changed=version!==state.version;
      // A late HTTP response must not rewind clocks after the same move
      // arrived on Realtime. Still allow an explicit reload after rejection.
      if (!changed && started && !wasLost && !state.result && !forceSync) return;
      version=state.version;
      snapshot=state;
      link.code=state.code;
      remember(state.code+token,link.online && state.ready);
      if (!state.id) {
        if(link.online){
          link.id=null;
          link.ready=false;
          readyFor=null;
          syncSearchClock(state);
          if(changed)setLease(6000);
        }
        if (changed && !link.online) drawWaiting(state);
        status('');
        return;
      }
      if (fromSearch && link.online && !started && !state.result && announcedMatch!==state.id) {
        announcedMatch=state.id;
        game.matchFound();
      }
      if (link.online && !state.ready && !started) {
        link.id=state.id;
        link.ready=false;
        status('Соперник найден. Подключаемся…');
        if (readyFor!==state.id) {
          const id=state.id;
          readyFor=id;
          void send('ready').then(ok=>{if(!ok&&readyFor===id)readyFor=null});
        }
        return;
      }
      if (!started) {
        if (link.online) stopSearchClock();
        started=true;
        setLease(15000);
        openGame(link.online);
      }
      game.syncRoom(link,state);
      finished=!!state.result;
      if (link.online && finished) {clearInterval(lease);stopWatch();disableFallback()}
    }
    function networkError(e) {
      if (channel!==link) return;
      if (e.status===410) {
        if (link.online && !link.ready && (started || view==='search')) return renewSearch();
        leave();
        if (started) game.networkClosed();
        else {
          if (link.online) stopSearchClock();
          show(link.online?'search':'friends');
          error(e.message);
        }
        return;
      }
      // Rejected actions are not connection problems; keep the player in the room.
      if (e.status>=400 && e.status<500 && ![408,429].includes(e.status)) {status(e.message || '');return}
      markLost();
    }
    async function send(action,args={}) {
      try {
        const state=await request(link.code+token,action,{id:link.id,...args},8000);
        apply(state);
        return action!=='add_minute' || state.minuteGranted===true;
      } catch (e) {networkError(e);return false}
    }
    async function sendMove(ply,uci) {
      const matchId=link.id;
      try {
        const state=await request(link.code+token,'move',{id:matchId,ply,uci},10000);
        if (channel!==link || link.id!==matchId || finished) return {ok:false,rejected:true};
        apply(state);
        return {ok:state.id===matchId && state.moves?.[ply]===uci,
          rejected:state.id!==matchId || !!state.result || (state.moves?.length ?? 0)>ply};
      } catch (e) {
        if (channel!==link || finished || link.id!==matchId) return {ok:false,rejected:true};
        if (snapshot?.moves?.length>ply) return {ok:snapshot.moves[ply]===uci,rejected:true};
        networkError(e);
        if (e.status>=400 && e.status<500 && ![408,429].includes(e.status)) {
          void refresh();
          return {ok:false,rejected:true};
        }
        return {ok:false};
      }
    }
    async function refresh() {
      if (channel!==link || (finished && link.online)) return;
      if (watching) {refreshAgain=true;return}
      watching=true;
      try {
        apply(await syncSeat(link,token,false),true);
      } catch (e) {networkError(e)}
      finally {
        watching=false;
        if (refreshAgain) {refreshAgain=false;void refresh()}
      }
    }
    async function heartbeat() {
      if (channel!==link || renewing || (finished && link.online)) return;
      renewing=true;
      try {
        if (link.online && !started) {
          apply(await request(link.code+token,'queue',{army:first.army},8000));
        } else {
          const state=await syncSeat(link,token,true);
          if (state?.id) apply(state);
          else if (lost) {recover();status('');void refresh();return}
          if (lost || state.revision>version || (link.id && !link.ready && !readyFor)) void refresh();
        }
      } catch (e) {networkError(e)}
      finally {renewing=false}
    }
    function disableFallback() {
      clearInterval(fallback);
      fallback=undefined;
    }
    function enableFallback() {
      fallback??=setInterval(()=>{
        if (!watching && !renewing && navigator.onLine && !finished) void refresh();
      },2500);
    }
    // A stalled auth handshake can leave the feed silent without CHANNEL_ERROR.
    // Keep polling until the first confirmed subscription.
    enableFallback();
    if (subscription) void client.realtime.setAuth(latestAuth).then(()=>{
      if (channel!==link) return;
      subscription.on('postgres_changes',{event:'*',schema:'public',table:'chess_updates',filter:'ticket=eq.'+token},onUpdate)
        .subscribe(status=>{
          if (channel!==link) return;
          if (status==='SUBSCRIBED') {
            disableFallback();
            void refresh();
          } else if (['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)) {
            enableFallback();
          }
        });
    }).catch(()=>{if (channel===link) enableFallback()});
    setLease(link.online && !first.ready?6000:15000);
    apply(first);
  }
  async function enter(action,previous,army=model.cells) {
    const ticket=++attempt;
    const token=previous || Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
    if(action==='queue') {
      pendingQueue=token;
      remember(token);
    }
    error();
    create.disabled=connect.disabled=true;
    picker.setAttribute('aria-busy','true');
    try {
      const args={code:pin.value,army};
      if (action==='create') {
        const values=new FormData(setup);
        args.side=values.get('side')==='black'?'b':'w';
        args.time=values.get('time')==='infinite'?null:Number(values.get('time'));
        args.analysis=values.has('analysis');
      }
      let state;
      const retries=action==='queue'?3:1;
      for (let index=0;;index++) {
        if (ticket!==attempt) return;
        try {
          state=await request(token,action,args,action==='queue'?12000:8000);
          break;
        } catch (e) {
          if (ticket!==attempt || !navigator.onLine || index>=retries || !temporaryFailure(e)) throw e;
          error('Переподключаемся…');
          await new Promise(resolve=>setTimeout(resolve,600*2**index+Math.random()*400));
        }
      }
      if (ticket!==attempt) {
        if (!state.seatTicket||state.seatTicket===token) {
          const staleAction=action==='queue'?'cancel':'leave';
          await request(state.code+token.slice(-32),staleAction,{},6500,latestAuth).catch(()=>{});
        }
        return;
      }
      attach(token,state,action==='queue' || (action==='watch' && !state.ready));
    } catch (e) {
      if (ticket!==attempt) return;
      if (previous && e.status===410) remember(null);
      if (action==='queue') {
        window.demoLog?.emit('choice','queueFailure',e.status||0,null);
        stopSearchClock();
        remember(null);
      }
      error(e.status || e.message===instruction?e.message:'Не удалось подключиться. Проверь интернет.');
      if(action==='queue'&&view==='search'&&(temporaryFailure(e)||e.status===410))searchRetry.hidden=false;
      if (view==='join') pin.select();
    } finally {
      if (ticket===attempt) {
        pendingQueue=null;
        reset();
      }
    }
  }
  function reset() {
    picker.removeAttribute('aria-busy');
    create.disabled=false;
    connect.disabled=pin.value.length!==pinLength;
  }
  $('[data-friend=create]').onclick=()=>{cancel();show('create')};
  setup.onsubmit=e=>{e.preventDefault();if (!create.disabled) prepareArmy(()=>enter('create'),'create')};
  $('[data-friend=local]').onclick=()=>{cancel();openLocal()};
  $('[data-friend=join]').onclick=()=>{cancel();show('join')};
  pin.oninput=()=>{
    pin.value=pin.value.replace(/\D/g,'').slice(0,pinLength);
    connect.disabled=pin.value.length!==pinLength || picker.hasAttribute('aria-busy');
    error();
  };
  join.onsubmit=e=>{e.preventDefault();if (!connect.disabled) prepareArmy(()=>enter('join'),'join')};
  wait.querySelector('.room-leave').onclick=back;
  const shareRoom=wait.querySelector('.room-share');
  shareRoom.onclick=async()=>{
    if (!channel) return;
    const url=new URL(location.href);
    if (url.protocol==='file:') {shareRoom.textContent='Передай код другу';return}
    url.search='';
    url.hash='';
    url.searchParams.set('room',channel.code);
    try {
      if (navigator.share && motion.phone.matches) await navigator.share({url:url.href,title:'Партия Pomorok Chess'});
      else {await navigator.clipboard.writeText(url.href);shareRoom.textContent='Ссылка скопирована'}
    } catch (e) {
      if (e.name!=='AbortError') shareRoom.textContent='Передай код другу';
    }
  };
  searchCancel.onclick=back;
  searchRetry.onclick=()=>{
    if(!lastArmy)return;
    startSearchClock(true);
    void enter('queue',null,lastArmy);
  };
  addEventListener('online',()=>channel?.resume());
  addEventListener('offline',()=>channel?.offline?.());
  addEventListener('pageshow',event=>{if (event.persisted) channel?.resume()});
  document.addEventListener('visibilitychange',()=>{if (!document.hidden) channel?.resume()});
  function cancelSearch(token,auth) {
    const cancelled=attempt;
    return request(token,'cancel',{},6500,auth).catch(error=>{
      // If the server already committed both confirmations, recover the started game.
      if(error.status===409&&attempt===cancelled&&!channel)return enter('watch',token);
    });
  }
  function cancel() {
    if (view==='search') stopSearchClock();
    ++attempt;
    reset();
    if (channel) return channel.online&&!channel.ready?channel.cancel(latestAuth):channel.leave(latestAuth);
    if (pendingQueue) {
      const token=pendingQueue;
      pendingQueue=null;
      remember(null);
      return cancelSearch(token,latestAuth);
    }
  }
  function back() {
    if (view==='opponents') return false;
    if (view==='search') {
      void cancel();
      show('opponents');
      return true;
    }
    cancel();
    show(view==='friends'?'opponents':'friends');
    return true;
  }
  return {
    show,cancel,back,
    replayTime(seconds,guess) {
      if(view!=='search')return;
      setTime(elapsed,seconds);
      search.dataset.searching='';
      if(Number.isFinite(guess)) {
        setTime(estimate,guess);
        searchHint.hidden=seconds<guess;
      } else searchPhase(seconds);
    },
    search(army=model.cells){
      show('search');
      startSearchClock();
      searchCancel.focus({preventScroll:true});
      lastArmy=army.slice();
      return enter('queue',null,lastArmy);
    },
    restore(){
      let token;
      try {token=sessionStorage.getItem(key) || localStorage.getItem(activeKey)} catch {}
      if (window.replayView || channel) return;
      if (token) {
        showFriends();
        enter('watch',token);
      } else {
        const code=new URL(location.href).searchParams.get('room');
        if (/^[1-9][0-9]{2}$/.test(code || '')) {
          showFriends();
          show('join');
          pin.value=code;
          pin.oninput();
        }
      }
    }
  };
}
