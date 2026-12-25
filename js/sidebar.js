'use strict';

function bindIconMotion(button) {
  const {spring, hover} = motion;
  const svg = button.querySelector('svg');
  const name = button.dataset.icon || button.dataset.section;
  const part = svg.querySelector('.hands,.sheet,.mane,.jewel');
  const group = svg.querySelector('g');
  const tilt = spring(v => {
    svg.style.transform = 'translateY('+(-1.5*v)+'px) scale('+(1+.09*v)+')';
  });
  const press = spring(v => {
    svg.style.scale = (1+.065*v)+' '+(1-.13*v);
  }, 570, 25);
  const twist = spring(v => {
    if (name === 'history') part.style.transform = 'rotate('+v+'deg)';
    if (name === 'settings') svg.style.rotate = v+'deg';
    if (name === 'learn') {
      const phase = v * Math.PI;
      part.style.transform = 'scale('+Math.cos(phase)+','+(1+.16*Math.sin(phase)**2)+')';
      part.style.opacity = Math.min(1,Math.abs(Math.sin(phase))*4);
    }
  }, 150, 20);

  // Impulses preserve both the position and the velocity of the preceding gesture.
  const bounce = spring((v,velocity) => {
    const a = Math.tanh(v);
    switch (name) {
      case 'idea':
        svg.style.rotate = 13*a+'deg';
        svg.style.setProperty('--spark',Math.min(1,Math.max(0,v*1.5)));
        break;
      case 'leaders':
        svg.style.rotate = -11*a+'deg';
        svg.style.translate = '0 '+(-4*a)+'px';
        break;
      case 'play':
        svg.style.translate = 5*a+'px 0';
        svg.style.rotate = -6*a+'deg';
        break;
      case 'learn':
        svg.style.translate = '0 '+(-4*a)+'px';
        svg.style.rotate = 9*a+'deg';
        break;
      case 'armies':
        svg.style.translate = '0 '+(-5*a)+'px';
        svg.style.rotate = -16*a+'deg';
        break;
      case 'knight':
        group.style.transform = 'rotate('+(-23*a)+'deg) scaleY('+(1+.12*a)+')';
        part.style.transform = 'rotate('+(a*9+Math.tanh(velocity/20)*a*17)+'deg)';
        break;
      case 'pawn':
        svg.style.translate = '0 '+(-7*a)+'px';
        break;
      case 'king':
        group.style.transform = 'rotate('+(a*12)+'deg) scaleY('+(1-.24*a)+')';
        part.style.transform = 'scale('+(1+.52*a)+')';
        part.style.fill = 'hsl('+(359+Math.max(0,a)*40)+' 100% '+(74+18*Math.max(0,a))+'%)';
        break;
      case 'puzzles':
        group.style.transform = 'translateY('+(-3*a)+'px) rotate('+(20*a)+'deg)';
        break;
    }
  }, name==='king'?195:280, name==='idea'?19:name==='king'?15:11);

  // Animate the whole icon on touch screens. Transforming a path inside
  // the SVG would invalidate its geometry on every frame.
  let tapAnimation;
  function gesture() {
    if (motion.reduced.matches) return;
    if (motion.phone.matches && name!=='idea') {
      // The dock animates the page, crown and play symbol independently.
      if (button.closest('.sections')) return;
      const pose={
        history:'rotate(-360deg)', settings:'rotate(60deg)',
        armies:'translateY(-4px) rotate(-15deg)', puzzles:'translateY(-3px) rotate(19deg)',
        knight:'rotate(-22deg) scaleY(1.12)', pawn:'translateY(-6px)',
        king:'rotate(12deg) scaleY(.8)'
      }[name];
      tapAnimation?.cancel();
      const frames=name==='history' ? ['rotate(0deg)',pose] :
        ['scale(1.05,.9)',pose,'translateY(1px) scale(1.03,.97)','none'];
      tapAnimation=svg.animate({transform:frames},{duration:390,easing:'ease-out'});
      return;
    }
    if (name === 'settings') twist.aim(twist.goal+60,-70);
    else if (name === 'history') {
      twist.aim(twist.goal-360,190);
    }
    else if (button.dataset.section === 'progress') bounce.aim(0,28);
    else if (name === 'learn') twist.aim(twist.goal+1);
    else bounce.aim(0,28);
  }
  hover(button,on => {
    tilt.aim(on ? 1 : 0);
    if (on) gesture();
  });
  button.addEventListener('pointerdown',() => {
    if (!motion.phone.matches) press.aim(1);
  });
  for (const type of ['pointerup','pointerleave','pointercancel','blur']) {
    button.addEventListener(type,() => press.aim(0));
  }
  button.addEventListener('click',() => {
    if (!motion.phone.matches) press.aim(0,-12);
    gesture();
  });
}

function createSidebar(root) {
  const {spring} = motion;
  bindIconMotion(root.querySelector('.idea'));
  const nav = root.querySelector('.sections');
  const tile = nav.querySelector('.selection');
  const buttons = [...nav.querySelectorAll('button')];
  let selected = nav.querySelector('[aria-current]');
  let section = selected.dataset.section;
  // Keep the actual page when the profile sheet covers it or the phone turns.
  function syncCurrent() {
    const tab=name=>buttons.find(button=>button.dataset.section===name);
    let current=tab(section);
    if (!motion.wide.matches) {
      current=['leaders','profile'].includes(section)?tab(section):tab('play');
    } else {
      if (section==='learn') current=tab('progress') || tab('learn');
      if (!current) current=tab('play');
      if (selected!==current) {
        selected=current;
        const row=rows[buttons.indexOf(selected)];
        if (row) slide.aim(row.top);
      }
    }
    const previous=root.querySelector('.sidebar [data-section][aria-current]');
    if (current===previous) return;
    previous?.removeAttribute('aria-current');
    current.setAttribute('aria-current','page');
  }
  function select(page) {
    section=page;
    syncCurrent();
  }
  let rows = [];
  // The ink and white lettering share the same moving edge. No layout
  // reads in a frame, even when traversing the gap above Settings.
  const slide = spring((y,velocity) => {
    const last = rows.at(-1);
    if (!last) return;
    const entering = Math.min(1,Math.max(0,(y-last.top+last.height)/last.height));
    const speed = Math.tanh(velocity/(last.height*13));
    tile.style.setProperty('--bar-inset',(.9 - .27*entering)+'em');
    tile.style.setProperty('--trail',-speed*24+'%');
    tile.style.setProperty('--stretch',1+Math.abs(speed)*.64);
    tile.style.right = last.gutter*entering+'px';
    tile.style.transform = 'translate3d(0,'+y+'px,0)';
    for (const row of rows) {
      const top = y-row.top-row.padding;
      const bottom = -top-row.padding*2;
      const clip = top>=row.line || bottom>=row.line ? '100% 0 0'
        : Math.max(0,top)+'px 0 '+Math.max(0,bottom)+'px';
      if (row.clip !== clip) {
        row.label.style.setProperty('--clip',clip);
        row.clip = clip;
      }
    }
  }, 420, 37);
  const pulse = spring(v => {
    tile.style.setProperty('--pulse',1-.47*Math.tanh(v));
  }, 390, 15);
  const glimmer = spring(v => {
    tile.style.setProperty('--sheen',(-100*Math.cos(v*Math.PI))+'%');
  },145,23);
  function align() {
    if (root.hidden || !motion.wide.matches) return;
    rows = buttons.map(button => {
      const label = button.querySelector('.section-label');
      const height = button.offsetHeight, line = label.offsetHeight;
      return {label,height,line,padding:(height-line)/2,top:button.offsetTop,
        gutter:nav.clientWidth-button.offsetWidth};
    });
    slide.snap(rows[buttons.indexOf(selected)].top);
  }
  const observer = new ResizeObserver(align);
  observer.observe(nav);
  observer.observe(buttons[0]);
  observer.observe(buttons.at(-1));
  buttons.forEach((button,index) => {
    const text = button.lastChild;
    const label = document.createElement('span');
    const white = document.createElement('span');
    label.className = 'section-label';
    white.setAttribute('aria-hidden','true');
    label.textContent = white.textContent = text.textContent.trim();
    label.append(white);
    text.replaceWith(label);
    button.style.setProperty('--lag',70+index*26+'ms');
    bindIconMotion(button);
    button.addEventListener('click',() => {
      if (motion.wide.matches) {
        pulse.aim(0,36);
        glimmer.aim(glimmer.goal+1);
      }
    });
  });
  nav.addEventListener('keydown',event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const visible=[...nav.querySelectorAll('button')];
    const index = visible.indexOf(event.target);
    const destinations = {
      ArrowUp: (index + visible.length - 1) % visible.length,
      ArrowDown: (index + 1) % visible.length,
      ArrowLeft: (index + visible.length - 1) % visible.length,
      ArrowRight: (index + 1) % visible.length,
      Home: 0,
      End: visible.length - 1
    };
    if (!Object.hasOwn(destinations, event.key)) return;
    event.preventDefault();
    visible[destinations[event.key]].focus();
  });

  const light = root.querySelector('.sun');
  const hills = root.querySelector('.foothills');
  const peaks = root.querySelector('.range');
  const pan = spring(v => {
    hills.style.transform = 'translateX('+(-19*v)+'px)';
    peaks.style.transform = 'translateX('+(-8*v)+'px)';
    light.style.translate = v*8+'% 0';
  },55,15);
  const horizon = spring(v => {
    light.style.rotate = v*12+'deg';
  },43,13);
  root.addEventListener('pointermove',e => {
    if (e.pointerType !== 'mouse') return;
    const strength = 1;
    pan.aim((e.clientX/innerWidth*2-1)*strength);
    horizon.aim((e.clientY/innerHeight*2-1)*strength);
  });
  root.addEventListener('pointerleave',()=>{pan.aim(0);horizon.aim(0)});
  return {align,syncCurrent,select,get section(){return section}};
}
