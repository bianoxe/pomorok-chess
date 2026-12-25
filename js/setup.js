'use strict';

function buildPuzzleScene(scene,sky) {
  // Animate independent SVG viewports instead of making the browser
  // recompute the bounds of a filtered SVG group on every frame.
  const balloon=sky.querySelector('.balloon').cloneNode(true);
  const basket=balloon.querySelector('.basket');
  function skyLayer(shape,name) {
    const layer=sky.cloneNode(false);
    layer.setAttribute('class',name);
    shape.removeAttribute('class');
    layer.append(shape);
    return layer;
  }
  const flight=document.createElement('div');
  flight.className='balloon';
  const gondola=skyLayer(basket,'basket');
  gondola.setAttribute('stroke',balloon.getAttribute('stroke'));
  gondola.setAttribute('stroke-width',balloon.getAttribute('stroke-width'));
  flight.append(skyLayer(balloon,'envelope'),gondola);
  scene.append(skyLayer(sky.querySelector('.breeze').cloneNode(true),'breeze'),flight,
    skyLayer(sky.querySelector('.balloon').nextElementSibling.cloneNode(true),'cloud'));
}

function createSetup(lobby, gameSound, navigation) {
  const { hover } = motion;
  const root = lobby.querySelector('.game-setup');
  const panel = root.querySelector('.match');
  const puzzles=root.querySelector('.puzzle-preview');
  const onlineInfo=root.querySelector('.online-info');
  const sky=onlineInfo.querySelector('.sky');
  buildPuzzleScene(puzzles.querySelector('.puzzle-art'),sky);
  sky.setAttribute('viewBox','84 20 112 127');
  const board = root.querySelector('.army-preview');
  // One square should span an integer number of device pixels, including at fractional zoom.
  function alignBoard() {
    const ratio=window.devicePixelRatio || 1;
    // Chrome snaps layout in CSS pixels before scaling the composited layer.
    // At 125% a multiple of 4 CSS pixels also lands on a physical pixel.
    const step=[1,2,3,4].find(n=>Math.abs(ratio*n-Math.round(ratio*n))<.001);
    board.style.setProperty('--step',(step || 1)+'px');
    board.style.setProperty('--cell-step',(motion.phone.matches ? 1 : step || 1/ratio)+'px');
  }
  alignBoard();
  window.addEventListener('resize',alignBoard);
  // Real cell edges snap to device pixels and don't resample when a piece animates.
  const tiles=document.createElement('div');
  tiles.className='board-tiles';
  tiles.setAttribute('aria-hidden','true');
  for (let row=0;row<8;row++) for (let file=1-row%2;file<8;file+=2) {
    const tile=document.createElement('i');
    tile.style.gridArea=(row+1)+' / '+(file+1);
    tiles.append(tile);
  }
  board.prepend(tiles);
  const formation = board.querySelector('.formation');
  const light = board.querySelector('.board-light');
  const sidebar = lobby.querySelector('.sidebar');
  const menu = root.querySelector('.open-nav');
  const albums=root.querySelector('.play-albums');
  const startAlbum=albums.querySelector('.album-start');
  const progressAlbum=albums.querySelector('.album-progress');
  const armyAlbum=albums.querySelector('.album-army');
  const picker=root.querySelector('.play-picker');
  const playBack=root.querySelector('.play-back');
  const matchTitle=panel.querySelector('#match-title');
  const sections = sidebar.querySelector('.sections');
  const launch = panel.querySelector('.launch');
  const details=panel.querySelector('.details-toggle');
  const links=panel.querySelector('.play-links');
  links.querySelector('.play-guide').onclick=()=>select('learn');
  const dice=panel.querySelector('[data-policy=auto] svg').cloneNode(true);
  const rival=board.querySelector('.rival-tag');
  const home=board.querySelector('.preview-edit');
  rival.prepend(dice);
  rival.setAttribute('aria-expanded','false');
  rival.onclick=()=>motion.wide.matches?drawerPanel.scrollIntoView({block:'nearest'}):details.click();
  const drawerPanel=panel.querySelector('.match-drawer');
  function expandDetails(on) {
    window.demoLog?.emit('details',+on);
    drawerPanel.inert=motion.wide.matches && !on;
    panel.classList.toggle('expanded',on);
    details.setAttribute('aria-expanded',String(on));
    rival.setAttribute('aria-expanded',String(on));
  }
  details.onclick=event=>{
    const open=!panel.classList.contains('expanded');
    expandDetails(open);
    if (open && !event.detail) {
      panel.querySelector(state.mode==='bot'?'#bot-level':'[data-army=w] [aria-pressed=true]').focus({preventScroll:true});
    }
  };
  const state = { mode:'bot', policy:'auto', time:'3', side:'white' };
  const model=startArmies();
  const configure=panel.querySelector('.configure');
  const armyTab=sections.querySelector('[data-section=armies]');
  const hint=board.querySelector('.army-hint');
  const pointer=document.createElement('span');
  pointer.className='army-pointer';
  pointer.setAttribute('aria-hidden','true');
  const hintKey='pomorok.armyHint.v2';
  let guiding=!window.replayView;
  try { if (localStorage.getItem(hintKey)) guiding=false; } catch {}

  function showHint(section) {
    if (!guiding) return;
    hint.hidden=true;
    armyTab.removeAttribute('aria-description');
    if (section==='play') {
      armyTab.setAttribute('aria-description','Открой, чтобы выбрать фигуру на доске');
      armyTab.append(pointer);
    } else pointer.remove();
  }
  function guidePicker() {
    showHint(null);
  }
  function finishHint() {
    if (!guiding) return;
    showHint(null);
    guiding=false;
    try { localStorage.setItem(hintKey,'1'); } catch {}
  }
  const still=()=>motion.reduced.matches;
  const spring=(draw,k,drag)=>motion.spring(draw,k,drag,still);
  function syncMotion() {
    const enabled=!motion.reduced.matches && navigation.section==='play';
    for (const el of [panel,board]) el.classList.toggle('with-play-motion',enabled);
  }
  motion.reduced.addEventListener('change',syncMotion);
  syncMotion();
  const picks={};
  const tracks=panel.querySelectorAll('[data-army]');
  for (const track of tracks) addArmyButtons(track);
  const slot=key=>picks[key]??model.current;
  const template=key=>model.template(slot(key));
  function playerArmy() {
    if (editing) return model.cells;
    return state.mode==='friend'?template('w'):model.cells;
  }
  // Keep the draw stable while changing colour, difficulty or the player's army.
  let randomOpponent;
  function opponentArmy() {
    if (state.mode==='friend') return template('b');
    if (state.mode!=='bot') return null;
    switch (state.policy) {
      case 'mirror': return model.cells.slice();
      case 'custom': return template('bot');
      default: return randomOpponent??=randomArmy();
    }
  }
  const away=document.createElement('div');
  away.className='away-army';
  away.setAttribute('aria-hidden','true');
  board.append(away);
  const visitors=Array.from({length:16},(_,i)=>{
    const cell=document.createElement('div');
    cell.style.order=i<8?i+8:i-8;
    cell.style.setProperty('--delay',waveDelay(i)+'ms');
    const img=new Image();
    img.alt='';
    cell.append(img);
    away.append(cell);
    return img;
  });
  function waveDelay(i) {
    return Math.abs(i%8-3.5)*36+(i<8?46:0);
  }
  // The old piece finishes leaving while the next one settles on the same square.
  function swapPreview(img,kind,side,i,animate) {
    animate=animate && !still();
    const previous=img.dataset.kind;
    if (kind===previous && side===img.dataset.side) return;
    if (!kind && !previous) {img.hidden=true;return}
    const cell=img.parentElement;
    // A second tap can arrive before the incoming piece is visible. Keep
    // the current wave and replace only its destination in that case.
    if (animate && kind && previous && cell.parentElement===away &&
        img.arrival?.playState==='running' && getComputedStyle(img).opacity==='0') {
      img.dataset.kind=kind;
      img.dataset.side=side;
      img.src=pieceArt(side,kind);
      return;
    }
    const delay=waveDelay(i)*.62;
    const direction=cell.parentElement===away?-1:1;
    const hidden={opacity:0,translate:'0 '+(direction*26)+'%',scale:.7};
    if (animate && previous) {
      cell.querySelector('.outgoing')?.remove();
      const old=img.cloneNode(false);
      old.className='outgoing';
      const style=getComputedStyle(img);
      Object.assign(old.style,{opacity:style.opacity,scale:style.scale,translate:style.translate});
      old.removeAttribute('data-kind');
      cell.append(old);
      const exit=old.animate([{},hidden],{duration:150,delay,easing:'ease-in',fill:'forwards'});
      exit.onfinish=()=>old.remove();
    }
    img.arrival?.cancel();
    img.hidden=!kind;
    if (!kind) {delete img.dataset.kind;return}
    img.dataset.kind=kind;
    img.dataset.side=side;
    img.src=pieceArt(side,kind);
    if (animate) img.arrival=img.animate([
      hidden,
      {opacity:1,translate:'0 '+(-direction*5)+'%',scale:1.05,offset:.68},
      {opacity:1,translate:'0 0',scale:1}
    ],{id:'arrive',duration:325,delay:delay+(previous?85:0),fill:'backwards',easing:'cubic-bezier(.22,.68,.25,1)'});
  }
  function refreshPair() {
    const opponent=editing || learning || state.mode==='online'?null:opponentArmy();
    const wasVisible=away.classList.contains('visible');
    away.classList.toggle('visible',!!opponent);
    if (!opponent) return;
    const side=color()==='black'?'w':'b';
    visitors.forEach((img,i)=>{
      const kind=opponent[side==='w'?(i<8?7-i:23-i):i];
      swapPreview(img,kind,side,i,wasVisible);
    });
  }
  // Lessons and replay each use a copy of the empty arena.
  const lessonSource=lobby.querySelector('.game-room .arena').cloneNode(true);
  const archive=createHistory(root,board,lessonSource,openMatch,saved=>game.resume(saved,openMatch));
  const ranking=createRanking(root);
  let lessons;
  function prepareLessons() {
    lessons??=createPieceGuide(root,board,lessonSource,gameSound);
  }
  let learning=false;
  let wifiMatch=false;
  const game = createGame(lobby, gameSound, ()=>{
    if (wifiMatch) {
      const online=wifiMatch==='online';
      wifiMatch=false;
      if (online) select('play',false,'picker');
      else openFriends();
      return;
    }
    drawer(false);
    showArmy(true);
    launch.focus({preventScroll:true});
  });
  let editing = false;
  const color = () => !editing && !learning && state.mode==='bot' ? state.side : 'white';
  const army = [];
  let playing = true;

  // Both sets use one grid, viewed from the player's end of the board.
  for (let i=0; i<16; i++) {
    const col = i%8;
    const cell = document.createElement('div');
    cell.className = 'soldier';
    cell.style.setProperty('--deal',(90+Math.abs(col-3.5)*42+(i<8 ? 70 : 0))+'ms');
    const pieces = ['white','black'].map(()=>{
      const img = new Image();
      img.draggable = false;
      img.alt = '';
      cell.append(img);
      return img;
    });
    formation.append(cell);
    const lift = spring(v=>{
      const height = Math.tanh(v)*(.14);
      cell.style.setProperty('--lift',(-height*100)+'%');
      cell.style.setProperty('--shadow',1-height*3);
    }, 360, 20);
    cell.addEventListener('pointerenter',event=>{
      if (event.pointerType==='mouse' && !root.classList.contains('dragging')) lift.aim(.7);
    });
    cell.addEventListener('pointerleave',()=>lift.aim(0));
    army.push({cell,pieces,royal:i===11 || i===12,delay:col*.055+(i<8 ? .075 : 0),phase:-1});
  }
  function paint(animateChanges=false) {
    refreshPair();
    const cells=playerArmy();
    const view=+(color()==='black');
    army.forEach((unit,i)=>{
      const kinds = [cells[i],cells[i<8 ? 7-i : 23-i]];
      unit.cell.classList.toggle('vacant',!kinds[view]);
      unit.royal = kinds[0]!==kinds[1];
      unit.pieces.forEach((img,j)=>{
        const animate=animateChanges && j===view && changeSide.goal===view;
        swapPreview(img,kinds[j],j?'b':'w',i,animate);
      });
    });
  }
  // A reversible wave for both symmetrical and custom formations.
  const changeSide = spring(v=>{
    for (const unit of army) {
      const phase = Math.max(0,Math.min(1,(v-unit.delay)/.54));
      if (unit.phase===phase) continue;
      unit.phase=phase;
      const arc = Math.sin(phase*Math.PI)**2;
      const tilt = Math.sin(phase*2*Math.PI)*arc;
      const reveal = Math.max(0,Math.min(1,(phase-.25)/.5));
      const turn = unit.royal ? Math.sin(reveal*Math.PI)**2 : 0;
      const width = 1-arc*.08-turn*(.62);
      const pose = phase===0 || phase===1 ? '' :
        'translateY('+(-arc*13)+'%) rotate('+tilt*8+'deg) scale('+width+','+(1+arc*.04)+')';
      unit.pieces.forEach((img,index)=>{
        const visible = index ? reveal : 1-reveal;
        if (unit.royal) {
          img.style.opacity = Math.min(1,Math.max(0,(visible-.39)/.22));
        } else {
          img.style.opacity = visible>0 ? 1 : 0;
          img.style.clipPath = visible===0 || visible===1 ? '' :
            index ? 'inset('+(100-reveal*100)+'% 0 0)' : 'inset(0 0 '+reveal*100+'%)';
        }
        img.style.transform = pose;
      });
      unit.cell.style.setProperty('--shade',1-arc*.42);
    }
  },115,18);
  function turnPhoneArmy(black) {
    // Persist the true side immediately. A short wave rides above it, so
    // changing side again or starting a game cannot leave half-flipped pieces.
    changeSide.snap(+black);
    for (const unit of army) {
      for (const img of unit.pieces) img.flip?.cancel();
      const next=unit.pieces[+black], previous=unit.pieces[+!black];
      const timing={duration:310,delay:unit.delay*320,fill:'backwards',easing:'ease-in-out'};
      const apex='translateY(-13%) rotate(5deg) scaleX('+(unit.royal ? .33 : .92)+')';
      previous.flip=previous.animate([
        {opacity:1,transform:'none'},{opacity:0,transform:apex,offset:.55},{opacity:0}
      ],timing);
      next.flip=next.animate([
        {opacity:0},{opacity:0,transform:apex,offset:.4},{opacity:1,transform:'none'}
      ],timing);
    }
  }
  function updateBanner() {
    const action=state.mode==='online'?'Онлайн · скоро':state.mode==='friend'?'Играть вдвоём':'Играть с ботом';
    launch.disabled=state.mode==='online';
    launch.querySelector('span').textContent=action;
    launch.setAttribute('aria-label',action);
    const name='Изменить фигуры';
    const note=state.mode==='friend'?'Белые · Армия '+(slot('w')+1):'Армия '+(model.current+1);
    details.querySelector('span').textContent=state.mode==='friend'?'Выбрать армии':'Настройки бота';
    details.setAttribute('aria-label',state.mode==='friend'?'Выбрать армии белых и чёрных':'Настройки бота — сложность и армия');
    configure.querySelector('strong').textContent=name;
    configure.querySelector('small').textContent=note;
    configure.setAttribute('aria-label',name+'. '+note);
    const black=color()==='black';
    const local=state.mode==='friend';
    rival.hidden=home.hidden=state.mode==='online';
    dice.toggleAttribute('hidden',local || state.policy!=='auto');
    rival.querySelector('span').textContent=local?'Вдвоём на одном экране':
      state.policy==='auto'?'Бот · Случайная армия':state.policy==='mirror'?'Бот · Как у тебя':'Бот · Армия '+(slot('bot')+1);
    rival.setAttribute('aria-label',rival.textContent+'. '+details.getAttribute('aria-label'));
    home.querySelector('span').textContent=note;
    home.classList.toggle('dark',black);
    home.setAttribute('aria-label',note+'. '+name);
    const lineup=playerArmy();
    const art=[lineup[10] || lineup[8],lineup[11] || lineup[13],lineup[12]];
    configure.querySelectorAll('img').forEach((img,i)=>{
      img.hidden=!art[i];
      if (img.hidden) return;
      const src=pieceArt(color()==='black'?'b':'w',art[i]);
      if (img.getAttribute('src')===src) return;
      img.src=src;
      if (!motion.phone.matches && !still()) img.animate([{translate:'0 75%',rotate:'10deg'},{translate:'0 0'}],
        {duration:380,delay:i*38,fill:'backwards',easing:'cubic-bezier(.2,.76,.24,1.19)'});
    });
  }
  function showArmy(immediate=false) {
    paint(!immediate && !editing);
    const black = color()==='black';
    if (learning) return;
    updateBanner();
    board.setAttribute('role','group');
    const both=away.classList.contains('visible');
    board.setAttribute('aria-label',editing?'Расстановка армии':both?'Начальная расстановка обеих армий':
      'Начальная расстановка '+(black?'чёрных':'белых')+' фигур');
    formation.setAttribute('aria-hidden',String(!editing));
    if (immediate || still()) changeSide.snap(+black);
    else if (changeSide.goal!==+black) {
      if (motion.wide.matches) changeSide.aim(+black);
      else if (!editing) turnPhoneArmy(black);
      else changeSide.snap(+black);
    }
  }

  // A single soft pool of light lags behind the pointer. Only the board
  // bounds are measured, on entry or when its size changes.
  const lightX = spring(v=>light.style.translate=v+'% var(--light-y,0%)',100,21);
  const lightY = spring(v=>light.style.setProperty('--light-y',v+'%'),100,21);
  let bounds;
  const boardBounds=()=>bounds ??= board.getBoundingClientRect();
  new ResizeObserver(()=>{bounds=null}).observe(board);
  board.addEventListener('pointerenter',()=>{bounds=null});
  board.addEventListener('pointermove',event=>{
    if (event.pointerType!=='mouse') return;
    const rect=boardBounds();
    lightX.aim(((event.clientX-rect.left)/rect.width-.5)*85);
    lightY.aim(((event.clientY-rect.top)/rect.height-.5)*85);
  });
  root.addEventListener('scroll',()=>{bounds=null},{passive:true});

  function rollDice(icon) {
    // A second tap picks up the current angle, even halfway through a roll.
    const start=parseFloat(getComputedStyle(icon).rotate) || 0;
    const end=Math.round(start/360)*360+360;
    icon.roll?.cancel();
    icon.roll=icon.animate([
      {rotate:start+'deg',translate:'0 0',scale:'1',easing:'ease-in'},
      {rotate:(start+18)+'deg',translate:'0 5%',scale:'1.08 .87',offset:.1,easing:'ease-out'},
      {rotate:(start+(end-start)*.62)+'deg',translate:'0 -16%',scale:'1.12',offset:.43,easing:'ease-in'},
      {rotate:(end+12)+'deg',translate:'0 4%',scale:'1.08 .9',offset:.74,easing:'ease-out'},
      {rotate:(end-5)+'deg',translate:'0 -3%',scale:'1',offset:.88},
      {rotate:end+'deg',translate:'0 0',scale:'1'}
    ],{id:'dice-roll',duration:540});
  }

  function bindGesture(button) {
    const icon = button.querySelector('svg,img');
    const part = selector => button.querySelector(selector);
    const land = part('.land'), satellite = part('.satellite');
    const antenna = part('.bot-antenna');
    const pal = part('.pal'), buddy = part('.buddy');
    const bolt = part('.bolt'), zaps = part('.zaps');
    const minute = part('.minute'), monitor = part('.monitor');
    const links = button.querySelectorAll('.link-half');
    const glint=part('.glint'), twin=part('.twin'), left=part('.knob-left'), right=part('.knob-right');
    const impulse = spring((v,velocity)=>{
      const a = Math.tanh(v);
      if (land) {
        land.style.transform='translateX('+a*4+'px)';
        satellite.style.transform='rotate('+a*36+'deg)';
      } else if (antenna) {
        icon.style.transform='translateY('+(-a*3)+'px) rotate('+(-a*6)+'deg)';
        antenna.style.transform='rotate('+Math.tanh(velocity/14)*24+'deg)';
      } else if (pal) {
        pal.style.transform='translateY('+(-a*6)+'px) rotate('+a*9+'deg)';
        buddy.style.transform='translateY('+(Math.tanh(velocity/16)*3)+'px) rotate('+(-a*8)+'deg)';
      } else if (bolt) {
        bolt.style.transform='translate('+a*3+'px,'+(-a*5)+'px) rotate('+a*13+'deg)';
        zaps.style.opacity=1-Math.abs(a);
      } else if (minute) {
        minute.style.transform='rotate('+a*145+'deg)';
      } else if (monitor) {
        monitor.style.transform='rotate('+a*10+'deg) scaleY('+(1-a*.15)+')';
      } else if (links.length) {
        links.forEach((link,i)=>{
          const offset = (i?-1:1)*a*3;
          link.style.transform='translate('+offset+'px,'+(-offset)+'px)';
        });
      } else if (button===launch) {
        icon.style.transform='translateX('+a*6+'px) scaleX('+(1+a*.18)+')';
      } else if (glint) {
        glint.style.transform='scale('+(1+a*.6)+') rotate('+(a*35)+'deg)';
        icon.style.transform='rotate('+(-a*15)+'deg)';
      } else if (twin) {
        twin.style.transform='translateX('+a*3+'px) rotate('+(-a*5)+'deg)';
      } else if (left) {
        left.style.transform='translateX('+a*12+'px)';
        right.style.transform='translateX('+(-a*12)+'px)';
      } else if (icon) {
        icon.style.transform='translateY('+(-a*16)+'%) rotate('+a*(button.dataset.side==='white'?-9:9)+'deg)';
      }
    }, 270, 14);
    const bounce = spring(v=>{
      const a = Math.tanh(v);
      button.style.transform='translateY('+(a*3)+'px) scale('+(1-a*.04)+','+(1-a*.07)+')';
    },560,25);
    hover(button,on=>{
      if (on) impulse.aim(0,22);
      if (!on) bounce.aim(0);
    });
    button.addEventListener('pointerdown',e=>{if(e.button===0 && !motion.phone.matches)bounce.aim(1)});
    for(const type of ['pointerup','pointercancel','lostpointercapture','blur']){
      button.addEventListener(type,()=>bounce.aim(0));
    }
    button.addEventListener('click',()=>{
      if (still()) return;
      if (button.dataset.policy==='auto') {
        rollDice(icon);
        if (!dice.hidden) rollDice(dice);
        return;
      }
      if (motion.phone.matches) {
        // Transform the SVG viewport in one layer. Moving its internal paths
        // independently makes Chrome lay out the document on every frame.
        const art=button===configure?button.querySelector('.lineup'):icon;
        if (art) {
          art.bounce?.cancel();
          art.bounce=art.animate([
            {transform:'translateY(1px) scale(1.06,.91)'},
            {transform:'translateY(-3px) rotate(-8deg) scale(1.08)',offset:.36},
            {transform:'translateY(1px) rotate(3deg)',offset:.72},
            {transform:'none'}
          ],{duration:360,easing:'ease-out'});
        }
        return;
      }
      impulse.aim(0,26);
      bounce.aim(0,-11);
    });
  }

  const standard = panel.querySelector('.standard-options');
  const bot = panel.querySelector('.bot-options');
  panel.querySelectorAll('button').forEach(bindGesture);
  const botSettings=panel.querySelector('.bot-settings');
  setupDifficulty(botSettings,still);
  const levelInput=botSettings.querySelector('#bot-level');
  function showLevel() {
    details.querySelector('small').textContent='Уровень '+levelInput.value;
  }
  levelInput.addEventListener('input',showLevel);
  levelInput.addEventListener('input',()=>window.demoLog?.emit('level',+levelInput.value));
  showLevel();
  const friendSettings=panel.querySelector('.friend-options');
  const infinite=panel.querySelector('[data-time=infinite]');
  function updateMode() {
    const friend = state.mode==='friend';
    matchTitle.textContent=friend?'На одном устройстве':'С ботом';
    const vsBot = state.mode==='bot';
    const online=!friend && !vsBot;
    panel.classList.toggle('online',online);
    onlineInfo.hidden=!online && root.dataset.playPage!=='online';
    configure.inert=online;
    infinite.inert=!friend;
    if (online) expandDetails(false);
    details.hidden=online;
    launch.disabled=online;
    panel.classList.toggle('with-friend',friend);
    standard.inert = !friend;
    bot.inert = !vsBot;
    botSettings.inert=!vsBot;
    friendSettings.inert = !friend;
  }
  function bindChoices(track,key,initial,choose) {
    const buttons=[...track.children];
    const slide=spring((v,speed)=>{
      const stretch=Math.tanh(Math.abs(speed)/7);
      track.style.setProperty('--position',v*100+'%');
      track.style.setProperty('--stretch',1+stretch*.09);
      if (key==='mode') track.style.setProperty('--accent',1+stretch*.85);
    },425,33);
    function mark(index,immediate=false) {
      buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(index===i)));
      if (immediate || motion.phone.matches) slide.snap(index);
      else slide.aim(index);
    }
    mark(initial,true);
    function selectValue(value) {
      const index=buttons.findIndex(button=>button.dataset[key]===value);
      if (index<0) return;
      if (slide.goal!==index) mark(index);
      else if (!buttons[index].hasAttribute('data-repeat')) return;
      window.demoLog?.emit('choice',key,value,track.dataset.army||'');
      choose(value);
    }
    buttons.forEach(button=>{
      button.addEventListener('click',()=>selectValue(button.dataset[key]));
      button.addEventListener('keydown',event=>{
        if (event.altKey || event.metaKey || event.ctrlKey) return;
        if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        const step = event.key==='ArrowLeft' || event.key==='ArrowUp' ? -1 : 1;
        const visible=buttons.filter(item=>!item.inert && item.getClientRects().length);
        const next = visible[(visible.indexOf(button)+step+visible.length)%visible.length];
        next.focus();
        next.click();
      });
    });
    return {mark,selectValue};
  }
  const {selectValue:selectOpponent}=bindChoices(panel.querySelector('.modes'),'mode',0,value=>{
    state.mode=value;
    updateMode();
    showArmy();
  });
  for (const key of ['time','side','policy']) {
    const track=panel.querySelector('[data-'+key+']').parentElement;
    bindChoices(track,key,0,value=>{
      if (key==='policy' && value==='auto') {
        const previous=opponentArmy();
        do {
          randomOpponent=randomArmy();
        } while (randomOpponent.every((kind,i)=>kind===previous[i]));
      }
      state[key]=value;
      if (key==='time') return;
      if (key==='policy') {
        panel.querySelector('#bot-templates').inert=value!=='custom';
      }
      showArmy();
    });
  }
  const syncPicks=[];
  function syncMatchLayout() {
    drawerPanel.inert=motion.wide.matches && !panel.classList.contains('expanded');
    if (!motion.wide.matches && state.mode==='online') {
      selectOpponent('bot');
    } else updateMode();
    if (!game.active && !learning) updateBanner();
  }
  syncMatchLayout();
  motion.wide.addEventListener('change',syncMatchLayout);
  for (const track of tracks) {
    const key=track.dataset.army;
    const {mark}=bindChoices(track,'slot',model.current,value=>{
      picks[key]=Number(value);
      showArmy();
    });
    syncPicks.push(()=>{if (picks[key]===undefined) mark(model.current,true)});
  }
  launch.addEventListener('click',()=>{
    if (state.mode==='online') return;
    prepareArmy(startConfiguredGame);
  });
  function startConfiguredGame(army,secondArmy) {
    const local=state.mode==='friend';
    const options={variant:'army',local,side:color()};
    if (local) options.time=state.time==='infinite'?null:Number(state.time);
    else options.level=levelInput.valueAsNumber;
    options.army=army;
    if (local) options.secondArmy=secondArmy ?? opponentArmy();
    else {
      options.botArmy=opponentArmy();
      if (state.policy==='auto') {
        options.randomBotArmy=true;
        randomOpponent=null;
      }
    }
    game.start(options);
  }

  const editor = createArmyEditor({root,army,model,paint,guidePicker,finishHint,openIsland,onChange:updateArmyStart});
  showArmy(true);
  model.watch(()=>{
    if (editing) editor.refresh()
    else if (!game.active) showArmy();
  });
  // Both screens follow one reversible timeline, with a clean hand-off at its midpoint.
  const collection = root.querySelector('.collection');
  let restoreHelpFocus;
  const pageTurn = motion.spring(v=>{
    const t=Math.min(1,Math.max(0,v));
    const enter=Math.max(0,t*2-1), exit=Math.max(0,1-t*2);
    panel.style.opacity=exit;
    collection.style.opacity=enter;
    // A transparent grid item can still extend the scrollable area on phones.
    panel.classList.toggle('offstage',exit===0);
    collection.classList.toggle('offstage',enter===0);
    collection.style.setProperty('--arrive',1-enter);
    if (enter>0 && restoreHelpFocus) {
      restoreHelpFocus.focus({preventScroll:true});
      restoreHelpFocus=null;
    }
  },190,25);
  pageTurn.snap(0);
  motion.wide.addEventListener('change',()=>{
    if (game.active) return;
    if (motion.wide.matches && root.dataset.playPage==='match') expandDetails(true);
    drawer(false);
  });
  function drawer(visible,focus=false) {
    if (motion.wide.matches) visible=false;
    window.demoLog?.emit('drawer',+visible);
    lobby.classList.toggle('show-nav',visible);
    navigation.syncCurrent();
    sidebar.inert=false;
    menu.setAttribute('aria-expanded',String(visible));
    const page=root.dataset.playPage;
    albums.inert=visible || page!=='albums';
    picker.inert=visible || page!=='picker';
    playBack.inert=visible;
    const outsideMatch=['chapter','albums','picker','online'].includes(page);
    chapter.drawer(visible);
    panel.inert = visible || outsideMatch || editing || learning || archive.active || ranking.active || !puzzles.hidden;
    puzzles.inert=visible;
    archive.drawer(visible);
    board.inert=visible || outsideMatch || ranking.active;
    onlineInfo.inert=visible || page==='chapter' || editing || learning || archive.active || !puzzles.hidden;
    lessons?.drawer(visible);
    editor.enable(editing && !visible);
    collection.inert=visible || !editing;
    menu.tabIndex = visible ? -1 : 0;
    root.querySelector('.phone-sound').inert=visible;
    if (focus) (visible ? sections.querySelector('[aria-current]') : menu).focus({preventScroll:true});
  }
  let editorOrigin,preparation;
  const done=root.querySelector('.army-done');
  const fillStatus=done.querySelector('.army-fill');
  function updateArmyStart() {
    const filled=model.cells.filter(Boolean).length;
    const pawns=model.cells.slice(0,8).filter(Boolean).length;
    const over=armyCost(model.cells)>armyLimit;
    const block=over?'budget':!readyArmy(model.cells)?'cells':'';
    if(preparation&&block&&!preparation.blocks.has(block)){
      preparation.blocks.add(block);
      window.demoLog?.emit('choice','armyBlock',block,filled);
    }
    done.disabled=!!preparation && !!block;
    fillStatus.hidden=!done.disabled && preparation?.side!=='b';
    fillStatus.textContent=over?'Превышен бюджет':!readyArmy(model.cells)?'Заполни пешек · '+pawns+'/8':preparation?.side==='b'?'Чёрные · '+filled+'/16':'Состав готов';
  }
  function prepareArmy(start,back=openMatch,side='w',white=null) {
    preparation={start,back,side,white,entered:window.demoLog?.activeMs,blocks:new Set(),committed:false};
    window.demoLog?.emit('choice','armyEditor',side,null);
    root.classList.add('preparing');
    done.querySelector('span').textContent='Начать';
    if (back===openMatch) editLineup(side);
    else select('armies');
    updateArmyStart();
  }
  function clearPreparation() {
    if(preparation&&!preparation.committed)window.demoLog?.emit('choice','armyExit',preparation.side,null);
    preparation=null;
    root.classList.remove('preparing');
    done.querySelector('span').textContent='Готово';
    updateArmyStart();
  }
  done.onclick=()=>{
    if (!preparation) return finishEditing();
    if (!readyArmy(model.cells)||armyCost(model.cells)>armyLimit) return;
    const {start,back,side,white}=preparation;
    const selected=model.cells.slice();
    preparation.committed=true;
    window.demoLog?.emit('choice','armyStart',armyCost(selected),preparation.side);
    const active=window.demoLog?.activeMs;
    if(active!=null&&preparation.entered!=null)window.demoLog.emit('choice','armyReadyMs',Math.max(0,active-preparation.entered),null);
    if (start===startConfiguredGame && state.mode==='friend' && side==='w' && !readyArmy(template('b'))) {
      picks.w=model.current;
      prepareArmy(start,back,'b',selected);
      return;
    }
    finishEditing();
    start(white ?? selected,white?selected:undefined);
  };
  let armyIsland,firstTrainingView=false;
  function openIsland(kind,button) {
    armyIsland={kind,button};
    openChapter(false,true);
  }
  function leaveChapter() {
    if (!armyIsland) {
      const first=firstTrainingView;
      firstTrainingView=false;
      returnToAlbums(progressAlbum);
      if (first) wifi.restore();
      return;
    }
    const {button}=armyIsland;
    select('armies',true);
    armyIsland=null;
    const origin=button.getClientRects().length?button:root.querySelector('.slot-help');
    if (collection.contains(origin) && collection.classList.contains('offstage')) restoreHelpFocus=origin;
    else origin?.focus({preventScroll:true});
  }
  const chapter=createProgression(root,lessonSource,tiles,gameSound,leaveChapter,(kind,practice)=>{
    select('learn',!!armyIsland);
    if (practice) return lessons.fromArmy(kind,leaveChapter);
    lessons.fromIsland(kind,finished=>openChapter(finished,!!armyIsland));
  });
  function playPage(page) {
    if (root.dataset.playPage==='chapter' && page!=='chapter') chapter.close();
    if (page) root.dataset.playPage=page;
    else delete root.dataset.playPage;
    window.demoLog?.emit('choice','playPage',page,null);
    onlineInfo.hidden=page!=='online' && state.mode!=='online';
    root.scrollTop=0;
  }
  function openMatch() {
    select('play',false,'match');
    if (motion.wide.matches) expandDetails(true);
  }
  function openFriends() {
    select('play',false,'picker');
    wifi.show('friends');
    playBack.setAttribute('aria-label','Назад');
  }
  const wifi=createWifi(picker,model,game,openFriends,()=>{
    selectOpponent('friend');
    openMatch();
  },online=>{
    wifiMatch=online?'online':'friend';
    selectOpponent('friend');
    openMatch();
  },(start,view)=>{
    const code=picker.querySelector('#room-pin').value;
    prepareArmy(start,()=>{
      select('play',false,'picker');
      wifi.show(view);
      if (view==='join') {
        const pin=picker.querySelector('#room-pin');
        pin.value=code;
        pin.dispatchEvent(new Event('input'));
      }
    });
  });
  startAlbum.onclick=()=>{
    const keyboard=startAlbum.matches(':focus-visible');
    select('play',false,'picker');
    if (keyboard) picker.querySelector('button').focus({preventScroll:true});
  };
  progressAlbum.onclick=()=>openChapter();
  armyAlbum.onclick=()=>armyTab.click();
  picker.addEventListener('click',event=>{
    const button=event.target.closest('[data-opponent]');
    if (!button || picker.inert) return;
    const keyboard=button.matches(':focus-visible');
    const opponent=button.dataset.opponent;
    if (opponent==='friend') openFriends();
    else if (opponent==='online') prepareArmy(wifi.search,()=>select('play',false,'picker'));
    else {
      selectOpponent(opponent);
      openMatch();
    }
    if (keyboard) playBack.focus({preventScroll:true});
  });
  function openChapter(finished=false,viaIsland=false) {
    select('progress',viaIsland);
    chapter.open(finished,armyIsland?.kind);
  }
  function returnToAlbums(button) {
    select('play');
    button.focus({preventScroll:true});
  }
  function returnToPicker() {
    if (root.dataset.playPage==='match' && state.mode==='friend') return openFriends();
    const opponent=root.dataset.playPage==='online'?'online':state.mode;
    select('play',false,'picker');
    picker.querySelector('[data-opponent='+opponent+']').focus({preventScroll:true});
  }
  playBack.onclick=()=>{
    if (editing) return finishEditing();
    if (root.dataset.playPage==='picker') {
      if (!wifi.back()) returnToAlbums(startAlbum);
      else if (picker.dataset.view==='opponents') playBack.setAttribute('aria-label','В главное меню');
      return;
    }
    returnToPicker();
  };
  function select(section,viaIsland=false,playView='albums') {
    if (preparation && section!=='armies' && section!=='learn' && !viaIsland) clearPreparation();
    if (root.dataset.playPage==='picker' && !wifiMatch) wifi.cancel();
    if (playView==='picker') wifi.show('opponents');
    restoreHelpFocus=null;
    if (viaIsland && section==='progress' && !motion.wide.matches) navigation.select('learn');
    else if (!motion.wide.matches || section!=='learn') navigation.select(section);
    const progress=section==='progress';
    if (progress) section='play';
    window.demoLog?.emit('screen',progress?'progress':section);
    syncMotion();
    if (!viaIsland) armyIsland=null;
    if (section==='armies' && !editing && !viaIsland) editorOrigin=root.dataset.playPage;
    learning = section==='learn';
    editing=section==='armies';
    playPage(progress?'chapter':section==='play'?playView:editing?'army':null);
    playBack.setAttribute('aria-label',editing?'Назад':playView==='picker'?'В главное меню':'К выбору соперника');
    if (section==='play') syncPicks.forEach(sync=>sync());
    if (pageTurn.goal!==+editing) {
      if (motion.wide.matches) pageTurn.aim(+editing);
      else pageTurn.snap(+editing);
    }
    puzzles.hidden=section!=='puzzles';
    root.classList.toggle('puzzling',!puzzles.hidden);
    playing = section==='play' || editing || learning || section==='profile' || section==='leaders' || !puzzles.hidden;
    root.classList.toggle('learning',learning);
    if (learning) prepareLessons();
    lessons?.enable(learning);
    root.classList.toggle('editing',editing);
    if (!editing) showHint(section);
    root.inert = !playing;
    if (section==='play' || editing) showArmy();
    archive.enable(section==='profile');
    ranking.select(section);
    drawer(!playing);
    root.scrollTop=0;
  }
  function finishEditing() {
    if (preparation) {
      const {back}=preparation;
      if (back===openMatch && state.mode==='friend') picks[preparation.side]=model.current;
      return back();
    }
    if (editorOrigin!=='match') return returnToAlbums(armyAlbum);
    openMatch();
    home.focus({preventScroll:true});
  }
  function editLineup(side='w') {
    const index=state.mode==='friend'?picks[side]:undefined;
    select('armies');
    if (editing && index!==undefined) collection.querySelectorAll('.squads button')[index].click();
  }
  configure.onclick=()=>editLineup();
  home.onclick=()=>configure.click();
  // A tap on a home square opens that exact piece, including the flipped black view.
  formation.addEventListener('click',event=>{
    if (editing || learning || game.active || state.mode==='online' || panel.inert) return;
    const cell=event.target.closest('[data-cell]');
    if (!cell) return;
    const i=Number(cell.dataset.cell);
    const index=color()==='black'?(i<8?7-i:23-i):i;
    configure.click();
    if (editing) army[index].cell.click();
  });
  sidebar.querySelector('.close-nav').onclick=()=>drawer(false,true);
  sidebar.addEventListener('click',event=>{
    const button = event.target.closest('[data-section]');
    if (!button) return;
    const focus = button.matches(':focus-visible');
    const section=button.dataset.section;
    if (section==='play' && motion.wide.matches && root.dataset.playPage==='albums') startAlbum.click();
    else if (section==='armies' && motion.wide.matches && root.dataset.playPage==='match') editLineup();
    else if (section==='progress') openChapter();
    else select(section);
    if (playing && focus && !sections.contains(button)) menu.focus({preventScroll:true});
  });
  menu.addEventListener('click',()=>select('profile'));
  root.addEventListener('click',event=>{
    if (event.target===root && playing && lobby.classList.contains('show-nav')) drawer(false,true);
  });
  if(window.replayView)Object.assign(window.replayView,{drawer,expandDetails,
    progression(){if(root.dataset.playPage!=='chapter')openChapter()},
    playPage(page){if(['albums','picker','match','online'].includes(page))select('play',false,page)},
    pickerView(view){wifi.show(view)},
    searchTime(seconds,estimate){wifi.replayTime(seconds,estimate)},
    army(current,teams){
      model.replay(current,teams);showArmy(true);if(editing)editor.refresh();
    }
  });
  drawer(false);
  return {
    enter() {
      const firstTraining=window.demoLog?.openFirstTraining;
      if (firstTraining) {
        firstTrainingView=true;
        openChapter();
        window.demoLog.firstTrainingOpened();
      } else if (motion.wide.matches) select('play');
      else if (navigation.section==='progress') openChapter();
      else select(navigation.section);
      root.scrollTop = panel.scrollTop = 0;
      if (!firstTraining) wifi.restore();
    },
    idle() {
      // Warm up the hidden catalogue only after the presentation and the
      // first paint. A direct tap always uses the same synchronous path.
      if (motion.phone.matches && !lessons && window.requestIdleCallback) {
        setTimeout(()=>requestIdleCallback(deadline=>{
          if (deadline.timeRemaining()>18 && !document.hidden && !lobby.hidden && !lobby.inert &&
              motion.phone.matches && !game.active && !root.matches('.editing,.viewing-history,.learning,.puzzling')) prepareLessons();
        }),600);
      }
    },
    focus() {
      (sidebar.inert ? menu : sections.querySelector('[aria-current]')).focus({preventScroll:true});
    },
    escape(event) {
      if (game.active) return game.escape(event);
      if (!lobby.classList.contains('show-nav')) {
        if (archive.escape()) return true;
        if (editing) {finishEditing();return true}
        if (root.dataset.playPage==='chapter') {chapter.back();return true}
        if (root.dataset.playPage==='picker') {playBack.click();return true}
        if (root.dataset.playPage==='match' || root.dataset.playPage==='online') {
          returnToPicker();
          return true;
        }
      }
      if (learning && lessons?.escape()) return true;
      if (!playing || !lobby.classList.contains('show-nav')) return false;
      drawer(false,true);
      return true;
    }
  };
}

function createRanking(root) {
  const screen=root.querySelector('.rating-screen');
  const status=screen.querySelector('.rank-status');
  const table=screen.querySelector('.rating-table'), body=table.tBodies[0];
  const retry=screen.querySelector('.rating-retry');
  const mmr=root.querySelectorAll('[data-mmr]');
  const place=screen.querySelector('.rating-place'), games=screen.querySelector('.rating-games');
  let request=0;
  function showRating(player) {
    if (!player) return;
    for (const value of mmr) value.textContent=player.rating;
    games.textContent=player.games;
  }
  function render({leaders,me}) {
    showRating(me);
    place.textContent=me?.place ?? '—';
    body.replaceChildren();
    for (const row of leaders) {
      const entry=body.insertRow();
      if (row.me) entry.className='my-rank';
      entry.insertCell().textContent=row.place;
      const player=entry.insertCell();
      const identity=document.createElement('div');
      identity.className='rating-player';
      const look=row.me && window.playerProfile?window.playerProfile.appearance:profileLook(row);
      const avatar=document.createElement('span');
      avatar.className='rating-avatar';
      avatar.dataset.profileColor=look.color;
      const art=new Image();
      art.src=pieceArt('w',look.avatar);
      art.alt='';
      art.loading='lazy';
      avatar.append(art);
      const name=document.createElement('span');
      name.textContent=row.name;
      identity.append(avatar,name);
      player.append(identity);
      entry.insertCell().textContent=row.rating;
      entry.insertCell().textContent=row.games;
    }
    table.hidden=!leaders.length;
  }
  async function load() {
    const id=++request;
    const cached=window.playerProfile?.cachedLeaderboard;
    if (cached && table.hidden) render(cached);
    retry.hidden=true;
    status.textContent=cached?'Обновляем таблицу…':'Загружаем лидеров…';
    try {
      const data=await window.playerProfile.leaderboard();
      if (id!==request) return;
      render(data);
      status.textContent=data.me && data.me.games<3?'Рейтинговые партии · '+data.me.games+' из 3 для таблицы лидеров':
        !data.leaders.length?'В таблице пока нет игроков.':'';
    } catch (error) {
      if (id!==request) return;
      status.textContent=cached?'Нет связи. Показана сохранённая таблица.':
        error.code==='cloud-unconfigured'?'В этой сборке не настроено подключение к Supabase.':
        'Таблица недоступна. Проверь подключение и попробуй снова.';
      retry.hidden=false;
    }
  }
  addEventListener('online',()=>{if (!screen.hidden) void load()});
  retry.onclick=load;
  return {
    get active(){return !screen.hidden},
    select(section) {
      ++request;
      screen.hidden=section!=='leaders';
      root.classList.toggle('viewing-leaders',!screen.hidden);
      if (section==='profile') {
        showRating(window.playerProfile?.cachedRating);
        const id=request;
        void window.playerProfile?.myRating().then(player=>{if (id===request) showRating(player)}).catch(()=>{});
      } else if (section==='leaders') {
        showRating(window.playerProfile?.cachedRating);
        screen.scrollTop=0;
        void load();
      }
    }
  };
}

function bindProfileAppearance(root) {
  const banner=root.querySelector('.profile-banner');
  const trigger=banner.querySelector('.profile-avatar-button');
  const dialog=root.querySelector('.profile-appearance');
  const form=dialog.querySelector('form'), preview=dialog.querySelector('.appearance-preview');
  const notice=dialog.querySelector('.appearance-status');
  let draft;
  function paint(element,look) {
    element.dataset.profileColor=look.color;
    element.querySelector('img').src=pieceArt('w',look.avatar);
  }
  function showSaved() {
    const look=window.playerProfile?.appearance || profileLook();
    paint(banner,look);
    banner.closest('.archive').dataset.profileColor=look.color;
  }
  function showDraft() {
    paint(preview,draft);
    for (const option of dialog.querySelectorAll('[data-look-key]')) {
      option.setAttribute('aria-pressed',String(draft[option.dataset.lookKey]===option.value));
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
    button.onclick=()=>{
      draft[key]=value;
      showDraft();
    };
    target.append(button);
  }
  const colors=dialog.querySelector('.appearance-colors');
  for (const [value,label] of Object.entries(profileColors)) addOption(colors,'color',value,label);
  const figures=dialog.querySelector('.appearance-figures');
  for (const [value,{name,enabled}] of Object.entries(armyCatalog)) {
    if (enabled!==false) addOption(figures,'avatar',value,name);
  }
  dialog.addEventListener('keydown',event=>{if (event.key==='Escape') event.stopPropagation()});
  trigger.onclick=()=>{
    draft={...(window.playerProfile?.appearance || profileLook())};
    notice.textContent='';
    showDraft();
    dialog.showModal();
  };
  form.onsubmit=event=>{
    if (event.submitter?.value!=='save') return;
    event.preventDefault();
    try {window.playerProfile.saveAppearance(draft);dialog.close()}
    catch {notice.textContent='Не удалось сохранить оформление на устройстве.'}
  };
  addEventListener('profile-appearance',showSaved);
  showSaved();
}

function setupDock(lobby,navigation) {
  const root=lobby.querySelector('.game-setup');
  const sidebar=lobby.querySelector('.sidebar');
  const audio=root.querySelector('.audio');
  const speaker=root.querySelector('.phone-sound');
  const feedbackSlot=root.querySelector('.profile-feedback');
  const name=root.querySelector('.profile-name');
  bindProfileAppearance(root);
  function updateName() {
    name.querySelector('span').textContent=window.demoLog?.nick || 'Игрок';
  }
  updateName();
  name.onclick=()=>document.getElementById('demo-access')?.click();
  document.getElementById('demo-notice')?.addEventListener('close',updateName);
  addEventListener('profile-status',updateName);
  const apply=root.querySelector('.apply-profile');
  addEventListener('profile-progress-restored',()=>{apply.hidden=false});
  apply.onclick=()=>location.reload();
  const marker=document.createElement('span');
  marker.className='dock-marker';
  marker.setAttribute('aria-hidden','true');
  const nav=sidebar.querySelector('.sections');
  const brand=sidebar.querySelector('.brand'),idea=sidebar.querySelector('.idea');
  const stack=sidebar.querySelector('.nav-stack');
  const secondary=document.createElement('div');
  secondary.hidden=true;
  sidebar.append(secondary);
  const [play,armies,puzzles,learn,leaders,profile]=nav.querySelectorAll('button');
  function arrange() {
    learn.dataset.section=motion.wide.matches?'progress':'learn';
    if (motion.wide.matches) {
      marker.remove();
      stack.before(brand);
      sidebar.append(idea);
      nav.append(play,armies,puzzles,learn,leaders,profile);
    } else {
      secondary.append(armies,puzzles,learn,brand);
      feedbackSlot.append(idea);
      nav.append(marker,leaders,play,profile);
    }
    navigation.syncCurrent();
    navigation.align();
  }
  function syncAudio() {
    const on=audio.getAttribute('aria-pressed');
    speaker.setAttribute('aria-pressed',on);
  }
  speaker.onclick=()=>audio.click();
  // Chrome can suppress the next synthetic click right after a fast board
  // drag. Handle a tap inside this fixed button once, keeping native clicks
  // for keyboard, assistive technology and mouse.
  speaker.addEventListener('touchend',event=>{
    if (!event.cancelable || event.touches.length || event.changedTouches.length!==1) return;
    const {clientX,clientY}=event.changedTouches[0];
    if (!speaker.contains(document.elementFromPoint(clientX,clientY))) return;
    event.preventDefault();
    speaker.click();
  },{passive:false});
  syncAudio();
  audio.addEventListener('click',syncAudio);
  try {root.classList.toggle('hide-coordinates',localStorage.getItem('pomorok.phone.coordinates')==='false')} catch {}
  motion.wide.addEventListener('change',arrange);
  arrange();

  const labels=['Совет','Отменить','Вернуть','Заново','В меню'];
  root.querySelectorAll('.duel-tools button span').forEach((label,i)=>{
    const full=label.textContent;
    const button=label.closest('button');
    label.textContent=labels[i];
    button.setAttribute('aria-label',full);
  });

  // A modal blocks touch and keyboard input even over a promotion dialog.
  // Do not request fullscreen or change the user's system rotation setting.
  const landscape=matchMedia('(pointer:coarse) and (orientation:landscape) and (max-height:600px)');
  const notice=document.querySelector('.rotate-phone');
  const gameDialog=root.querySelector('.game-dialog');
  function checkOrientation() {
    if (!landscape.matches || lobby.hidden) {
      if (notice.open) notice.close();
      return;
    }
    if (notice.open && gameDialog.open) notice.close();
    if (!notice.open) notice.showModal();
  }
  notice.oncancel=e=>e.preventDefault();
  notice.onkeydown=e=>e.stopPropagation();
  landscape.addEventListener('change',checkOrientation);
  const rotation=new MutationObserver(checkOrientation);
  rotation.observe(lobby,{attributes:true,attributeFilter:['hidden']});
  rotation.observe(gameDialog,{attributes:true,attributeFilter:['open']});
  checkOrientation();
}
