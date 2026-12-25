'use strict';

// Mouse and wheel share one glide. Touch scrolling stays native.
function setupMouseScroll(stage, interruptIntro, settleIntro) {
  const page=document.scrollingElement;
  let drag, glide, frame, swiped;
  const limit=(el,y)=>Math.max(0,Math.min(y,el.scrollHeight-el.clientHeight));

  function viewport(target) {
    if (target.closest('input,textarea,select,[contenteditable],.squares,.arena,[inert]')) return;
    for (let el=target;el && el!==stage;el=el.parentElement) {
      if (el.scrollHeight>el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
      if (el.tagName==='DIALOG') return;
    }
    // The margins beside a centred list belong to that list as well.
    const panel=target.closest('.guide-library,.archive');
    if (panel) return [...panel.querySelectorAll('.library-figures,.quick-start,.archive-list')]
      .find(el=>el.clientHeight && el.scrollHeight>el.clientHeight);
    if (!page.classList.contains('locked') && !target.closest('button')) return page;
  }
  function stop() {
    cancelAnimationFrame(frame);
    glide=null;
  }
  function tick(now) {
    const {el,to,tau,last,time}=glide;
    // Navigation and programmatic jumps (e.g. opening a lesson) take priority.
    if (el.closest('[inert],[hidden]') || !el.clientHeight || Math.abs(el.scrollTop-last)>1) return stop();
    const rest=(to-glide.position)*Math.exp(-Math.max(0,now-time)/tau);
    const done=Math.abs(rest)<.6;
    glide.time=now;
    glide.position=done ? to : to-rest;
    el.scrollTop=glide.position;
    glide.last=el.scrollTop;
    if (done) return stop();
    frame=requestAnimationFrame(tick);
  }
  function coast(el,distance,tau) {
    const position=el.scrollTop, to=limit(el,position+distance);
    // Frequent wheel events update the destination without restarting the frame.
    if (el===glide?.el && Math.abs(glide.last-position)<=1) {
      glide.to=to;
      glide.tau=tau;
      return;
    }
    stop();
    if (to===position) return;
    glide={el,position,to,last:position,tau,time:performance.now()};
    frame=requestAnimationFrame(tick);
  }
  stage.addEventListener('wheel',event=>{
    if (drag || event.defaultPrevented || !event.cancelable || event.ctrlKey || event.metaKey ||
        event.shiftKey || !event.deltaY || Math.abs(event.deltaX)>Math.abs(event.deltaY)) return;
    const el=viewport(event.target);
    if (!el) return;
    event.preventDefault();
    const unit=event.deltaMode===1 ? 32 : event.deltaMode===2 ? el.clientHeight : 1;
    const delta=event.deltaY*unit;
    const pending=glide?.el===el ? glide.to-el.scrollTop : 0;
    // Stack consecutive ticks, but change direction immediately on reversal.
    coast(el,delta+(delta*pending>0 ? pending : 0),105);
  },{passive:false});

  addEventListener('pointerdown',event=>{
    stop();
    swiped=null;
    if (event.pointerType!=='mouse' || event.button!==0 || !stage.contains(event.target)) return;
    const el=viewport(event.target);
    if (!el) return;
    drag={el,id:event.pointerId,y:event.clientY,time:event.timeStamp,speed:0,moving:false};
  },true);
  addEventListener('pointermove',event=>{
    if (!drag || drag.id!==event.pointerId) return;
    if (!(event.buttons&1)) return cancel();
    const {el,y,time}=drag;
    const dy=y-event.clientY;
    if (!drag.moving) {
      if (Math.abs(dy)<6) return;
      // Transfer capture from a pressed island or list button only after a drag.
      (el===page ? stage : el).setPointerCapture(event.pointerId);
      if (el===page) interruptIntro();
      drag.position=el.scrollTop;
      drag.moving=true;
      swiped=event.pointerId;
    }
    const dt=Math.max(8,event.timeStamp-time);
    const speed=dy/dt;
    drag.speed=dt>90 || drag.speed*speed<0 ? speed : drag.speed+(speed-drag.speed)*(1-Math.exp(-dt/36));
    drag.time=event.timeStamp;
    drag.y=event.clientY;
    drag.position=limit(el,drag.position+dy);
    el.scrollTop=drag.position;
  },true);
  addEventListener('pointerup',event=>{
    if (!drag || drag.id!==event.pointerId) return;
    const {el,speed,moving,time}=drag;
    drag=null;
    if (!moving) return;
    const velocity=speed*Math.max(0,1-Math.max(0,event.timeStamp-time-40)/110);
    if (Math.abs(velocity)>.06) coast(el,Math.max(-4,Math.min(4,velocity))*210,210);
    if (el===page) settleIntro();
  },true);
  stage.addEventListener('click',event=>{
    if (swiped==null || event.pointerId!==swiped) return;
    swiped=null;
    event.preventDefault();
    event.stopImmediatePropagation();
  },true);
  function cancel() {
    stop();
    drag=null;
  }
  for (const type of ['blur','pagehide','pointercancel','keydown','resize']) addEventListener(type,cancel);
  return ()=>drag?.moving && drag.el===page;
}
