const profileColors=Object.freeze({
  blue:'Синий',violet:'Фиолетовый',mint:'Зелёный',gold:'Золотой',rose:'Розовый',slate:'Графитовый'
});
function profileLook(value) {
  const {avatar,color}=value || {};
  return {avatar:Object.hasOwn(armyCatalog,avatar) && armyCatalog[avatar].enabled!==false?avatar:'king',
    color:Object.hasOwn(profileColors,color)?color:'blue'};
}

function profileAvatars() {
  return Object.entries(armyCatalog).filter(([,piece])=>piece.enabled!==false);
}
function paintProfileLook(preview,look) {
  preview.dataset.profileColor=look.color;
  const image=preview.querySelector('img');
  const source=pieceArt('w',look.avatar);
  if (image.getAttribute('src')===source) return;
  image.src=source;
  return image;
}
function bindLookPicker(root) {
  const preview=root.querySelector('.appearance-preview');
  const name=preview.querySelector('.appearance-name');
  const buttons=[];
  let draft,animation;
  function select(look,animate=false) {
    draft=profileLook(look);
    const image=paintProfileLook(preview,draft);
    if (name) name.textContent=armyCatalog[draft.avatar].name;
    for (const button of buttons) {
      button.setAttribute('aria-pressed',String(draft[button.dataset.lookKey]===button.value));
    }
    if (animate && image && !motion.reduced.matches) {
      animation?.cancel();
      animation=image.animate([{scale:.87,opacity:.58},{scale:1.05,opacity:1,offset:.68},{scale:1}],
        {duration:255,easing:'cubic-bezier(.18,.78,.32,1)'});
    }
  }
  function addOption(target,key,value,label) {
    const button=document.createElement('button');
    button.type='button';
    button.value=value;
    button.dataset.lookKey=key;
    if (key==='avatar') {
      const image=new Image(), name=document.createElement('span');
      image.src=pieceArt('w',value);
      image.alt='';
      name.textContent=label;
      button.append(image,name);
    } else {
      button.dataset.profileColor=value;
      button.setAttribute('aria-label',label);
      button.title=label;
    }
    button.onclick=()=>select({...draft,[key]:value},true);
    target.append(button);
    buttons.push(button);
  }
  const colors=root.querySelector('.appearance-colors');
  const figures=root.querySelector('.appearance-figures');
  for (const [value,label] of Object.entries(profileColors)) addOption(colors,'color',value,label);
  for (const [value,{name}] of profileAvatars()) addOption(figures,'avatar',value,name);
  return {select,get draft(){return draft}};
}

(() => {
  'use strict';
  const config=window.pomorokReplayConfig;
  if (!config || window.replayView) return;
  const base=(config.endpoint || '').replace(/\/+$/,'');
  const prefix='pomorok.player.v1:'+base+':';
  const read=k=>{try {return JSON.parse(localStorage.getItem(prefix+k))} catch {return null}};
  const put=(k,v)=>localStorage.setItem(prefix+k,JSON.stringify(v));
  const progressKey=k=>/^pomorok\.(armies\.v[12]|chapter\.[\w.-]+|learn\.[\w.-]+|unlimited\.v1)$/.test(k);
  let status='',timer,retry=5000,busy=false,again=false,started=false,resetting;
  let checkedAccount,checkedAt=0;
  let finishFirstSync;
  const firstSync=new Promise(resolve=>{finishFirstSync=resolve});
  function report(message) {
    status=message;
    dispatchEvent(new Event('profile-status'));
  }
  let checkpointTimer, nextAttempt=0;
  function flushCheckpoint() {
    if (checkpointTimer!==undefined) schedule(0);
  }
  function schedule(delay=900) {
    if (!started || !base) return;
    clearTimeout(checkpointTimer);
    checkpointTimer=undefined;
    clearTimeout(timer);
    // Profile edits during an outage must not bypass the existing backoff.
    timer=setTimeout(run,Math.max(delay,nextAttempt-Date.now()));
  }
  function change(key) {
    try {put('version:'+key,Date.now())} catch {}
    schedule();
  }
  async function request(path,token,body,method=body===undefined?'GET':'POST',timeout=9000) {
    const headers={apikey:config.key,'Content-Type':'application/json'};
    if (token) headers.Authorization='Bearer '+token;
    const response=await fetch(base+path,{method,headers,
      body:JSON.stringify(body),signal:AbortSignal.timeout(timeout)});
    if (!response.ok) throw Object.assign(Error('HTTP '+response.status),{status:response.status});
    const text=await response.text();
    return text?JSON.parse(text):null;
  }
  function resetBlocked() {
    if(resetting)return resetting;
    started=false;
    nextAttempt=0;
    clearTimeout(checkpointTimer);
    checkpointTimer=undefined;
    clearTimeout(timer);
    resetting=Promise.resolve().then(async()=>{
      dispatchEvent(new Event('profile-resetting'));
      for(const entry of Object.keys(localStorage)){
        if(entry.startsWith('pomorok.player.v1:')||progressKey(entry)||entry==='pomorok.armyHint.v2'||
          /^pomorok\.(online|game|match)\./.test(entry))localStorage.removeItem(entry);
      }
      for(const entry of Object.keys(sessionStorage)){
        if(entry.startsWith('pomorok.online.'))sessionStorage.removeItem(entry);
      }
      await gameArchive.clear().catch(()=>{});
      location.reload();
    });
    return resetting;
  }
  async function checkBlocked(auth) {
    const visible=!document.hidden;
    if(checkedAccount===auth.user_id&&Date.now()-checkedAt<30000)return;
    const blocked=await request('/rest/v1/rpc/'+(visible?'pom_player_active':'pom_profile_blocked'),auth.access_token,{},'POST',4500)
      .catch(()=>null);
    if(blocked===true){
      void resetBlocked();
      throw Error('Profile blocked');
    }
    if(visible && blocked===false){checkedAccount=auth.user_id;checkedAt=Date.now()}
  }
  let sessionQueue=Promise.resolve();
  async function session(rejectedToken) {
    const auth=read('auth');
    if (auth && auth.access_token!==rejectedToken && Date.now()<auth.expires_at*1000-60000) return auth;
    const data=auth
      ?await request('/auth/v1/token?grant_type=refresh_token',null,{refresh_token:auth.refresh_token})
      :await request('/auth/v1/signup',null,{data:{nickname:read('nickname')}});
    return storeSession(data);
  }
  function storeSession(data) {
    if (!data.access_token || !data.refresh_token || !data.user?.id) throw Error('Session unavailable');
    const auth={access_token:data.access_token,refresh_token:data.refresh_token,user_id:data.user.id,
      expires_at:data.expires_at || Math.floor(Date.now()/1000)+data.expires_in};
    put('auth',auth);
    return auth;
  }
  function getSession(rejectedToken) {
    const acquire=()=>session(rejectedToken);
    const next=sessionQueue.then(()=>navigator.locks?navigator.locks.request(prefix+'auth',acquire):acquire());
    sessionQueue=next.catch(()=>{});
    return next;
  }
  async function sync() {
    if (!navigator.onLine) throw Error('Offline');
    const auth=await getSession();
    await checkBlocked(auth);
    const table='/rest/v1/player_saves?user_id=eq.'+encodeURIComponent(auth.user_id);
    const rows=new Map();
    for (let offset=0;;offset+=100) {
      const batch=await request(table+'&select=slot,version&order=slot&limit=100&offset='+offset,auth.access_token);
      for (const row of batch) rows.set(row.slot,row.version);
      if (batch.length<100) break;
    }
    const games=new Map((await gameArchive.list()).items.map(game=>[game.id,game]));
    const keys=new Set(['nickname','appearance',...Object.keys(localStorage).filter(progressKey),...rows.keys()]);
    for (const id of games.keys()) keys.add('game:'+id);
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(prefix+'deleted:')) keys.add('game:'+key.slice((prefix+'deleted:').length));
    }
    let restored=false;
    for (const slot of keys) {
      const game=slot.startsWith('game:'),id=slot.slice(5);
      const personal=slot==='nickname' || slot==='appearance';
      if (!game && !personal && !progressKey(slot)) continue;
      const deleted=game?(read('deleted:'+id) || 0):0;
      const summary=game?games.get(id):null;
      const value=game?summary:personal?read(slot):localStorage.getItem(slot);
      const localVersion=read('version:'+slot);
      const version=game?Math.max(summary?.at || 0,deleted):value==null?0:(localVersion || 1);
      const remote=rows.get(slot) || 0;
      if (summary?.online && !remote) continue;
      if (summary?.online && remote===read('observed:'+slot) &&
          (Number.isInteger(summary.ratingChange) || summary.ratingLimited)) continue;
      if (version===remote && !summary?.online) continue;
      if (remote>version || summary?.online && remote) {
        const [row]=await request(table+'&slot=eq.'+encodeURIComponent(slot)+'&select=payload,version',auth.access_token);
        if (!row) continue;
        if (game) {
          const latest=gameArchive.modified(id);
          if (!row.payload?.games?.online && latest>row.version) continue;
          await gameArchive.restore(id,row.payload);
          if (row.payload?.games?.online) put('observed:'+slot,row.version);
          if (row.payload===null) put('deleted:'+id,row.version);
          else localStorage.removeItem(prefix+'deleted:'+id);
          dispatchEvent(new CustomEvent('profile-games-restored',{detail:row.payload?.games}));
        } else {
          if (!personal && localStorage.getItem(slot)!==value) continue;
          if (slot==='appearance' && read('version:appearance')!==localVersion) continue;
          if (slot==='nickname') {
            put(slot,row.payload);
            dispatchEvent(new CustomEvent('profile-nickname',{detail:row.payload}));
          }
          else if (slot==='appearance') {
            put(slot,profileLook(row.payload));
            dispatchEvent(new Event('profile-appearance'));
          }
          else {localStorage.setItem(slot,row.payload);restored=true}
          put('version:'+slot,row.version);
        }
      } else {
        let payload=value;
        if (game) {
          payload=deleted>=version?null:{games:summary,lines:await gameArchive.line(id)};
          if (payload && !payload.lines) continue;
        }
        await request('/rest/v1/rpc/save_player_slot',auth.access_token,{p_slot:slot,p_version:version,p_payload:payload});
      }
    }
    if (restored) dispatchEvent(new Event('profile-progress-restored'));
  }
  async function run() {
    if (busy) {again=true;return}
    busy=true;
    try {
      if (navigator.locks) await navigator.locks.request(prefix+'sync',sync);
      else await sync();
      nextAttempt=0;
      retry=5000;
      report('Сохранено в облаке');
    } catch {
      report('На устройстве · облако недоступно');
      nextAttempt=Date.now()+retry+Math.random()*2000;
      schedule(retry);
      retry=Math.min(300000,retry*2);
    } finally {
      busy=false;
      finishFirstSync();
      if (again) {again=false;schedule()}
    }
  }
  function cacheRating(id,me) {
    try {
      const previous=read('rating:'+id);
      put('rating:'+id,{rating:me.rating,games:me.games,place:Object.hasOwn(me,'place')?me.place:previous?.place ?? null});
    } catch {}
  }
  const rankingPath='/rest/v1/rpc/chess_leaderboard';
  window.playerProfile={
    resetBlocked,
    get resetting(){return !!resetting},
    get appearance(){return profileLook(read('appearance'))},
    saveAppearance(value) {
      put('appearance',profileLook(value));
      change('appearance');
      schedule(0);
      dispatchEvent(new Event('profile-appearance'));
    },
    async accessToken(rejectedToken) {
      const auth=await getSession(rejectedToken);
      return auth.access_token;
    },
    async leaderboard() {
      if (!base || !config.key) throw Object.assign(Error('Cloud configuration missing'),{code:'cloud-unconfigured'});
      const auth=read('auth');
      const token=auth?.expires_at*1000>Date.now()+5000?auth.access_token:null;
      const load=credential=>request(rankingPath,credential,{},'POST',6000);
      let board;
      try {board=await load(token)}
      catch (error) {
        const temporary=!error.status || error.status>=500 || error.status===429;
        if (!token && (!navigator.onLine || !temporary)) throw error;
        board=await load(null);
      }
      if (!Array.isArray(board.leaders)) throw Error('Leaderboard unavailable');
      if (board.me && auth) cacheRating(auth.user_id,board.me);
      else if (auth) board.me=read('rating:'+auth.user_id);
      try {put('leaderboard',board)} catch {}
      return board;
    },
    get cachedLeaderboard(){return read('leaderboard')},
    async myRating() {
      const auth=await getSession();
      const me=await request('/rest/v1/rpc/chess_my_rating',auth.access_token,{});
      cacheRating(auth.user_id,me);
      return me;
    },
    get cachedRating(){
      const id=read('auth')?.user_id;
      return id?read('rating:'+id):null;
    },
    refresh(){schedule(0)},
    get status(){return status},
    get nickname(){return read('nickname')},
    start(name,look) {
      try {
        if (look) this.saveAppearance(look);
        if (read('nickname')!==name) {put('nickname',name);change('nickname')}
        if (base && !read('appearance') && !read('auth')) {
          let localLook;
          try {localLook=JSON.parse(localStorage.getItem('pomorok.player.v1::appearance'))} catch {}
          if (localLook) {
            put('appearance',profileLook(localLook));
            dispatchEvent(new Event('profile-appearance'));
          }
        }
        started=true;
        report(base?'Синхронизация…':'Сохранено на устройстве');
        schedule(0);
        if (base && read('auth')) return Promise.race([firstSync,new Promise(resolve=>setTimeout(resolve,1500))]);
      } catch {report('Хранилище браузера недоступно')}
    },
    change,
    game(id,deleted,inProgress=false) {
      try {if (deleted) put('deleted:'+id,Date.now());else localStorage.removeItem(prefix+'deleted:'+id)} catch {}
      // Local history is durable after each ply. Batch unfinished positions,
      // without postponing a pending profile change or a completed result.
      if (inProgress && started && base) {
        checkpointTimer??=setTimeout(flushCheckpoint,90000);
      } else schedule();
    }
  };
  function checkCurrentAccount(){
    if(!started||document.hidden||resetting||!navigator.onLine||!read('auth'))return;
    void getSession().then(checkBlocked).catch(()=>{});
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden) flushCheckpoint()});
  addEventListener('online',()=>{nextAttempt=0;schedule(250+Math.random()*1500)});
  addEventListener('pageshow',()=>schedule());
  document.addEventListener('visibilitychange',checkCurrentAccount);
  setInterval(checkCurrentAccount,40000);
})();