'use strict';

function studio(){return db.studio||{items:[],reserves:{},tax:{}}}
function verifyStudio(data,refs){
 const s=data.studio;
 requireOK(Array.isArray(s.items)&&s.reserves&&typeof s.reserves==='object'&&s.tax&&typeof s.tax==='object'&&new Set(s.items.map(x=>x.id)).size===s.items.length,'Проверьте данные договоров');
 for(const [y,t] of Object.entries(s.tax))requireOK(['2026','2027'].includes(y)&&t?.year===y&&!!ipSummary(t),'Проверьте расчёт ИП');
 for(const [year,f] of Object.entries(s.funds||{}))requireOK(/^\d{4}$/.test(year)&&okNum(f.rate)&&f.rate>=0&&f.rate<=100&&okNum(f.released)&&f.released>=0,'Проверьте налоговый резерв');
 if(s.tags)requireOK(Array.isArray(s.tags)&&s.tags.every(t=>typeof t?.cat==='string'&&typeof t.icon==='string'&&/^#[a-f0-9]{6}$/i.test(t.color)),'Проверьте категории');
 for(const n of Object.values(s.reserves))requireOK(okNum(n)&&n>=0,'Проверьте резерв');
 for(const x of s.items){
  requireOK(['loan','bill'].includes(x.kind)&&budgets.includes(x.budget)&&typeof x.id==='string'&&typeof x.name==='string'&&x.name.trim()&&/^[\w-]+$/.test(x.id)&&realDate(x.date)&&x.date<'9900-01-01'&&okNum(x.amount)&&x.amount>=.01,'Проверьте договор и дату');
  if(x.docs)requireOK(Array.isArray(x.docs)&&x.docs.every(d=>['Счёт','Акт'].includes(d?.kind)&&realDate(d.date)&&okNum(d.amount)&&d.amount>0&&typeof d.id==='string'),'Неверный документ');
  if(x.account)requireOK(refs.get(x.account)?.budget===x.budget&&(refs.get(x.account).asof||refs.get(x.account).start||'')<=x.date,'Проверьте привязку счёта договора');
  if(x.kind==='loan')requireOK(Number.isInteger(x.term)&&x.term>0&&x.term<=600&&okNum(x.rate)&&x.rate>=0&&x.rate<=100&&okNum(x.extra)&&x.extra>=0&&okNum(x.once)&&x.once>=0&&(!x.once||realDate(x.when+'-01')&&x.when>=x.date.slice(0,7)&&x.when<plusMonth(x.date.slice(0,7),x.term)),'Проверьте срок, ставку и месяц досрочного взноса');
  else requireOK(x.budget==='ИП','Проверьте бюджет ИП');
 }
}
function amort(x,base=false){
 const r=x.rate/1200,rows=[];
 let debt=cents(x.amount),pay;
 for(let i=0;i<x.term&&debt>0;i++){
  const n=x.term-i,month=plusMonth(x.date.slice(0,7),i),date=instance(x,month).nominal;
  const interest=Math.round(debt*r);
  if(!i||!base&&x.mode==='payment')pay=Math.max(interest+1,Math.round(r?debt*r/(-Math.expm1(-n*Math.log1p(r))):debt/n));
  const extra=base?0:cents(x.extra)+(x.when===month?cents(x.once):0);
  const amount=n===1?debt+interest:Math.min(debt+interest,pay+extra);
  debt-=amount-interest;
  rows.push({date,amount:amount/100,interest,principal:amount-interest,debt});
 }
 return rows;
}
const studioCache=new WeakMap();
function itemRows(x){
 const old=studioCache.get(x);
 if(old&&old.ops===db.ops&&old.size===db.ops.length&&old.date===today())return old.result;
 const byKey=new Map();
 for(const o of db.ops)if(o.planKey?.startsWith('mf10:'+x.id+':')){
 const k=o.planKey.split('#')[0];if(!byKey.has(k))byKey.set(k,[]);byKey.get(k).push(o);
 }
 const rows=x.kind==='bill'?[{date:x.date,amount:x.amount}]:amort(x);
 const result=rows.map((r,i)=>{
  const key='mf10:'+x.id+':'+i;
  const parts=byKey.get(key)||[];
  const paid=parts.reduce((s,o)=>s+cents(o.amount),0);
  return {...r,key,parts,paid,left:Math.max(0,cents(r.amount)-paid)};
 });
 studioCache.set(x,{ops:db.ops,size:db.ops.length,date:today(),result});return result;
}
function studioRows(month){
 const result=[];
 for(const x of studio().items.filter(scoped)){
  if(x.date.slice(0,7)>month)continue;
  for(const r of itemRows(x)){
   if(!r.date.startsWith(month))continue;
   const o={name:x.name,budget:x.budget,account:x.account,date:r.date,type:x.kind==='bill'?'Доход':'Расход',managed:true};
   for(const part of r.parts)result.push({...o,key:part.planKey,amount:part.amount});
   if(r.left&&!x.closed)result.push({...o,key:nextSlot(r.key,r.parts),amount:r.left/100});
  }
 }
 return result;
}
function available(){
 const month=today().slice(0,7),end=shiftDay(plusMonth(month,1)+'-01',-1),days=1+Math.round((depTime(end)-depTime(today()))/depDay);
 const cash=ledgerRefs().filter(x=>scoped(x)&&x.ref.startsWith('a:')&&x.kind!=='Кредитная карта').reduce((n,x)=>n+cents(ledgerBalance(x)),0);
 const reserve=budgets.filter(b=>scoped({budget:b})).reduce((n,b)=>n+cents(studio().reserves[b]||0),0);
 const due=planRows(month).filter(r=>!r.notice&&!planPaid(r)&&(r.type==='Расход'||r.card)).reduce((n,r)=>n+cents(r.amount),0);
 const late=studio().items.filter(x=>scoped(x)&&!x.closed&&x.kind==='loan').reduce((n,x)=>n+itemRows(x).filter(r=>r.date.slice(0,7)<month).reduce((a,r)=>a+r.left,0),0);
 const held=typeof taxHold==="function"&&scoped({budget:"ИП"})?taxHold():0;const free=cash-reserve-due-late-held;
 return {cash,reserve:reserve+held,due:due+late,free,daily:Math.floor(Math.max(0,free)/days),days};
}


(()=>{
const old=render, rub=n=>money(n/100), line=(label,n)=>`<p class="mfLine"><span>${label}</span><b class="sensitive">${rub(n)}</b></p>`;
const input=(label,k,v=0,t='number',attrs='required')=>`<label>${label}<input name="${k}" type="${t}" ${t==='number'?'step=".01" min="0"':''} value="${esc(v)}" ${attrs}></label>`;
function commit(fn){
 if(saving||!current||financeLock.locked())return;
 try{const s=clone(studio());fn(s);validate({...db,studio:s});db.studio=s;save()}catch(e){alert(e.message)}
}
function hook(f,fn){f.onsubmit=e=>{e.preventDefault();e.stopPropagation();fn(Object.fromEntries(new FormData(f)))}}
function home(v){
 const a=available(),b=$('scope').value;
 v.querySelector('.hero').insertAdjacentHTML('afterend',`<section class="mfPanel"><small>Сегодня · ${esc(b)}</small><h2>${a.free<0?'Не хватает до конца месяца':'Свободно до конца месяца'}</h2><strong class="sensitive">${rub(Math.abs(a.free))}</strong>
 ${line('В день · '+a.days+' дн.',a.daily)}
 <details><summary>Как рассчитано</summary>${line('Счета без вкладов и кредиток',a.cash)}${line('Платежи',-a.due)}${line('Резерв',-a.reserve)}
 <small>Без будущих доходов. Вычтены все неподтверждённые расходы и платежи по картам этого месяца, включая льготу, а также старые просрочки по кредитам из раздела «Ипотека». Остальные прошлые месяцы не учтены. Проверяйте планы без счёта.</small></details>
 <div class="quick"><button data-tab="Бюджет">План и резерв</button><button data-tab="Ипотека">Кредиты</button><button data-tab="Кабинет ИП">Кабинет ИП</button></div></section>`);
}
function budgetPanel(v){
 const m=$('month').value||today().slice(0,7),rows=planRows(m).filter(r=>!r.notice&&r.type!=='Перевод'),actual=monthly();
 v.insertAdjacentHTML('afterbegin',`<section><h2>План и факт · ${esc(m)}</h2>${['Доход','Расход'].map(t=>{
  const planned=rows.filter(r=>(r.type||'Доход')===t).reduce((s,r)=>s+cents(r.amount),0),done=cents(sum(actual,t));
  return `<h3>${t}</h3>${line('План',planned)}${line('Факт',done)}${line('Факт минус план',done-planned)}`;
 }).join('')}<small>План по календарю, факт по дате операции. Переводы исключены.</small></section>
 <section><h2>Неприкосновенный резерв</h2><small>Постоянная сумма на обычных счетах. Не включайте вклады и суммы, уже внесённые в календарь.</small><form id="mfReserve">${budgets.filter(b=>scoped({budget:b})).map(b=>input(b+' · ₽',b,studio().reserves[b]||0)).join('')}<button>Сохранить резерв</button></form></section>`);
 hook($('mfReserve'),o=>commit(s=>{for(const b of Object.keys(o))s.reserves[b]=+o[b]}));
}
function itemCard(x){
 const rows=itemRows(x),loan=x.kind==='loan',pending=rows.filter(r=>r.left),next=pending[0],paid=rows.reduce((s,r)=>s+r.paid,0),left=pending.reduce((s,r)=>s+r.left,0);
 const total=a=>a.reduce((s,r)=>s+r.interest,0);
 const status=x.closed?'В архиве':!next?'Оплачено':next.date<today()?'Просрочено':paid?'Частично оплачено':'Ожидается';
 const node=document.createElement('article');node.dataset.contract=x.id;
 node.innerHTML=`<small class="${!x.closed&&next?.date<today()?'minus':''}">${status} · ${esc(x.budget)}</small><h3>${esc(x.name)}</h3>
 ${loan?`<small>${x.rate}% · ${rows.length} мес. · по ${rows.at(-1).date}</small>`:`<small>${esc(x.client)} · ${esc(x.stage)} · ${esc(x.date)}</small>`}
 ${line(loan?'Сумма кредита':'К получению по договору',cents(x.amount))}${line(loan?'Внесено':'Получено, включая аванс',paid)}${line(loan?'Осталось с процентами':'Остаток',left)}
 ${loan?`<details><summary>График и экономия</summary>${line('Расчётные проценты',total(rows))}${line('Экономия на процентах',total(amort(x,true))-total(rows))}<div class="scroll"><table class="sensitive"><tr><th>Дата</th><th>Платёж</th><th>Проценты</th><th>Основной долг</th><th>Остаток долга</th><th>Внесено</th></tr>${rows.map(r=>`<tr><td>${r.date}</td><td>${money(r.amount)}</td><td>${rub(r.interest)}</td><td>${rub(r.principal)}</td><td>${rub(r.debt)}</td><td>${rub(r.paid)}</td></tr>`).join('')}</table></div></details>`:''}
 ${next&&!x.closed?line('К '+next.date,next.left):''}<div class="quick"></div>`;
 const btn=(name,fn)=>{const b=document.createElement('button');b.textContent=name;b.onclick=fn;node.lastElementChild.append(b)};
 if(next&&!x.closed){
  btn(loan?'Внести платёж':'Аванс или оплата',()=>{
   if(!scoped(x)){$('scope').value=x.budget;render()}
   confirmPlan(studioRows(next.date.slice(0,7)).find(r=>r.key===nextSlot(next.key,next.parts)));
  });
  if(!loan)btn('Привязать доход',()=>{
   const ops=db.ops.filter(o=>o.budget==='ИП'&&o.type==='Доход'&&!eventKey(o)&&cents(o.amount)<=next.left);
   if(!ops.length)return alert('Нет свободных доходов ИП в пределах остатка');
   const sel=document.createElement('select');sel.add(new Option('Выберите поступление',''));
   ops.forEach(o=>sel.add(new Option(o.date+' · '+money(o.amount)+' · '+o.cat,o.id)));
   sel.onchange=()=>{const o=ops.find(q=>q.id===sel.value);if(o&&!saving&&db.ops.includes(o)&&confirm('Связать доход с договором без повторного зачисления?')){o.planKey=nextSlot(next.key,next.parts);studioCache.delete(x);save()}};
   node.append(sel);
  });
 }
 if(paid||x.docs?.length)btn(x.closed?'Возобновить':'В архив',()=>commit(s=>{s.items.find(q=>q.id===x.id).closed=!x.closed}));
 else btn('Удалить',()=>{if(confirm('Удалить договор и его будущие платежи?'))commit(s=>s.items=s.items.filter(q=>q.id!==x.id))});
 return node;
}
function contracts(v,loan){
 const items=studio().items.filter(x=>x.kind===(loan?'loan':'bill')&&(!loan||scoped(x)));
 const box=document.createElement('section');box.className='mfPanel';
 box.innerHTML=`<h2>${loan?'Мои кредиты и ипотека':'Кабинет ИП · договоры'}</h2><small>${loan?'Аннуитет, ставка за месяц равна годовой / 12. Досрочные суммы включены в платёж по графику. Без комиссий, пеней и пересчёта по фактической дате.':'Одна запись на договор или этап. Укажите полную сумму, затем подтвердите аванс или привяжите его из операций.'} Планы хранятся на устройстве. Подтверждение создаёт операцию в выбранном бюджете.</small>
 <details ${items.length?'':'open'}><summary>${loan?'＋ Добавить кредит':'＋ Добавить договор'}</summary>
 <form id="mfAdd">${input(loan?'Банк и кредит':'Проект и номер договора','name','','text')}
 ${loan?budget():input('Заказчик','client','','text','')+input('Акт или этап','stage','','text','')}
 ${input(loan?'Остаток основного долга, ₽':'Стоимость, ₽','amount','')}${input(loan?'Первый платёж':'Срок оплаты','date',today(),'date')}
 <label>Счёт<select name="account"></select></label>
 ${loan?input('Ставка, %','rate',16)+input('Осталось месяцев','term',180)+input('Досрочно каждый месяц, ₽','extra')+input('Разово досрочно, ₽','once')+input('Месяц разового взноса','when','','month','')+'<label>Досрочное погашение<select name="mode"><option value="term">Сократить срок</option><option value="payment">Уменьшить платёж</option></select></label>':''}
 <button>Добавить в календарь</button></form></details>`;
 if(loan)v.prepend(box);else $('ipBox').before(box);
 const f=$('mfAdd'),a=f.elements;
 const fill=()=>a.account.innerHTML=ledgerOptions(loan?a.budget.value:'ИП');
 if(loan){a.budget.value=$('scope').value==='Все'?'Личный':$('scope').value;a.budget.onchange=fill}
 else{
  const open=items.filter(x=>!x.closed).flatMap(itemRows);
  box.insertAdjacentHTML('afterbegin',line('К получению',open.reduce((n,r)=>n+r.left,0))+line('Просрочено',open.filter(r=>r.date<today()).reduce((n,r)=>n+r.left,0)));
 }
 fill();
 hook(f,o=>{
  const x={...o,id:id(),kind:loan?'loan':'bill',budget:o.budget||'ИП'};
  for(const k of loan?['rate','term','amount','extra','once']:['amount'])x[k]=+o[k];
  if(items.some(q=>q.name===x.name&&q.date===x.date&&q.amount===x.amount)&&!confirm('Похожая запись уже есть. Добавить ещё одну?'))return;
  commit(s=>s.items.push(x));
 });
 for(const x of items)box.append(itemCard(x));
}
function taxes(){
 const f=$('usn'),a=f.elements;
 function restore(){
  const o=studio().tax[a.year.value];if(!o)return;
  for(const k of ['registered','income','rate','adv','prior','eligible','choice'])a[k].value=o[k]||'';
  a.eligible.disabled=a.eligible.closest('label').hidden=a.choice.value!=='manual';
  if(f.checkValidity())drawIp(f);
  $('ipHelp').textContent='Сохранённый расчёт. После новых поступлений обновите доход кнопкой «Из операций ИП».';
 }
 a.year.addEventListener('change',restore);restore();
 const b=document.createElement('button');b.type='button';b.textContent='Сохранить расчёт на устройстве';
 b.onclick=()=>{if(!f.reportValidity())return;const o=Object.fromEntries(new FormData(f));try{ipSummary(o)}catch(e){return alert(e.message)}$('month').value=o.year+'-'+today().slice(5,7);commit(s=>s.tax[o.year]=o)};
 f.append(b);
}
render=function(){
 old();
 const v=$('view');
 if(tab==='Главная')home(v);
 if(tab==='Бюджет')budgetPanel(v);
 if(tab==='Ипотека')contracts(v,true);
 if(tab==='Налоги'){contracts(v,false);taxes()}
 if(tab==='Ещё')v.querySelector('.menu-grid').insertAdjacentHTML('afterbegin','<button data-tab="Кабинет ИП">Кабинет ИП</button><button data-tab="Налоги">Договоры и налоги</button>');
 if(['Главная','Синхронизация'].includes(tab)&&db.ops.some(o=>o.detached))v.insertAdjacentHTML('afterbegin','<section><h2>Проверьте переводы</h2>'+db.ops.filter(o=>o.detached).map(o=>`<p>Семейная часть удалена. Местная запись сохранена · ${esc(o.date)} · ${money(o.amount)}</p>`).join('')+'<small>Выберите месяц и проверьте запись в операциях.</small></section>');
};
render();
})();
          	 
/* Motion is scoped to the control that changed. Keep data refreshes still. */
(()=>{
 const draw=render,nav=$('nav'),view=$('view'),eye=$('hideMoney');
 const off=matchMedia('(prefers-reduced-motion: reduce)');
 const price=n=>(n/100).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
 const svg=d=>'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="'+d+'"/></svg>';
 const toggle=eye.onclick;
 function privacy(){
  const hidden=document.body.classList.contains('privacy');
  eye.title=hidden?'Показать суммы':'Скрыть суммы';eye.setAttribute('aria-label',eye.title);
  eye.innerHTML=svg(hidden?'M3 3l18 18M9 5.5Q16 3 22 12l-3 4M5 7l-3 5q6 10 15 6M10 10a3 3 0 0 0 4 4':'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0');
 }
 eye.onclick=e=>{toggle.call(eye,e);privacy()};privacy();
 $('month').setAttribute('aria-label','Расчётный месяц');$('scope').setAttribute('aria-label','Бюджет');
 function decorate(){
  const card=view.querySelector('.hero .asset-total');
  if(!card)return;
  const a=available(),panel=view.querySelector('.hero + .mfPanel');
  card.querySelector('small').textContent='Баланс на сегодня · '+new Date().toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
  card.insertAdjacentHTML('beforeend','<div class="summaryPair"><div><small>'+(a.free<0?'Дефицит':'Свободно')+' до конца месяца</small><strong class="sensitive">'+price(Math.abs(a.free))+'</strong></div><div><small>В день</small><strong class="sensitive">'+price(a.daily)+'</strong></div></div>');
  if(panel){
   panel.querySelector('summary').textContent='Как рассчитан дневной лимит';
   panel.replaceChildren(panel.querySelector('details'),panel.querySelector('.quick'));
   panel.classList.add('limitInfo');
  }
  const plot=view.querySelector('.hero .plot');
  plot.querySelector('h2').textContent='Расходы · '+monthLabel($('month').value);
  const actions=view.querySelector('.actions');
  const wallet=document.createElement('div');wallet.className='wallet';card.before(wallet);wallet.append(card,actions);
  const title=view.querySelector('.accounts h2');
  title.insertAdjacentHTML('beforeend','<button class="allAccounts" data-tab="Счета">Все счета '+svg('M9 6l6 6-6 6')+'</button>');
 }
 render=function(){
  const prev=nav.querySelector('.active'),rect=prev?.getBoundingClientRect(),key=prev?.dataset.tab;
  draw();
  const active=activeNav();
  if(active){
   active.setAttribute('aria-current','page');
   const now=active.getBoundingClientRect();
   if(!navKeyboard&&rect?.width&&now.width&&key!==active.dataset.tab&&!off.matches&&active.animate){
    const indicator=document.createElement('span');indicator.className='track';active.prepend(indicator);
    indicator.animate([{transform:'translate('+(rect.x-now.x)+'px,'+(rect.y-now.y)+'px)'},{transform:'none'}],{duration:205,easing:'cubic-bezier(.2,.8,.2,1)'});
   }
  }
  if(navKeyboard){active?.focus({preventScroll:true});navKeyboard=false}
  if(tab==='Главная')decorate();
  if(tab==='Ещё'){
   const menu=view.querySelector('.menu-grid'),items=[...menu.children];
   const used=new Set();
   for(const el of items){
    if(used.has(el.dataset.tab)){el.remove();continue}
    used.add(el.dataset.tab);el.insertAdjacentHTML('beforeend',svg('M9 6l6 6-6 6'));
   }
  }
 };
})();
