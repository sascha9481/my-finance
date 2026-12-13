'use strict';
const readCloud=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
let cfg=readCloud('finance-cloud-config',{}),session=readCloud('finance-cloud-session',null),busy=false,status='Не подключено',lastSync='',blocked=false;
function showCloud(s){status=s;for(let k of ['cloudStatus','cloudBadge']){let el=$(k);if(el)el.textContent=s+(lastSync?' · '+lastSync:'')}}
function storeSession(s){session=s;if(s)localStorage.setItem('finance-cloud-session',JSON.stringify(s));else localStorage.removeItem('finance-cloud-session')}
async function api(path,method='GET',body,auth=true){requireOK(safeKey(cfg.key),'Укажите публичный ключ Supabase');let u=new URL(cfg.url);if(u.protocol!=='https:'||!u.hostname.endsWith('.supabase.co'))throw Error('Нужен HTTPS URL Supabase');if(auth&&session?.expires_at&&session.expires_at<Date.now()/1000+60){storeSession(await api('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:session.refresh_token},false))}let r=await fetch(u.origin+path,{signal:AbortSignal.timeout(15000),method,headers:{apikey:cfg.key,'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+session.access_token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});let t=await r.text();if(!r.ok)throw Error('HTTP '+r.status);return t?JSON.parse(t):null}
const cloudRender=render;render=function(){cloudRender();if(tab==='Синхронизация')$('view').innerHTML=`<section><h2>Семейная синхронизация</h2><p>Автоматический обмен каждые 15 секунд при открытом приложении. Только семейные данные.</p><form id="cloudConfig"><input name="url" type="url" placeholder="URL Supabase" value="${esc(cfg.url||'')}" required><input name="key" placeholder="Publishable / anon key" value="${esc(cfg.key||'')}" required><button>Сохранить настройки</button></form><form id="cloudLogin"><input name="email" type="email" placeholder="Email" required><input name="password" type="password" placeholder="Пароль" required><button>Войти</button></form><p>${session?'Вход выполнен':'Нет сеанса'}</p><button id="cloudSync">Синхронизировать</button> <button id="reconcile">Объединить копии</button> <button id="cloudPull">Принять облачную копию</button> <button id="cloudLogout">Выйти</button><p id="cloudStatus">${esc(status)}</p></section>`;if(tab==='Вклады'&&$('offers'))$('offers').textContent='Как проверить актуальные ставки';if(tab==='Данные'&&$('xlsx'))$('xlsx').textContent='Экспорт XLSX без сервера'};
window.addEventListener('submit',async e=>{if(!['cloudConfig','cloudLogin'].includes(e.target.id))return;e.preventDefault();e.stopImmediatePropagation();let x=Object.fromEntries(new FormData(e.target));try{if(busy)throw Error('Дождитесь окончания обмена');if(e.target.id==='cloudConfig'){if(busy)throw Error('Дождитесь окончания обмена');if(!safeKey(x.key))throw Error('Секретный ключ запрещён');cfg=x;localStorage.setItem('finance-cloud-config',JSON.stringify(cfg));storeSession(null);issue=null;blocked=false;render()}else{storeSession(await api('/auth/v1/token?grant_type=password','POST',x,false));blocked=false;render();sync()}}catch(err){showCloud(err.message)}},true);
window.addEventListener('click',e=>{
 const k=e.target.id;
 if(k==='offers'){e.stopImmediatePropagation();$('offerResult').textContent='Откройте обзор в ChatGPT.'}
 if(k==='cloudSync'||k==='cloudLogout'){
  e.stopImmediatePropagation();if(busy)return;
  if(k==='cloudSync')sync(true);
  else{storeSession(null);issue=null;showCloud('Нет сеанса');render()}
 }
},true);
render();
             	 	