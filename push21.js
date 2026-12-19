'use strict';
(()=>{
const key='mf-push-21',path='/functions/v1/finance-push';
let timer,running=false,leadOpen=0,opening=false,error='',config=readCloud(key,null);
const owner=()=>session?.user?.id, linked=()=>config&&config.user===owner()&&cfg.url===config.url;
const supported=()=>isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const dateText=d=>new Date(d+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
function schedule(opt){
 const start=today(),end=shiftDay(start,90),slots=new Map();
 pushScope21=opt.scope;
 try{
  for(let m=start.slice(0,7);m<=shiftDay(end,7).slice(0,7);m=plusMonth(m,1)){
   for(const r of planRows(m)){
    if(!realDate(r.date)||planPaid(r))continue;
    const income=r.type==='Доход'||!!r.pensionMonth||!r.type;
    const expense=r.card||(r.type==='Расход'&&r.repeat==='monthly');
    if(income?!opt.income:!opt.expense||!expense)continue;
    const day=income?r.date:shiftDay(r.date,-opt.lead);
    if(day<start||day>end)continue;
    const kind=income?'income':'expense',at=new Date(day+'T'+opt.time+':00');
    if(at.getTime()+3600000<=Date.now())continue;
    const slot={day,kind,lead:income?0:opt.lead,at:at.toISOString()};
    slots.set(day+kind,slot);
   }
  }
 }finally{pushScope21=null}
 return [...slots.values()].sort((a,b)=>a.at.localeCompare(b.at));
}
function persist(c){if(c)localStorage.setItem(key,JSON.stringify(c));else localStorage.removeItem(key);config=c}
function info(){
 const n=$('p21state');if(!n)return;
 n.textContent=error||(config?(linked()?'Включено · расписание по '+dateText(config.until):'Войдите в исходный аккаунт или отключите подписку'):'Push отключены');
 if(!supported())n.textContent='Откройте по HTTPS. На iPhone запустите приложение с экрана «Домой» (iOS 16.4+).';
 else if(Notification.permission==='denied')n.textContent='Уведомления запрещены в настройках устройства.';
 $('p21test').disabled=!linked()||running;
 $('p21off').hidden=!config;
 $('p21on').disabled=!supported()||running;
 $('p21on').textContent=config?'Сохранить расписание':'Включить push';
}
function fail(e){
 error=e.name==='NotAllowedError'?'Разрешите уведомления в настройках устройства.':/^HTTP/.test(e.message)?'Сервер push недоступен. Проверьте функцию finance-push и вход. '+e.message:e.message;
 info();
}
const call=(action,body={})=>serial(async()=>{
 requireOK(owner()&&cfg.url,'Сначала войдите в Supabase через «Синхронизация»');
 requireOK(!financeLock.locked()&&(!config||linked()),'Войдите в исходный аккаунт или отключите подписку');
 return api(path,'POST',{action,...body});
});
async function update(opt,interactive){
 if(running||!current||financeLock.locked())return;
 running=true;error='';info();
 let created=null;
 try{
  requireOK(owner()&&cfg.url,'Сначала войдите в Supabase через «Синхронизация»');
  requireOK(!current.paused,'После восстановления сначала сверьте данные в разделе синхронизации');
  requireOK(opt.income||opt.expense,'Выберите хотя бы один тип уведомлений');
  requireOK(supported(),'Этот браузер не поддерживает push');
  const user=owner(),url=cfg.url;
  if(interactive&&Notification.permission==='default')await Notification.requestPermission();
  requireOK(Notification.permission==='granted','Нет разрешения на уведомления');
  const reg=await Promise.race([navigator.serviceWorker.ready,new Promise((_,no)=>setTimeout(()=>no(Error('Обновите страницу для запуска push')),8000))]);
  let sub=await reg.pushManager.getSubscription();
  if(!sub){
   requireOK(interactive,'Включите уведомления повторно');
   const {publicKey}=await call('key');
   const raw=publicKey.replace(/-/g,'+').replace(/_/g,'/');
   const applicationServerKey=Uint8Array.from(atob(raw.padEnd(Math.ceil(raw.length/4)*4,'=')),x=>x.charCodeAt(0));
   sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});created=sub;
  }
  const slots=schedule(opt),digest=JSON.stringify(slots);
  if(!interactive&&!created&&config?.digest===digest&&Date.now()-config.synced<43200000)return;
  requireOK(user===owner()&&url===cfg.url,'Аккаунт изменился');
  const device=config?.device||crypto.randomUUID();
  await call('save',{device,subscription:sub.toJSON(),slots});
  persist({user,url,device,opt,digest,synced:Date.now(),until:shiftDay(today(),90)});
  created=null;error='';preview(opt);
 }catch(e){if(created)await created.unsubscribe().catch(()=>{});fail(e)}
 finally{running=false;info()}
}
function refresh(){
 clearTimeout(timer);
 if(linked()&&navigator.onLine&&!financeLock.locked()&&!current?.paused)timer=setTimeout(()=>{if(linked()&&!current?.paused)update(config.opt,false)},1200);
}
function preview(opt){
 const el=$('p21next');if(!el)return;
 const a=schedule(opt).slice(0,5);
 el.replaceChildren();
 for(const x of a){
  const p=document.createElement('p');
  p.textContent=dateText(x.day)+' · '+opt.time+' · '+(x.kind==='income'?'Ожидается доход':'Регулярный платёж');el.append(p);
 }
 if(!a.length)el.textContent='В ближайшие 90 дней уведомлений нет.';
}
function mount(){
 const box=document.createElement('section');box.id='push21';
 box.innerHTML='<h2>Push-уведомления</h2><p id="p21state" role="status"></p><form><label><input type="checkbox" name="expense"> Регулярные платежи и кредитки</label><label>Когда напомнить<select name="lead"><option value="0">В день платежа</option><option value="1">За день</option><option value="3">За 3 дня</option><option value="7">За неделю</option></select></label><label><input type="checkbox" name="income"> Доходы в день поступления</label><label>Бюджет<select name="scope">'+opts(['Все',...budgets])+'</select></label><label>Местное время<input type="time" name="time" required></label><small>Пуши сообщают о планах. Суммы и названия скрыты. В Supabase отправляются подписка, время и вид напоминания. Открывайте приложение после изменений и хотя бы раз в 90 дней.</small><button id="p21on">Включить push</button><button type="button" class="reset" id="p21test">Проверить отправку</button><button type="button" class="reset" id="p21off">Отключить на устройстве</button></form><h3>Ближайшие уведомления</h3><div id="p21next" class="sensitive"></div>';
 $('prefs').after(box);
 const form=box.querySelector('form'),a=form.elements,o=config?.opt||{expense:true,income:true,lead:1,scope:'Все',time:'09:00'};
 a.expense.checked=o.expense;a.income.checked=o.income;a.lead.value=o.lead;a.time.value=o.time;a.scope.value=o.scope;
 const read=()=>({expense:a.expense.checked,income:a.income.checked,lead:+a.lead.value,scope:a.scope.value,time:a.time.value});
 form.onchange=()=>{if(form.checkValidity())preview(read())};
 form.onsubmit=e=>{e.preventDefault();e.stopPropagation();update(read(),true)};
 $('p21test').onclick=async()=>{
  if(!linked()||running)return;
  running=true;info();
  try{await call('test',{device:config.device});error='Тест отправлен в службу push'}catch(e){fail(e)}finally{running=false;info()}
 };
 $('p21off').onclick=async()=>{
  if(running)return;
  running=true;info();let remote=false,local=false;
  try{
   if(linked())try{await call('remove',{device:config.device});remote=true}catch{}
   try{const reg=await navigator.serviceWorker.getRegistration(),sub=await reg?.pushManager.getSubscription();local=!!reg&&(!sub||await sub.unsubscribe())}catch{}
   requireOK(local||remote,'Не удалось отключить. Проверьте соединение и повторите.');
   persist(null);error=remote?'Уведомления отключены':'Подписка отключена локально. Запись на сервере удалится после истечения срока.'; 
  }catch(e){fail(e)}finally{running=false;info()}
 };
 info();preview(o);
}
const old=render;
render=function(){old();if(tab==='Ещё')mount();refresh()};
function navigate(){
 if(!opening||financeLock.locked()||!current)return;
 opening=false;tab='Календарь';$('scope').value=config?.opt.scope||'Все';$('month').value=shiftDay(today(),leadOpen).slice(0,7);render();scrollTo(0,0);
}
navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='mf21open'){leadOpen=e.data.lead;opening=true;navigate()}});
if(/^#reminders21-[0137]$/.test(location.hash)){leadOpen=+location.hash.slice(-1);opening=true;history.replaceState(null,'',location.pathname+location.search)}
new MutationObserver(()=>{if(!financeLock.locked()){setTimeout(navigate,100);refresh()}}).observe(document.documentElement,{attributes:true,attributeFilter:['data-pin-lock']});
window.addEventListener('online',refresh);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
window.addEventListener('storage',e=>{if(e.key===key){config=readCloud(key,null);info()}});
setInterval(()=>{if(!document.hidden)refresh()},900000);
window.addEventListener('load',()=>{if(opening){const t=setInterval(()=>{navigate();if(!opening)clearInterval(t)},500)}});
})();
