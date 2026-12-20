(() => {
'use strict';

const dialog = document.querySelector('#feedback');
const opener = document.querySelector('.idea');
const strip = dialog.querySelector('[role=tablist]');
const tabs = [...strip.querySelectorAll('[role=tab]')];
const action = dialog.querySelector('.feedback-action');
const caption = action.querySelector('span');
const error = dialog.querySelector('.feedback-error');
const stars = dialog.querySelector('.feedback-stars');
const reduced = motion.reduced;
const {endpoint:url,key:publishableKey}=window.pomorokReplayConfig;
const author=document.getElementById('feedback-author');
const connected = Boolean(url && publishableKey);
const pages = tabs.map(tab => {
  const form = document.getElementById(tab.getAttribute('aria-controls'));
  const key = 'pomorok.feedback.' + form.dataset.table;
  return {tab,form,key,text:form.querySelector('textarea'),message:'',pending:false,done:false};
});
const review = pages[0];
let active = review;

function animate(element, frames, duration, delay=0) {
  if (reduced.matches) return;
  element.getAnimations().filter(a => !a.transitionProperty).forEach(a => a.cancel());
  element.animate(frames, {duration,delay,easing:'cubic-bezier(.2,.78,.27,1)',fill:'backwards'});
}

function paintStars(count = Number(review.form.elements.rating.value)) {
  for (const label of stars.children) label.classList.toggle('lit',label.firstChild.value <= count);
}
for (let value = 1; value <= 5; value++) {
  const label = document.createElement('label');
  const unit = value === 1 ? 'звезда' : value === 5 ? 'звёзд' : 'звезды';
  label.innerHTML = `<input type="radio" name="rating" value="${value}" aria-label="${value} ${unit}" required>
    <svg viewBox="0 0 48 48" aria-hidden="true"><use href="#feedback-star"/></svg>`;
  const radio = label.firstChild;
  label.onpointerenter = e => {
    if (e.pointerType === 'mouse' && !radio.disabled) paintStars(value);
  };
  radio.onchange = () => {
    paintStars();
    for (const item of stars.children) {
      if (!item.classList.contains('lit')) continue;
      const last = item === label;
      animate(item.querySelector('svg'), [
        {scale:'.92',rotate:'-5deg'},
        {scale:last ? '1.2' : '1.08',rotate:'4deg',offset:.43},
        {scale:'1',rotate:'0deg'}
      ],last ? 420 : 300, 32*(item.firstChild.value-1));
    }
  };
  stars.append(label);
}
stars.onpointerleave = () => paintStars();

function ready(page) {
  return page === review ? Boolean(page.form.elements.rating.value) : Boolean(page.text.value.trim());
}
function refresh() {
  action.setAttribute('form',active.form.id);
  const state = active.pending ? 'wait' : active.done ? 'done' : connected ? 'send' : 'draft';
  const label = {
    draft:'Сохранить черновик', send:'Отправить', wait:'Отправляем…',
    done:connected ? 'Отправлено' : 'Черновик сохранён'
  }[state];
  if (caption.textContent !== label) caption.textContent = label;
  action.dataset.state = state;
  const disabled = active.pending || active.done || !ready(active);
  if (action.disabled && !disabled) {
    animate(action,[{scale:'.98'},{scale:'1.015',offset:.6},{scale:'1'}],260);
  }
  action.disabled = disabled;
  error.textContent = active.message;
}
function switchPage(page) {
  const previous = active;
  active = page;
  const index = pages.indexOf(page);
  strip.style.setProperty('--tab',index);
  for (const item of pages) {
    const current = page === item;
    item.tab.tabIndex = current ? 0 : -1;
    item.tab.setAttribute('aria-selected',String(current));
    item.form.hidden = !current;
  }
  page.tab.focus({preventScroll:true});
  refresh();
  if (previous === page) return;
  const x = Math.sign(index - pages.indexOf(previous)) * 18;
  [...page.form.children].forEach((el,i) => animate(el,[
    {opacity:0,translate:x+'px 0'}, {opacity:1,translate:'0 0'}
  ],260,25*i));
}
strip.onkeydown = e => {
  const n = pages.length, pos = pages.indexOf(active);
  const target = {ArrowLeft:(pos+n-1)%n, ArrowRight:(pos+1)%n, Home:0, End:n-1};
  if (!Object.hasOwn(target,e.key)) return;
  e.preventDefault();
  switchPage(pages[target[e.key]]);
};
// Keep Escape, Delete and undo shortcuts inside the dialog.
dialog.onkeydown = e => e.stopPropagation();
motion.sheetSwipe(dialog,()=>dialog.close());
opener.onclick = () => {
  window.demoLog?.emit('feedback',1);
  author.textContent='Автор игры увидит сообщение и ник «'+(window.demoLog?.nick||'Гость')+'». Срок хранения — 7 дней.';
  dialog.showModal();
  switchPage(active);
};
dialog.addEventListener('close',()=>window.demoLog?.emit('feedback',0));
dialog.querySelector('.feedback-close').onclick = () => dialog.close();
dialog.onclose = () => opener.focus({preventScroll:true});
let outside = false;
dialog.onpointerdown = event => { outside = event.target === dialog; };
dialog.onclick = event => {
  if (outside && event.target === dialog) dialog.close();
};

function restore(page) {
  try {
    const draft = JSON.parse(localStorage.getItem(page.key));
    if (!draft) return;
    page.requestId = draft.id;
    if (page === review) {
      page.form.elements.rating.value = draft.rating;
      page.text.value = draft.comment || '';
      paintStars();
    } else {
      // Preserve titles from drafts written by the old two-field form.
      page.text.value = [draft.title,draft.description].filter(Boolean).join('\n');
    }
  } catch { /* Local storage can be blocked by the browser. */ }
}
function save(page) {
  const draft = page === review
    ? {rating:Number(page.form.elements.rating.value),comment:page.text.value}
    : {description:page.text.value};
  try {
    localStorage.setItem(page.key,JSON.stringify({...draft,id:page.requestId}));
    return true;
  } catch { return false; }
}
function payload(page) {
  const text = page.text.value.trim();
  if (page === review) return {rating:Number(page.form.elements.rating.value),comment:text || null};
  // The existing API expects a short title. Derive it without splitting a Unicode character.
  const [first,...rest] = text.split('\n');
  const title = Array.from(first).slice(0,100).join('').trim();
  if (text.length > page.text.maxLength && title === first && rest.length) {
    return {title,description:rest.join('\n')};
  }
  return {title,description:text};
}

// Reuse the same ID after a lost response, including after a reload.
function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2,'0')).join('');
}
async function send(table, payload, retry) {
  const identity=window.demoLog?.feedback()||{p_nick:'Гость',p_sid:null,p_ticket:null};
  const body={...identity,p_id:payload.id,p_kind:table,p_stars:payload.rating??null,
    p_text:table==='reviews'?payload.comment||'':payload.description};
  const response = await fetch(url.replace(/\/+$/, '') + '/rest/v1/rpc/pom_feedback', {
    method:'POST',
    headers:{'Content-Type':'application/json', apikey:publishableKey},
    body:JSON.stringify(body),credentials:'omit',referrerPolicy:'no-referrer',
    signal:globalThis.AbortSignal?.timeout?.(15000)
  });
  if (response.ok) return;
  if (retry && response.status === 409 && (await response.json()).code === '23505') return;
  throw new Error(response.status === 429 ? 'limit' : 'failed');
}
function confirm(page) {
  page.done = true;
  clearTimeout(page.timer);
  page.timer = setTimeout(() => {
    page.done = false;
    if (page === active) refresh();
  },1900);
}
async function submit(page) {
  if (page !== active || page.pending || page.done || !ready(page)) return;
  page.message = '';
  if (!connected) {
    if (save(page)) confirm(page);
    else page.message = 'Браузер не сохранил черновик.';
    refresh();
    return;
  }
  const retry = Boolean(page.requestId);
  page.requestId ||= newId();
  const data = {id:page.requestId,...payload(page)};
  page.pending = true;
  for (const field of page.form.querySelectorAll('input,textarea')) field.disabled = true;
  refresh();
  try {
    await send(page.form.dataset.table,data,retry);
    try { localStorage.removeItem(page.key); } catch {}
    page.requestId = undefined;
    page.form.reset();
    if (page === review) paintStars();
    confirm(page);
  } catch (e) {
    save(page);
    page.message = e.message === 'limit' ? 'Попробуй через минуту.' : 'Не удалось отправить. Попробуй ещё раз.';
  } finally {
    page.pending = false;
    for (const field of page.form.querySelectorAll('input,textarea')) field.disabled = false;
    if (page === active) refresh();
  }
}
for (const page of pages) {
  restore(page);
  page.tab.onclick = () => switchPage(page);
  page.form.oninput = () => {
    page.requestId = undefined;
    page.done = false;
    page.message = '';
    refresh();
  };
  page.form.onsubmit = e => {
    e.preventDefault();
    submit(page);
  };
}
})();
