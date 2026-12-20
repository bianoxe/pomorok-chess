'use strict';

const moveMarks=(()=>{
  const bang='M-2 6h4l-.6 13h-2.8ZM-2 22h4v4h-4Z';
  const question='M-5.7 9.2Q-4 5.6.1 5.6C6.8 5.6 7.7 12.5 3.5 15.4Q1.5 16.8 1.5 19h-3.4C-2.3 14 2 13.9 2 11.2C2 8.7-1.6 8.5-3.2 11.4ZM-2 22h4v4h-4Z';
  const sign=(x,path)=>'<path transform="translate('+x+' 0)" d="'+path+'"/>';
  return {
    brilliant:['Бриллиантовый ход','Сильная жертва фигуры с компенсацией.','#13afa8',sign(12,bang)+sign(20,bang)],
    great:['Великолепный ход','Единственный сильный ход в критической позиции.','#528ff2',sign(16,bang)],
    best:['Лучший ход','Лучший вариант по оценке движка.','#42b875',
      sign(16,'M0 5 3.3 12 11 13 5.4 18.5 6.8 26 0 22.3-6.8 26-5.4 18.5-11 13-3.3 12Z')],
    excellent:['Отличный ход','Почти так же силён, как лучший вариант.','#40b57e',
      sign(16,'M-10 13H-6V24H-10ZM-3.4 13Q0 10 1 5C5 5 5 8 4 12H8Q11 12 10 16L8.5 23Q8 25 5 25L-3.4 24Z')],
    good:['Хороший ход','Надёжный ход с небольшой потерей в оценке.','#30855c',
      sign(16,'M-11 16-8 13-3 18 8 7 11 10-3 24Z')],
    book:['Книжный ход','Известный вариант дебюта.','#a27b52',
      sign(16,'M-10 8Q-5 7-1.5 10V25Q-5 22-10 23ZM10 8Q5 7 1.5 10V25Q5 22 10 23Z')],
    forced:['Вынужденный ход','В этой позиции был только один легальный ход.','#768eb4',
      sign(16,'M-10 13H1V7L11 16 1 25V19H-10Z')],
    inaccuracy:['Неточность','Ход немного ухудшил позицию.','#efb943',sign(12,question)+sign(22,bang)],
    mistake:['Ошибка','После этого хода шансы заметно снизились.','#f28b35',sign(16,question)],
    miss:['Упущенная возможность','Можно было использовать ошибку соперника и получить преимущество.','#ff826b',
      sign(16,'M-9 10-6 7 0 13 6 7 9 10 3 16 9 22 6 25 0 19-6 25-9 22-3 16Z')],
    blunder:['Зевок','Ход резко ухудшил позицию.','#e85341',sign(9.6,question)+sign(22.4,question)]
  };
})();

function moveBadge(kind) {
  const [name,,color,paths]=moveMarks[kind];
  const badge=document.createElement('i');
  badge.className='move-badge';
  badge.dataset.grade=kind;
  badge.style.setProperty('--badge',color);
  badge.setAttribute('role','img');
  badge.setAttribute('aria-label',name);
  badge.innerHTML='<svg aria-hidden="true" viewBox="0 0 32 32">'+paths+'</svg>';
  return badge;
}

function createEvaluationBar(rules,arena,human) {
  const {evaluateMeowing}=createEvaluation(rules);
  const bar=document.createElement('div');
  bar.className='evaluation-bar';
  bar.dataset.bottom=human;
  bar.setAttribute('role','img');
  const horse='<svg viewBox="0 0 56 56" aria-hidden="true"><use href="#horse"/></svg>';
  bar.innerHTML=horse+horse+'<div class="eval-fill"></div><i class="eval-center" aria-hidden="true"></i>'+
    '<div class="eval-cursor"><span></span></div>';
  const label=bar.querySelector('span');
  const reduced=motion.reduced;
  let glint;
  arena.append(bar);

  function update({pos,status},review) {
    // Book moves, initial positions and older archives may lack a search score.
    let score=review?.score;
    if (status.reason==='checkmate') score=pos.turn==='w'?-99999:99999;
    else if (['stalemate','material','repetition','fifty'].includes(status.reason)) score=0;
    else if (!Number.isFinite(score)) {
      score=rules.toFEN(pos)===rules.START_FEN?0:evaluateMeowing(pos)*(pos.turn==='w'?1:-1);
    }
    const magnitude=Math.abs(score);
    // Mate scores count plies from before the move just played.
    const mate=magnitude>=99000?Math.floor((100000-magnitude)/2):null;
    const value=mate===null?(magnitude/100).toFixed(magnitude>=9995?0:1):mate?'M'+mate:'#';
    const side=score<0 && value!=='0.0'?'b':'w';
    const bottomScore=human==='w'?score:-score;
    const edge=100/(1+Math.exp(bottomScore/260));
    bar.style.setProperty('--edge',edge+'%');
    bar.classList.toggle('near-top',edge<13);
    bar.classList.toggle('near-bottom',edge>87);
    bar.dataset.leader=side;
    const sign=value==='0.0'||mate!==null?'':score>0?'+':'−';
    if (label.textContent && label.textContent!==sign+value && !reduced.matches) {
      glint?.cancel();
      glint=label.animate([{transform:'translateX(-100%)'},{transform:'translateX(100%)'}],
        {pseudoElement:'::after',duration:540,easing:'ease-in-out'});
    }
    label.textContent=sign+value;
    label.classList.toggle('compact',label.textContent.length>4);
    const name=side==='w'?'Белые':'Чёрные';
    const description=mate===null?(value==='0.0'?'Равная позиция':name+' впереди на '+value):
      name+(mate?' дают мат за '+mate:' поставили мат');
    bar.setAttribute('aria-label','Оценка позиции. '+description);
  }
  return {update,remove:()=>bar.remove()};
}

// Live and archived games share the same presentation and analysis queue.
function createMoveMarks(rules,arena,human,save) {
  const rows=[],keys=[],pending=[];
  const bar=createEvaluationBar(rules,arena,human);
  let worker,shown=[],position,arrival,opening='';
  function select(ply,current,impact=0) {
    position=current;
    arrival=performance.now()+impact;
    const next=rows.slice(Math.max(0,ply-2),ply);
    for (const row of shown) {
      if (!next.includes(row)) {
        row.marker?.remove();
        row.marker=null;
      }
    }
    shown=next;
    const active=shown.at(-1);
    // Avoid a swing to the static estimate while the search is still running.
    if (!active || active.entry.review || !worker || position.status.reason) {
      bar.update(position,active?.entry.review);
    }
    for (const row of shown) if (row.entry.review) markBoard(row);
  }
  function markerPoint(row) {
    const {move}=row.entry;
    const index=human==='w'?move.to:63-move.to;
    const file=index%8, rank=index>>3;
    // Leave the bird's countdown and the Mezhnik's stored pieces visible.
    const piece=row.pos.board[move.from];
    const below=move.lay || rules.birdLevel(piece) || piece[1]==='M';
    const y=rank+(below ? (rank===7 ? .77 : .92) : (rank===0 ? .23 : .08));
    return {file,y};
  }
  function markBoard(row) {
    const {review}=row.entry;
    const {file,y}=markerPoint(row);
    // Captures and special pieces on adjacent ranks can share a corner.
    const active=shown.at(-1);
    const latest=markerPoint(active);
    const shared=row!==active && file===latest.file && Math.abs(y-latest.y)<.5;
    const x=shared ? .23 : file===7 ? .77 : .94;
    if (!row.marker) {
      const marker=row.marker=moveBadge(review.kind);
      marker.dataset.side=row.pos.turn;
      marker.setAttribute('aria-label',(row.pos.turn==='w'?'Белые, ':'Чёрные, ')+moveMarks[review.kind][0]);
      marker.style.setProperty('--arrival',Math.max(0,arrival-performance.now())+'ms');
      arena.append(marker);
    }
    row.marker.style.left=(file+x)*12.5+'%';
    row.marker.style.top=y*12.5+'%';
  }
  function paint(row) {
    const {entry,cell}=row;
    const {kind}=entry.review;
    const [name,description]=moveMarks[kind];
    cell.setAttribute('aria-label',(cell.getAttribute('aria-label')||entry.san)+', '+name+'. '+description);
    cell.append(moveBadge(kind));
    if (shown.includes(row)) markBoard(row);
    if (row===shown.at(-1)) bar.update(position,entry.review);
  }
  function run() {
    const row=pending[0];
    if (!row) return;
    const {entry,pos,index,cell}=row;
    // A blocked worker must never interrupt a move, clock update or bot reply.
    function unavailable() {
      worker?.terminate();
      worker=null;
      if (pending.includes(shown.at(-1))) bar.update(position);
      pending.length=0;
      cell.title='Оценка хода недоступна';
    }
    try {worker??=startReviewer()}
    catch {return unavailable()}
    worker.onerror=unavailable;
    worker.onmessage=({data})=>{
      if (!worker) return;
      entry.review=data;
      if(save)globalThis.demoLog?.emit('mark',index,data.kind);
      paint(row);
      save?.();
      pending.shift();
      run();
    };
    worker.postMessage({pos,move:entry.move,history:keys.slice(0,index),
      previousLoss:rows[index-1]?.entry.review?.loss});
  }
  function add(entry,pos,cell) {
    const index=rows.length;
    const row={entry,pos,cell,index};
    rows.push(row);
    keys.push(rules.posKey(pos));
    if (!index && rules.toFEN(pos)!==rules.START_FEN) opening=null;
    if (opening!==null) {
      opening=(opening?opening+' ':'')+entry.san;
      if (!openingLines.has(opening)) opening=null;
      else entry.review={kind:'book',loss:0};
    }
    if (entry.review) paint(row);
    else if (!globalThis.replayView && pending.push(row)===1) run();
  }
  function clear() {
    for (const row of shown) row.marker?.remove();
    worker?.terminate();
    worker=null;
    rows.length=keys.length=pending.length=shown.length=0;
    opening='';
  }
  function stop() {
    clear();
    bar.remove();
  }
  return {add,select,clear,stop};
}
