'use strict';
const cents=n=>Math.round(Number(n)*100);
const shiftDay=(d,n)=>depISO(depTime(d)+n*depDay);
const cardKey=(x,kind,date)=>'card:'+x.id+':'+kind+':'+date;
function checkExtensions(data,refs){
 const pairs=new Map();
 for(const x of data.ops||[])if(x.type==='Перемещение'){
  requireOK(x.pair&&['in','out'].includes(x.side)&&x.account&&!x.toAccount,'Неверная сторона перемещения');
  const group=pairs.get(x.pair)||[];group.push(x);pairs.set(x.pair,group);
 }
 for(const list of pairs.values()){
  const [a,b]=list;
  requireOK(list.length===1&&(a.budget==='Семейный'||a.detached===true)||list.length===2&&a.budget!==b.budget&&a.side!==b.side&&a.amount===b.amount&&a.date===b.date,'Нарушена связь между бюджетами. Проверьте копии');
 }
 for(const p of data.incomePlans||[]){
  if(p.post==='auto')requireOK(realDate(p.autoStart)&&p.account&&p.autoStart>='2000-01-01','Для автопроведения нужен счёт и дата начала');
  for(const [m,v] of Object.entries(p.changes||{}))requireOK(realDate(m+'-01')&&(v.skip===true||realDate(v.date)&&okNum(v.amount)&&v.amount>0),'Неверное изменение плана');
 }
 for(const p of data.incomePlans||[])if(p.account){
  const x=refs.get(p.account);
  requireOK(x&&x.budget===p.budget&&(x.asof||x.start)<=p.date,'Проверьте счёт и дату начала плана');
 }
 for(const x of data.accounts||[]){
  for(const key of ['minimum','graceSum'])if(x[key])requireOK(okNum(x[key])&&x[key]>=0,'Неверная сумма по кредитке');
  if(x.payFrom)requireOK(refs.get(x.payFrom)?.budget===x.budget&&x.payFrom!=='a:'+x.id,'Проверьте счёт погашения');
 }
}
function createPair(o,target){
 const from=ledgerRef(o.account),to=ledgerRef(target);
 requireOK(from&&to&&from.budget===o.budget&&from.budget!==to.budget,'Проверьте бюджеты');
 const pair=id();
 const legs=[from,to].map((x,i)=>({
  id:pair+(i?'-in':'-out'),pair,side:i?'in':'out',date:o.date,amount:o.amount,budget:x.budget,
  type:'Перемещение',cat:i?'Входящий перевод':'Исходящий перевод',account:x.ref,
  note:x.budget==='Семейный'?'Межбюджетный перевод':o.note||''
 }));
 validate({...db,ops:[...db.ops,...legs]});return legs;
}
function transferUI(){
 const f=$('op'),a=f.elements;
 function targets(){
  const target=a.toAccount.value;
  a.toAccount.innerHTML=ledgerOptions(a.budget.value,target);
  if(edit)return;
  for(const b of budgets.filter(b=>b!==a.budget.value)){
   const group=document.createElement('optgroup');group.label=b;
   for(const x of ledgerRefs().filter(v=>v.budget===b)){
    group.append(new Option(b+' · '+x.label,x.ref,false,x.ref===target));
   }
   a.toAccount.append(group);
  }
 }
 targets();a.budget.addEventListener('change',targets);
 $('ledgerTo').insertAdjacentHTML('beforeend','<small>Выберите счёт любого бюджета. Семье видны только её сторона и сумма. Комментарий остаётся в частной записи.</small>');
 monthly().slice().sort((x,y)=>y.date.localeCompare(x.date)).forEach((o,i)=>{
  if(o.type!=='Перемещение')return;
  const row=$('view').querySelectorAll('table tr')[i+1];
  row.cells[2].textContent=(o.side==='in'?'↘ +':'↗ −')+money(o.amount);
  const cell=row.cells[3];cell.replaceChildren();
  if(db.ops.filter(x=>x.pair===o.pair).length!==2){cell.textContent=o.detached?'Удалено в семье · сохранено локально':'У автора';
   if(o.detached){const b=document.createElement('button');b.textContent='Удалить локальную часть';b.onclick=()=>{if(confirm('Это изменит остаток счёта. Удалить запись?')){db.ops=db.ops.filter(x=>x.id!==o.id);saveDeletion()}};cell.append(b)}return}
  const b=document.createElement('button');b.textContent='Отменить обе части';
  b.onclick=()=>{if(confirm('Удалить обе части перевода?')){db.ops=db.ops.filter(x=>x.pair!==o.pair);saveDeletion()}};
  cell.append(b);
 });
}
function cardUI(){
 const f=$('accountForm'),a=f.elements,x=(db.accounts||[]).find(q=>q.id===accountEdit)||{};
 const group=document.createElement('fieldset');
 group.innerHTML='<legend>По банковской выписке</legend><label>Минимальный платёж, ₽<input type="number" step="0.01" min="0" name="minimum"></label><label>Всего для сохранения льготы, ₽<input type="number" step="0.01" min="0" name="graceSum"></label><label>Счёт погашения<select name="payFrom"></select></label><small>Укажите полные суммы одного расчётного периода, включая минимум. Обновляйте даты и суммы по каждой новой выписке. Переводы вне календаря учитывайте при вводе сумм.</small>';
 a.graceDate.closest('label').after(group);
 a.minimum.value=x.minimum||'';a.graceSum.value=x.graceSum||'';
 function fill(ref){
  a.payFrom.innerHTML=ledgerOptions(a.budget.value,ref);
  for(const item of [...a.payFrom.options])if(item.value==='a:'+x.id)item.remove();
 }
 function toggle(){group.hidden=group.disabled=a.kind.value!=='Кредитная карта'}
 fill(x.payFrom);toggle();a.budget.onchange=()=>fill('');a.kind.onchange=toggle;
}
function nextSlot(base,parts){
 let i=0,key=base;while(parts.some(o=>o.planKey===key))key=base+'#'+(++i);return key;
}
function creditRows(){
 const list=[];
 for(const x of (db.accounts||[]).filter(scoped)){
  if(x.kind!=='Кредитная карта')continue;
  const ref='a:'+x.id,debt=Math.max(0,-cents(ledgerBalance(ledgerRef(ref))));
  const entries=[['min',x.paymentDate,x.minimum,'Минимальный платёж'],['grace',x.graceDate,x.graceSum,'Окончание льготного периода']]
   .filter(t=>t[1]).sort((a,b)=>a[1].localeCompare(b[1]));
  const keys=entries.map(([kind,date])=>cardKey(x,kind,date));
  const payments=db.ops.filter(o=>o.toAccount===ref&&keys.some(k=>o.planKey===k||o.planKey?.startsWith(k+'#')));
  const paidTotal=payments.reduce((s,o)=>s+cents(o.amount),0);
  let allocated=0;
  entries.forEach(([kind,date,total,label],i)=>{
   const base=keys[i];
   const due=Math.min(Math.max(0,debt-allocated),Math.max(0,cents(total||0)-paidTotal-allocated));
   const parts=payments.filter(o=>o.planKey===base||o.planKey.startsWith(base+'#'));
   for(const o of parts)list.push({key:o.planKey,date,amount:o.amount,budget:x.budget,type:'Перевод',account:o.account,toAccount:ref,card:true,name:x.name+' · '+label});
   if(!due&&(parts.length||!debt||total&&paidTotal>=cents(total)))return;
   const key=nextSlot(base,parts),amount=due/100;
   allocated+=due;
   list.push({key,date,amount,budget:x.budget,type:'Перевод',account:x.payFrom||'',toAccount:ref,card:true,
    notice:!amount,name:x.name+' · '+label+(!amount?(total?' · покрывается другими платежами':' · уточните сумму'):'')});
  });
 }
 return list.sort((a,b)=>a.date.localeCompare(b.date));
}
function reminders(){
 const rows=creditRows().filter(x=>!planPaid(x)&&x.date<=shiftDay(today(),14));
 if(!rows.length)return;
 const box=document.createElement('section');box.innerHTML='<h2>Кредитные карты</h2>';
 for(const r of rows){
  const days=Math.round((depTime(r.date)-depTime(today()))/depDay);
  const p=document.createElement('p');p.className=days<=3?'urgent':'';
  p.textContent=(days<0?'Дата прошла':days===0?'Сегодня':'Осталось дней — '+days)+' · '+r.date+' · '+r.name+(r.amount?' · '+money(r.amount):'');
  const b=document.createElement('button');b.textContent='К платежу';
  b.onclick=()=>{$('month').value=r.date.slice(0,7);tab='Календарь';render()};
  box.append(p,b);
 }
 $('view').prepend(box);
}
function planFields(){
 const f=$('incomePlan'),p=(db.incomePlans||[]).find(x=>x.id===planEdit);
 f.elements.name.closest('label').after(Object.assign(document.createElement('label'),{innerHTML:'Счёт или вклад<select name="account"></select>'}));
 const set=r=>f.elements.account.innerHTML=ledgerOptions(f.elements.budget.value,r);
 set(p?.account);f.elements.budget.onchange=()=>set('');
 const rows=planRows($('month').value);
 $('view').querySelectorAll('article').forEach((el,i)=>{
  const r=rows[i];if(!r)return;
  const note=document.createElement('small');note.textContent=(ledgerRef(r.account)?.label||'Без привязки')+(r.card?' → '+ledgerRef(r.toAccount)?.label:'');
  el.querySelector('h3').after(note);
  if(r.notice)el.querySelector('[data-plan-paid]')?.remove();
 });
}
function confirmPlan(r){
 if(!r||planPaid(r)||r.notice)return;
 const dialog=document.createElement('dialog');
 dialog.innerHTML='<form class="stack"><h2></h2><label>Фактическая дата<input name="date" type="date" required></label><label>Сумма, ₽<input type="number" name="amount" step="0.01" min="0.01" required></label><label>Счёт<select name="account"></select></label><small>Подтверждайте только фактически проведённую операцию.</small><button>Провести</button><button type="button">Отмена</button></form>';
 document.body.append(dialog);dialog.onclose=()=>dialog.remove();
 const f=dialog.querySelector('form'),a=f.elements;
 f.querySelector('h2').textContent=r.name;
 a.date.value=a.date.max=today();a.amount.value=r.amount;
 if(r.managed)a.amount.max=r.amount;
 a.account.innerHTML=ledgerOptions(r.budget,r.account);
 a.account.required=!!(r.card||r.account);
 if(r.card)for(const o of [...a.account.options])if(o.value===r.toAccount)o.remove();
 f.querySelector('[type=button]').onclick=()=>dialog.close();
 f.onsubmit=async e=>{
  e.preventDefault();e.stopPropagation();
  if(saving||planPaid(r))return;
  const o={id:eventId(r.key),planKey:r.key,date:a.date.value,budget:r.budget,type:r.type||'Доход',cat:r.name,amount:+a.amount.value,account:a.account.value,note:r.note||'По платёжному календарю'};
  if(r.managed&&(!planRows(r.date.slice(0,7)).some(q=>q.key===r.key&&q.amount>=o.amount)||o.amount<=0))return alert('Сумма изменилась. Откройте платёж заново.');
  if(r.card)o.toAccount=r.toAccount;
  if(r.pensionMonth)o.pensionMonth=r.pensionMonth;
  if(db.ops.some(x=>x.date===o.date&&x.type===o.type&&x.budget===o.budget&&x.amount===o.amount)&&!confirm('Есть похожая операция. Создать ещё одну?'))return;
  try{ledgerValidate(o,[...db.ops,o]);db.ops.push(o);if(await save())dialog.close()}catch(err){alert(err.message)}
 };
 dialog.showModal();
}
function flow(r,n){return r.type==='Перевод'?0:r.type==='Расход'?-n:+n}
function dailyForecast(ref,horizon){
 const start=today(),end=shiftDay(start,horizon-1),all=ledgerRefs().filter(scoped),refs=all.filter(x=>!ref||x.ref===ref);
 const days=[],months=new Set();
 for(let i=0;i<horizon;i++){const d=shiftDay(start,i);days.push(d);months.add(d.slice(0,7))}
 const plans=[...months].flatMap(planRows).filter(r=>r.date>=start&&r.date<=end&&!planPaid(r)&&!r.notice);
 let extra=0;
 return days.map(date=>{
  let actual=refs.reduce((s,x)=>s+cents(ledgerBalance(x,date)),0),delta=0;
  const names=[];let income=0,expense=0;
  for(const r of plans.filter(x=>x.date===date)){
   if(r.type==='Перевод'&&!r.account){names.push(r.name+' (не выбран источник, пропущено)');continue}
   if(!r.account&&ref){names.push(r.name+' (без счёта, пропущено)');continue}
   if(ref&&r.account!==ref&&r.toAccount!==ref)continue;
   const amount=cents(r.amount);
   const change=r.type==='Перевод'?(ref===r.toAccount?amount:ref===r.account?-amount:0):flow(r,amount);
   delta+=change;if(change>0)income+=change;else expense-=change;
   names.push(r.name+' · '+(change>0?'+':change<0?'−':'↔')+money(r.amount));
  }
  extra+=delta;
  return {date,names,income:income/100,expense:expense/100,balance:(actual+extra)/100,delta:delta/100};
 });
}          		