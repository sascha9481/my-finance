'use strict';
const financeLock=(()=>{
 const key='mf-pin-v1', attempts=key+'-tries', root=document.documentElement;
 const screen=document.getElementById('pinGate');
 const read=()=>JSON.parse(localStorage.getItem(key)||'null');
 const same=(a,b)=>a?.digest===b?.digest&&a?.salt===b?.salt;
 const random=()=>crypto.getRandomValues(new Uint8Array(16));
 const hex=a=>Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');
 async function derive(code,salt){
  const enc=new TextEncoder();
  const k=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveBits']);
  return hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations:600000},k,256)));
 }
 let cfg,mode='locked',generation=0,callback=null,running=false,deadline=0,waiting=null,tick;
 const locked=()=>root.hasAttribute('data-pin-lock');
 function wake(){
  if(locked())return;
  if(callback){const fn=callback;callback=null;fn()}
  else if(typeof autoPlans==='function')setTimeout(autoPlans,50);
 }
 function touch(){if(cfg&&!locked())deadline=Date.now()+300000}
 function resetScreen(){
  generation++;clearInterval(tick);waiting=null;running=false;screen.replaceChildren();
 }
 function open(){
  resetScreen();root.removeAttribute('data-pin-lock');mode='open';touch();
  document.querySelectorAll('[data-lock-now]').forEach(el=>el.hidden=!cfg);
  const el=document.getElementById('pinOptions');if(el)mount(el);
  wake();
 }
 function error(){
  root.setAttribute('data-pin-lock','');resetScreen();mode='fault';
  screen.innerHTML='<div class="pinBox"><h2>Защита недоступна</h2><p>Проверьте доступ к хранилищу браузера и откройте приложение по HTTPS. Не очищайте данные сайта.</p><button>Повторить</button></div>';
  screen.querySelector('button').onclick=()=>location.reload();
 }
 function refresh(){
  try{
   cfg=read();
   if(cfg&&(!cfg.salt||!cfg.digest||!cfg.rescue||!crypto.subtle))return error();
   if(cfg)show('locked');else open();
  }catch{error()}
 }
 function pause(){
  if(mode==='fault')return;
  try{cfg=read();if(cfg)show('locked');else if(locked())open()}catch{error()}
 }
 function mount(el){
  el.innerHTML=`<h2>Вход по PIN-коду</h2><p>${cfg?'Включён на этом устройстве. Блокировка при сворачивании и через 5 минут бездействия.':'Защитите экран приложения на этом устройстве. У каждого члена семьи свой PIN.'}</p><div class="quick">${cfg?'<button type="button" data-do="locked">Заблокировать</button><button type="button" data-do="change">Сменить PIN</button><button type="button" data-do="remove">Отключить</button>':'<button type="button" data-do="setup">Включить PIN</button>'}</div><small>Защита экрана не шифрует базу и резервные копии. Код действует только в этом браузере.</small>`;
  el.onclick=e=>{const action=e.target.closest('[data-do]')?.dataset.do;if(action)show(action)};
 }
 function show(next){
  const wasLocked=locked();root.setAttribute('data-pin-lock','');
  document.querySelectorAll('dialog[open]').forEach(el=>el.close());
  resetScreen();mode=next;
  const recovery=mode==='recover',setup=mode==='setup',change=mode==='change',remove=mode==='remove';
  const heading={locked:'Введите PIN-код',setup:'Создайте PIN-код',change:'Смена PIN-кода',remove:'Отключить PIN-код?',recover:'Восстановление доступа'}[mode];
  const input=(name,label,n=6)=>`<label>${label}<input type="password" name="${name}" inputmode="numeric" pattern="[0-9]{${n}}" minlength="${n}" maxlength="${n}" autocomplete="off" required></label>`;
  screen.innerHTML=`<div class="pinBox"><small>Мои финансы</small><h2>${heading}</h2><form autocomplete="off">${setup?'':input('old',recovery?'Резервный код · 16 цифр':mode==='locked'?'6 цифр':'Текущий PIN',recovery?16:6)}${setup||change?input('fresh','Новый PIN · 6 цифр')+input('again','Повторите PIN'):''}
  ${recovery?'<small>Резервный код отключит PIN на этом устройстве. После входа установите новый.</small>':''}
  <div role="status" aria-live="polite"></div><button type="submit">${setup||change?'Продолжить':remove||recovery?'Отключить PIN':'Войти'}</button>
  <button class="reset" type="button">${mode==='locked'?'Забыли PIN?':recovery?'Назад':'Отмена'}</button></form></div>`;
  const f=screen.querySelector('form'),a=f.elements,msg=f.querySelector('[role=status]'),go=f.querySelector('[type=submit]');
  const back=f.querySelector('[type=button]');
  back.onclick=()=>{if(mode==='locked')show('recover');else if(recovery)show('locked');else if(same(read(),cfg))open();else refresh()};
  const tries=()=>JSON.parse(localStorage.getItem(attempts)||'{}');
  function countdown(){
   if(setup||running)return;
   const left=Math.ceil(((tries().until||0)-Date.now())/1000);
   if(left>0){go.disabled=true;msg.textContent='Повторите через '+left+' с'}
   else if(go.disabled){go.disabled=false;msg.textContent=''}
  }
  countdown();tick=setInterval(countdown,1000);
  const epoch=generation;
  f.onsubmit=async e=>{
   e.preventDefault();e.stopPropagation();
   if(running||go.disabled||!f.reportValidity())return;
   const fresh=a.fresh?.value;
   if(fresh&&fresh!==a.again.value){msg.textContent='Коды не совпадают';a.again.value='';a.again.focus();return}
   if(!crypto.subtle){msg.textContent='Требуется защищённое соединение HTTPS';return}
   running=true;go.disabled=true;msg.textContent='Проверка…';
   try{
    if(!same(cfg,read()))return refresh();
    if(!setup){
     const result=await derive(a.old.value,cfg.salt);if(epoch!==generation)return;
     if(!same(cfg,read()))return refresh();
     if(result!==(recovery?cfg.rescue:cfg.digest)){
      let n=(tries().n||0)+1;
      localStorage.setItem(attempts,JSON.stringify({n,until:n>=5?Date.now()+Math.min(300000,30000*2**(n-5)):0}));
      a.old.value='';msg.textContent=recovery?'Неверный резервный код':'Неверный PIN';a.old.focus();return;
     }
    }
    localStorage.removeItem(attempts);
    if(remove||recovery){localStorage.removeItem(key);cfg=null;return open()}
    if(!setup&&!change)return open();
    const salt=hex(random()),code=Array.from(random(),b=>b%10).join('');
    const [digest,rescue]=await Promise.all([derive(fresh,salt),derive(code,salt)]);
    if(epoch!==generation)return;
    if(!same(cfg,read()))return refresh();
    resetScreen();mode='backup';waiting={salt,digest,rescue};
    screen.innerHTML=`<div class="pinBox"><h2>Сохраните резервный код</h2><p>Запишите 16 цифр отдельно от устройства. Код понадобится, если забудете PIN. После включения повторно посмотреть его нельзя.</p><strong>${code.match(/.{4}/g).join(' ')}</strong><button>Код сохранён · включить PIN</button><button class="reset">Отмена</button></div>`;
    const buttons=screen.querySelectorAll('button');
    buttons[0].onclick=()=>{try{if(!same(cfg,read()))return refresh();localStorage.setItem(key,JSON.stringify(waiting));cfg=waiting;show('locked')}catch{error()}};
    buttons[1].onclick=()=>{if(same(cfg,read()))open();else refresh()};
   }catch{if(generation===epoch)error()}
   finally{if(generation===epoch){running=false;go.disabled=false;countdown()}}
  };
  if(!document.hidden&&(!wasLocked||mode==='locked'))f.querySelector('input').focus({preventScroll:true});
 }
 function activity(){if(cfg&&!locked()){if(Date.now()>=deadline)pause();else touch()}}
 for(const name of ['pointerdown','keydown','wheel','touchstart'])document.addEventListener(name,activity,{capture:true,passive:true});
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null)refresh()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else activity()});
 window.addEventListener('pagehide',pause);
 window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
 window.addEventListener('focus',activity);
 setInterval(()=>{if(cfg&&!locked()&&Date.now()>=deadline)pause()},1000);
 refresh();
 return {locked,mount,pause,start(fn){callback=fn;wake()}};
})();                               		 	