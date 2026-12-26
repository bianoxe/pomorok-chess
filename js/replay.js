// Profile onboarding and nickname dialog. Demo/replay capture was removed:
// only the player's profile, saved games and leaderboard are kept.
(() => {
'use strict';
const cfg=window.pomorokReplayConfig;
if(!cfg || window.replayView) return;
const keyPrefix='pomorok.sessions.v3:'+location.pathname.replace(/index\.html$/,'')+':';
const key=keyPrefix+(cfg.endpoint||'');
const read=k=>{try{return localStorage.getItem(key+k)}catch{return null}};
const write=(k,v)=>{try{if(v===null)localStorage.removeItem(key+k);else localStorage.setItem(key+k,v)}catch{}};
const panel=document.createElement('dialog');
panel.id='demo-notice';
panel.setAttribute('aria-labelledby','player-name-title');
panel.innerHTML=`<form id="player-name">
<strong id="player-name-title" tabindex="-1" autofocus>Как тебя называть?</strong>
<label class="nick-label">Ник в игре<input name="nickname" maxlength="24" autocomplete="off" autocapitalize="none" placeholder="Например, Ладья" required></label>
<section class="intro-look" aria-label="Оформление профиля" hidden>
  <details class="intro-avatar">
    <summary class="appearance-preview"><img alt=""><span><b class="appearance-name"></b><small>Выбрать аватар</small></span></summary>
    <div class="appearance-figures" role="group" aria-label="Фигура"></div>
  </details>
  <fieldset><legend>Цвет профиля</legend><div class="appearance-colors"></div></fieldset>
</section>
<div class="share"><input id="policy-check" type="checkbox" name="share" required aria-label="Я подтверждаю политику"><span><label for="policy-check">Я подтверждаю </label><button type="button" id="policy-link" aria-haspopup="dialog">политику</button></span></div>
<button type="submit" data-yes disabled>Играть</button>
<button type="button" data-history hidden>Отправить последнюю партию</button><button type="button" data-export hidden>Скачать очередь</button><small role="status"></small></form>`;
const badge=document.createElement('button');
badge.id='demo-access';badge.type='button';badge.title='Ник и профиль';
const policy=document.createElement('dialog');
policy.id='game-policy';
policy.setAttribute('aria-labelledby','policy-title');
policy.innerHTML=`<strong id="policy-title">Политика игры</strong>
<p>Ник, прогресс и партии сохраняются на устройстве и в профиле Supabase.</p>
<p>В таблице лидеров видны ник, рейтинг и число рейтинговых партий.</p>
<p>Записи демонстраций и аналитика не собираются.</p>
<button type="button">Вернуться</button>`;
document.body.append(badge,panel,policy);
const form=panel.querySelector('form'),field=form.elements.nickname,share=form.elements.share;
const yes=panel.querySelector('[data-yes]');
const validNick=s=>/^[A-Za-zА-Яа-яЁё0-9_. -]{1,24}$/.test(s||'')&&!!s.trim();
let nick=window.playerProfile?.nickname || read('nickname')||'',lookPicker;
if(!validNick(nick))nick='';
if(!nick){
  try{
    const previous=localStorage.getItem(keyPrefix+'nickname');
    if(validNick(previous)){
      nick=previous;
      write('nickname',nick);
    }
  }catch{}
}
let firstTraining=read('first-training')==='pending';
function updateBadge(){
  badge.textContent=nick||'Мой профиль';
  badge.dataset.on=String(!!nick);
  if(!panel.open)return;
  yes.textContent=nick?'Сохранить':'Играть';
  yes.disabled=!share.checked||!validNick(field.value.trim());
}
async function notice(){
  field.value=nick;share.checked=!!nick;field.setCustomValidity('');
  panel.querySelector('#player-name-title').textContent=nick?'Профиль игрока':'Как тебя называть?';
  const lookSection=panel.querySelector('.intro-look');
  lookSection.hidden=!!nick;
  if (!nick && !lookPicker) {
    lookPicker=bindLookPicker(lookSection);
    const avatars=profileAvatars(),colors=Object.keys(profileColors);
    lookPicker.select({
      avatar:avatars[Math.floor(Math.random()*avatars.length)][0],
      color:colors[Math.floor(Math.random()*colors.length)]
    });
    lookSection.querySelector('.appearance-figures').addEventListener('click',event=>{
      if (!event.target.closest('[data-look-key=avatar]')) return;
      const summary=lookSection.querySelector('summary');
      summary.parentElement.open=false;
      summary.focus({preventScroll:true});
    });
  }
  panel.showModal();updateBadge();
}
badge.onclick=notice;
addEventListener('profile-nickname',event=>{
  if (validNick(event.detail)) {nick=event.detail;write('nickname',nick);updateBadge()}
});
panel.querySelector('#policy-link').onclick=()=>{
  policy.showModal();
  policy.scrollTop=0;
};
policy.onkeydown=e=>e.stopPropagation();
policy.querySelector('button').onclick=()=>policy.close();
policy.onclose=()=>{updateBadge()};
panel.onkeydown=e=>e.stopPropagation();
field.oninput=()=>{field.setCustomValidity('');updateBadge()};
share.onchange=updateBadge;
panel.oncancel=e=>{if(!nick)e.preventDefault()};
form.onsubmit=e=>{
  e.preventDefault();
  if(policy.open||!share.checked)return;
  const value=field.value.trim();
  if(!validNick(value)){field.setCustomValidity('От 1 до 24 символов. Используй русские или латинские буквы, цифры, пробел, точку, дефис или подчёркивание.');field.reportValidity();return}
  const entering=!nick;
  const look=!nick?lookPicker?.draft:undefined;
  if (!nick) {
    firstTraining=true;
    write('first-training','pending');
  }
  nick=value;write('nickname',nick);write('consent','yes');
  window.playerProfile?.start(nick,look);
  panel.close();
  updateBadge();
  if(entering)document.getElementById('play').click();
};
addEventListener('profile-resetting',()=>{
  nick='';firstTraining=false;
  for(const entry of Object.keys(localStorage))if(entry.startsWith(keyPrefix))localStorage.removeItem(entry);
  updateBadge();
});
window.demoLog={
  emit(){},
  linkProfile(){},
  get activeMs(){return null},
  get openFirstTraining(){return firstTraining},
  firstTrainingOpened(){firstTraining=false;write('first-training',null)},
  get nick(){return nick},
  feedback(){return {p_nick:nick||'Гость',p_sid:null,p_ticket:null}},
  army(){},
  film(){},
  start(){},
  move(){},
  travel(){}
};
updateBadge();
document.addEventListener('DOMContentLoaded',async()=>{
  if (nick && read('consent')==='yes') {
    await window.playerProfile?.start(nick);
    if(!window.playerProfile?.resetting)document.getElementById('play').click();
  } else notice();
},{once:true});
})();
