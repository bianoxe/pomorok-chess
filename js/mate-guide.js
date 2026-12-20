'use strict';

// The board owns this layer for exactly one position. All geometry uses
// logical squares until the final conversion into the player's view.
function createMateGuide(arena,rules,pos,squares,view,label,delay) {
  const {king,targets}=rules.mateDiagram(pos);
  const name=rules.sqName;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 800 800');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('mate-map');
  svg.style.setProperty('--arrival',delay+'ms');
  const detail=document.createElement('span');
  detail.className='mate-detail';
  detail.setAttribute('role','status');
  arena.append(svg,detail);
  const point=i=>[50+100*(view(i)%8),50+100*(view(i)>>3)];
  const groups=new Map(),labels=new Map();
  let selected=null;
  function describe({to,blocked,paths}) {
    const piece=pos.board[to];
    if (blocked) return piece[0]===pos.turn
      ? 'Клетку занимает своя фигура — '+label(piece).toLowerCase()+'.'
      : label(piece)+' противника. Королевские фигуры нельзя брать.';
    const threats=paths.map(({from,via,copy,donor})=>{
      let text=label(pos.board[from])+' '+name(from);
      if (via!=null) text+=' через '+name(via);
      if (copy) text+=' как '+label(pos.board[from][0]+copy).toLowerCase()+(donor!=null?' с '+name(donor):'');
      return text;
    });
    const count=new Set(paths.map(p=>p.from)).size;
    let text=to===king ? (count===2?'Двойной шах':count>2?'Несколько угроз':'Шах') :
      piece?.[0]===rules.other(pos.turn)?'После взятия здесь шах':piece?'После шага здесь шах':'Клетка под боем';
    text+=' · '+threats.join(', ')+'.';
    if (to===king && pos.stun?.[king]) text+=' Оглушение не даёт сделать ход.';
    else if (to===king && piece[1]==='S') text+=' Под шахом Светогор не может прыгнуть конём.';
    else if (to===king && piece[1]==='D') text+=' Кирпичом от этого шаха не закрыться.';
    if (paths.some(p=>{
      const kind=p.copy || pos.board[p.from][1], from=p.via??p.from;
      return kind==='O' || (kind==='П' && Math.max(Math.abs(from%8-to%8),Math.abs((from>>3)-(to>>3)))>1);
    })) text+=' За клеткой есть место для прохода.';
    return text;
  }
  function arrow(from,to,via) {
    const [a,b]=point(from), [x,y]=point(to);
    const [u,v]=via==null?[a,b]:point(via);
    const dx=x-u,dy=y-v,len=Math.hypot(dx,dy);
    const angle=Math.atan2(dy,dx)*180/Math.PI;
    const end=len-(pos.board[to]?31:7);
    const start=via==null ? 31 : 0;
    const relay=via==null ? '' :
      '<path class="mate-route" d="M'+a+' '+b+' L'+u+' '+v+'"/><circle cx="'+u+'" cy="'+v+'" r="9"/>';
    return relay+'<g transform="translate('+u+' '+v+') rotate('+angle+')">'+
      '<path class="mate-line" pathLength="1" d="M'+start+' 0 H'+(end-14)+'"/>'+
      '<path class="mate-head" transform="translate('+end+' 0)" d="M0 0 -22 -13 -18 0 -22 13Z"/></g>';
  }
  // Draw the checking arrow last so that short attacks on the same ray
  // cannot obscure its head. Selecting a target isolates every route to it.
  for (const target of [...targets].reverse()) {
    const {to,paths,blocked}=target;
    const cell=squares[to], [x,y]=point(to);
    const kind=blocked?'blocked':to===king?'king':'danger';
    cell.dataset.mate=kind;
    labels.set(to,cell.getAttribute('aria-label'));
    cell.setAttribute('aria-pressed','false');
    cell.setAttribute('aria-label',cell.getAttribute('aria-label')+'. '+describe(target));
    const group=document.createElementNS(svg.namespaceURI,'g');
    group.dataset.target=name(to);
    group.classList.add('mate-'+kind);
    group.innerHTML=blocked ?
      '<g class="mate-lock" transform="translate('+(x+32)+' '+(y-32)+')">'+
      '<circle r="14"/><path d="M-4 -1v-3a4 4 0 0 1 8 0v3"/><rect x="-7" y="-2" width="14" height="10" rx="2"/></g>' :
      paths.map(({from,via})=>arrow(from,to,via)).join('');
    svg.append(group);
    groups.set(to,group);
  }
  let panel;
  function caption(container) {
    panel=container;
    // Prefer the result caption. Long descriptions and replays use the
    // opposite edge of the board, away from the selected square.
    (panel || arena).append(detail);
    if (panel && (panel.offsetHeight===0 || panel.scrollHeight>panel.clientHeight+1)) arena.append(detail);
  }
  function pick(i) {
    selected=selected===i?null:targets.find(t=>t.to===i)?.to??null;
    for (const [to,group] of groups) {
      group.classList.toggle('muted',selected!==null && to!==selected);
      squares[to].setAttribute('aria-pressed',String(to===selected));
    }
    detail.replaceChildren();
    if (selected===null) return;
    const badge=document.createElement('strong');
    badge.textContent=name(i);
    detail.classList.toggle('below',view(i)<32);
    detail.append(badge,describe(targets.find(t=>t.to===i)));
    caption(panel);
  }
  function remove() {
    svg.remove();
    detail.remove();
    for (const to of groups.keys()) {
      delete squares[to].dataset.mate;
      squares[to].removeAttribute('aria-pressed');
      squares[to].setAttribute('aria-label',labels.get(to));
    }
  }
  return {pick,remove,caption};
}
