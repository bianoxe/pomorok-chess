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

function createSetup(lobby, gameSound) {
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
  const narrow = matchMedia('(max-width:940px)');
  const sections = sidebar.querySelector('.sections');
  const launch = panel.querySelector('.launch');
  const details=panel.querySelector('.details-toggle');
  const links=panel.querySelector('.play-links');
  links.querySelector('.play-guide').onclick=()=>sections.querySelector('[data-section=learn]').click();
  const unknown=board.querySelector('.unknown');
  const dice=panel.querySelector('[data-policy=auto] svg').cloneNode(true);
  const rival=board.querySelector('.rival-tag');
  const home=board.querySelector('.preview-edit');
  rival.prepend(dice);
  unknown.append(dice.cloneNode(true));
  for (let i=0;i<16;i++) {
    const token=document.createElement('i');
    token.textContent='?';
    unknown.append(token);
  }
  rival.setAttribute('aria-expanded','false');
  rival.onclick=()=>details.click();
  const drawerPanel=panel.querySelector('.match-drawer');
  function expandDetails(on) {
    window.demoLog?.emit('details',+on);
    drawerPanel.inert=!on;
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
  const playTab=sections.querySelector('[data-section=play]');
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
  function guidePicker(picker,selected) {
    if (!guiding) return;
    armyTab.removeAttribute('aria-description');
    if (selected!==null) {
      const card=picker.querySelector('.piece-card:not(.equipped,.unavailable)');
      if (card) {
        hint.hidden=true;
        card.append(pointer);
        return model.cells[selected]?'Выбери замену':'Выбери фигуру';
      }
    }
    // A full budget or a unique piece can rule out every replacement on a square.
    const index=[3,4,2,5,1,6,0,7,11,12,10,13,9,14,8,15].find(i=>
      model.cells[i] && armyGroup(i).pieces.some(kind=>{
        if (kind===model.cells[i]) return false;
        const result=model.preview({kind,from:null},i);
        return result && !result.blocked;
      }));
    hint.hidden=false;
    hint.textContent=selected===null?'Нажми на любую фигуру':'Выбери другую фигуру на доске';
    army[index ?? 12].cell.append(pointer);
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
    const enabled=!motion.reduced.matches && playTab.hasAttribute('aria-current');
    for (const el of [panel,board]) el.classList.toggle('with-play-motion',enabled);
  }
  motion.reduced.addEventListener('change',syncMotion);
  syncMotion();
  const picks={};
  const tracks=panel.querySelectorAll('[data-army]');
  for (const track of tracks) addArmyButtons(track);
  const slot=key=>picks[key]??model.current;
  const template=key=>model.template(slot(key));
  function overBudgetSlot() {
    if (state.mode==='online') return;
    const selected=state.mode==='friend' ? [slot('w'),slot('b')] : [model.current];
    if (state.mode==='bot' && state.policy==='custom') selected.push(slot('bot'));
    return selected.find(i=>model.templateCost(i)>model.limit);
  }
  function playerArmy() {
    if (editing) return model.cells;
    return state.mode==='friend'?template('w'):model.cells;
  }
  function opponentArmy() {
    if (state.mode==='friend') return template('b');
    if (state.mode!=='bot') return null;
    switch (state.policy) {
      case 'mirror': return model.cells.slice();
      case 'custom': return template('bot');
      default: return null;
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
    unknown.hidden=editing || learning || state.mode!=='bot' || !!opponent;
    unknown.classList.toggle('pale',color()==='black');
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
  const openPlay=()=>sections.querySelector('[data-section=play]').click();
  const archive=createHistory(root,board,lessonSource,openPlay,saved=>game.resume(saved,openPlay));
  let lessons;
  function prepareLessons() {
    lessons??=createPieceGuide(root,board,lessonSource,gameSound);
  }
  let learning=false;
  const game = createGame(lobby, gameSound, ()=>{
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
    const rookie=document.createElement('i');
    rookie.className='rookie';
    rookie.hidden=true;
    cell.append(rookie);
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
    army.push({cell,pieces,rookie,royal:i===11 || i===12,delay:col*.055+(i<8 ? .075 : 0),phase:-1});
  }
  function paint(animateChanges=false) {
    refreshPair();
    const cells=playerArmy();
    const view=+(color()==='black');
    army.forEach((unit,i)=>{
      const kinds = [cells[i],cells[i<8 ? 7-i : 23-i]];
      unit.cell.classList.toggle('vacant',!kinds[view]);
      unit.royal = kinds[0]!==kinds[1];
      unit.rookie.hidden=kinds[view]!=='chicken';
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
      const visiblePiece=unit.pieces[+(reveal>=.5)];
      unit.rookie.hidden=visiblePiece.hidden || visiblePiece.dataset.kind!=='chicken';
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
    const over=overBudgetSlot();
    panel.classList.toggle('repair',over!==undefined);
    const action=over!==undefined?'Исправить армию '+(over+1)+' · +'+(model.templateCost(over)-model.limit):
      state.mode==='online'?'Онлайн · скоро':state.mode==='friend'?'Играть вдвоём':'Играть с ботом';
    launch.querySelector('span').textContent=action;
    launch.setAttribute('aria-label',action);
    const name=over!==undefined?'Вне лимита':'Изменить фигуры';
    const note=over!==undefined?'Армия '+(over+1)+' · '+model.templateCost(over)+' из '+model.limit:
      state.mode==='friend'?'Белые · Армия '+(slot('w')+1):'Армия '+(model.current+1);
    details.querySelector('span').textContent=state.mode==='friend'?'Выбрать армии':'Настройки бота';
    details.setAttribute('aria-label',state.mode==='friend'?'Выбрать армии белых и чёрных':'Настройки бота — сложность и фигуры');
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
    home.querySelector('span').textContent=local?'Белые ходят первыми':black?'Ты играешь чёрными':'Ты играешь белыми';
    home.classList.toggle('dark',black);
    home.setAttribute('aria-label',home.querySelector('span').textContent+'. '+name);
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
      'Начальная расстановка '+(black?'чёрных':'белых')+' фигур'+(unknown.hidden?'':', случайная армия бота'));
    formation.setAttribute('aria-hidden',String(!editing));
    if (immediate || still()) changeSide.snap(+black);
    else if (changeSide.goal!==+black) {
      if (motion.phone.matches && !editing) turnPhoneArmy(black);
      else if (motion.phone.matches) changeSide.snap(+black);
      else changeSide.aim(+black);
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
  // On phones the board and settings share one column. Reserve exactly
  // the height of the controls, including wrapped text and font changes.
  new ResizeObserver(([entry])=>{
    if (motion.phone.matches) return;
    const height = entry.borderBoxSize?.[0]?.blockSize ?? panel.offsetHeight;
    root.style.setProperty('--match-height',Math.ceil(height)+'px');
  }).observe(panel);
  const friendSettings=panel.querySelector('.friend-options');
  const infinite=panel.querySelector('[data-time=infinite]');
  function updateMode() {
    const friend = state.mode==='friend';
    const vsBot = state.mode==='bot';
    const online=!friend && !vsBot;
    panel.classList.toggle('online',online);
    onlineInfo.hidden=!online;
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
    buttons.forEach((button,i)=>{
      button.addEventListener('click',()=>{
        if (slide.goal===i) return;
        mark(i);
        window.demoLog?.emit('choice',key,button.dataset[key],track.dataset.army||'');
        choose(button.dataset[key]);
      });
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
    return mark;
  }
  updateMode();
  for (const key of ['mode','time','side','policy']) {
    const track=panel.querySelector('[data-'+key+']').parentElement;
    bindChoices(track,key,0,value=>{
      state[key]=value;
      if (key==='time') return;
      if (key==='mode') updateMode();
      if (key==='policy') {
        panel.querySelector('#bot-templates').inert=value!=='custom';

      }
      showArmy();
    });
  }
  const syncPicks=[];
  for (const track of tracks) {
    const key=track.dataset.army;
    const mark=bindChoices(track,'slot',model.current,value=>{
      picks[key]=Number(value);
      showArmy();
    });
    syncPicks.push(()=>{if (picks[key]===undefined) mark(model.current,true)});
  }
  launch.addEventListener('click',()=>{
    if (state.mode==='online') return;
    root.scrollTop=0;
    const local=state.mode==='friend';
    const options={variant:'army',local,side:color()};
    if (local) options.time=state.time==='infinite'?null:Number(state.time);
    else options.level=levelInput.valueAsNumber;
    if (overBudgetSlot()!==undefined) return configure.click();
    options.army=playerArmy().slice();
    if (local) options.secondArmy=opponentArmy();
    else options.botArmy=opponentArmy();
    game.start(options);
  });

  const editor = createArmyEditor({root,army,model,paint,guidePicker,finishHint});
  showArmy(true);
  model.watch(()=>{
    if (editing) editor.refresh();
    else if (!game.active) showArmy();
  });
  // Both screens follow one reversible timeline, with a clean hand-off at its midpoint.
  const collection = root.querySelector('.collection');
  const pageTurn = motion.spring(v=>{
    const t=Math.min(1,Math.max(0,v));
    const enter=Math.max(0,t*2-1), exit=Math.max(0,1-t*2);
    panel.style.opacity=exit;
    collection.style.opacity=enter;
    // A transparent grid item can still extend the scrollable area on phones.
    panel.classList.toggle('offstage',exit===0);
    collection.classList.toggle('offstage',enter===0);
    collection.style.setProperty('--arrive',1-enter);
  },190,25);
  pageTurn.snap(0);
  // Keep the existing navigation intact on desktop. On narrow displays
  // it opens over the preview, with the same buttons and keyboard behaviour.
  function drawer(open,focus=false) {
    const visible = narrow.matches && open;
    window.demoLog?.emit('drawer',+visible);
    lobby.classList.toggle('show-nav',visible);
    sidebar.inert = narrow.matches && !motion.phone.matches && !visible;
    menu.setAttribute('aria-expanded',String(visible));
    panel.inert = visible || editing || learning || archive.active || !puzzles.hidden;
    puzzles.inert=visible;
    archive.drawer(visible);
    board.inert=visible;
    onlineInfo.inert=visible || editing || learning || archive.active || !puzzles.hidden;
    lessons?.drawer(visible);
    editor.enable(editing && !visible);
    collection.inert=visible || !editing;
    menu.tabIndex = visible ? -1 : 0;
    root.querySelector('.phone-sound').inert=visible;
    if (focus) (visible ? sections.querySelector('[aria-current]') : menu).focus({preventScroll:true});
  }
  let budgetRepair=null;
  let fromEditor=false;
  const lessonLink=root.querySelector('.slot-lesson');
  lessonLink.onclick=()=>{
    const kind=lessonLink.dataset.kind;
    if (!kind) return;
    fromEditor=true;
    sections.querySelector('[data-section=learn]').click();
    lessons.fromArmy(kind,()=>{
      sections.querySelector('[data-section=armies]').click();
      lessonLink.focus({preventScroll:true});
    });
  };
  function select(section) {
    window.demoLog?.emit('screen',section);
    syncMotion();
    // Opening an opponent's expensive template must not equip it for the player.
    if (section!=='learn') fromEditor=false;
    if (budgetRepair && section!=='armies' && !fromEditor) {
      if (model.current===budgetRepair.index)
        collection.querySelectorAll('.squads button')[budgetRepair.previous].click();
      budgetRepair=null;
    }
    learning = section==='learn';
    editing=section==='armies';
    if (!editing && (!motion.phone.matches || section==='play')) syncPicks.forEach(sync=>sync());
    if (motion.phone.matches) {
      // Phone pages animate locally. Avoid rewriting inherited styles across every card.
      if (pageTurn.goal!==+editing) pageTurn.snap(+editing);
    } else if (pageTurn.goal!==+editing) pageTurn.aim(+editing);
    puzzles.hidden=section!=='puzzles';
    root.classList.toggle('puzzling',!puzzles.hidden);
    playing = section==='play' || editing || learning || section==='history' || !puzzles.hidden;
    root.classList.toggle('learning',learning);
    if (learning) prepareLessons();
    lessons?.enable(learning);
    root.classList.toggle('editing',editing);
    if (!editing) showHint(section);
    root.inert = !playing;
    if (section==='play' || editing) showArmy();
    archive.enable(section==='history');
    drawer(!playing);
    root.scrollTop=0;
  }
  function finishEditing() {
    sections.querySelector('[data-section=play]').click();
    configure.focus({preventScroll:true});
  }
  configure.onclick=()=>{
    const over=overBudgetSlot();
    const index=over ?? (state.mode==='friend'?picks.w:undefined);
    if (over!==undefined && over!==model.current) budgetRepair={index,previous:model.current};
    sections.querySelector('[data-section=armies]').click();
    if (editing && index!==undefined) collection.querySelectorAll('.squads button')[index].click();
  };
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
  sections.addEventListener('click',event=>{
    const button = event.target.closest('[data-section]');
    if (!button || button.dataset.section==='settings') return;
    const focus = narrow.matches && button.matches(':focus-visible');
    select(button.dataset.section);
    if (playing && focus) menu.focus({preventScroll:true});
  });
  narrow.addEventListener('change',()=>{if (!game.active) drawer(!playing)});
  motion.phone.addEventListener('change',()=>{if (!game.active) drawer(!playing)});
  menu.addEventListener('click',()=>drawer(true,true));
  root.addEventListener('click',event=>{
    if (event.target===root && playing && lobby.classList.contains('show-nav')) drawer(false,true);
  });
  if(window.replayView)Object.assign(window.replayView,{drawer,expandDetails,
    army(current,teams){
      model.replay(current,teams);showArmy(true);if(editing)editor.refresh();
    }
  });
  drawer(false);
  return {
    enter() {
      select(sections.querySelector('[aria-current]').dataset.section);
      root.scrollTop = panel.scrollTop = 0;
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
        if (!learning && playing && !panel.inert && panel.classList.contains('expanded')) {
          expandDetails(false);
          details.focus({preventScroll:true});
          return true;
        }
      }
      if (learning && lessons?.escape()) return true;
      if (!narrow.matches || !playing || !lobby.classList.contains('show-nav')) return false;
      drawer(false,true);
      return true;
    }
  };
}

function setupPhone(lobby) {
  const root=lobby.querySelector('.game-setup');
  const sidebar=lobby.querySelector('.sidebar');
  const audio=root.querySelector('.audio');
  const speaker=root.querySelector('.phone-sound');
  const settings=sidebar.querySelector('[data-section=settings]');
  const options=document.createElement('div');
  options.className='phone-only phone-options';
  options.id='phone-options';
  options.hidden=true;
  options.innerHTML='<button aria-pressed="true">Звук игры</button><button aria-pressed="true">Координаты доски</button>';
  // Keep the five navigation buttons mounted at the same coordinates, even
  // while the menu opens. Move only the extra controls into the sheet.
  const extras=document.createElement('div');
  extras.className='phone-only phone-menu';
  const close=sidebar.querySelector('.close-nav'), brand=sidebar.querySelector('.brand');
  const idea=sidebar.querySelector('.idea'), nav=sidebar.querySelector('.sections');
  const stack=sidebar.querySelector('.nav-stack');
  const preferences=document.createElement('dialog');
  preferences.className='preferences';
  preferences.setAttribute('aria-labelledby','prefs-title');
  preferences.innerHTML='<header><h2 id="prefs-title">Настройки</h2><button aria-label="Закрыть">×</button></header>';
  lobby.append(preferences);
  preferences.onkeydown=event=>event.stopPropagation();
  preferences.querySelector('button').onclick=()=>preferences.close();
  preferences.addEventListener('click',event=>{
    if (event.target!==preferences) return;
    const r=preferences.getBoundingClientRect();
    if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) preferences.close();
  });
  settings.addEventListener('click',()=>{
    if (!motion.phone.matches) preferences.showModal();
  });
  preferences.addEventListener('close',()=>window.demoLog?.emit('prefs',0));
  settings.addEventListener('click',()=>window.demoLog?.emit('prefs',+(!motion.phone.matches||!options.hidden)));
  function placeMenu() {
    if (motion.phone.matches) {
      if (settings.hasAttribute('aria-current')) nav.querySelector('[data-section=play]').click();
      preferences.close();
      options.hidden=true;
      settings.removeAttribute('aria-haspopup');
      extras.append(close,brand,settings,options,idea);
      sidebar.prepend(extras);
    } else if (extras.isConnected) {
      stack.before(close,brand);
      nav.append(settings);
      sidebar.append(idea);
      extras.remove();
    }
    if (!motion.phone.matches) {
      preferences.append(options);
      options.hidden=false;
      settings.setAttribute('aria-haspopup','dialog');
    }
  }
  motion.sheetSwipe(extras,()=>close.click());
  placeMenu();
  motion.phone.addEventListener('change',placeMenu);
  const [sound,coords]=options.children;
  function syncAudio() {
    const on=audio.getAttribute('aria-pressed');
    for (const button of [speaker,sound]) button.setAttribute('aria-pressed',on);
  }
  speaker.onclick=sound.onclick=()=>audio.click();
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
  function coordinates(on) {
    coords.setAttribute('aria-pressed',String(on));
    root.classList.toggle('hide-coordinates',!on);
  }
  coords.onclick=()=>{
    const on=coords.getAttribute('aria-pressed')!=='true';
    window.demoLog?.emit('coords',+on);
    coordinates(on);
    try {localStorage.setItem('pomorok.phone.coordinates',String(on))} catch {}
  };
  try {coordinates(localStorage.getItem('pomorok.phone.coordinates')!=='false')} catch {}
  function expand(value) {
    options.hidden=motion.phone.matches && !value;
    if (motion.phone.matches) {
      settings.setAttribute('aria-expanded',String(value));
      settings.setAttribute('aria-controls',options.id);
    } else {
      settings.removeAttribute('aria-expanded');
      settings.removeAttribute('aria-controls');
    }
  }
  sidebar.addEventListener('click',event=>{
    if (!motion.phone.matches || options.contains(event.target)) return;
    if (!settings.contains(event.target)) return expand(false);
    event.stopPropagation();
    expand(options.hidden);
    if (!options.hidden) options.scrollIntoView({block:'nearest'});
  },true);
  motion.phone.addEventListener('change',()=>expand(false));
  expand(false);

  const labels=['Совет','Отменить','Вернуть','Заново','В меню'];
  root.querySelectorAll('.duel-tools button span').forEach((label,i)=>{
    const full=label.textContent;
    const button=label.closest('button');
    function name() {
      label.textContent=motion.phone.matches?labels[i]:full;
      button.setAttribute('aria-label',full);
    }
    name();
    motion.phone.addEventListener('change',name);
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
