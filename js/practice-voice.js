'use strict';

// Give each recorded line a stable filename. Editing or moving one exercise
// doesn't change the recordings for the rest of the library.
function practiceClip(text,island=false) {
  let id=2166136261;
  for(const ch of text) id=Math.imul(id^ch.charCodeAt(0),16777619);
  return (island?'assets/sound/island/practice/':'assets/sound/practice/')+(id>>>0).toString(36)+'.mp3';
}

function createPracticeVoice(root) {
  // Reuse one media element so a tap can unlock playback on mobile, including
  // the following reply and result. Works from the local file and LAN server.
  const player=new Audio();
  const completed='Урок пройден!';
  let current='',currentIsland=false,muted=false,busy=false,serial=0,timer;
  function prepare(text,island) {
    player.preload='auto';
    player.src=practiceClip(text.replaceAll('*','').trim(),island);
  }
  function stop() {
    ++serial;
    clearTimeout(timer);
    player.onended=player.onerror=player.onplaying=null;
    player.pause();
    busy=false;
    current='';
    root.classList.remove('reading-task');
  }
  function speak(text,island=false) {
    const line=text.replaceAll('*','').trim();
    if(busy && current===line && currentIsland===island) return;
    stop();
    current=line;
    currentIsland=island;
    if(!line || muted || document.hidden || root.closest('[hidden],[inert]')) return;
    const queue=line.startsWith(completed+' ')?[completed,line.slice(completed.length+1)]:[line];
    function next() {
      const token=++serial;
      clearTimeout(timer);
      if(!queue.length) {stop();return}
      busy=true;
      const finish=()=>{if(serial===token) next()};
      const src=practiceClip(queue.shift(),island);
      if(player.getAttribute('src')!==src) player.src=src;
      else player.currentTime=0;
      player.onended=player.onerror=finish;
      // A blocked or interrupted download must never hold up the lesson.
      timer=setTimeout(()=>{if(serial===token) stop()},3500);
      player.onplaying=()=>{
        if(serial!==token) return;
        root.classList.add('reading-task');
        clearTimeout(timer);
        timer=setTimeout(()=>{if(serial===token) stop()},(player.duration||10)*1000+1000);
      };
      player.play().catch(finish);
    }
    next();
  }
  function mute(value) {
    if(muted===value) return;
    muted=value;
    const line=current;
    stop();
    if(muted) current=line;
    else if(line) speak(line,currentIsland);
  }
  return {prepare,speak,stop,mute,get busy(){return busy}};
}
