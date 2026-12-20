'use strict';

// Use board indices for storage, regardless of the player's viewing direction.
function createFreeBoard(root,rules,done,editor) {
  const reduced=motion.reduced;
  const armyKinds=Object.fromEntries(Object.entries(armyCodes).filter(([kind])=>armyCatalog[kind].enabled!==false)
    .map(([kind,code])=>[code,kind]));
  const panel=root.querySelector('.collection');
  const $=s=>panel.querySelector(s);
  const cards=[...panel.querySelectorAll('.piece-card')];
  const deck=$('.deck');
  const chicken=$('[data-piece=chicken]'), chickenTip=chicken.title;
  let active=false;
  const grid=document.createElement('div');
  grid.className='layout-grid';
  grid.hidden=true;
  root.querySelector('.army-preview').append(grid);
  const key='pomorok.unlimited.v1';
  let layout=rules.parseFEN().board;
  const history=[];
  const codes=Object.keys(armyKinds);
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved) && saved.length===64 &&
      saved.every(p=>p===null || (typeof p==='string' && p.length===2 && 'wb'.includes(p[0]) && codes.includes(p[1]))) &&
      ['w','b'].every(side=>saved.filter(p=>p?.[0]===side && rules.isRoyal(p)).length<=1)) layout=saved;
  } catch { /* Storage is optional. */ }
  const cells=[];
  let color='w',brush=null,from=null,flipped=false,focus=52,drag,unsaved=false;
  // The layout is replaced on commit. Picking a brush or a square doesn't
  // change either king's safety.
  let validation;
  const problem=()=>validation??=layoutError(rules,layout);
  const asset=piece=>pieceArt(piece[0],armyKinds[piece[1]]);
  function draw(black,edit=false) {
    grid.hidden=false;
    flipped=black;
    grid.inert=!edit;
    grid.setAttribute('aria-hidden',String(!edit));
    cells.forEach((cell,i)=>{
      const index=black?63-i:i;
      if (cell.style.order!==String(index)) {
        cell.style.order=index;
        cell.dataset.rank=index%8===0 ? rules.sqName(i)[1] : '';
        cell.dataset.file=index>=56 ? rules.sqName(i)[0] : '';
      }
      const piece=layout[i],tab=edit && focus===i ? 0 : -1;
      if (cell.tabIndex!==tab) cell.tabIndex=tab;
      cell.classList.toggle('picked',edit && i===from);
      if ((cell.dataset.unit||null)===piece) return;
      const name=piece?(piece[0]==='w'?'Белые, ':'Чёрные, ')+armyCatalog[armyKinds[piece[1]]].name:'Пусто';
      cell.setAttribute('aria-label',rules.sqName(i)+', '+name);
      cell.dataset.unit=piece||'';
      cell.replaceChildren();
      if (piece) {
        const img=new Image();
        img.draggable=false;
        img.alt='';
        img.src=asset(piece);
        cell.append(img);
        if (!reduced.matches) img.animate([
          {opacity:0,translate:'0 -24%',scale:'.84'},
          {opacity:1,translate:'0 3%',scale:'1.04 .95',offset:.68},
          {translate:'0 0',scale:'1'}
        ],{duration:285,delay:edit?0:index%8*23,fill:'backwards',easing:'ease-out'});
      }
    });
  }
  function refresh() {
    draw(flipped,true);
    for (const card of cards) {
      const selected=brush===card.dataset.code;
      card.classList.toggle('picked',selected);
      card.setAttribute('aria-pressed',selected);
      const img=card.querySelector('.piece-art img'), src=asset(color+card.dataset.code);
      if (img.getAttribute('src')!==src) {
        img.src=src;
        if (!reduced.matches && !card.closest('[inert]')) img.animate(
          [{scale:'.78',opacity:.4},{scale:'1',opacity:1}],{duration:230,easing:'ease-out'});
      }
    }
    const error=problem();
    const hint=from!==null?'Выберите клетку или перетащите фигуру в коллекцию, чтобы снять её':
      brush?armyCatalog[armyKinds[brush]].name+' — выберите клетку':'Выберите фигуру или перетащите её';
    $('.free-tip').textContent=error || (unsaved?'Изменения сохранятся только до перезагрузки':hint);
    $('.free-tip').classList.toggle('error',!!error || unsaved);
  }
  function commit(next,record=true) {
    from=null;
    if (record && next.some((p,i)=>layout[i]!==p)) {
      history.push(layout);
      if (history.length>100) history.shift();
    }
    layout=next;
    validation=undefined;
    try {localStorage.setItem(key,JSON.stringify(layout));unsaved=false}
    catch {unsaved=true}
    refresh();
  }
  function place(i,source=from,tool=brush,carried=null) {
    const next=layout.slice();
    if (source!==null) {
      [next[i],next[source]]=[next[source],next[i]];
    } else if (tool==='erase') {
      const img=cells[i].querySelector('img');
      if (carried) editor.discardPiece(carried);
      else if (img && !reduced.matches) {
        const rect=img.getBoundingClientRect(), ghost=img.cloneNode();
        ghost.className='carried';
        ghost.style.width=rect.width+'px';
        ghost.style.translate=rect.left+'px '+rect.top+'px';
        document.body.append(ghost);
        editor.discardPiece(ghost);
      }
      next[i]=null;
    } else if (tool) {
      const piece=color+tool;
      if (rules.isRoyal(piece)) {
        const king=rules.findKing({board:next},color);
        if (king!==-1) next[king]=null;
      }
      next[i]=piece;
    } else {
      if (layout[i]) from=i;
      refresh();
      return;
    }
    commit(next);
  }
  function choose(tool) {
    from=null;
    brush=brush===tool?null:tool;
    refresh();
  }
  function cancelDrag() {
    drag?.ghost?.remove();
    drag?.source?.classList.remove('drag-source');
    drag?.target?.classList.remove('over');
    drag=null;
  }
  function draggable(el,index,code) {
    let moved=false;
    el.addEventListener('click',e=>{if (active && moved && e.detail) e.stopImmediatePropagation()},{capture:true});
    el.addEventListener('pointerdown',e=>{
      moved=false;
      if (!e.isPrimary || e.button!==0 || drag || !active || (index!==null && !layout[index])) return;
      e.stopPropagation();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove',e=>{
      if (e.pointerId!==drag?.id) return;
      if (!drag.ghost) {
        if (Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7) return;
        const ghost=drag.ghost=el.querySelector('img').cloneNode();
        ghost.className='carried';
        drag.radius=grid.offsetWidth/16;
        ghost.style.width=drag.radius*2+'px';
        document.body.append(ghost);
        el.classList.add('drag-source');
        drag.source=el;
      }
      const target=document.elementFromPoint(e.clientX,e.clientY)?.closest(index===null?'[data-layout]':'[data-layout],.deck');
      const lift=e.pointerType==='touch'?1.55:1;
      drag.ghost.style.translate=(e.clientX-drag.radius)+'px '+(e.clientY-lift*drag.radius)+'px';
      if (target!==drag.target) {
        drag.target?.classList.remove('over');
        drag.target=target;
        target?.classList.add('over');
      }
    });
    el.addEventListener('pointerup',e=>{
      if (e.pointerId!==drag?.id) return;
      const {ghost,target}=drag;
      if (target===deck) drag.ghost=null;
      cancelDrag();
      if (!ghost) return;
      moved=true;
      if (target===deck) place(index,null,'erase',ghost);
      else if (target) place(+target.dataset.layout,index,code);
    });
    el.addEventListener('pointercancel',cancelDrag);
    el.addEventListener('lostpointercapture',cancelDrag);
  }
  window.addEventListener('blur',cancelDrag);
  window.addEventListener('resize',cancelDrag);
  for (let i=0;i<64;i++) {
    const cell=document.createElement('button');
    cell.dataset.layout=i;
    cell.setAttribute('aria-label',rules.sqName(i)+', Пусто');
    cell.onclick=()=>place(i);
    cell.oncontextmenu=e=>{e.preventDefault();place(i,null,'erase')};
    cell.onfocus=()=>{cells[focus].tabIndex=-1;focus=i;cell.tabIndex=0};
    cell.onkeydown=e=>{
      const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8}[e.key];
      if (e.key==='Delete') place(i,null,'erase');
      if (!step) return;
      e.preventDefault();
      const j=i+(flipped?-step:step);
      if (Math.abs(step)===8 || (i>>3)===(j>>3)) cells[j]?.focus({preventScroll:true});
    };
    draggable(cell,i,null);
    cells.push(cell);
    grid.append(cell);
  }
  // The two modes share the collection, its tabs and gesture animations.
  for (const card of cards) {
    const kind=card.dataset.piece, code=armyCodes[kind];
    card.dataset.code=code;
    card.addEventListener('click',()=>{
      if (!active) return;
      editor.playGesture(card,kind);
      choose(code);
    });
    draggable(card,null,code);
  }
  const markColor=editor.switcher($('.brush-colors'),0,i=>{
    color=i?'b':'w';
    from=null;
    refresh();
  });
  $('.categories').addEventListener('click',()=>{
    if (active && (brush || from!==null)) {brush=from=null;refresh()}
  });
  $('.clear-layout').onclick=()=>commit(Array(64).fill(null));
  $('.reset-layout').onclick=()=>commit(rules.parseFEN().board);
  window.addEventListener('keydown',e=>{
    if (!active || panel.closest('[inert],[hidden]')) return;
    if ((e.ctrlKey || e.metaKey) && e.code==='KeyZ' && !e.shiftKey) {
      e.preventDefault();
      if (history.length) commit(history.pop(),false);
    }
  });
  return {
    draw,problem,get layout(){return layout.slice()},
    open(black) {
      editor.freeCollection();
      flipped=black;
      color=black?'b':'w';
      brush=from=null;
      active=true;
      markColor(+black);
      $('.categories button').click();
      for (const card of cards) card.classList.remove('equipped');
      chicken.disabled=false;
      chicken.title=chickenTip.slice(chickenTip.indexOf('.')+2);
      chicken.setAttribute('aria-description',chicken.title);
      $('.brick-rule').hidden=true;
      $('.budget-track').setAttribute('aria-hidden','true');
      refresh();
    },
    close(){
      grid.hidden=true;
      if (!active) return;
      active=false;
      cancelDrag();
      for (const card of cards) {
        card.classList.remove('picked');
        card.setAttribute('aria-pressed','false');
        card.querySelector('.piece-art img').src=pieceArt('w',card.dataset.piece);
      }
      chicken.title=chickenTip;
      chicken.setAttribute('aria-description',chickenTip);
      $('.budget-track').removeAttribute('aria-hidden');
    },
    escape(){
      if (brush || from!==null || drag) {cancelDrag();brush=from=null;refresh()}
      else done();
    }
  };
}
