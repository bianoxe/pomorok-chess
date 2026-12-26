// Pomorok Replay v3. Only typed game events, never DOM snapshots or free-form input.
(() => {
'use strict';
const cfg=window.pomorokReplayConfig;
if(!cfg || window.replayView || !window.crypto?.getRandomValues) return;
const remote=cfg.endpoint.replace(/\/+$/,'');
if(remote && !/^https:\/\/[^/?#]+(?:\/[\w/-]+)*$/.test(remote) && !(cfg.localTest && remote===location.origin)) return;
const keyPrefix='pomorok.sessions.v3:'+location.pathname.replace(/index\.html$/,'')+':';
const key=keyPrefix+remote;
const read=k=>{try{return localStorage.getItem(key+k)}catch{return null}};
const write=(k,v)=>{try{if(v===null)localStorage.removeItem(key+k);else localStorage.setItem(key+k,v)}catch{}};
const rand=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const mobile=navigator.userAgent;
const os=/iPad|iPhone|iPod/.test(mobile)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1?'iOS':
 /Android/.test(mobile)?'Android':/Windows/.test(mobile)?'Windows':/Macintosh/.test(mobile)?'macOS':/Linux/.test(mobile)?'Linux':'Другая';
const browser=/Edg/.test(mobile)?'Edge':/Firefox|FxiOS/.test(mobile)?'Firefox':/Chrome|CriOS/.test(mobile)?'Chrome':/Safari/.test(mobile)?'Safari':'WebView';
const device=/Android|iOS/.test(os)?(/Mobile/.test(mobile)&&!/iPad/.test(mobile)?'Телефон':'Планшет'):'ПК';
const panel=document.createElement('dialog');
panel.id='demo-notice';
panel.setAttribute('aria-labelledby','player-name-title');
panel.innerHTML=`<form id="player-name">
<strong id="player-name-title" tabindex="-1" autofocus>Как тебя называть?</strong>
<label class="nick-label">Ник в игре<input name="nickname" maxlength="24" autocomplete="off" autocapitalize="none" placeholder="Например, Ладья" required></label>
<section class="intro-look" aria-label="Оформление профиля" hidden>
  <details class="intro-avatar">
    <summary class="appearance-preview"><img alt=""><span><b class="appearance-name"></b><small>Выбрать аватар</small></span></summary>
    <div class="appearance-figures" role="group" aria-label="Фигура"></div>
  </details>
  <fieldset><legend>Цвет профиля</legend><div class="appearance-colors"></div></fieldset>
</section>
<div class="share"><input id="policy-check" type="checkbox" name="share" required aria-label="Я подтверждаю политику"><span><label for="policy-check">Я подтверждаю </label><button type="button" id="policy-link" aria-haspopup="dialog">политику</button></span></div>
<button type="submit" data-yes disabled>Играть</button>
<button type="button" data-history hidden>Отправить последнюю партию</button><button type="button" data-export hidden>Скачать очередь</button><small role="status"></small></form>`;
const badge=document.createElement('button');
badge.id='demo-access';badge.type='button';badge.title='Ник и запись игры';
const policy=document.createElement('dialog');
policy.id='game-policy';
policy.setAttribute('aria-labelledby','policy-title');
policy.innerHTML=`<strong id="policy-title">Политика игры</strong>
<p>Ник, прогресс и партии сохраняются на устройстве и в профиле Supabase.</p>
<p>В таблице лидеров видны ник, рейтинг и число рейтинговых партий.</p>
<p>Некоторые ваши партии и вашу игру будет анализировать админ для улучшения игры.</p>
<button type="button">Вернуться</button>`;
document.body.append(badge,panel,policy);
const form=panel.querySelector('form'),field=form.elements.nickname,share=form.elements.share;
const yes=panel.querySelector('[data-yes]'),download=panel.querySelector('[data-export]');
const message=form.querySelector(':scope > small'),sendLast=panel.querySelector('[data-history]');
const validNick=s=>/^[A-Za-zА-Яа-яЁё0-9_. -]{1,24}$/.test(s||'')&&!!s.trim();
let nick=window.playerProfile?.nickname || read('nickname')||'',armyState,movieStart=null,lastFilmTime=0;
if(!validNick(nick))nick='';
if(!nick && remote){
  try{
    const previous=localStorage.getItem(keyPrefix+'nickname');
    if(validNick(previous)){
      nick=previous;
      write('nickname',nick);
      write('returning','yes');
    }
  }catch{}
}
let lookPicker;
const lookSection=panel.querySelector('.intro-look');
let firstTraining=read('first-training')==='pending';
let enabled=false,profile,session,seq=0,origin,started,events=[],estimate=0,hidden=0,away=0,turn=0;
let database,flushing=false,retry=0,backoff=0,queued=new Map(),pendingFlush,lastFlush=0;
let lastGame,uploadId,uploadKey,failed=false;
const ttl=86400000;
const clock=()=>Math.max(0,Math.round((hidden||performance.now())-origin-away));
let trainingFrom=null,trainingTotal=0,uploadedTraining=0;
const backgroundState=new Set(['game','move','undo','redo','result','outcome','leave','islandMove','islandEnd','exit','freeze']);
function updateBadge(){
  badge.textContent=(nick||'Мой профиль')+(enabled?(failed?' · Отправка отложена':' · ● Запись'):' · Профиль');
  badge.dataset.on=String(enabled);
  if(!panel.open)return;
  yes.textContent=enabled?'Сохранить':'Играть';
  yes.disabled=!share.checked||!validNick(field.value.trim());
  download.hidden=!enabled||!queued.size;
  sendLast.hidden=!lastGame||!enabled||!share.checked||!!uploadId||!!read('sent:'+lastGame?.id+':'+lastGame?.at);
  if(failed&&queued.size)message.textContent='Отправка задерживается. Повторим автоматически.';
  else if(queued.size)message.textContent='Ожидают отправки пакетов — '+queued.size;
  else if(lastGame&&!sendLast.hidden)message.textContent='Последняя партия · '+new Date(lastGame.at).toLocaleString('ru-RU');
}
async function notice(){
  field.value=nick;share.checked=enabled;field.setCustomValidity('');
  panel.querySelector('#player-name-title').textContent=enabled?'Профиль игрока':'Как тебя называть?';
  lookSection.hidden=!!nick;
  if (!nick && !lookPicker) {
    lookPicker=bindLookPicker(lookSection);
    const avatars=profileAvatars(),colors=Object.keys(profileColors);
    lookPicker.select({
      avatar:avatars[Math.floor(Math.random()*avatars.length)][0],
      color:colors[Math.floor(Math.random()*colors.length)]
    });
    lookSection.querySelector('.appearance-figures').addEventListener('click',event=>{
      if (!event.target.closest('[data-look-key=avatar]')) return;
      const summary=lookSection.querySelector('summary');
      summary.parentElement.open=false;
      summary.focus({preventScroll:true});
    });
  }
  message.textContent='';lastGame=null;
  panel.showModal();updateBadge();
  try{lastGame=(await gameArchive.list()).items[0];updateBadge()}catch{}
}
badge.onclick=notice;
addEventListener('profile-nickname',event=>{
  if (validNick(event.detail)) {nick=event.detail;write('nickname',nick)}
});
panel.querySelector('#policy-link').onclick=()=>{
  policy.showModal();
  policy.scrollTop=0;
};
policy.onkeydown=e=>e.stopPropagation();
policy.querySelector('button').onclick=()=>policy.close();
policy.onclose=()=>{updateBadge()};
panel.onkeydown=e=>e.stopPropagation();
function openDB(){
  return database??=new Promise((resolve,reject)=>{
    const req=indexedDB.open('pomorok.matches.2',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('packets',{keyPath:'id'});
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
async function store(method,arg){
  try {
    const db=await openDB();
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('packets',method==='getAll'?'readonly':'readwrite');
      const req=tx.objectStore('packets')[method](arg);
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(tx.error);
    });
  } catch {return null}
}
function drop(row){queued.delete(row.id);void store('delete',row.id)}
async function recover(){
  const list=await store('getAll')||[];
  for(const r of list){
    if(r.scope!==key)continue;
    if(Date.now()-r.at>ttl){drop(r);continue}
    if(r.owner===profile && r.data.sid!==session && enabled)queued.set(r.id,r);
  }
  trim();updateBadge();
  void drain();
}
function trim(){
  const rows=[...queued.values()].sort((a,b)=>a.at-b.at);
  while(rows.length>240)drop(rows.shift());
}
// Group consecutive mouse positions. Six bytes per sample, indexed by monotonic time.
function pack(rows){
  const out=[];
  for(let i=0;i<rows.length;){
    const row=rows[i++];
    if(row[1]!=='p'){out.push(row);continue}
    let bytes='',prev=row[0],p=row;
    while(true){
      for(const v of [p[0]-prev,p[2],p[3]])bytes+=String.fromCharCode(v&255,(v>>8)&255);
      prev=p[0];p=rows[i];
      if(!p||p[1]!=='p'||p[0]-prev>65535)break;
      i++;
    }
    out.push([row[0],'path',btoa(bytes)]);
  }
  return out;
}
async function post(r,last=false){
  if(!enabled || profile!==r.owner)return;
  const d=r.data;
  const payload={p_nick:d.nick,p_ticket:r.owner,p_sid:d.sid,p_n:d.n,p_started:d.started,
    p_body:JSON.stringify(pack(d.events)),p_build:d.build};
  const res=await fetch(remote+'/rest/v1/rpc/pom_capture',{method:'POST',body:JSON.stringify(payload),keepalive:last,
    credentials:'omit',referrerPolicy:'no-referrer',headers:{apikey:cfg.key,'Content-Type':'application/json'},
    signal:globalThis.AbortSignal?.timeout?.(12000)});
  if(!res.ok)throw Error('upload '+res.status);
  drop(r);failed=false;
  const delivered=uploadId===d.sid&&![...queued.values()].some(row=>row.data.sid===d.sid);
  if(delivered){write(uploadKey,'1');uploadId=null}
  updateBadge();
  if(delivered&&panel.open)message.textContent='Партия отправлена в Supabase.';
}
async function drain(){
  if(!enabled||!remote||!queued.size||flushing||Date.now()<retry)return;
  flushing=true;
  try{
    const blocked=new Set();
    for(const r of [...queued.values()].sort((a,b)=>a.data.sid===b.data.sid?a.data.n-b.data.n:a.at-b.at)){
      if(!enabled)break;
      if(!queued.has(r.id)||blocked.has(r.data.sid))continue;
      if(Date.now()-r.at>ttl){drop(r);continue}
      try{await post(r,true)}
      catch(err){
        if(!/^upload (400|403|409|410|413|422|425)$/.test(err.message))throw err;
        blocked.add(r.data.sid);
      }
    }
    if(blocked.size)throw Error('pending');
    backoff=retry=0;
  }catch{
    failed=true;updateBadge();backoff=Math.min(120000,backoff*2||3000);
    retry=Date.now()+backoff+Math.random()*1000;
  }finally{flushing=false;if(queued.size&&Date.now()>=retry&&enabled)setTimeout(drain,350)}
}
function flush(last=false){
  if(!enabled||!events.length){void drain();return}
  const t=clock();
  const training=trainingTotal+(trainingFrom===null?0:t-trainingFrom);
  if(training>uploadedTraining){
    events.push([t,'choice','trainingMs',training,null]);
    uploadedTraining=training;
  }
  const n=seq++;
  const r={id:session+'.'+n,owner:profile,at:Date.now(),scope:key,
    data:{v:2,nick,build:cfg.build,sid:session,n,started,events}};
  queued.set(r.id,r);
  events=[];estimate=0;
  void store('put',r);
  trim();updateBadge();
  if(last&&remote&&Date.now()>=retry)void post(r,true).catch(()=>{setTimeout(drain,500)});
  else void drain();
}
function scheduleFlush(urgent=false){
  if(pendingFlush&&!urgent)return;
  clearTimeout(pendingFlush);
  pendingFlush=setTimeout(()=>{pendingFlush=null;lastFlush=performance.now();flush()},urgent?60:Math.max(300,2100-performance.now()+lastFlush));
}
function add(row){
  const size=JSON.stringify(row).length;
  if(size>15000)return;
  if(events.length>=350||estimate+size>14500)flush();
  events.push(row);estimate+=size+1;
}
function closeGame(){
  clearTimeout(pendingFlush);pendingFlush=null;
  flush();session=null;hidden=away=0;
}
function emit(type,...data){
  if(!enabled||!session||hidden&&!backgroundState.has(type))return;
  try{
    const t=clock();
    if(type==='screen'){
      const training=data[0]==='progress'||data[0]==='learn';
      if(training&&trainingFrom===null)trainingFrom=t;
      if(!training&&trainingFrom!==null){trainingTotal+=t-trainingFrom;trainingFrom=null}
    }
    add([t,type,...data]);
    if(['game','leave','lesson','closeLesson','screen','undo','redo','move','result','outcome','practice','film','choice','click','feedback'].includes(type))scheduleFlush(type==='result'||type==='outcome');
  }catch{}
}
function activeTime(){return (hidden||performance.now())-away}
function startGame(fen,side,local,level,time,restored,id,prior,clocks,at=Date.now()){
  if(session)closeGame();
  session=rand();seq=0;origin=performance.now();started=at;hidden=away=0;turn=lastFlush=origin;
  trainingFrom=null;trainingTotal=uploadedTraining=0;
  add([0,'open',device,os,browser,innerWidth,innerHeight,Math.round(devicePixelRatio*100),navigator.maxTouchPoints>0?1:0]);
  add([0,'game',fen,side,+local,level||0,time||0,+restored,id,prior,clocks]);
}
let linkedAccount,linking;
window.demoLog={
  emit,
  linkProfile(user,accessToken){
    if (!enabled || !remote || !profile || linkedAccount===user+':'+profile) return;
    if (linking) return linking;
    const ticket=profile;
    linking=fetch(remote+'/rest/v1/rpc/pom_profile_visit',{
      method:'POST',headers:{apikey:cfg.key,Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},
      body:JSON.stringify({p_ticket:ticket}),signal:AbortSignal.timeout(6000)
    }).then(response=>{if(response.ok)linkedAccount=user+':'+ticket}).catch(()=>{}).finally(()=>{linking=null});
    return linking;
  },
  get activeMs(){return enabled&&session?clock():null},
  get openFirstTraining(){return firstTraining},
  firstTrainingOpened(){firstTraining=false;write('first-training',null)},
  get nick(){return nick},
  feedback(){return {p_nick:nick,p_sid:enabled?session:null,p_ticket:enabled?profile:null}},
  army(snapshot){armyState=snapshot;if(enabled)emit('army',...snapshot())},
  film(action,kind,time,chapter,muted){
    if(!enabled||hidden)return;
    const t=clock();
    if(action==='sync' && t-lastFilmTime<4000)return;
    if(movieStart!==null && action!=='seek'){
      emit('filmTime',Math.max(0,t-movieStart));
      movieStart=action==='pause'?null:t;
    }else if(action==='play'||action==='sync')movieStart=t;
    lastFilmTime=t;
    const row=events.at(-1);
    if(action==='seek' && row?.[1]==='film' && row[2]==='seek' && t-row[0]<65)estimate-=JSON.stringify(events.pop()).length+1;
    emit('film',action,kind,Math.round(time*1000),chapter,+!!muted);
  },
  start(fen,side,local,level,time,restored,id,prior,clocks){
    if(!enabled)return;
    turn=activeTime();
    emit('game',fen,side,+local,level||0,time||0,+restored,id,prior,clocks);
    flush();
  },
  move(code,san,side,bot,drag,clocks,decided){
    if(!enabled||!session)return;
    const now=(hidden||decided)-away;
    emit('move',code,san,side,+bot,+drag,Math.max(0,Math.round(now-turn)),clocks);
    turn=now;
  },
  travel(reverse,count,clocks){turn=activeTime();emit(reverse?'undo':'redo',count,clocks)}
};
function startVisit(){
  session=rand();seq=0;origin=performance.now();started=Date.now();away=lastFilmTime=0;
  hidden=document.hidden?origin:0;movieStart=null;turn=lastFlush=origin;
  trainingFrom=null;trainingTotal=uploadedTraining=0;
  add([0,'open',device,os,browser,innerWidth,innerHeight,Math.round(devicePixelRatio*100),navigator.maxTouchPoints>0?1:0]);
  add([0,'screen','intro']);
  if(armyState)emit('army',...armyState());
  try{
    emit('sound',1);
    emit('coords',+(localStorage.getItem('pomorok.phone.coordinates')!=='false'));
  }catch{}
  flush();
}
function begin(){
  if(enabled)return;
  profile=read('profile')||rand()+rand();
  write('profile',profile);write('consent','yes');
  enabled=true;startVisit();updateBadge();void recover();
}
function disable(){
  const owner=profile;
  enabled=false;write('consent','no');write('profile',null);events=[];estimate=0;session=null;
  clearTimeout(pendingFlush);pendingFlush=null;uploadId=null;retry=backoff=0;failed=false;
  for(const row of queued.values())drop(row);
  void store('getAll').then(rows=>{for(const row of rows||[])if(row.scope===key&&row.owner===owner)drop(row)});
  updateBadge();
}
field.oninput=()=>{field.setCustomValidity('');updateBadge()};
share.onchange=updateBadge;
panel.oncancel=e=>{if(!enabled)e.preventDefault()};
form.onsubmit=e=>{
  e.preventDefault();
  if(policy.open||!share.checked)return;
  const value=field.value.trim();
  if(!validNick(value)){field.setCustomValidity('От 1 до 24 символов. Используй русские или латинские буквы, цифры, пробел, точку, дефис или подчёркивание.');field.reportValidity();return}
  const entering=!enabled;
  const look=!nick?lookPicker?.draft:undefined;
  if (!nick) {
    firstTraining=true;
    write('first-training','pending');
  }
  const rename=enabled&&nick!==value;
  if(rename&&share.checked){emit('exit');closeGame()}
  nick=value;write('nickname',nick);
  window.playerProfile?.start(nick,look);
  panel.close();
  if(rename)startVisit();
  else begin();
  updateBadge();
  if(entering)document.getElementById('play').click();
};
sendLast.onclick=async()=>{
  const g=lastGame;
  if(!g||!enabled||!share.checked||uploadId)return;
  sendLast.disabled=true;
  try{
    const line=await gameArchive.line(g.id);
    if(!line||!panel.open||!enabled||!share.checked)throw Error();
    const rules=createRules(),fen=rules.toFEN(line.initial);
    const pair=b=>b?[Math.round(b.w),Math.round(b.b)]:null;
    const initial=g.time?[g.time*60000,g.time*60000]:null;
    let clocks=initial,t=0,side=line.initial.turn;
    const rows=[];
    for(const m of line.moves){
      const next=pair(m.balance),idx=side==='w'?0:1;
      const ms=clocks&&next?Math.max(0,clocks[idx]-next[idx]):null;
      t+=ms??1200;
      rows.push([t,'move',rules.moveToUci(m.move),m.san,side,+(!g.local&&side!==g.human),0,ms,next]);
      clocks=next;side=rules.other(side);
    }
    if(g.result&&g.result!=='*'){
      rows.push([t,'result',g.reason,g.result,pair(line.clocks)]);
      if(!g.local)rows.push([t,'outcome',g.result==='1/2-1/2'?'draw':(g.result==='1-0')===(g.human==='w')?'win':'loss']);
    }
    emit('exit');closeGame();
    startGame(fen,g.human,g.local,g.level,g.time,false,g.id,[],initial,g.at);
    uploadId=session;uploadKey='sent:'+g.id+':'+g.at;
    for(const row of rows)add(row);
    add([t,'exit']);add([t,'archive',g.id,line.moves.length]);
    closeGame();startVisit();updateBadge();
  }catch{message.textContent='Не удалось прочитать партию. Проверь историю игры.'}
  finally{sendLast.disabled=false}
};
download.onclick=async()=>{
  flush();
  const data=[...queued.values()].map(r=>r.data);
  if(!data.length){message.textContent='Нет записей на устройстве';return}
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='pomorok-'+data[0].sid.slice(0,8)+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
};
let lastPoint=-100,lastScroll=-100;
const exclude=e=>panel.open||e.target?.closest?.('#demo-notice,#demo-access,#feedback,textarea,input:not([type=range]),[contenteditable]');
for(const [name,type] of [['pointerdown','down'],['pointerup','up'],['pointermove','p'],['pointercancel','cancel']]){
  document.addEventListener(name,e=>{
    if(!session||!e.isPrimary||exclude(e))return;
    if(type==='p' && performance.now()-lastPoint<(e.buttons?55:105))return;
    lastPoint=performance.now();
    const point=[Math.round(e.clientX),Math.round(e.clientY)];
    if(type==='p') emit(type,...point);
    else emit(type,...point,e.pointerType==='touch'?1:0);
  },{capture:true,passive:true});
}
document.addEventListener('click',e=>{
  if(!enabled||exclude(e))return;
  const b=e.target.closest?.('button,[role=button],a');
  if(!b)return;
  const tag=b.dataset.square||b.dataset.section||b.dataset.guide||b.dataset.piece||b.dataset.mode||b.id||b.classList[0];
  if(tag&&/^[\w-]{1,44}$/.test(tag))emit('click',tag);
},true);
const zones=['.game-setup','.guide-library','.library-figures','.pass-course','.scoresheet','.collection','.archive','.match','.shelf','.course-steps','.replay-moves'];
let trailing;
function trackScroll(el){
  const zone=el===document?-1:zones.findIndex(s=>el.matches?.(s));
  if(zone<0&&el!==document)return;
  lastScroll=performance.now();
  emit('scroll',zone,Math.round(zone<0?scrollX:el.scrollLeft),Math.round(zone<0?scrollY:el.scrollTop));
}
document.addEventListener('scroll',e=>{
  if(!enabled||exclude(e))return;
  clearTimeout(trailing);
  if(performance.now()-lastScroll>95)trackScroll(e.target);
  else trailing=setTimeout(()=>trackScroll(e.target),110);
},{capture:true,passive:true});
let resize;
addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(()=>emit('size',innerWidth,innerHeight),160)});
document.addEventListener('visibilitychange',()=>{
  if(!session){if(enabled&&!document.hidden)void drain();return}
  if(document.hidden){
    if(!hidden)hidden=performance.now();
    add([clock(),'beat']);
    queueMicrotask(()=>flush(true));
  } else {
    if(hidden)away+=performance.now()-hidden;
    hidden=0;
    void drain();
  }
});
addEventListener('pagehide',e=>{emit(e.persisted?'freeze':'exit');flush(true)});
addEventListener('pageshow',e=>{
  if(e.persisted&&!document.hidden&&hidden){away+=performance.now()-hidden;hidden=0}
});
addEventListener('online',()=>{retry=0;void drain()});
addEventListener('storage',e=>{if(e.key===key+'consent'&&e.newValue==='no'&&enabled)disable()});
addEventListener('profile-resetting',()=>{
  disable();
  for(const entry of Object.keys(localStorage))if(entry.startsWith(keyPrefix))localStorage.removeItem(entry);
});
setInterval(()=>{if(session&&!document.hidden){emit('beat');flush()}else if(enabled&&queued.size)void drain()},28000+Math.random()*4000);
setInterval(()=>{if(enabled&&remote&&retry&&Date.now()>=retry)void drain()},5000);
updateBadge();
document.addEventListener('DOMContentLoaded',async()=>{
  if (nick && (read('consent')==='yes' || read('returning')==='yes')) {
    if (read('consent')==='yes') begin();
    await window.playerProfile?.start(nick);
    if(!window.playerProfile?.resetting)document.getElementById('play').click();
  } else notice();
},{once:true});
})();
