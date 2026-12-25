(() => {
'use strict';
const { layout, ready, render, ease, clamp, mix } = introStage;

const $ = s => document.querySelector(s);
const stage=$('main'), play=$('#play'), sound=$('.audio');
const {spring,hover}=motion;
const signature=$('.signature'), stops=[...document.querySelectorAll('.progress i')];
const arrows=[...document.querySelectorAll('.presentation nav button')];
const presentation=$('.presentation'), curtain=$('.curtain');
const scene=$('.set'), lobbyLight=$('.lobby-light'), distance=$('.distance');
const lobby=$('.lobby');
const gameSound=createGameSound(()=>sound.getAttribute('aria-pressed')==='true' && audio);
let setup;
function prepareLobby(){
  if(setup)return;
  const sidebar=createSidebar(lobby);
  setup=createSetup(lobby,gameSound,sidebar);
  setupDock(lobby,sidebar);
}
let inMenu=false, crossing=null;
const titles=[...$('.titles').children];

// Keep gestures on the board. Preserve single-finger scrolling and text editing.
const cancelGesture=event=>event.preventDefault();
for (const name of ['gesturestart','gesturechange']) addEventListener(name,cancelGesture,{passive:false});
addEventListener('wheel',event=>{
  if (event.ctrlKey || event.metaKey) event.preventDefault();
},{passive:false});
addEventListener('keydown',event=>{
  if ((event.ctrlKey || event.metaKey) && !event.altKey &&
      ['Equal','Minus','NumpadAdd','NumpadSubtract'].includes(event.code)) event.preventDefault();
});
document.addEventListener('dragstart',event=>{
  if (event.target.closest('img,svg')) event.preventDefault();
});
document.addEventListener('contextmenu',event=>{
  if (!event.target.closest('textarea,input,[contenteditable]')) event.preventDefault();
});

// Keep a moving mouse click on the button where the press started.
// Pointer capture preserves native click, including its automatic release
// on pointerup/cancel. A deliberate drag away can still cancel the press.
stage.addEventListener('pointerdown', down => {
  if (down.pointerType !== 'mouse' || down.button !== 0 || crossing) return;
  const button = down.target.closest('button');
  if (!button || button.closest('.squares') || button.disabled || button.getAttribute('aria-disabled') === 'true') return;

  const {pointerId, timeStamp} = down;
  const bounds = button.getBoundingClientRect();
  button.setPointerCapture(pointerId);
  function checkDrag(move) {
    if (move.pointerId !== pointerId || !button.hasPointerCapture(pointerId)) return;
    const margin = move.timeStamp - timeStamp < 180 ? 42 : 12;
    const {clientX:x, clientY:y} = move;
    if (x < bounds.left - margin || x > bounds.right + margin ||
        y < bounds.top - margin || y > bounds.bottom + margin) {
      button.releasePointerCapture(pointerId);
    }
  }
  button.addEventListener('pointermove', checkDrag);
  button.addEventListener('lostpointercapture', () => {
    button.removeEventListener('pointermove', checkDrag);
  }, {once:true});
});

function letters(el,tag='span') {
  const chars=Array.from(el.textContent,c=>{
    const letter=document.createElement(tag);
    letter.className=c===' '?'letter gap':'letter';
    letter.textContent=c;
    return letter;
  });
  el.replaceChildren(...chars);
  return chars;
}
for(const arrow of document.querySelectorAll('.arrow')) arrow.append(arrow.firstElementChild.cloneNode(true));
letters($('.label'),'i').forEach((l,i)=>l.style.setProperty('--lag',i*22+'ms'));
for(const title of titles.slice(1)) {
  title.setAttribute('aria-label',Array.from(title.children,el=>el.textContent).join(' '));
}
const lines=titles.map((title,i)=>[...title.querySelectorAll('h1>span, h2>span, p')].flatMap((el,row)=>{
  const chars=letters(el);
  return chars.map((letter,k)=>{
    const dist=k/Math.max(1,chars.length-1);
    return {letter,lag:(i>1?Math.abs(dist-.5)*.54:dist*.27)+row*.084};
  });
}));
const ranges=[
  [-1,-.2,.05,.36],
  [.55,.93,1.19,1.45],
  [1.58,1.97,2.13,2.52],
  [2.57,2.97,3.04,3.236],
  [3.64,3.98,5,6]
];
let current=-1;
function typography(p,intro) {
  stops.forEach((dot,i)=>{
    const near=ease(1,0,Math.abs(p-i));
    dot.style.opacity=.28+near*.72;
    dot.style.transform='rotate('+(45+near*90)+'deg) scale('+(1+.48*near)+')';
  });
  const twinkle=ease(.36,.8,intro)*(1-ease(.025,.24,p));
  signature.style.opacity=twinkle;
  signature.style.transform='rotate('+(twinkle-1)*80+'deg) scale('+twinkle+')';
  titles.forEach((title,i)=>{
    const [a,b,c,d]=ranges[i];
    const visible=p>=a && p<=d;
    if(lines[i].visible!==visible) {
      lines[i].visible=visible;
      title.setAttribute('aria-hidden',!visible);
      title.style.opacity=visible?1:0;
    }
    if(!visible)return;
    const progress=i===0?intro:clamp((p-a)/(b-a));
    const exit=clamp((p-c)/(d-c));
    for(const item of lines[i]){
      const {lag,letter}=item;
      const enter=1-(1-clamp((progress-lag)/.55))**3;
      const leave=ease(lag*.72,.69+lag*.72,exit);
      const s=1-enter-leave;
      if(item.pose===s)continue;
      item.pose=s;
      letter.style.opacity=clamp((enter-leave)*1.38);
      letter.style.transform=s===0?'none':`translate3d(${s*8}%,${s*100}%,0) rotate(${s*9}deg) scaleY(${1-.51*Math.abs(s)})`;
    }
  });
  stage.classList.toggle('night',(p>.36 && p<1.35)||(p>2.43 && p<3.29));
  const index=Math.round(p);
  if(index===current) return;
  current=index;
  updateArrows();
}
function updateArrows() {
  const at=travel?.to??current;
  arrows[0].setAttribute('aria-disabled',at<=0);
  arrows[1].setAttribute('aria-disabled',at>=4);
}

// Start Web Audio during the user's launch gesture. Menus never play tones.
let audio;
try {sound.setAttribute('aria-pressed',String(localStorage.getItem('pomorok.sound')!=='off'))} catch {}
function enableAudio() {
  if (sound.getAttribute('aria-pressed')!=='true' || !window.AudioContext) return;
  if (!audio) {
    audio=new AudioContext({latencyHint:'interactive'});
    gameSound('prepare');
  }
  if (audio.state!=='running') audio.resume().catch(()=>{});
}
// Mobile browsers may interrupt the audio context after a call or app switch.
function restoreSound() {
  if (!document.hidden && audio && audio.state!=='running') enableAudio();
}
document.addEventListener('visibilitychange',restoreSound);
lobby.addEventListener('pointerup',restoreSound,true);
lobby.addEventListener('click',event=>{
  if (event.target.closest('.launch,[data-friend=create],.room-join button,.album-progress,[data-section=progress],[data-section=learn],.archive,.replay')) enableAudio();
},true);
const bars=[...sound.children];
const wave=spring((amplitude,velocity)=>{
  bars.forEach((bar,i)=>{
    const stretch=amplitude*Math.cos(i*1.26)+velocity*.05*Math.sin(i*1.26);
    bar.style.scale='1 '+Math.max(.32,1+stretch*.88);
  });
},480,9);
hover(sound,on=>{if(on)wave.aim(0,16)});
sound.addEventListener('click',()=>{
  const on=sound.getAttribute('aria-pressed')!=='true';
  sound.setAttribute('aria-pressed',on);
  try {localStorage.setItem('pomorok.sound',on?'on':'off')} catch {}
  window.demoLog?.emit('sound',+on);
  if(on){enableAudio();wave.aim(0,22)}
  else {gameSound('silence');audio?.suspend();wave.aim(0,-12)}
});

let step,position=0,target=0,travel,settle,holding=false;
let lastScroll=0,direction=1;
let start,last=performance.now(),frame=0,clock=0,opening=0;
let impacts=[], attention=0, x=0,y=0,tx=0,ty=0;
// A second press can pull the same entrance back while it is unfolding.
let retreat=0, release;
const replay=spring(v=>{retreat=v;request()},118,21);
const lift=spring(v=>{attention=v;request()},210,23);
for(const button of [play,$('.presentation .mark')]){
  hover(button,on=>lift.aim(on?1:0));
}
const pressure=spring(v=>{
  play.style.transform='translateY('+v*4+'px) scale('+(1-.048*v)+')';
},700,32);
play.addEventListener('pointerdown',()=>pressure.aim(1));
for(const type of ['pointerup','pointercancel','blur']){
  addEventListener(type,()=>{if(pressure.goal)pressure.aim(0)});
}
const scrollPosition=()=>clamp(scrollY/(4*step))*4;
function resize() {
  if(inMenu) return;
  // Preserve actual scroll input when Chrome hides its address bar in
  // the middle of a swipe, even before the next animation frame.
  const saved=step ? (travel || crossing ? target : scrollPosition()) : null;
  step=Math.round(Math.max(480,innerHeight*1.13));
  distance.style.height=innerHeight+4*step+'px';
  if(saved!==null) scrollTo(0,saved*step);
  lastScroll=scrollY;
  target=scrollPosition();
  if(saved===null)position=target;
  layout();
  request();
}
function request(){
  if(!frame) frame=requestAnimationFrame(tick);
}
function tick(now) {
  frame=0;
  start??=now;
  const elapsed=Math.max(1,now-last);
  const dt=Math.min(50,elapsed);
  last=now;

  const follow=1-Math.exp(-dt/108);
  clock+=dt/1000;
  // Keep the timeline continuous. Limit secondary motion at the rendering step.
  x=mix(x,tx,follow);
  y=mix(y,ty,follow);
  if(crossing) transition(now);
  if(inMenu) {
    if(crossing) request();
    return;
  }
  if(!crossing && !travel) target=scrollPosition();
  if(travel){
    const t=clamp((now-travel.start)/travel.duration);
    const tangent=travel.speed*travel.duration;
    target=4*clamp((mix(travel.from,travel.to,ease(0,1,t))+t*(1-t)**2*tangent)/4);
    travel.velocity=(6*t*(1-t)*(travel.to-travel.from)+(1-t)*(1-3*t)*tangent)/travel.duration;
    scrollTo(0,target*step);
    if(t>=1)travel=null;
  }
  const previous=position;
  // The camera follows real elapsed time, even after a throttled frame.
  const followMs=travel?46:76;
  position=motion.reduced.matches?target:mix(position,target,1-Math.exp(-Math.min(140,elapsed)/followMs));
  if(Math.abs(position-target)<.00015) position=target;
  const pose=motion.reduced.matches?1:clamp((now-start)/1030)*(1-retreat);
  if(current<0 || previous!==position || opening!==pose)typography(position,pose);
  opening=pose;
  if(impacts.length) impacts=impacts.filter(hit=>clock-hit.at<1.35);
  render(position,clock,x,y,ease(0,1,opening),1,impacts,attention);
  if(crossing || travel || opening<1 || impacts.length || target!==position ||
    Math.abs(x-tx)+Math.abs(y-ty)>.0006)request();
}
// Zoom through the current composition. Both sides are switched under the
// opaque centre of the travelling shadow, including when a scroll is in flight.
const shadeBrush=curtain.getContext('2d');
const shadeFill=shadeBrush.createRadialGradient(192,192,0,192,192,192);
for(const [at,ink] of [[.09,'#0a1627'],[.34,'#13273f'],[.51,'#213b5af2'],[.72,'#2947669e'],[1,'#29476600']]){
  shadeFill.addColorStop(at,ink);
}
shadeBrush.fillStyle=shadeFill;
shadeBrush.fillRect(0,0,384,384);
const veil=document.createElement('canvas');
veil.className='veil';
veil.hidden=true;
veil.width=245;
veil.height=472;
curtain.before(veil);
const silhouette=introStage.sprite('king');
silhouette.decode().then(()=>{
  const ctx=veil.getContext('2d');
  ctx.filter='blur(4px)';
  ctx.drawImage(silhouette,12,18,221,436);
  ctx.filter='none';
  ctx.globalCompositeOperation='source-in';
  const gradient=ctx.createLinearGradient(0,0,230,450);
  gradient.addColorStop(0,'#41618a');
  gradient.addColorStop(.45,'#0a1728');
  gradient.addColorStop(1,'#182e48');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,245,472);
});
// Run the travelling shadow on the compositor. The middle of
// the sweep covers the layout of the incoming page on the main thread.
function sweepLayers(toMenu,duration) {
  const span=Math.max(innerWidth,innerHeight);
  const shade=[],king=[];
  for(let i=0;i<=75;i++) {
    const t=i/100;
    const side=(toMenu?1:-1)*(1-t*2);
    const fade=ease(.255,.46,t)*(1-ease(.46,.74,t));
    const sweep=ease(.07,.46,t)*(1-ease(.46,.81,t));
    shade.push({opacity:fade,transform:`translate(-50%,-50%) translateX(${side*18}vw) scale(${span/384*(.1+fade*4)})`});
    king.push({opacity:ease(.08,.33,t)*(1-ease(.5,.75,t)),
      transform:`translate(-50%,-50%) translateX(${side*29}vw) rotate(${side*33}deg) scale(${span/472*(.48+sweep**3*5.6)})`});
  }
  const timing={duration:duration*.75,fill:'both'};
  return [curtain.animate(shade,timing),veil.animate(king,timing)];
}
function cross(toMenu) {
  if(crossing || inMenu===toMenu) return;
  if(toMenu) prepareLobby();
  stopTravel();
  holding=false;
  lift.aim(0);
  clearTimeout(release);
  replay.aim(0);
  impacts=[];
  target=position;
  crossing={toMenu,duration:motion.reduced.matches?1:560,
    keyboard:document.activeElement?.matches(':focus-visible')};
  curtain.hidden=veil.hidden=false;
  const from=inMenu?lobby:presentation;
  from.inert=true;
  document.documentElement.classList.add('locked');
  const focus=position<1.55?68:50;
  scene.style.transformOrigin=(innerWidth<=innerHeight?50:focus)+'% 55%';
  crossing.layers=sweepLayers(toMenu,crossing.duration);
  const ui=inMenu?[$('.sidebar'),$('.game-setup')].filter(el=>!el.inert):[$('.titles'),play,$('.presentation nav'),$('.mark')];
  crossing.exits=ui.map((el,i)=>
    el.animate([{},{
      opacity:0,translate:i===0?'0 -7%':'0 24px'
    }],{duration:crossing.duration*.235,delay:i*crossing.duration*.037,
       fill:'forwards',easing:'cubic-bezier(.58,.05,.74,.52)'})
  );
  request();
}
function transition(now) {
  const {toMenu,duration,keyboard}=crossing;
  const t=crossing.layers[0].currentTime/duration;
  // Scaling the whole stage with a keyframe animation can rasterize all
  // its descendants at the largest zoom. Keep their native backing size.
  if(t<.46) {
    const z=ease(0,.47,t)**2;
    (toMenu?scene:lobbyLight).style.transform=`scale(${1+z*1.58}) rotate(${z*5}deg)`;
    return;
  }
  if(inMenu!==toMenu) {
    const from=inMenu?lobby:presentation;
    from.hidden=true;
    (toMenu?scene:lobbyLight).style.transform='';
    crossing.exits.forEach(animation=>animation.cancel());
    stage.classList.toggle('in-menu',toMenu);
    stage.classList.remove('night');
    inMenu=toMenu;
    window.demoLog?.emit('screen',inMenu?'lobby':'intro');
    if(toMenu) {
      lobby.hidden=false;
      setup.enter();
    } else {
      document.documentElement.classList.remove('locked');
      presentation.hidden=false;
      position=target=0;
      start=now; opening=0;
      resize();
    }
  }
  if(t>=.75 || crossing.layers[0].playState==='finished') {
    (inMenu?lobby:presentation).inert=false;
    crossing.layers.forEach(animation=>animation.cancel());
    crossing=null;
    curtain.hidden=veil.hidden=true;
    if(inMenu) setup.idle();
    if(keyboard) {
      if(inMenu) setup.focus();
      else play.focus({preventScroll:true});
    }
  }
}
if(window.replayView)window.replayView.lobby=on=>{
  if(inMenu===on)return;
  if(on)prepareLobby();
  inMenu=on;
  stage.classList.toggle('in-menu',on);
  document.documentElement.classList.toggle('locked',on);
  presentation.hidden=presentation.inert=on;
  lobby.hidden=lobby.inert=!on;
  if(on){setup.enter()}else{resize();request()}
};
play.onclick=()=>cross(true);
$('.brand').onclick=()=>cross(false);
function stopTravel() {
  travel=null;
  clearTimeout(settle);
  updateArrows();
}
function go(i) {
  if(crossing||inMenu)return;
  const speed=travel?.velocity||0;
  const to=Math.min(4,Math.max(0,i));
  if(travel?.to===to)return;
  stopTravel();
  const from=scrollPosition();
  if(from===to && !speed)return;
  const distance=Math.abs(from-to);
  const promotion=Math.max(0,Math.min(4,Math.max(from,to))-Math.max(3.37,Math.min(from,to)));
  travel={from,to,speed,start:performance.now(),duration:motion.reduced.matches?1:275+distance*500+promotion*700};
  updateArrows();
  request();
}
// Finish a gesture in its direction, letting a short reversal immediately
// interrupt the glide. The document remains natively scrollable on touch.
function onScroll() {
  if(crossing||inMenu)return;
  request();
  const delta=scrollY-lastScroll;
  lastScroll=scrollY;
  if(travel || delta===0)return;
  direction=Math.sign(delta);
  if(!holding)schedule();
}
function schedule() {
  if(crossing||inMenu)return;
  clearTimeout(settle);
  settle=setTimeout(()=>{
    if(travel || holding || draggingIntro())return;
    const at=scrollPosition(), threshold=Math.min(.12,68/step);
    if(Math.abs(at-Math.round(at))<.002)return;
    go(direction>0?Math.ceil(at-threshold):Math.floor(at+threshold));
  },210);
}
const draggingIntro=setupMouseScroll(stage,stopTravel,schedule);
addEventListener('scroll',onScroll,{passive:true});
addEventListener('wheel',stopTravel,{passive:true});
addEventListener('touchstart',event=>{
  if(inMenu || crossing || event.target.closest('button'))return;
  holding=true;
  stopTravel();
},{passive:true});
for(const type of ['touchend','touchcancel']) addEventListener(type,event=>{
  if(!holding || event.touches.length)return;
  holding=false;
  schedule();
},{passive:true});
arrows.forEach((btn,i)=>btn.onclick=()=>{
  if(btn.getAttribute('aria-disabled')==='true')return;
  go((travel?.to??current)+(i?1:-1));
});
$('.mark').onclick=()=>{
  if(position<.005){
    replay.aim(.74);
    clearTimeout(release);
    release=setTimeout(()=>replay.aim(0),260);
    ripple(innerWidth*(innerWidth<=innerHeight?.5:.69),innerHeight*.52);
  }
  go(0);
};
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(crossing)return;
  if(inMenu){
    if(e.key==='Escape' && !document.querySelector('.preferences[open]') && !setup.escape(e)) cross(false);
    return;
  }
  const i=travel?.to??current;
  const keys={ArrowUp:i-1,ArrowDown:i+1,ArrowLeft:i-1,ArrowRight:i+1,PageDown:i+1,PageUp:i-1,Home:0,End:4};
  if(e.key===' ' && e.target===document.body)keys[' ']=i+(e.shiftKey?-1:1);
  if(e.key in keys){e.preventDefault();go(keys[e.key])}
});
addEventListener('pointermove',e=>{
  if(motion.reduced.matches || inMenu || e.pointerType!=='mouse')return;
  tx=e.clientX/innerWidth*2-1;
  ty=e.clientY/innerHeight*2-1;
  request();
});
stage.addEventListener('pointerdown',e=>{
  if(crossing || e.button!==0 || e.target!==stage || e.pointerType==='touch')return;
  ripple(e.clientX,e.clientY);
});
function ripple(x,y){
  if (motion.reduced.matches) return;
  impacts.push({x,y,at:clock});
  request();
  const ring=document.createElement('div');
  ring.className='echo';
  ring.style.left=x+'px';
  ring.style.top=y+'px';
  stage.append(ring);
  ring.animate([
    {transform:'translate(-50%,-50%) scale(.1)',opacity:0},
    {opacity:.6,offset:.08},
    {transform:'translate(-50%,-50%) scale(1)',opacity:0}
  ],{duration:820,easing:'cubic-bezier(.2,.62,.4,1)'}).onfinish=()=>ring.remove();
}
document.addEventListener('pointerleave',()=>{tx=ty=0;request()});
addEventListener('pagehide',()=>{gameSound('silence');audio?.suspend();stopTravel()});
addEventListener('pageshow',()=>{if(sound.getAttribute('aria-pressed')==='true')audio?.resume();request()});
addEventListener('resize',resize);
resize();
ready().then(request,request);
if (location.hash==='#play-motion') cross(true);
// Build the hidden editor after the entrance. A quick Play tap can always
// initialize it synchronously, including on browsers without idle callbacks.
if(window.requestIdleCallback) setTimeout(()=>{
  if(!setup && !document.hidden && !window.playerProfile?.nickname) requestIdleCallback(()=>{
    if(!travel && !holding && !crossing && !document.hidden) prepareLobby();
  });
},1200);

})();
