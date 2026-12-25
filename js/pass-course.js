'use strict';

function createPassCourse(root,arena,board,rules,sound,showLibrary,reduced,autoNext,narration) {
  const svg=(body,size=32)=>'<svg viewBox="0 0 '+size+' '+size+'" aria-hidden="true">'+body+'</svg>';
  const star=svg('<path d="M16 2 20.5 10.7 30 12 23 19l1.8 10L16 24.2 7.2 29 9 19 2 12l9.5-1.3Z" fill="#ffbb27" stroke="#753e17" stroke-width="1.9" stroke-linejoin="round"/><path d="m16 6-3 7-7 .7 6 5-1.5 6 5.5-5Z" fill="#ffe976" stroke="none"/><path d="m13.8 12.6 2.2-4.8" stroke="white" stroke-width="2" stroke-linecap="round"/>');
  const trophy=svg('<g stroke="#6f4217" stroke-linejoin="round" stroke-width="1.8"><path d="M9 6H2q0 10 10 10m11-10h7q0 10-10 10" fill="none"/><path d="M14 17h4v6l5 3H9l5-3Z" fill="#ffb530"/><path d="M7 3h18q0 17-9 17T7 3Z" fill="#ffce45"/><path d="M8 25h16v4H8Z" fill="#ce8750"/></g><path d="m16 6 1.7 3 3.4.6-2.5 2.6.7 3.5-3.3-1.6-3.3 1.6.7-3.5-2.5-2.6 3.4-.6Z" fill="white" stroke="none"/>');
  const next=svg('<path d="M4 13h14V6l11 10-11 10v-7H4Z" fill="white"/>');
  const bulb=svg('<path d="M11 23c0-6-5-5-5-12a10 10 0 0 1 20 0c0 7-5 6-5 12Z" fill="#ffcc46"/><path d="M12 23v5h8v-5M15 30h2M16 23v-9l-3-3m3 3 3-3"/><path d="M10 10q.5-3 4-4" stroke="white"/>');
  const replay=svg('<path d="M7 9a11 11 0 1 1-1 13" stroke-width="3"/><path d="M5 3v9h9L5 3Z" fill="#70bfff"/>');
  const panel=root.querySelector('.pass-course'),grid=arena.querySelector('.squares');
  const $=s=>panel.querySelector(s);
  const launch=root.querySelector('.quick-go');
  const picker=$('.course-steps'),caption=$('.course-message p'),action=$('.course-go');
  const previousTask=$('.task-prev'),nextTask=$('.task-next');
  const button=$('.film-play'),slider=$('.film-track input');
  const island=()=>root.classList.contains('island-lesson');
  // These island lessons use the full library film and practice recordings.
  const libraryAudio=()=>['svetogor','knightPawn','saw','dublded','mezhnik'].includes(kind);
  const islandAudio=()=>island() && !libraryAudio();
  // All courses share the player, canvas and board input. Only the script
  // and progress belong to an individual piece.
  const courses={grebzberger:createPassScript(rules),stone:createStoneScript(rules),knightPawn:createKnightPawnScript(rules),saw:createSawScript(rules),amazon:createAmazonScript(rules),svetogor:createSvetogorScript(rules),torpedo:createTorpedoScript(rules),pedestrian:createPedestrianScript(rules),joker:createJokerScript(rules),mezhnik:createMezhnikScript(rules),dublded:createDubldedScript(rules)};
  const jokerIntro=createJokerIntro(rules);
  // Match the library's drill chapters to the shorter island films.
  const islandFilms={
    amazon:{film:createAmazonIntro(rules),examples:[1,2,0,2,3,0,3]},
    torpedo:{film:createTorpedoIntro(rules),examples:[0,1,2,3,1,4,3]}
  };
  const jokerAudio='assets/sound/island/joker-ru.mp3?v=3';
  let kind,chapters,shots,cuts,drills,length,storage,all,mask,bookmark,promotion;
  let shortJoker=false,islandFilm,bookmarks,bookmarkKey;
  function selectCourse(id) {
    kind=id;
    shortJoker=id==='joker';
    islandFilm=island()?islandFilms[id]:null;
    bookmarkKey=islandFilm?id+'Time':shortJoker?'jokerTime':'time';
    drills=courses[id].drills;
    ({chapters,shots,length,cuts}=islandFilm?.film ?? (shortJoker?jokerIntro:courses[id]));
    all=(1<<drills.length)-1;
    storage='pomorok.learn.'+id+'.v'+({grebzberger:3,stone:3,knightPawn:2,saw:4,amazon:1,svetogor:2,torpedo:2,pedestrian:2,joker:1,mezhnik:2,dublded:2})[id];
    let saved={};
    try {
      saved=JSON.parse(localStorage.getItem(storage))||{};
      if(id==='dublded' && saved.mask==null) {
        // Keep solved exercises except the two replaced positions. Restart the shorter film.
        saved.mask=JSON.parse(localStorage.getItem('pomorok.learn.dublded.v1'))?.mask & 0b01101111;
      }
      if(id==='saw' && saved.mask==null) {
        // Exercises 3–5 still ask for the same moves.
        const old=JSON.parse(localStorage.getItem('pomorok.learn.saw.v3'));
        saved.mask=old?.mask & 0b00011100;
      }
      if(id==='knightPawn' && saved.mask==null) {
        // Keep earned stars. Old playback positions no longer match the armour examples.
        saved.mask=JSON.parse(localStorage.getItem('pomorok.learn.knightPawn.v1'))?.mask;
      }
      if(id==='svetogor' && saved.mask==null) {
        // Only the diagonal capture and the free escape are unchanged.
        const old=JSON.parse(localStorage.getItem('pomorok.learn.svetogor.v1'))?.mask;
        saved.mask=(old??0)&9;
      }
      if(id==='amazon' && saved.mask==null) {
        // The old diagonal, jump and retreat examples are now tasks 2, 5 and 3.
        const old=JSON.parse(localStorage.getItem('pomorok.learn.examples.v1'))?.amazon;
        saved.mask=((old&1)<<1) | ((old&2)<<3) | (old&4);
      }
      // Keep completed tasks and skip the removed chapter in older bookmarks.
      if(id==='pedestrian' && saved.mask==null) {
        const old=JSON.parse(localStorage.getItem('pomorok.learn.pedestrian.v1'));
        saved.mask=(old?.mask & 31) | ((old?.mask & 192) >> 1);
        const t=Number(old?.time)||0;
        saved.time=t<=chapters[4].start?t:Math.max(chapters[4].start,t-15.35);
      }
      if(id==='stone' && saved.mask==null) {
        // Keep equivalent skills, but replace the old promotion task and film.
        const old=JSON.parse(localStorage.getItem('pomorok.learn.stone.v2'));
        const mask=old?.mask ?? (JSON.parse(localStorage.getItem('pomorok.learn.stone.v1'))?.mask & ~2);
        saved.mask=mask & ~(1<<6);
      }
      if(id==='mezhnik' && saved.mask==null) {
        const old=JSON.parse(localStorage.getItem('pomorok.learn.mezhnik.v1'));
        // Exercises 4, 5 and 8 changed. The film has a new timeline.
        saved.mask=old?.mask & 0b01100111;
      }
      if(id==='torpedo' && saved.mask==null) {
        const old=JSON.parse(localStorage.getItem('pomorok.learn.torpedo.v1'));
        saved.mask=old?.mask & 0b1011111;
      }
    } catch {}
    mask=saved.mask&all;
    // The exercises are shared. The two recordings have different timelines.
    bookmarks={time:saved.time,[id+'Time']:saved[id+'Time']};
    bookmark=Math.max(0,Math.min(length,Number(saved[bookmarkKey])||0));
  }
  const unsolved=()=>Math.max(0,drills.findIndex((_,i)=>!(mask&(1<<i))));
  const save=()=>{
    if(window.replayView)return;
    bookmarks[bookmarkKey]=bookmark;
    try {localStorage.setItem(storage,JSON.stringify({mask,...bookmarks}));globalThis.playerProfile?.change(storage)} catch {}
  };
  let stage,session,frame,playing=false,movie=false,muted,clip=null;
  let index=0,chapter=-1,shot=null,time=0,anchor=0,fallback=false;
  let task,started,scene,bad,drag,hover,hint=false,hintAt=0,dragId,wasPlaying=false;
  const voice=new Audio();
  voice.preload='none';
  const icon=d=>svg('<path d="'+d+'"/>',24);
  const triangle=svg('<path d="M6 4v16l13-8Z" fill="currentColor"/>',24);
  const film=svg('<g stroke-width="1.9"><rect x="2.5" y="7.5" width="19" height="14" rx="3.5" fill="#55c5ff"/><path fill="#fff" d="M10 11v7l6-3.5Z" stroke-width="1.45"/><g class="clapper"><path fill="#fff" d="M2.5 8V5a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v3Z"/><path d="M6 8l3-5m3 5 3-5m3 5 2-4"/></g></g>',24);
  const hand=svg('<g stroke-width="1.8"><path class="tap-rays" d="M3 8H1.5M5 4 3 2m6 1V1m4 3 2-2"/><path class="tap-hand" fill="#ffce61" d="M7 14V7a2 2 0 0 1 4 0v4q1.4-3.4 3.8-1 2.4-1.1 3.6 1.2 3.7-.2 3 4.1L20 20q-.5 2-3 2h-6q-2 0-3.3-1.6l-5-6.1q-.6-3.8 2.5-2.5Z"/></g>',24);
  const example=svg('<path d="M1 12Q12 -4 23 12Q12 28 1 12Z" fill="white"/><circle cx="12" cy="12" r="4.5" fill="#5cc1ff"/><circle cx="12" cy="12" r="1.5" fill="#163155" stroke="none"/>',24);
  const speaker='<path d="M3 9h4l5-5v16l-5-5H3Z" fill="#5aa9ff"/>';
  const label=(el,name)=>{el.title=name;el.setAttribute('aria-label',name)};
  const control=(el,art,name)=>{
    el.hidden=false;
    el.innerHTML=art+'<span>'+name+'</span>';
    if (!reduced.matches) el.firstElementChild.animate([{scale:.72,rotate:'-12deg'},{scale:1,rotate:'0deg'}],{duration:340,easing:'cubic-bezier(.2,1.48,.4,1)'});
    label(el,name);
  };
  control($('.film-mode'),film,'Смотреть');
  control($('.try-mode'),hand,'Попробовать');
  label($('.film-prev'),'Предыдущая глава');
  label($('.film-next'),'Следующая глава');
  $('.course-redo').innerHTML=replay;
  $('.film-prev').innerHTML=icon('M5 5v14M19 5v14L9 12Z');
  $('.film-next').innerHTML=icon('M19 5v14M5 5v14l10-7Z');
  root.querySelector('.quick-scene').innerHTML='<div><img alt="" src="'+board.image('wO')+'"><img alt="" src="'+board.image('bN')+'">'+star+'</div>';
  const quick=root.querySelector('.quick-steps');
  selectCourse('grebzberger');
  quick.innerHTML='<button>'+film+'Смотреть</button><button></button>';
  const stars=root.querySelector('.quick-stars');
  stars.innerHTML=star.repeat(drills.length);
  function progress() {
    const card=root.querySelector('[data-guide='+kind+']');
    const badge=card.querySelector('.pass-badge');
    card.setAttribute('aria-label',armyCatalog[kind].name+(mask===all?', пройдено':''));
    const count=drills.filter((_,j)=>mask&(1<<j)).length;
    badge.innerHTML=(mask===all?trophy:star)+(mask===all?'Пройдено':count?count+' из '+drills.length:'Урок');
    if(kind!=='grebzberger') return;
    [...stars.children].forEach((el,i)=>el.classList.toggle('won',!!(mask&(1<<i))));
    launch.innerHTML=(mask===all?'Пройти ещё раз':count||bookmark?'Продолжить':'Начать урок')+next;
    quick.lastChild.innerHTML=hand+'Задания · '+count+' из '+drills.length;
  }
  function preparePlayer(id) {
    selectCourse(id);
    panel.dataset.piece=id;
    panel.setAttribute('aria-label','Урок · '+armyCatalog[id].name);
    $('.course-head h2').textContent=armyCatalog[id].name;
    $('.course-count').dataset.subject=armyCatalog[id].name;
    hero.src=pieceArt('w',id);
    const src=shortJoker?jokerAudio:islandAudio()?'assets/sound/island/'+id+'-ru.mp3':
      'assets/sound/'+id+'-ru.mp3?v='+(id==='saw'?9:id==='stone'||id==='dublded'||id==='mezhnik'?7:['torpedo','pedestrian'].includes(id)?6:id==='joker'||id==='svetogor'||id==='knightPawn'?5:4);
    if(voice.getAttribute('src')!==src) voice.src=src;
    delete panel.dataset.mode;
  }
  const speakers=root.querySelectorAll('.lesson-audio');
  const master=document.querySelector('.audio');
  function mute(value) {
    if(!panel.hidden)window.demoLog?.emit('mute',+!!value);
    muted=voice.muted=value;
    narration.mute(value);
    for(const button of speakers) {
      button.innerHTML=svg(speaker+'<path d="'+(muted?'M16 9l6 6m0-6-6 6':'M16 9q3 3 0 6m3-10q6 7 0 14')+'"/>',24);
      label(button,muted?'Включить звук':'Выключить звук');
      button.setAttribute('aria-pressed',String(!muted));
    }
  }
  const syncMute=()=>mute(master?.getAttribute('aria-pressed')==='false');
  syncMute();
  master?.addEventListener('click',syncMute);
  for(const button of speakers) button.onclick=()=>mute(!muted);
  function say(text,tone='') {
    if(island() && !movie && panel.dataset.phase==='playing') tone='good';
    panel.dataset.tone=tone;
    if(!movie && !window.replayView) narration.speak(text,islandAudio());
    const reaction=$('.course-reaction');
    const symbol=tone==='good'?(mask===all?trophy:star):tone==='error'?bulb:'';
    reaction.innerHTML=symbol;
    if (symbol && !reduced.matches) reaction.animate(
      [{scale:0,rotate:'-24deg'},{scale:1.14,rotate:'9deg',offset:.65},{scale:1,rotate:'0deg'}],
      {duration:410,easing:'ease-out'});
    caption.parentElement.scrollTop=0;
    caption.innerHTML=text.replace(/\*([^*]+)\*/g,'<em>$1</em>');
    if(!reduced.matches) {
      for(const a of caption.getAnimations()) a.cancel();
      caption.animate(tone==='error'?[{translate:'0'},{translate:'5px'},{translate:'-4px'},{translate:'0'}]:
        [{opacity:.4,translate:'0 .3em'},{opacity:1,translate:'0 0'}],{duration:215});
    }
  }
  function phase(name) {
    panel.dataset.phase=name;
    window.demoLog?.emit('phase',kind,name,index);
    if (reduced.matches) return;
    for (const a of hero.getAnimations()) if (a.id==='nod') a.cancel();
    if (name==='done' || name==='ready') hero.animate([
      {transform:'scale(1.15,.83)'},
      {transform:'translateY(-21%) rotate(-11deg)',offset:.43},
      {transform:'translateY(3%) scale(1.1,.88)',offset:.75},
      {transform:'none'}
    ],{id:'nod',duration:570,easing:'ease-out'});
  }
  const menu=$('#step-menu'),opener=$('.open-steps');
  let continueMovie=false;
  new MutationObserver(()=>window.demoLog?.emit('stepMenu',+menu.open)).observe(menu,{attributes:true,attributeFilter:['open']});
  function dismiss(resumePlayback=true) {
    if(!menu.open) return;
    menu.close();
    opener.setAttribute('aria-expanded','false');
    if(resumePlayback && continueMovie && !document.hidden) resume();
    continueMovie=false;
  }
  opener.onclick=()=>{
    continueMovie=playing;
    pause();
    opener.setAttribute('aria-expanded','true');
    menu.showModal();
    const current=picker.querySelector('[aria-current=step]');
    current?.focus({preventScroll:true});
    current?.scrollIntoView({block:'nearest'});
  };
  $('.close-steps').onclick=()=>dismiss();
  menu.oncancel=e=>{e.preventDefault();dismiss()};
  menu.onkeydown=e=>e.stopPropagation();
  menu.onclick=e=>{
    if(e.target!==menu) return;
    const r=menu.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) dismiss();
  };
  function markSteps(i) {
    [...picker.children].forEach((b,n)=>{
      const solved=!movie && !!(mask&(1<<n));
      b.classList.toggle('won',solved);
      b.firstElementChild.innerHTML=solved?star:String(n+1);
      b.setAttribute('aria-current',n===i?'step':'false');
      b.setAttribute('aria-label',(n+1)+'. '+(movie?chapters:drills)[n].name+(solved?', пройдено':''));
    });
    opener.classList.toggle('solved',!movie && !!(mask&(1<<i)));
  }
  function reward(to) {
    if (reduced.matches || panel.inert) return;
    const start=grid.querySelector('[data-square="'+rules.sqName(to)+'"]').getBoundingClientRect();
    const end=(opener.firstElementChild.offsetWidth?opener.firstElementChild:$('.course-count')).getBoundingClientRect();
    const dx=end.left+end.width/2-start.left-start.width/2;
    const dy=end.top+end.height/2-start.top-start.height/2;
    const flight=document.createElement('span');
    flight.className='earned-star';
    flight.innerHTML=star;
    flight.style.left=(start.left+start.width/2)+'px';
    flight.style.top=(start.top+start.height/2)+'px';
    panel.append(flight);
    const travel=flight.animate([
      {transform:'translate(0,0) scale(.25) rotate(-35deg)',opacity:0},
      {transform:'translate(0,-28px) scale(1.25) rotate(6deg)',opacity:1,offset:.23},
      {transform:'translate('+dx*.5+'px,'+(dy*.45-52)+'px) scale(1.05) rotate(24deg)',offset:.63},
      {transform:'translate('+dx+'px,'+dy+'px) scale(.64) rotate(0deg)',opacity:1}
    ],{duration:580,easing:'cubic-bezier(.24,.6,.44,1)'});
    travel.onfinish=travel.oncancel=()=>flight.remove();
  }
  function updateArrows() {
    previousTask.disabled=index===0;
    nextTask.disabled=index===drills.length-1;
    $('.film-prev').disabled=chapter===0;
    $('.film-next').disabled=chapter===chapters.length-1;
  }
  function switchStep(direction) {
    if (movie) jump(chapter+direction);
    else stepTask(direction);
    updateArrows();
  }
  function title(i) {
    const list=movie?chapters:drills;
    const previous=picker.querySelector('[aria-current=step]');
    const from=[...picker.children].indexOf(previous);
    markSteps(i);
    if (!reduced.matches && from!==i) {
      const dir=from>i?-1:1;
      for (const el of [$('.course-count'),$('.pass-picker h3')]) {
        for (const a of el.getAnimations()) if (a.id==='chapter') a.cancel();
        el.animate([{opacity:.24,translate:dir*15+'px 0'},{opacity:1,translate:'0 0'}],
          {id:'chapter',duration:285,easing:'cubic-bezier(.16,1,.3,1)'});
      }
    }
    $('.course-count').textContent=(movie?'Глава ':'Задание ')+(i+1)+' из '+list.length;
    $('.pass-picker h3').textContent=list[i].name;
    updateArrows();
  }
  function mode(watch) {
    narration.stop();
    autoNext();
    promotion?.remove();promotion=null;
    pause();
    panel.querySelector('.earned-star')?.remove();
    cancelAnimationFrame(frame);
    wasPlaying=false;
    board.cancel();
    board.suggest(null);
    drag=dragId=hover=bad=null;
    const changed=panel.dataset.mode!==(watch?'film':'try');
    if (changed && !reduced.matches) stage.canvas.animate(
      [{opacity:.28,scale:'.982'},{opacity:1,scale:'1'}],{duration:320,easing:'cubic-bezier(.19,1,.22,1)'});
    grid.inert=movie=watch;
    panel.dataset.mode=watch?'film':'try';
    $('.film-mode').setAttribute('aria-pressed',watch);
    $('.try-mode').setAttribute('aria-pressed',!watch);
    $('.film-controls').hidden=!watch;
    $('.film-skip').hidden=!watch || !island();
    $('.to-battle').hidden=$('.to-film').hidden=watch || !island();
    $('.course-actions').hidden=watch;
    previousTask.hidden=nextTask.hidden=watch;
    $('.course-redo').hidden=!watch;
    label($('.course-redo'),watch?'Смотреть сначала':'Повторить задание');
    action.disabled=false;
    if (changed) {
      $('#step-title').textContent=watch?'Главы урока':'Задания';
      picker.setAttribute('aria-label',watch?'Выбери главу':'Выбери задание');
      picker.replaceChildren(...(watch?chapters:drills).map((item,i)=>{
        const b=document.createElement('button');
        b.type='button';
        b.title=item.name;
        b.style.setProperty('--delay',i*28+'ms');
        const name=document.createElement('span');
        name.textContent=item.name;
        b.append(document.createElement('strong'),name);
        b.onclick=()=>{
          dismiss(false);
          if(movie) jump(i);
          else practice(i);
        };
        return b;
      }));
    }
  }
  function effects(s,before,now) {
    if(muted || s.rewind || !s.move) return;
    const cross=s.move.cross!=null;
    function cue(at,kind) {
      const mark=(s.at??0)+at/(s.speed??1);
      if(before<mark && now>=mark) sound(kind,s.pos.turn);
    }
    if(s.move.wall==='build') cue(.68,'brick');
    else if(s.move.wall==='remove') cue(.44,'pop');
    else if(s.move.wall==='step') {cue(.44,'pop');cue(.59,'move')}
    else if(s.move.eat && s.pos.board[s.move.from]==='wS') cue(.53,'svetogor');
    else if(s.move.eat || s.move.enter) {
      if(cross) cue(.36,'pass');
      cue(cross?1.2:.59,'gulp');
    }
    else cue(cross?.38:.54,cross?'pass':'move');
    if(s.move.captured && !s.move.eat) cue(cross?1.1:.5,'pop');
    if(s.pos.board[s.move.from]==='wJ') cue(.14,'joker');
    if(s.move.launch) {cue(.1,'ignite');cue(.65,'blast')}
    if(s.move.promo) cue(.9,'promo');
    if(s.deflect) cue(.62,'pop');
    if(s.alarm || s.check || s.mate || s.fork || s.threat || s.attack || s.rays) cue(cross?1.56:.83,'check');
  }
  const hero=$('.lesson-hero');
  // Short screens can fit only two subtitle lines. Follow the narration
  // without moving the board, controls or any manually scrolled practice text.
  let lastProgress=-1,secondHalf=false;
  function drawMovie(t,tick=false) {
    const previous=time;
    time=Math.max(0,Math.min(t,length));
    if(clip===null) bookmark=time;
    const s=shots.findLast(x=>x.start<=time).load();
    if(s!==shot) {
      shot=s;
      secondHalf=false;
      say(s.caption);
      if(chapter!==s.chapter) {
        title(chapter=s.chapter);
        window.demoLog?.emit('chapter',chapter);
        slider.min=chapters[chapter].start;
        slider.max=Math.min(chapters[chapter].end,filmEnd());
        lastProgress=-1;
        if (!reduced.matches) track.animate([{scale:'1 .56'},{scale:'1 1.18',offset:.54},{scale:'1 1'}],{duration:370});
      }
    }
    const later=time-s.start>=s.seconds/2;
    if (later!==secondHalf) {
      secondHalf=later;
      const message=caption.parentElement;
      if (message.scrollHeight>message.clientHeight+2) {
        message.scrollTo({top:later?message.scrollHeight:0,behavior:tick && !reduced.matches?'smooth':'instant'});
      }
    }
    if(tick) effects(s,previous-s.start,time-s.start);
    stage.draw(s,time-s.start);
    if (tick && motion.phone.matches && Math.abs(time-lastProgress)<.065) return;
    lastProgress=time;
    slider.value=time;
    const {start}=chapters[chapter],end=Number(slider.max);
    const percent=Math.min(100,Math.max(0,100*(time-start)/(end-start)));
    track.style.setProperty('--filled',percent+'%');
    slider.setAttribute('aria-valuetext',Math.round(percent)+'%');
  }
  const track=$('.film-chapters');
  // The mobile recording ends just after the last word. Use the same cutoff
  // for silent playback and the last chapter's scrubber.
  // The final invitation in each full recording plays when the match opens.
  const mobileDuration={grebzberger:77.84,pedestrian:82.95};
  const filmEnd=()=>island()?(libraryAudio()?shots.at(-1).start:mobileDuration[kind]??length):length;
  const playbackEnd=()=>clip===null?filmEnd():Math.min(chapters[clip].end,filmEnd());
  function transport() {
    control(button,playing?icon('M8 5v14m8-14v14'):triangle,playing?'Пауза':'Смотреть');
  }
  function pause() {
    if(!playing) return;
    window.demoLog?.film('pause',kind,time,chapter,muted);
    playing=false;
    voice.pause();
    cancelAnimationFrame(frame);
    transport();
    save();
  }
  function finishMovie() {
    pause();
    if(clip!==null) return practice(index,true);
    drawMovie(length);
    save();
    if(island()) return practice(index);
    phase('end');
    $('.film-controls').hidden=true;
    $('.course-actions').hidden=false;
    control(action,hand,'Попробовать самому');
  }
  function skipCut(t) {
    return cuts.find(c=>t>=c.start && t<c.end)?.end ?? t;
  }
  function tick(now) {
    if(!playing) return;
    if(!fallback && voice.error) {
      fallback=true;
      anchor=now-time*1000;
    }
    const t=fallback?(now-anchor)/1000:voice.currentTime;
    if(t>=playbackEnd() || (!fallback && voice.ended)) return finishMovie();
    if (skipCut(t)!==t) seek(t);
    else if (t!==time) drawMovie(t,true);
    window.demoLog?.film('sync',kind,time,chapter,muted);
    frame=requestAnimationFrame(tick);
  }
  function resume() {
    if(window.replayView){transport();return}
    if(playing || !movie || panel.hidden) return;
    if(time>=playbackEnd()) return finishMovie();
    window.demoLog?.film('play',kind,time,chapter,muted);
    playing=true;
    anchor=performance.now()-time*1000;
    fallback=!!voice.error;
    if(!fallback) voice.play().catch(err=>{
      if(playing && err.name!=='AbortError') {
        fallback=true;
        anchor=performance.now()-time*1000;
      }
    });
    transport();
    frame=requestAnimationFrame(tick);
  }
  function seek(t) {
    t=skipCut(t);
    if(!voice.error) voice.currentTime=t;
    anchor=performance.now()-t*1000;
    drawMovie(t);
    window.demoLog?.film('seek',kind,time,chapter,muted);
  }
  function watch(t,part=null) {
    // Only a requested exercise example uses the matching detailed chapter.
    if(shortJoker) {
      const film=part===null?jokerIntro:courses.joker;
      if(shots!==film.shots) {
        pause();
        ({chapters,shots,length,cuts}=film);
        voice.src=part===null?jokerAudio:'assets/sound/joker-ru.mp3?v=5';
        delete panel.dataset.mode;
      }
    }
    mode(true);
    scene=null;
    phase('watch');
    clip=part;
    chapter=-1;shot=null;
    control($('.try-mode'),hand,part!==null?'К заданию':'Попробовать');
    if(island()) control($('.film-skip'),next,part!==null?'К заданию':'Играть');
    seek(part===null?t:chapters[part].start);
    resume();
  }
  slider.onpointerdown=()=>{wasPlaying=playing;pause()};
  slider.oninput=()=>seek(Math.min(Number(slider.value),Number(slider.max)-.001));
  function release(){
    if(wasPlaying && movie && !panel.hidden) resume();
    wasPlaying=false;
  }
  slider.onpointerup=slider.onpointercancel=slider.onlostpointercapture=release;
  button.onclick=()=>playing?pause():resume();
  const jump=i=>watch(chapters[i].start,clip===null?null:i);
  $('.film-prev').onclick=()=>switchStep(-1);
  $('.film-next').onclick=()=>switchStep(1);
  for (const tab of panel.querySelectorAll('.pass-modes button')) {
    tab.onkeydown=e=>{
      if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      const other=tab===$('.film-mode')?$('.try-mode'):$('.film-mode');
      other.focus();other.click();
    };
  }
  $('.film-mode').onclick=()=>{
    if(!movie || time===length || clip!==null) watch(bookmark>=length?0:bookmark);
  };
  $('.film-skip').onclick=$('.try-mode').onclick=()=>{if(movie) practice(index,clip!==null)};
  const exampleChapter=part=>islandFilm?.examples[part]??part;
  $('.to-film').onclick=()=>{
    if(hint && panel.dataset.phase==='ready') {
      const part=drills[index].chapter;
      watch(0,exampleChapter(part));
    } else watch(0);
  };
  $('.to-battle').onclick=()=>showLibrary('direct');
  function pawnHint(d,i,legal,dx,dy) {
    const target=d.pos.board[i],piece=d.pos.board[d.move.from];
    const h=specialPawnHints;
    if(legal) return d.tip;
    if(target==='wК') return h.occupied;
    if(target==='bР' && Math.abs(dx)===Math.abs(dy)) return h.armor;
    if(piece!=='wК' && piece!=='wР') return d.tip;
    if(piece==='wК' && rules.rowOf(d.move.from)===0) return d.tip;
    if(dy>0) return h.back;
    if(piece==='wК' && (target || (dx && dy))) return h.stonePeace;
    if(!dx && dy===-1 && target) return h.straight;
    if(Math.abs(dx)===1 && dy===-1 && !target) return h.diagonal;
    if(piece==='wР') return h.start;
    return Math.max(Math.abs(dx),Math.abs(dy))>1?h.stoneStep:d.tip;
  }
  function mistake(i,legal) {
    window.demoLog?.emit('mistake',kind,index,i);
    const d=task,from=d.move.from;
    const dx=i%8-from%8,dy=(i>>3)-(from>>3);
    const path=[];
    const diagonal=Math.abs(dx)===Math.abs(dy);
    if(!dx || !dy || (kind==='amazon' && diagonal)) {
      const step=Math.sign(dx)+8*Math.sign(dy);
      for(let at=from+step;at!==i+step;at+=step) if(d.pos.board[at]) path.push(at);
    }
    const edge=path.length===1 && path[0]===i && ((dx && (i%8===0 || i%8===7)) || (dy && (i<8 || i>=56)));
    let msg;
    let obstruction;
    const specialPawn=kind==='stone'||kind==='knightPawn';
    if(specialPawn) msg=pawnHint(d,i,legal,dx,dy);
    else if(kind==='svetogor') {
      const near=Math.max(Math.abs(dx),Math.abs(dy))===1;
      if(legal) {
        const check=rules.inCheck(rules.makeMove(d.pos,legal));
        msg=check && d.kind==='mate'?svetogorHints.mate:check && d.kind==='check'?svetogorHints.close:d.tip;
      }
      else if(near && d.pos.board[i]==='wP') msg=svetogorHints.guard;
      else if(near) msg=svetogorHints.danger;
      else msg=d.check?svetogorHints.step:svetogorHints.direction;
    }
    else if(kind==='amazon') {
      const near=Math.max(Math.abs(dx),Math.abs(dy))===1;
      if(d.kind==='escape') msg=!legal && near ? amazonHints.danger : d.tip;
      else if(legal) msg=d.fork && Math.abs(dx*dy)===2 && rules.inCheck(rules.makeMove(d.pos,legal)) ? amazonHints.fork : d.tip;
      else if(near) msg=amazonHints.near;
      else if(path.length && path[0]!==i) {
        obstruction=path[0];
        msg=amazonHints.blocked;
      }
      else if(d.pos.board[i]?.[0]==='w') msg=amazonHints.friend;
      else msg=amazonHints.direction;
    }
    else if(kind==='dublded') {
      const distance=Math.max(Math.abs(dx),Math.abs(dy)),target=d.pos.board[i];
      if(d.pos.board[from]!=='wD' || legal && (distance!==1 || d.move.wall!=='build')) msg=d.tip;
      else if(distance>2) msg='Слишком далеко. Посмотри, где видны маленькие кирпичи.';
      else if(distance===2 && target && target!=='wW') msg='Клетка занята. Построить можно только на пустой клетке.';
      else if(!legal && rules.inCheck(d.pos)) msg='Дубльдед останется под шахом. Перекрой путь ладье.';
      else if(distance===1 && !legal && target?.[0]!=='w') msg='Сюда Дубльдеду нельзя. Эта клетка под ударом.';
      else if(distance===1 && d.move.wall==='build' && !target) msg='Здесь можно только шагнуть. Для кирпича выбери клетку на краю квадрата.';
      else msg=d.tip;
    }
    else if(kind==='mezhnik') {
      const target=d.pos.board[i],near=Math.max(Math.abs(dx),Math.abs(dy))===1;
      if(d.move.enter) msg=d.tip;
      else if(target && rules.isRoyal(target)) msg='Королей глотать нельзя. Попробуй другой ход.';
      else if(d.pass && target==='bN') msg='На коня вставать нельзя. Пройди сквозь него.';
      else if(!legal && !near && !d.pos.meals?.[from]) msg='Межник пока пуст. Он может шагнуть только на одну клетку.';
      else msg=d.tip;
    }
    else if(kind==='joker') {
      const target=d.pos.board[i];
      if(d.pass && target==='bP') msg='Чтобы взять пешку как Гребзбергер, пройди сквозь неё.';
      else if(!legal && target?.[0]==='w') msg='Это твоя фигура. Забирать можно только фигуры соперника.';
      else if(!legal && path.length && path[0]!==i && !d.pass) {
        obstruction=path[0];
        msg='Путь закрыт. Смотри, какие ходы отмечены голубым.';
      }
      else if(!legal && !rules.jokerDonors(d.pos.board,from).length) msg='В квадрате нет фигуры, у которой можно скопировать ход. Шагни на одну клетку.';
      else msg=d.tip;
    }
    else if(kind==='pedestrian') {
      const double=dy===-2 && Math.abs(dx)===2;
      if(legal) msg=d.tip;
      else if(Math.abs(dx)!==Math.abs(dy)) msg='Пешеход ходит только по диагонали. Выбери голубую точку.';
      else if(double && d.pos.returned?.[from]) msg='Пешеход уже ходил. Вернувшись на старт, он может шагнуть только на одну клетку.';
      else if(double && d.pos.board[(from+i)/2]) {
        obstruction=(from+i)/2;
        msg='Путь закрыт. Перепрыгнуть через фигуру нельзя.';
      }
      else if(double && d.pos.board[i]) msg='Забирать фигуры можно только на соседней клетке.';
      else if(Math.abs(dx)>1) msg='Две клетки можно пройти только вперёд и только первым ходом.';
      else msg=d.tip;
    }
    else if(kind==='torpedo') {
      const launch=d.pos.board[from]==='wT';
      if(legal) msg=d.tip;
      else if(dy>=0) msg='Белая торпеда ходит только вперёд, к верху доски.';
      else if(!dx && path.length) msg='Прямо перед торпедой фигура. Её нельзя забрать или перепрыгнуть.';
      else if(dx) msg='По диагонали можно забрать фигуру на одну клетку вперёд.';
      else msg=launch?'В первый ход можно пройти до трёх клеток.':'После первого хода можно пройти только одну или две клетки.';
    }
    else if(kind==='saw') {
      const distance=Math.max(Math.abs(dx),Math.abs(dy));
      if(d.pos.board[i]?.[0]==='w') msg=sawHints.ally;
      else if(distance<2) msg=sawHints.near;
      else if(distance>2) msg=sawHints.range;
      else if(dx && dy && Math.abs(dx)!==Math.abs(dy)) msg=sawHints.direction;
      else if(dx && dy && d.pos.board[i]==='bР') msg=sawHints.armor;
      else if(d.kind==='both' && legal?.captured) msg=sawHints.missed;
      else msg=d.tip;
    }
    else if(dx && dy) msg='По диагонали нельзя. Попробуй по прямой.';
    else if(path.length>1) msg='На пути две фигуры. Остановись перед второй.';
    else if(edge) msg='За этой пешкой доска заканчивается. Выбери другую пешку.';
    else if(d.pos.board[i]) msg='Выбери пустую клетку за фигурой. На саму фигуру вставать нельзя.';
    else if(legal && d.kind==='both' && legal.captured) msg='Так ты заберёшь коня, но не поставишь шах. Встань в один ряд с королём.';
    else if(legal && d.kind==='take') msg='Здесь ты никого не заберёшь. Нажми на зелёную клетку за фигурой.';
    else msg=d.tip;
    say(msg,'error');
    const badWall=kind==='dublded' && d.pos.board[from]==='wD' && Math.max(Math.abs(dx),Math.abs(dy))===2;
    bad={bad:[from,i],badWall,stop:obstruction??(kind==='torpedo'?path[0]:path[1])??i,edge:kind==='grebzberger' && edge,start:performance.now()};
    if(specialPawn && msg===specialPawnHints.armor) bad.armor=i;
    revealAfterMistake();
    if(!muted) sound('move','b');
  }
  function revealAfterMistake() {
    if(hint) return;
    hint=true;
    hintAt=performance.now();
    control(action,example,'Показать пример');
  }
  function practice(i,returning=false,d=returning?task:drills[i].load()) {
    window.demoLog?.emit('practice',kind,i,+(!returning && !!task?.next && d===task.next));
    mode(false);
    clip=null;
    control($('.try-mode'),hand,'Попробовать');
    phase('ready');
    delete action.dataset.finish;
    title(index=i);
    task=d;
    if(kind==='dublded') d.walls??=d.moves.filter(m=>m.wall);
    $('.pass-picker h3').textContent=d.name;
    const before=scene?.after||scene?.pos;
    scene={pos:d.pos,royals:d.royals,guard:d.guard,shift:d.shift,lines:d.lines};
    if(kind==='svetogor') scene.check=d.check;
    if (!reduced.matches) {
      // Match identical pieces once. Leave stationary kings on their squares.
      const pool=new Set(before?.board.map((_,j)=>j));
      const origins=[];
      for (const [j,id] of d.pos.board.entries()) if (id && before?.board[j]===id) {
        pool.delete(j);
        origins[j]=j;
      }
      for (const [j,id] of d.pos.board.entries()) if (id && origins[j]==null) {
        const from=[...pool].find(k=>before.board[k]===id);
        if (from!==undefined) {origins[j]=from;pool.delete(from)}
      }
      scene.arrival={before,origins,leaving:[...pool].filter(k=>before.board[k])};
    }
    if(!returning) hint=false;
    say(d.goal);
    if(hint) control(action,example,'Показать пример');
    else action.hidden=true;
    session={
      pos:d.pos,lessonFrom:d.move.from,status:{over:false,moves:d.moves},local:true,human:'w',bot:'b',
      previewLesson(move){hover=move?.to},
      tryLesson(to,legal){
        if(to==null || to===d.move.from) return false;
        if(legal && d.solutions.some(m=>m.to===to)) return true;
        mistake(to,legal);
        return false;
      }
    };
    board.load(session,false);
    board.highlight(d.move.from);
    started=performance.now();
    last=0;
    exercise(started);
  }
  const destinations=moves=>[...new Set(moves.map(m=>m.to))];
  let last=0;
  function exercise(now) {
    const t=(now-started)/1000,d=task;
    if(panel.dataset.phase==='playing') {
      effects(scene,last,t);
      if(d.reply) {
        // Pause for the stun, then animate the opponent. Only the second
        // white move earns the star. Switching tasks cancels this same frame.
        stage.draw(scene,t);
        if(scene===d.reply) {
          if(t>=1.87 && !narration.busy) return practice(index,false,d.next);
        } else if(t>=1.75 && !narration.busy) {
          scene=d.reply;
          say(d.replyText);
          started=now;
        }
        last=(now-started)/1000;
        frame=requestAnimationFrame(exercise);
        return;
      }
      const final=(mask|(1<<index))===all && (mask!==all || index===drills.length-1);
      const direct=island();
      const awardAt=direct?1.17:final?2.12:1.46;
      if(last<awardAt && t>=awardAt && t<awardAt+.12) reward(scene.move.to);
      last=t;
      stage.draw(scene,t,{celebrate:final});
      if(t>=(direct?1.8:final?2.7:2.04) && !narration.busy && !(direct && menu.open)) {
        mask|=1<<index;
        save();progress();
        if(direct) {
          if(final) return showLibrary(true);
          return practice(index+1<drills.length?index+1:unsolved());
        }
        phase('done');
        session.pos=scene.after;
        board.load(session,false);
        markSteps(index);
        const complete=final;
        const success=d.success;
        say(complete?'*Урок пройден!* '+success:success,'good');
        $('.course-redo').hidden=false;
        // The green Next button takes over from the arrow after a solution.
        nextTask.hidden=true;
        if(complete) control(action,icon('M4 12l5 5L20 6'),'Завершить урок');
        else control(action,next,'Дальше');
        action.disabled=false;
        action.dataset.finish=String(complete);
        if(!complete && index+1<drills.length) autoNext(action,()=>practice(index+1));
        if(!muted && complete) sound('win','w');
        return;
      }
    } else {
      if(bad && now-bad.start>1060) bad=null;
      stage.draw(scene,t,{
        from:d.move.from,drag,relevantKings:['both','check'].includes(d.kind),cellsOnly:island(),
        // A stationary pointer can enter a square as the mobile board slides in.
        hover:kind==='grebzberger' && motion.phone.matches && !drag ? null : hover,
        walls:d.walls,dots:destinations(d.moves),help:hint?destinations(d.solutions):[],
        hintTime:reduced.matches?1:(now-hintAt)/1000,...bad,elapsed:bad?(now-bad.start)/1000:0
      });
    }
    frame=requestAnimationFrame(exercise);
  }
  function play(move) {
    if(promotion) {promotion.remove();promotion=null}
    if(movie || !['ready','promotion'].includes(panel.dataset.phase)) return;
    window.demoLog?.emit('correct',kind,index,rules.moveToUci(move));
    phase('playing');
    session.status.over=true;
    board.cancel();
    grid.inert=true;
    action.disabled=true;
    control(action,star,'Верно!');
    const d=task;
    scene={pos:d.pos,move,path:true,at:.14,royals:d.royals};
    scene.after=rules.makeMove(d.pos,move);
    if(d.kind==='check' || d.kind==='both') {
      // Only a pass-through attack needs a landing square behind the king.
      const king=rules.findKing(scene.after,'b');
      const dx=king%8-move.to%8,dy=(king>>3)-(move.to>>3);
      scene.check=[move.to,king];
      if(kind==='grebzberger')
        scene.check.push(king+Math.sign(dx)+8*Math.sign(dy));
    }
    if(kind==='stone'||kind==='knightPawn') {
      Object.assign(scene,{through:d.through,guard:d.guard,deflect:d.deflect,horse:d.horse});
      if(d.horse) scene.path=false;
      say(d.action);
    }
    else if(kind==='svetogor') {
      if(d.check) {scene.block=d.check;scene.escape=true}
      if(d.kind==='mate') scene.mate='svetogor';
      say(d.action);
    }
    else if(kind==='saw') say(d.action);
    else if(kind==='amazon') {
      Object.assign(scene,{horse:d.horse,path:!d.horse,attackLine:d.attackLine,fork:d.fork});
      if(d.kind==='escape') {
        scene.block=[d.pos.board.indexOf('bÆ'),move.from];
        scene.escape=true;
      }
      say(d.action);
    }
    else if(kind==='dublded') {
      Object.assign(scene,{lines:d.lines,then:d.then,alarm:d.alarm});
      say(d.action);
    }
    else if(kind==='mezhnik') {
      scene.rays=d.rays;
      scene.trapped=d.trapped;
      say(d.action);
    }
    else if(kind==='joker') {
      scene.threat=d.threat;
      say(d.action);
    }
    else if(kind==='pedestrian') {
      if(d.kind==='fork') {
        scene.fork=true;
        say('Шах! Пешеход напал и на *ладью*.');
      } else if(move.promo) say('Пешеход превращается…');
      else if(move.captured) say(move.captured==='bR'?'Забираем *ладью*!':'Шаг назад. Забираем *коня*!');
      else if(Math.abs(move.to-move.from)>9) say('Две клетки по диагонали *вперёд*.');
      else say(move.to>move.from?'Шаг *назад* по диагонали.':'Шаг *вперёд* по диагонали.');
    }
    else if(kind==='torpedo') {
      if(move.promo) say('Торпеда превращается…');
      else if(d.reply) say('Торпеда оглушает *ферзя*!');
      else if(move.captured==='bQ') say('Забираем *ферзя* по диагонали.');
      else if(d.kind==='mate') {
        scene.mate='all';
        say('Две клетки вперёд. *Мат!*');
      }
      else if(move.captured) say('Забираем пешку *по диагонали*.');
      else if(move.launch) say('Первый ход! *Торпеда стартует*.');
      else say('Торпеда идёт на *две клетки* вперёд.');
    }
    else if(move.captured) say(move.captured==='bP'?'Гребзбергер проходит *сквозь пешку*…':'Гребзбергер проходит *сквозь коня*…');
    else if(d.kind==='friend') say('Гребзбергер проходит *сквозь своего слона*…');
    else say('*Шах!*');
    started=performance.now();last=0;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(exercise);
  }
  function dragPosition(e) {
    const r=grid.getBoundingClientRect();
    return [(e.clientX-r.left)*800/r.width,(e.clientY-r.top)*800/r.height];
  }
  grid.addEventListener('pointerdown',e=>{
    if(panel.hidden || movie || e.button!==0 || !e.isPrimary) return;
    const [x,y]=dragPosition(e);
    if(Math.floor(x/100)+Math.floor(y/100)*8===session.lessonFrom) dragId=e.pointerId;
  });
  grid.addEventListener('pointermove',e=>{if(e.pointerId===dragId) drag=dragPosition(e)});
  for(const event of ['pointerup','pointercancel','lostpointercapture']) {
    grid.addEventListener(event,e=>{if(e.pointerId===dragId) drag=dragId=null});
  }
  function stepTask(dir) {
    const to=index+dir;
    if(movie || to<0 || to>=drills.length) return;
    practice(to);
    const b=dir<0?previousTask:nextTask;
    if(!reduced.matches) b.firstElementChild.animate([
      {transform:'translateX(0)'},{transform:'translateX('+dir*22+'%) scale(1.12)'},
      {transform:'translateX('+(-dir)*9+'%)'},{transform:'translateX(0)'}
    ],{duration:360,easing:'ease-out'});
    if(b.disabled) opener.focus({preventScroll:true});
  }
  previousTask.onclick=()=>switchStep(-1);
  nextTask.onclick=()=>switchStep(1);
  $('.course-redo').onclick=()=>movie?watch(0):practice(index);
  action.onclick=()=>{
    if(promotion) return practice(index,true);
    if(movie) return practice(index);
    if(panel.dataset.phase==='done') {
      if(action.dataset.finish==='true') return showLibrary(true);
      return practice(index+1<drills.length?index+1:unsolved());
    }
    const d=drills[index];
    if(hint) return watch(0,exampleChapter(d.chapter));
  };
  function suspend() {wasPlaying=continueMovie=false;pause();narration.stop()}
  // A swipe can end outside a range input without dispatching pointerup on it.
  addEventListener('pointerup',release);
  addEventListener('pointercancel',release);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) suspend()});
  addEventListener('pagehide',suspend);
  const lobby=root.closest('.lobby');
  if(lobby) new MutationObserver(()=>{if(lobby.inert) suspend()}).observe(lobby,{attributes:true,attributeFilter:['inert']});
  for(const id of Object.keys(courses)) {
    if(armyCatalog[id].enabled===false) continue;
    selectCourse(id);
    progress();
  }
  if(window.replayView)Object.assign(window.replayView,{
    film(t,on,speed,audible){
      if(panel.hidden)return;
      if(!movie)watch(t);
      t=skipCut(t);
      drawMovie(t);
      if(button.dataset.replay!==String(on)){
        button.dataset.replay=String(on);
        control(button,on?icon('M8 5v14m8-14v14'):triangle,on?'Пауза':'Смотреть');
      }
      if(!on||!audible){voice.pause();return}
      voice.muted=false;voice.playbackRate=speed;
      if(Math.abs(voice.currentTime-t)>.22)voice.currentTime=t;
      if(voice.paused)voice.play().catch(()=>{});
    },
    silence(){voice.pause()},
    steps(on){if(on&&!menu.open)opener.click();else if(!on&&menu.open)dismiss(false)},
    drill(i,next){voice.pause();if(drills[i]){const d=drills[i].load();practice(i,false,next&&d.next||d)}},
    wrong(i){if(!movie&&i>=0&&i<64)mistake(i,task.moves.find(m=>m.to===i))},
    right(code){const m=task?.moves.find(m=>rules.moveToUci(m)===code);if(m)play(m)}
  });
  return {
    supports(id) {return Object.hasOwn(courses,id)},
    connect(open) {
      quick.firstChild.onclick=()=>open('start');
      quick.lastChild.onclick=()=>open('try');
      launch.onclick=()=>{
        selectCourse('grebzberger');
        open(mask===all?'start':mask||bookmark===length?'try':'film');
      };
    },
    open(id,part) {
      preparePlayer(id);
      stage??=createPassStage(arena,board,rules,reduced);
      arena.append(stage.canvas);
      arena.classList.add('training-pass');
      panel.hidden=false;
      panel.scrollTop=0;
      index=unsolved();
      if(island()) narration.prepare(drills[index].load().goal,islandAudio());
      scene=null;
      if(part==='try') practice(index);
      else watch(part==='start'||bookmark>=length?0:bookmark);
      stage.ready.then(()=>{if(!panel.hidden && movie && !playing) drawMovie(time)});
    },
    close() {
      if(panel.hidden) return;
      window.demoLog?.emit('closeLesson');
      dismiss(false);
      autoNext();
      suspend();
      promotion?.remove();promotion=null;
      cancelAnimationFrame(frame);
      drag=dragId=null;
      panel.hidden=true;
      grid.inert=false;
      panel.querySelector('.earned-star')?.remove();
      stage.canvas.remove();
      arena.classList.remove('training-pass');
      progress();save();
    },
    play,suspend,
    promote(menu) {
      promotion=menu;
      grid.inert=true;
      action.disabled=false;
      control(action,replay,'Выбрать другой ход');
      phase('promotion');
      say('Выбери фигуру для превращения.');
      cancelAnimationFrame(frame);
      drag=null;
      stage.draw({pos:task.pos,aim:task.move.to},1);
    },
    escape(){
      if(promotion) {practice(index,true);board.focus()}
      else if(clip!==null) practice(index,true);
      else showLibrary();
    }
  };
}
