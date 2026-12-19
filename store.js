'use strict';
const release=270;
const changes=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('finance-local-change'):null;
let refreshNeeded=false;
async function refreshLocal(){
 if(!current||saving||busy||document.activeElement?.closest('form')||document.querySelector('dialog[open]'))return;
 const state=await transaction(x=>x);
 if(!saving&&state.rev>current.rev){
  if(state.release>release){showCloud('Обновите приложение');return}
  if(!same(state.data,displayed))applyState(state);else current=state;
  if(state.paused)showCloud('Обмен приостановлен');
 }
 refreshNeeded=false;
}
if(changes)changes.onmessage=()=>{refreshNeeded=true;refreshLocal().catch(console.error)};
window.addEventListener('focus',()=>refreshLocal().catch(console.error));
setInterval(()=>{if(refreshNeeded&&!document.hidden)refreshLocal().catch(console.error)},3000);
const collections=['ops','limits','goals','deposits','accounts','incomePlans'];
const familyKeys=collections;
const clone=x=>structuredClone(x);
function canonical(v){
 if(Array.isArray(v))return v.map(canonical);
 if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));
 return v;
}
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const realDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const okNum=n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<9e13;
const requireOK=(test,msg)=>{if(!test)throw Error(msg)};
const eventKey=o=>o.pensionMonth?'pension:'+o.pensionMonth:o.planKey;
const eventId=k=>'event-'+encodeURIComponent(k);
const familyData=(data=db)=>Object.fromEntries(collections.map(k=>[k,(data[k]||[]).filter(x=>x.budget==='Семейный')]));
function normalize(p){
 requireOK(p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).every(k=>collections.includes(k)),'Неизвестный формат семейных данных');
 const out=Object.fromEntries(collections.map(k=>[k,p[k]??[]]));
 for(const k of collections)requireOK(Array.isArray(out[k])&&out[k].every(x=>x?.budget==='Семейный'),'Неверный бюджет '+k);
 validate(out);return out;
}
function validate(data){
 requireOK(data&&typeof data==='object'&&!Array.isArray(data),'Неверный формат');
 const arr=k=>data[k]===undefined?[]:data[k],refs=new Map(),events=new Set(),moves=new Map();
 for(const k of collections){
  const list=arr(k);
  requireOK(Array.isArray(list)&&new Set(list.map(x=>x?.id)).size===list.length,'Повтор ID или неверный список '+k);
  for(const x of list){
   requireOK(typeof x?.id==='string'&&x.id.length>0&&budgets.includes(x.budget),'Нет ID или бюджета '+k);
   if(k==='accounts'||k==='deposits'){
    const dep=k==='deposits',r=(dep?'d:':'a:')+x.id;
    requireOK(okNum(x.amount)&&(dep?(!x.start||realDate(x.start)):realDate(x.asof)),'Проверьте счёт или вклад');
    if(dep)requireOK((!x.date||realDate(x.date))&&Number.isFinite(+x.rate)&&Array.isArray(x.moves??[])&&(x.moves||[]).every(m=>realDate(m.date)&&okNum(m.amount)&&(!x.start||m.date>=x.start)),'Неверные данные вклада');
    else requireOK(['paymentDate','graceDate'].every(f=>!x[f]||realDate(x[f]))&&(!x.creditLimit||okNum(x.creditLimit)&&x.creditLimit>=0),'Проверьте параметры карты');
    refs.set(r,x);moves.set(r,dep?[...(x.moves||[])]:[]);
   }else requireOK(okNum(x.amount)&&x.amount>0,'Неверная сумма '+k);
   if(k==='goals')requireOK(okNum(x.saved)&&realDate(x.date),'Проверьте цель');
   if(k==='limits')requireOK(realDate(x.month+'-01'),'Проверьте месяц лимита');
   if(k==='incomePlans')requireOK(!x.card&&!x.notice&&!x.pensionMonth&&realDate(x.date)&&(!x.end||realDate(x.end)&&x.end>=x.date)&&['Доход','Расход'].includes(x.type||'Доход'),'Проверьте план');
  }
 }
 if(data.pension)requireOK(realDate(data.pension.base+'-01')&&['amount','day','points','point','indexMonth','growth'].every(k=>Number.isFinite(+data.pension[k])),'Проверьте пенсию');
 for(const o of arr('ops')){
  requireOK(validOp(o)&&realDate(o.date),'Неверная операция или дата');
  let key=eventKey(o);
  if(key){requireOK(typeof key==='string'&&!events.has(key),'Повтор платежа '+key);events.add(key)}
  if(o.type==='Перевод')requireOK(o.account&&o.toAccount&&o.account!==o.toAccount,'У перевода должны быть два разных счёта');
  else requireOK(!o.toAccount,'Лишний счёт назначения');
  for(const r of [o.account,o.toAccount].filter(Boolean)){
   const x=refs.get(r);
   requireOK(x&&x.budget===o.budget&&(x.asof||x.start)<=o.date,'Нет подходящего счёта для операции '+o.date);
   moves.get(r).push({date:o.date,amount:r===o.toAccount||o.type==='Доход'||(o.type==='Перемещение'&&o.side==='in')?o.amount:-o.amount});
  }
 }
 for(const [r,x] of refs)if(r.startsWith('d:')||x.kind==='Наличные'){
  let n=x.amount;const days=new Map();
  for(const m of moves.get(r))days.set(m.date,(days.get(m.date)||0)+m.amount);
  requireOK(n>=0&&[...days.keys()].sort().every(d=>(n+=days.get(d))>=-0.000001),'Недостаточно средств на вкладе или в наличных');
 }
 if(data.studio)verifyStudio(data,refs);
 if(typeof checkExtensions==='function')checkExtensions(data,refs);
 return data;
}
function chooseRecord(b,l,r,k,i,resolve){
 if(same(l,r)||same(b,r))return l;
 if(same(b,l))return r;
 if(resolve)return resolve({b,l,r,k,i});
 throw Error('Конфликт записи '+k+' '+i);
}
function mergeFamily(base,local,remote,resolve){
 const out={};
 for(const k of collections){
  const maps=[base,local,remote].map(s=>new Map((s[k]||[]).map(x=>[x.id,x])));
  out[k]=[];
  for(const i of new Set(maps.flatMap(m=>[...m.keys()]))){
   const value=chooseRecord(...maps.map(m=>m.get(i)),k,i,resolve);
   if(value)out[k].push(value);
  }
 }
 return validate(out);
}
function combine(b,l,r){
 const merged={...r,...mergeFamily(b,l,r)};
 const studio=chooseRecord(b.studio,l.studio,r.studio,'Договоры и резервы','');
 if(studio)merged.studio=studio;else delete merged.studio;
 const pension=chooseRecord(b.pension,l.pension,r.pension,'Пенсия','');
 if(pension)merged.pension=pension;else delete merged.pension;
 return validate(merged);
}
function withFamily(data,p){
 const out={...data};
 for(const k of collections)out[k]=[...(data[k]||[]).filter(x=>x.budget!=='Семейный'),...p[k]];
 const shared=new Set(p.ops.filter(x=>x.pair).map(x=>x.pair));
 const previous=new Set(data.ops.filter(x=>x.budget==='Семейный'&&x.pair).map(x=>x.pair));
 out.ops=out.ops.map(o=>{
  if(o.type!=='Перемещение'||o.budget==='Семейный')return o;
  if(shared.has(o.pair)&&o.detached){const copy={...o};delete copy.detached;return copy}
  return previous.has(o.pair)&&!shared.has(o.pair)?{...o,detached:true}:o;
 });
 return validate(out);
}
let vault,current,displayed,pending=Promise.resolve(),saving=false;
function transaction(change){
 return new Promise((accept,reject)=>{
  const tx=vault.transaction('state','readwrite'),s=tx.objectStore('state'),get=s.get('live');
  let result,reason,changed=false;
  get.onsuccess=()=>{try{
   const before=get.result;
   result=change(before);
   if(result!==before){
    requireOK(!before?.release||before.release<=release,'Откройте свежую версию приложения');
    result.release=release;changed=true;
    if(before&&(!same(before.data,result.data)||before.release!==release)){
     s.put({time:Date.now(),data:before.data},'copy'+(before.rev%12));
    }
    result.rev=(before?.rev||0)+1;
    s.put(result,'live');
   }
  }catch(e){reason=e;tx.abort()}};
  tx.oncomplete=()=>{accept(result);if(changed)changes?.postMessage(result.rev)};
  tx.onabort=()=>reject(reason||tx.error||Error('Не удалось записать данные'));
 });
}
function applyState(state,draw=true){
 current=state;db=clone(state.data);displayed=clone(db);
 if(draw)render();
}
function save(){
 if(saving){db=clone(displayed);alert('Дождитесь сохранения');return pending}
 let next=clone(db),base=displayed;
 saving=true;document.querySelector('main').inert=true;
 pending=serial(()=>transaction(s=>{
  requireOK(!s.paused||current.paused,'После восстановления обновите окно');validate(next);
  const data=combine(base,next,s.data);
  return {...s,data};
 })).then(s=>{applyState(s);queueSync();return true}).catch(e=>{
  db=clone(displayed);render();alert('Изменения не сохранены. '+e.message);return false;
 }).finally(()=>{saving=false;document.querySelector('main').inert=false});
 return pending;
}
async function restoreData(data,info=''){
 requireOK(Array.isArray(data.ops)&&Array.isArray(data.goals)&&Array.isArray(data.limits),'Неверная копия');
 validate(data);
 if(!confirm(info+'Восстановить '+data.ops.length+' операций? Текущая база останется в резерве. Обмен с семьёй остановится до сверки.'))return;
 const s=await transaction(old=>{
  requireOK(old.rev===current.rev,'Данные изменились. Обновите страницу');
  return {...old,data,paused:true};
 });
 clearDeletion();applyState(s);showCloud('Обмен приостановлен. Откройте Синхронизацию');return true;
}
async function showBackups(){
 const req=vault.transaction('state').objectStore('state').getAll();
 req.onsuccess=()=>{
  const list=req.result.filter(x=>x.time).sort((a,b)=>b.time-a.time);
  const area=$('copies');if(!area)return;
  area.textContent=list.length?'':'Копий пока нет';
  for(const entry of list){
   const b=document.createElement('button');b.textContent=new Date(entry.time).toLocaleString('ru-RU')+' · '+entry.data.ops.length+' оп. ↓ JSON';
   b.onclick=()=>download('backup-'+entry.time+'.json',JSON.stringify(entry.data),'application/json');area.append(b);
  }
 };
}
async function startVault(){
 vault=await new Promise((yes,no)=>{
  const req=indexedDB.open('finance-safe-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('state');
  req.onsuccess=()=>yes(req.result);req.onerror=()=>no(req.error);
 });
 const state=await transaction(old=>{
  if(old){requireOK(!old.release||old.release<=release,'Нужна более новая версия приложения');validate(old.data);return old.release===release?old:{...old}}
  const raw=localStorage.getItem('finance-v1');
  const data=raw===null?{ops:[],goals:[],limits:[]}:JSON.parse(raw);
  requireOK(Array.isArray(data.ops)&&Array.isArray(data.goals)&&Array.isArray(data.limits),'Неверная структура базы');validate(data);
  return {data,paused:false};
 });
 applyState(state);document.querySelector('main').inert=false;
 if(state.paused)showCloud('Обмен приостановлен после восстановления');
 else queueSync();
}
