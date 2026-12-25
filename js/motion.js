'use strict';

// Independent channels share one frame and put themselves to sleep at rest.
const motion = (() => {
  const wide=matchMedia('(min-width:941px)');
  const phone=matchMedia('(max-width: 940px) and (orientation: portrait)');
  const system=matchMedia('(prefers-reduced-motion: reduce)');
  const desktop=matchMedia('(pointer: fine)');
  const reduced=new EventTarget();
  const enabled=()=>desktop.matches || !system.matches;
  Object.defineProperty(reduced,'matches',{get:()=>!enabled()});
  function syncPreference() {
    const mode=enabled()?'full':'reduced';
    if (document.documentElement.dataset.motion===mode) return;
    document.documentElement.dataset.motion=mode;
    reduced.dispatchEvent(new Event('change'));
  }
  system.addEventListener('change',syncPreference);
  desktop.addEventListener('change',syncPreference);
  syncPreference();
  const moving = new Set();
  let frame = 0, last = 0;
  function tick(now) {
    let dt = Math.max(0, Math.min(48, now - last)) / 1000;
    last = now;
    while (dt > 0) {
      const step = Math.min(dt, 1 / 120);
      for (const s of moving) {
        s.v += (s.k * (s.goal - s.x) - s.drag * s.v) * step;
        s.x += s.v * step;
      }
      dt -= step;
    }
    for (const s of moving) {
      if (Math.abs(s.goal - s.x) < .001 && Math.abs(s.v) < .018) {
        s.x = s.goal;
        s.v = 0;
        moving.delete(s);
      }
      s.draw(s.x, s.v);
    }
    frame = moving.size ? requestAnimationFrame(tick) : 0;
  }
  function spring(draw, k = 360, drag = 28, instant = () => reduced.matches) {
    const s = {draw, k, drag, x:0, v:0, goal:0};
    function snap(value) {
      moving.delete(s);
      s.x = s.goal = value;
      s.v = 0;
      draw(value, 0);
    }
    function aim(goal, impulse = 0) {
      if (instant()) return snap(goal);
      if (phone.matches && !impulse && s.goal===goal && !moving.has(s)) return;
      s.goal = goal;
      s.v += impulse;
      moving.add(s);
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    return {aim, snap, get goal() { return s.goal; }};
  }
  function hover(button, change) {
    let over = false;
    button.addEventListener('pointerenter', e => {
      if (e.pointerType === 'touch') return;
      over = true;
      change(true);
    });
    button.addEventListener('pointerleave', () => {
      over = false;
      if (!button.matches(':focus-visible')) change(false);
    });
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible') && !over) change(true);
    });
    button.addEventListener('blur', () => { if (!over) change(false); });
  }
  // Follow one finger without measuring layout or repainting the background on every move.
  function sheetSwipe(sheet, dismiss) {
    let drag, frame, settling;
    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      drag = null;
      settling?.cancel();
      settling = null;
      sheet.style.translate = '';
    }
    function finish(cancelled, time) {
      if (!drag) return;
      const {distance, height, speed, last} = drag;
      cancelAnimationFrame(frame);
      frame = 0;
      drag = null;
      if (!distance) {
        sheet.style.translate = '';
        return;
      }
      const close = !cancelled && (distance >= Math.min(height * .28, 110) ||
        (distance > 38 && time-last < 100 && speed > .55));
      const end = close ? height+12 : 0;
      if (reduced.matches) {
        if (close) dismiss();
        return reset();
      }
      const animation = sheet.animate([
        {translate:'0 '+distance+'px'}, {translate:'0 '+end+'px'}
      ], {duration:close ? 165 : 210,easing:'cubic-bezier(.2,.75,.28,1)',fill:'forwards'});
      settling = animation;
      animation.onfinish = () => {
        if (settling !== animation) return;
        if (close) dismiss();
        reset();
      };
    }
    sheet.addEventListener('touchstart',e=>{
      if (!phone.matches || e.target===sheet && sheet.tagName==='DIALOG') return;
      if (e.touches.length!==1) return finish(true,e.timeStamp);
      if (settling || sheet.scrollTop>0 || e.target.closest('textarea,input[type=text]')) return;
      const {clientX:x,clientY:y} = e.touches[0];
      drag = {x,y,distance:0,speed:0,last:e.timeStamp,height:sheet.offsetHeight};
    },{passive:true});
    sheet.addEventListener('touchmove',e=>{
      if (!drag) return;
      if (!e.cancelable || e.touches.length!==1) return finish(true,e.timeStamp);
      const finger = e.touches[0];
      const dy = finger.clientY-drag.y;
      const dx = Math.abs(finger.clientX-drag.x);
      if (!drag.started) {
        if (Math.max(dx,Math.abs(dy))<7) return;
        if (dy<=dx) { drag=null; return; }
        drag.started=true;
      }
      e.preventDefault();
      const next = Math.max(0,dy);
      drag.speed = (next-drag.distance)/Math.max(1,e.timeStamp-drag.last);
      drag.last = e.timeStamp;
      drag.distance = next;
      if (!frame) frame=requestAnimationFrame(()=>{
        frame=0;
        sheet.style.translate='0 '+drag.distance+'px';
      });
    },{passive:false});
    sheet.addEventListener('touchend',e=>{
      if (drag?.started && e.cancelable) e.preventDefault();
      finish(false,e.timeStamp);
    },{passive:false});
    sheet.addEventListener('touchcancel',e=>finish(true,e.timeStamp));
    phone.addEventListener('change',reset);
    sheet.addEventListener('close',reset);
  }
  // Both the lesson canvas and the board sample the same jump in square units.
  function sawPose(time,dx,dy) {
    const t=Math.max(0,Math.min(1,time));
    const progress=t*t*(3-2*t);
    const arc=4*progress*(1-progress);
    // Keep vertical jumps monotonic, including the approach to the far rank.
    const height=!dx ? .13 : dy ? .25 : .34;
    return {progress,lift:height*arc,scale:1+.075*arc,turn:Math.sign(dx||dy)*progress};
  }
  return {spring,hover,phone,wide,sheetSwipe,reduced,sawPose};
})();
