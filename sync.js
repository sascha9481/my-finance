'use strict';
let syncTimer,issue=null;
const serial=fn=>navigator.locks?navigator.locks.request('finance-sync',fn):fn();
function queueSync(){clearTimeout(syncTimer);syncTimer=setTimeout(()=>sync(),800)}
function report(message,details){
 showCloud(message);
 if(typeof recordSync==='function')recordSync(message,details);
}
function getKey(row){return 'finance-sync-base:'+cfg.url+':'+row.id}
function safeKey(key){
 if(/^sb_publishable_[\w-]+$/.test(key))return true;
 try{return JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon'}catch{return false}
}
async function sync(force=false,mode='auto',decision=null){
 if(financeLock.locked()||busy||!current||blocked&&!force)return;
 if(!session){if(force)showCloud('Войдите в Supabase');return}
 if(!navigator.onLine){showCloud('Автономный режим');return}
 if(current.paused&&mode==='auto'){showCloud('После восстановления выберите сверку или облачную копию');return}
 busy=true;
 try{await serial(async()=>{
  const start=await transaction(s=>s);
  requireOK(!start.release||start.release<=release,'Обновите приложение');
  if(start.paused!==current.paused&&mode!=='auto')throw Error('Состояние изменилось. Обновите окно');
  if(mode==='pull')requireOK(start.rev===current.rev,'Проверьте последние изменения перед заменой');
  if(start.paused&&mode==='auto'){showCloud('Обмен приостановлен');return}
  requireOK(safeKey(cfg.key),'Укажите публичный ключ Supabase');
  showCloud('Сверка…');
  const rows=await api('/rest/v1/family_state?select=id,revision,payload');
  requireOK(rows.length===1,'Нужна одна доступная семейная группа');
  const row=rows[0],key=getKey(row),remote=normalize(row.payload),local=normalize(familyData(start.data));
  const empty=normalize({});
  const old=start.key===key?start.base:readCloud(key,null);
  if(start.key&&start.key!==key&&mode!=='pull')throw Error('Другая семья. Сохраните JSON и примите облачную копию');
  if(decision)requireOK(decision.rev===row.revision&&decision.key===key&&same(local,decision.local),'Записи изменились. Повторите сверку');
  let base=mode==='pull'?empty:old?normalize(old):empty;
  if(mode==='merge')base=empty;
  if(!old&&mode==='auto'&&row.revision!==0&&!same(local,remote)&&collections.some(k=>local[k].length))
   throw Error('Первое подключение. Выберите сверку или облачную копию');
  let conflict;
  const merged=mode==='pull'?remote:mergeFamily(base,local,remote,c=>{
   const tag=JSON.stringify([c.k,c.i]);
   if(decision?.choices[tag])return decision.choices[tag]==='local'?c.l:c.r;
   conflict={...c,rev:row.revision,key,local,tag,mode,choices:decision?.choices||{}};
   issue=conflict;throw Error('Конфликт записи '+c.k+' · '+c.i);
  });
  withFamily(start.data,merged);
  const sending=!same(merged,remote);
  if(sending)await api('/rest/v1/rpc/update_family','POST',{fid:row.id,expected:row.revision,data:merged});
  const final=await transaction(s=>{
   requireOK(s.key===start.key&&same(s.base,start.base)&&s.paused===start.paused,'Повторите сверку');
   const data=combine(start.data,s.data,withFamily(start.data,merged));
   if(s.key===key&&same(s.base,merged)&&same(s.data,data)&&!s.paused)return s;
   return {...s,key,base:merged,data,paused:false};
  });
  if(!saving&&current.rev!==final.rev){if(!document.activeElement?.closest('form')&&!document.querySelector('dialog[open]'))applyState(final);else if(same(final.data,displayed))current=final;}
  lastSync=new Date().toLocaleTimeString('ru-RU');blocked=false;issue=null;
  report(same(familyData(final.data),merged)?'Синхронизировано':'Есть изменения к отправке',{revision:row.revision+Number(sending),sending,received:!same(local,merged)});
 })}catch(e){
  blocked=/Конфликт записи|Первое подключение|Другая семья/.test(e.message);
  report(e.message,{error:true});
 }finally{busy=false;if(typeof syncPanel==='function')syncPanel()}
}
window.addEventListener('click',e=>{
 if(e.target.id==='cloudPull'){
  e.stopImmediatePropagation();
  if(confirm('Заменить семейные данные облачной копией? Текущая версия останется в локальном резерве.'))sync(true,'pull');
 }
 if(e.target.id==='reconcile'&&confirm('Объединить обе копии без удаления отсутствующих записей? Ранее удалённые записи могут вернуться.'))sync(true,'merge');
},true);
setInterval(()=>{if(!document.hidden)sync()},15000);
window.addEventListener('online',()=>sync());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
function boot(){
 startVault().catch(e=>{
  const box=document.createElement('section');box.textContent='База не открыта. Запись и обмен остановлены. '+e.message;
  if(vault){
   const req=vault.transaction('state').objectStore('state').get('live');
   req.onsuccess=()=>{if(req.result){const recent=document.createElement('button');recent.textContent='Скачать текущую базу JSON';recent.onclick=()=>download('current.json',JSON.stringify(req.result.data),'application/json');box.append(recent)}};
  }
  const b=document.createElement('button');b.textContent='Скачать исходный JSON 2.5.0';
  b.onclick=()=>download('legacy.json',localStorage.getItem('finance-v1')||'{}','application/json');box.append(b);
  document.body.prepend(box);
 });
}
window.addEventListener('load',()=>financeLock.start(boot));
if('serviceWorker' in navigator)window.addEventListener('load',()=>{
 let reg,dirty=false;
 document.addEventListener('input',e=>{if(e.target.closest('form'))dirty=true});
 document.addEventListener('submit',()=>{dirty=false},true);
 function activate(){
  if(financeLock.locked()||!reg?.waiting||busy||saving||dirty||!current||document.activeElement?.closest('form')||document.querySelector('dialog[open]'))return;
  if(!navigator.serviceWorker.controller)return;
  reg.waiting.postMessage('safe-update');
 }
 let controlled=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(controlled&&!dirty&&!busy&&!saving)location.reload();
  controlled=true;
 });
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>{
  reg=r;activate();setInterval(activate,10000);
  setInterval(()=>r.update().catch(()=>{}),900000);
  r.addEventListener('updatefound',()=>r.installing?.addEventListener('statechange',activate));
 }).catch(console.error);
});
window.addEventListener('storage',e=>{
 if(e.key==='finance-cloud-session'||e.key==='finance-cloud-config'){
  cfg=readCloud('finance-cloud-config',{});
  session=readCloud('finance-cloud-session',null);blocked=false;issue=null;
  showCloud(session?'Сеанс обновлён':'Нет сеанса');
 }
});         		 