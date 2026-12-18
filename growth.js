'use strict';
function yearIP(year){
 const ops=db.ops.filter(o=>o.budget==='ИП'&&o.date.startsWith(year+'-')&&o.date<=today());
 const conf=studio().funds?.[year]||{rate:0,released:0};
 const income=cents(sum(ops,'Доход')),expense=cents(sum(ops,'Расход'));
 const held=Math.max(0,ops.filter(o=>o.type==='Доход').reduce((n,o)=>n+Math.round(cents(o.amount)*conf.rate/100),0)-cents(conf.released));
 return {income,expense,held,conf};
}
function taxHold(){return Object.keys(studio().funds||{}).reduce((n,y)=>n+yearIP(y).held,0)}
(()=>{
const previous=render,now=()=>today().slice(0,7),rub=n=>money(n/100);
const line=(name,value)=>`<p class="mfLine"><span>${esc(name)}</span><b class="sensitive">${esc(value)}</b></p>`;
function field(k,label,v='',type='number',attrs=''){
 return `<label>${label}<input name="${k}" type="${type}" value="${esc(v)}" ${type==='number'?'step=".01" min="0" required':''} ${attrs}></label>`;
}
function block(title,html){
 const el=document.createElement('section');el.className='grow';el.innerHTML='<h2>'+title+'</h2>'+html;return el;
}
function bind(f,fn){
 f.onsubmit=e=>{e.preventDefault();e.stopPropagation();try{fn(Object.fromEntries(new FormData(f)))}catch(err){alert(err.message)}};
}
function update(fn){
 if(!current||saving||financeLock.locked())return;
 const s=clone(studio());fn(s);validate({...db,studio:s});db.studio=s;return save();
}
function runway(){
 const a=available(),start=today(),end=shiftDay(start,364),rows=[];
 for(let m=now();m<=end.slice(0,7);m=plusMonth(m,1)){
  rows.push(...planRows(m).filter(r=>r.date<=end&&!r.notice&&!planPaid(r)));
 }
 const income=r=>!r.type||r.type==='Доход';
 const salary=rows.find(r=>r.date>start&&income(r)&&/зарплат|аванс|оклад/i.test(r.name)&&r.budget!=='ИП');
 const stop=salary?.date||shiftDay(plusMonth(now(),1)+'-01',0);
 const days=Math.max(1,Math.round((depTime(stop)-depTime(start))/depDay));
 const cash=a.cash-a.reserve;
 const spending=r=>r.type==='Расход'||r.card;
 const held=a.due+rows.filter(r=>spending(r)&&r.date.slice(0,7)>now()&&r.date<stop).reduce((s,r)=>s+cents(r.amount),0);
 const after=cash-held;
 const buckets=new Map();
 for(const r of rows){
  if(r.date<start||!spending(r)&&!income(r))continue;
  const d=buckets.get(r.date)||{inc:0,out:0};d[income(r)?'inc':'out']+=cents(r.amount);buckets.set(r.date,d);
 }
 const overdue=a.due-rows.filter(r=>spending(r)&&r.date.startsWith(now())).reduce((n,r)=>n+cents(r.amount),0);
 let balance=cash-overdue,lowest=balance,lowDay=start,gap=balance<0?start:null;
 const track=[{date:start,balance}];
 for(const [date,d] of buckets){balance+=d.inc-d.out;track.push({date,balance});if(balance<lowest){lowest=balance;lowDay=date}if(!gap&&balance<0)gap=date}
 const avg=db.ops.filter(o=>scoped(o)&&o.type==='Расход'&&o.date>=plusMonth(now(),-3)+'-01'&&o.date<now()+'-01').reduce((s,o)=>s+cents(o.amount),0)/3;
 const months=Array.from({length:12},(_,i)=>plusMonth(now(),i));
 const box=block('До ближайшей зарплаты',`<small>${salary?'План · '+esc(salary.name)+' · '+salary.date:'Зарплата не найдена. Расчёт до конца месяца.'}</small>
 <div class="duo"><div>Можно потратить<strong class="sensitive">${rub(Math.max(0,after))}</strong></div><div>В день · ${days} дн.<strong class="sensitive">${rub(Math.max(0,Math.floor(after/days)))}</strong></div></div>
 ${line('Зарезервировано на платежи',rub(held))}${line('Резерв и фонд ИП',rub(a.reserve))}
 ${after<0?line('Не хватает на обязательства',rub(-after)):''}
 <small>Без будущих поступлений. Отложены расходы и платежи по картам за весь текущий месяц и до зарплаты, если она позже. Зарплата определяется по названию «зарплата», «оклад» или «аванс». Резерв расчётный, деньги остаются на счёте.</small>
 <h3>Запас денег</h3>${line('Расходы в среднем за месяц',rub(avg))}${line('Подушка на обычных счетах',avg?(Math.max(0,a.cash-(scoped({budget:'ИП'})?taxHold():0))/avg).toFixed(1)+' мес.':'Нет расходов за 3 полных месяца')}
 <small>Среднее за три прошлых месяца, включая месяцы без записей. Вклады и кредитки исключены из запаса.</small>
 <h3>Риск нехватки денег · 365 дней</h3><p class="${gap?'minus':'plus'}">${gap?'Первый минус · '+gap+' · '+rub(track.find(t=>t.balance<0).balance):'По внесённым планам остаток не уходит в минус'}</p>
 ${line('Минимум · '+lowDay,rub(lowest))}
 <details><summary>Могу ли я позволить себе покупку?</summary><form id="buyTest">${field('amount','Покупка сегодня, ₽',0)}<button>Проверить</button></form><div id="buyOut"></div></details>
 <small>Прогноз свободных денег по планам от сегодняшнего дня с учётом доходов, резервов и погашения карт. Все планы бюджета считаются денежными потоками. Повседневные траты без плана и движения вкладов не моделируются.</small>
 <details><summary>Календарь на 12 месяцев</summary>${months.map(m=>{
 const list=rows.filter(r=>r.date.startsWith(m)&&r.date>=start);
 return '<details><summary>'+monthLabel(m)+' · '+list.length+'</summary>'+list.map(r=>line(r.date+' · '+r.name,(income(r)?'+':'−')+money(r.amount))).join('')+'<button data-period="'+m+'">Открыть месяц</button></details>';
 }).join('')}</details>`);
 bind(box.querySelector('form'),x=>{
  const cost=cents(x.amount),risk=track.find(d=>d.balance<cost);
  $('buyOut').innerHTML=line('После обязательств',rub(after-cost))+line('Минимум за 365 дней',rub(lowest-cost))+'<p>'+(risk?'Первый дефицит · '+risk.date:after<cost?'Затронет резерв платежей':'Укладывается в текущий план')+'</p>';
 });
 box.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{$('month').value=b.dataset.period;tab='Календарь';render();scrollTo(0,0)});
 return box;
}
function dashboard(v){
 const hero=v.querySelector('.hero'),wallet=hero.querySelector('.wallet');
 const parts={accounts:[hero.querySelector('.accounts'),'Счета'],plot:[hero.querySelector('.plot'),'Расходы'],plans:[runway(),'Планы и подушка'],details:[v.querySelector('.limitInfo'),'Расчёт лимита'],forecast:[v.querySelector('.limitInfo')?.nextElementSibling,'Прогноз месяца']};
 const keys=Object.keys(parts).filter(k=>parts[k][0]);
 let order=keys,hidden=[];
 try{const x=JSON.parse(localStorage.getItem('mf-layout18'));if(x){order=[...new Set([...x.order.filter(k=>keys.includes(k)),...keys])];hidden=x.hidden.filter(k=>keys.includes(k))}}catch{}
 const tools=document.createElement('details');tools.className='layoutEdit';tools.innerHTML='<summary>Настроить главную</summary><div></div>';
 hero.after(tools);
 function draw(){
  const target=tools.querySelector('div');target.replaceChildren();let last=tools;
  for(const [i,k] of order.entries()){
   const [el,title]=parts[k];el.hidden=hidden.includes(k);
   if(k==='accounts'||k==='plot'){hero.append(el);el.style.order=String(i+1);el.style.gridRow='auto'}
   else{last.after(el);last=el}
   const r=document.createElement('div');r.innerHTML='<label><input type="checkbox" '+(el.hidden?'':'checked')+'> '+title+'</label><button aria-label="Поднять '+title+'">↑</button><button aria-label="Опустить '+title+'">↓</button>';
   r.querySelector('input').onchange=()=>{hidden=hidden.includes(k)?hidden.filter(x=>x!==k):[...hidden,k];persist()};
   const group=order.filter(x=>['accounts','plot'].includes(x)===['accounts','plot'].includes(k));
   r.querySelectorAll('button').forEach((btn,j)=>{const index=order.indexOf(group[group.indexOf(k)+(j?1:-1)]);btn.disabled=index<0;btn.onclick=()=>{[order[i],order[index]]=[order[index],order[i]];persist()}});
   target.append(r);
  }
  wallet.style.gridColumn=parts.plot[0].hidden&&parts.accounts[0].hidden?'1/-1':'';
 }
 function persist(){localStorage.setItem('mf-layout18',JSON.stringify({order,hidden}));draw();tools.scrollIntoView({block:'nearest'})}
 draw();
}
function analytics(v){
 const m=$('month').value||now(),last=plusMonth(m,-1),all=db.ops.filter(scoped),rows=all.filter(o=>o.date.startsWith(m)),prev=all.filter(o=>o.date.startsWith(last));
 const expenses=rows.filter(o=>o.type==='Расход'),total=sum(rows,'Расход'),inc=sum(rows,'Доход');
 const days=+shiftDay(plusMonth(m,1)+'-01',-1).slice(-2);
 const values=Array.from({length:days},(_,i)=>expenses.filter(o=>+o.date.slice(-2)===i+1).reduce((s,o)=>s+o.amount,0));
 const max=Math.max(1,...values),offset=(new Date(m+'-01T12:00:00').getDay()+6)%7;
 const groups=new Map();for(const o of expenses)groups.set(o.cat,(groups.get(o.cat)||0)+o.amount);
 const sorted=[...groups].sort((a,b)=>b[1]-a[1]);
 const flows=sorted.slice(0,5);if(sorted.length>5)flows.push(['Остальные',sorted.slice(5).reduce((n,x)=>n+x[1],0)]);
 if(inc>total)flows.push(['Остаток',inc-total]);
 const scale=Math.max(inc,total,1),height=180+flows.length*12;
 let y=5;
 const path=(a,b,h,color)=>h>0?`<path d="M3 ${a} C67 ${a} 65 ${b} 130 ${b}" stroke="${color}" stroke-width="${h}" fill="none" opacity=".8"/>`:'';
 const diagram=flows.map(([name,value],i)=>{
  const h=180*value/scale,color=['#45ba99','#a593da','#d89951','#628dd9','#cd7775','#8e9ca8','#509e90'][i],a=y+h/2;y+=h+12;
  return path(a-12*i,a,h,color)+`<text font-size="11" x="135" y="${a+4}" fill="var(--ink)">${esc(name.slice(0,13))} · ${Math.round(value/scale*100)}%</text>`;
 }).join('');
 const el=block('Итоги по календарным месяцам',`<small>${monthLabel(m)} и весь ${monthLabel(last)} · по внесённым операциям</small>
 ${['Доход','Расход'].map(t=>{const n=sum(rows,t),delta=n-sum(prev,t);return line(t,money(n)+' · '+(delta>0?'+':'')+money(delta))}).join('')}
 <h3>Расходы по дням</h3><div class="heat sensitive">${'Пн Вт Ср Чт Пт Сб Вс'.split(' ').map(d=>'<small>'+d+'</small>').join('')}${values.map((n,i)=>`<button class="${n/max>.6?"high":""}" style="${i===0?'grid-column:'+(offset+1)+';':''}--level:${Math.round(n/max*85)}%" data-day="${i+1}">${i+1}</button>`).join('')}</div>
 <div id="dayDetail"></div><h3>Движение денег</h3>${line('Доходы',money(inc))}${total>inc?line('Из прежних накоплений или долга',money(total-inc)):''}
 ${flows.length?`<svg role="img" aria-label="Распределение средств" class="sensitive" viewBox="0 0 270 ${height}">${diagram}</svg>`:'<small>Нет операций за месяц</small>'}
 ${sorted.map(([name,n])=>line(name,money(n))).join('')}${line('Разница доходов и расходов',money(inc-total))}`);
 v.append(el);
 for(const b of el.querySelectorAll('[data-day]'))b.onclick=()=>{
  const d=+b.dataset.day;el.querySelectorAll('[data-day]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  $('dayDetail').innerHTML=line('День '+d,money(values[d-1]))+expenses.filter(x=>+x.date.slice(-2)===d).map(x=>line(x.cat,money(x.amount))).join('');
 };
 el.querySelector('[data-day="'+(values.indexOf(Math.max(...values))+1)+'"]').onclick();
}
function housing(v){
 const fields=[
 ['cost','Цена квартиры, ₽',14500000],['down','Первый взнос, ₽',5000000],['term','Срок, лет',15],['r1','Ставка А, %',16],['r2','Ставка Б, %',18],['rent','Аренда в месяц, ₽',0],['repair','Ремонт, ₽',0],['fees','Оформление, ₽',0],['insurance','Страхование в год, ₽',0],['extra','Досрочно ежемесячно, ₽',0],['once','Разовая доплата, ₽',0],['at','Номер месяца доплаты',12],['a','Доход первого на руки, ₽',0],['b','Доход второго на руки, ₽',0],['living','Прочие расходы в месяц, ₽',0],['buffer','Желаемый запас в месяц, ₽',0],['interest','Фактически уплачено процентов, ₽',0],['share','Доля первого при покупке, %',50],['shareInt','Доля первого по процентам, %',50],['taxA','Доступный НДФЛ первого, ₽',0],['taxB','Доступный НДФЛ второго, ₽',0]];
 const el=block('Покупка или аренда',`<small>Сценарий без записи в календарь. Для оформления графика используйте «Мои кредиты».</small>
 <form id="compareHome">${fields.map(([k,t,n],i)=>(i===5?'<h3>Расходы и досрочное погашение</h3>':i===12?'<h3>Бюджет семьи</h3>':i===16?'<h3>Вычеты супругов</h3>':'')+field(k,t,n)).join('')}<button>Сравнить варианты</button></form><div id="homeResult"></div>`);
 v.prepend(el);
 const form=$('compareHome'),out=$('homeResult');
 form.oninput=()=>out.replaceChildren();
 bind(form,values=>{
  const x=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,Number(v)])),n=x.term*12;
  requireOK(x.cost>x.down&&Number.isInteger(n)&&n>=1&&n<=600&&Math.max(x.r1,x.r2,x.share,x.shareInt)<=100&&(!x.once||Number.isInteger(x.at)&&x.at>=1&&x.at<=n),'Проверьте цену, срок, ставки, доли и месяц доплаты');
  const first=plusMonth(now(),1),principal=x.cost-x.down;
  const calc=(rate,mode)=>amort({amount:principal,term:n,rate,date:first+'-01',extra:x.extra,once:x.once,when:plusMonth(first,x.at-1),mode},mode==='base');
  const interest=a=>a.reduce((s,r)=>s+r.interest,0)/100;
  const capacity=x.a+x.b-x.living-x.buffer-x.insurance/12;
  const upfront=x.down+x.fees+x.repair;
  let html=line('На старте',money(upfront));
  for(const [name,r] of [['А',x.r1],['Б',x.r2]]){
   const base=calc(r,'base'),regular=base[0].amount,ins=x.insurance/12;
   const factor=r?r/1200/(-Math.expm1(-n*Math.log1p(r/1200))):1/n;
   html+='<h3>Вариант '+name+' · '+r+'%</h3>'+line('Платёж без досрочных',money(regular))+line('Проценты за срок',money(interest(base)))+line('Покупка с расходами',money(x.cost+x.repair+x.fees+interest(base)+ins*n));
   if(x.rent)html+=line('Аренда за тот же срок',money(x.rent*n))+line('Расходы владения без цены квартиры',money(x.repair+x.fees+interest(base)+ins*n));
   if(x.a+x.b)html+=line('Предел цены по бюджету',money(x.down+Math.max(0,capacity)/factor))+line('Остаётся сверх запаса',money(capacity-regular))+line('Если останется первый доход',money(capacity-x.b-regular))+line('Если останется второй доход',money(capacity-x.a-regular));
   for(const [mode,label] of [['term','Сократить срок'],['payment','Уменьшить платёж']]){
    const arr=calc(r,mode),next=arr[x.once?x.at:1];
    html+='<details><summary>'+label+' · '+arr.length+' мес.</summary>'+line('Экономия процентов',money(interest(base)-interest(arr)))+line('Максимальный взнос',money(Math.max(...arr.map(q=>q.amount))))+line('После доплаты, с регулярной добавкой',next?money(next.amount):'Погашено')+line('Проценты',money(interest(arr)))+'</details>';
   }
  }
  html+='<small>Модель с постоянными ставками, арендой и ценой жилья. Без инфляции, доходности первого взноса и продажи квартиры. Предел цены основан на свободном бюджете без досрочных взносов. Стартовые расходы оплачиваются отдельно.</small><h3>Оценка вычетов</h3>';
  for(const i of [0,1]){
   const purchase=Math.min(2e6,x.cost*(i?100-x.share:x.share)/100),paid=Math.min(3e6,x.interest*(i?100-x.shareInt:x.shareInt)/100);
   html+='<h4>Супруг '+(i+1)+'</h4>'+line('База покупки',money(purchase))+line('База процентов',money(paid))+line('Оценка возврата при 13%',money(Math.min(i?x.taxB:x.taxA,Math.round((purchase+paid)*.13))));
  }
  out.innerHTML=html+'<small>Пример для совместной покупки с новым целевым кредитом, если оба впервые используют вычеты, имеют право на них и вся цена подходит для вычета. Расчёт при 13% ограничен указанным НДФЛ. При иной ставке или ранее использованных лимитах нужна индивидуальная сверка.</small>';
 });
}
function office(v){
 const y=$('month').value.slice(0,4)||today().slice(0,4),m=yearIP(y),bills=studio().items.filter(x=>x.kind==='bill');
 const names=new Set(bills.map(x=>x.client||'Без заказчика'));
 const box=block('ИП · '+y,`${line('Поступило',rub(m.income))}${line('Расходы по операциям',rub(m.expense))}${line('Налоговый резерв года',rub(m.held))}
 <div class="duo"><div>После расходов и резерва<strong class="sensitive">${rub(m.income-m.expense-m.held)}</strong></div></div>
 <details><summary>Чистый доход после налогов</summary>
 <small>Используется сохранённый расчёт УСН за выбранный год. Выделите налоговые платежи внутри расходов, чтобы не вычитать их повторно. Сверьте фактические доходы с расчётом.</small>
 ${studio().tax[y]?'<form id="netIP">'+field('included','Уже включено в расходы налогов и взносов за этот год, ₽',0,'number','max="'+m.expense/100+'"')+'<button>Рассчитать</button></form><div id="netOut"></div>':'<p>Заполните и сохраните расчёт УСН ниже.</p>'}
 </details>
 <details><summary>Резерв с каждого поступления</summary><form id="fund">${field('rate','Откладывать, %',m.conf.rate,'number','max="100"')}${field('released','Уже использовано из резерва, ₽',m.conf.released)}<button>Сохранить</button></form><small>Процент задаёте вы. Применяется ко всем фактическим доходам ИП за выбранный год, включая ранее внесённые. Введите использованную сумму после оплаты налога. Не дублируйте резерв в планах. Остатки всех лет вычитаются из доступных денег ИП. Это ориентир, точный расчёт ниже.</small></details>
 <details><summary>Сроки уплаты · УСН и взносы</summary>${['2026','2027'].includes(y)?[['04-28','Аванс за I квартал'],['07-28','Аванс за полугодие'],['10-28','Аванс за 9 месяцев'],['12-28','Фиксированные взносы'],['04-28','УСН за год'],['07-01','Взнос 1%']].map(([d,label],i)=>line(label,planWorkday((+y+(i>3?1:0))+'-'+d,'next'))).join(''):'Нет проверенного календаря на этот год.'}<small>Ориентировочные даты платежей ИП без работников, без уведомлений. Для 2028 года переносы предварительные. Сверьте с календарём ФНС.</small></details>
 <details><summary>Заказчики · ${names.size}</summary><small>Все годы. Остаток по открытым договорам.</small>${[...names].map(name=>{
  const list=bills.filter(x=>(x.client||'Без заказчика')===name&&!x.closed);
  return line(name+' · '+list.length,rub(list.flatMap(itemRows).reduce((s,r)=>s+r.left,0)));
 }).join('')}</details>
 <details><summary>Реквизиты для документов</summary><form id="vendor">${[['title','ФИО ИП'],['inn','ИНН'],['bank','Банк, БИК и счета'],['address','Адрес'],['vat','Формулировка по НДС']].map(([k,t])=>field(k,t,studio().vendor?.[k]||'','text')).join('')}<button>Сохранить на устройстве</button></form></details>`);
 v.prepend(box);
 if($('netIP'))bind($('netIP'),o=>{
  const tax=studio().tax[y],all=ipSummary(tax).total;
  $('netOut').innerHTML=line('Доход в расчёте УСН',money(+tax.income))+line('УСН и взносы',rub(all))+line('Чистый доход',rub(m.income-m.expense+cents(o.included)-all))+(m.income!==cents(tax.income)?'<small>Доходы в операциях отличаются от налогового расчёта. Обновите его при необходимости.</small>':'');
 });
 bind($('fund'),o=>update(s=>{s.funds??={};s.funds[y]={rate:+o.rate,released:+o.released}}));
 bind($('vendor'),o=>update(s=>s.vendor=o));
 for(const node of v.querySelectorAll('article[data-contract]')){
  const x=bills.find(q=>q.id===node.dataset.contract);if(!x)continue;
  const d=document.createElement('details');node.append(d);
  const documents=x.docs||[],left=itemRows(x)[0].left/100;
  d.innerHTML=`<summary>Счета и акты · ${documents.length}</summary><form><label>Документ<select name="kind"><option>Счёт</option><option>Акт</option></select></label>${field('number','Номер','','text','required')}${field('date','Дата',today(),'date','required')}${field('service','Услуга или этап',x.stage||x.name,'text','required')}${field('amount','Сумма, ₽',left||x.amount,'number','min="0.01"')}<button>Добавить документ</button></form><small>Оформление документа не создаёт поступление. В печати выберите «Сохранить как PDF».</small>`;
  bind(d.querySelector('form'),o=>update(s=>{
   const a=s.items.find(t=>t.id===x.id);a.docs??=[];
   requireOK(!a.docs.some(r=>r.kind===o.kind&&r.number===o.number),'Документ с таким номером уже есть');
   a.docs.push({...o,amount:+o.amount,id:id(),vendor:s.vendor||{}});
  }));
  for(const doc of documents){
   const row=document.createElement('div');row.innerHTML=line(doc.kind+' № '+doc.number+' · '+doc.date,money(doc.amount))+'<button>Печать / PDF</button> <button class="reset">Удалить</button>';d.append(row);
   row.querySelector('button').onclick=()=>printBill(x,doc);
   row.lastElementChild.onclick=()=>{if(confirm('Удалить документ из реестра?'))update(s=>{const a=s.items.find(t=>t.id===x.id);a.docs=a.docs.filter(t=>t.id!==doc.id)})};
  }
 }
}
function printBill(x,d){
 const vendor=d.vendor||{},bill=d.kind==='Счёт';
 const doc=document.createElement('div');doc.id='paper';
 doc.innerHTML=`<h1>${bill?'Счёт на оплату':'Акт оказанных услуг'} № ${esc(d.number)} от ${esc(d.date)}</h1>
 <p>Исполнитель — ИП ${esc(vendor.title||'________________')}, ИНН ${esc(vendor.inn||'____________')}</p>
 <p>${esc(vendor.address)}</p><p>Заказчик — ${esc(x.client||'________________')}</p><p>Основание — ${esc(x.name)}</p>
 ${bill?'<p>Банковские реквизиты — '+esc(vendor.bank||'________________')+'</p>':''}
 <table><tr><th>Наименование</th><th>Кол.</th><th>Сумма</th></tr><tr><td>${esc(d.service)}</td><td>1 усл.</td><td>${money(d.amount)}</td></tr></table>
 <h2>Итого ${money(d.amount)}</h2><p>НДС — ${esc(vendor.vat||"__________________________")}</p>
 ${bill?'<p>Оплатить до '+esc(x.date)+'</p>':'<p>Исполнитель оказал, а заказчик принял указанные выше услуги.</p><p>Замечания ______________________________________________</p>'}
 <br><p>ИП __________________ / ${esc(vendor.title)}</p>${bill?'':'<p>Заказчик __________________ / __________________</p>'}`;
 document.getElementById("paper")?.remove();document.body.append(doc);window.addEventListener("afterprint",()=>doc.remove(),{once:true});window.print()
}
render=function(){
 previous();const v=$('view');
 if(tab==='Главная')dashboard(v);
 if(tab==='Аналитика'){analytics(v);tagEditor()}
 if(tab==='Операции')decorateLedger();
 if(tab==='Ипотека')housing(v);
 if(tab==='Кабинет ИП'){v.replaceChildren();office(v)}if(tab==='Налоги'){office(v);v.firstElementChild.remove()}
};
render();
})();

function decorateLedger(){
 const tags=studio().tags||[];
 for(const btn of document.querySelectorAll('#view [data-edit]')){
  const row=btn.closest('tr'),op=db.ops.find(o=>o.id===btn.dataset.edit);if(!row||!op)continue;
  const tag=tags.find(t=>t.cat===op.cat);
  if(tag){
   const icon=document.createElement('span');icon.textContent=tag.icon+' ';icon.style.color=tag.color;row.cells[1].prepend(icon);
  }
  let start;
  row.addEventListener('touchstart',e=>{start=e.touches.length===1&&!e.target.closest('button')?e.touches[0]:null},{passive:true});
  row.addEventListener('touchend',e=>{
   if(!start||e.touches.length)return;
   const d=e.changedTouches[0],dx=d.clientX-start.clientX,dy=d.clientY-start.clientY;start=null;
   if(Math.abs(dx)<80||Math.abs(dy)>28)return;
   if(dx>0){btn.click();scrollTo(0,0)}else row.querySelector('[data-del]')?.click();
  },{passive:true});
 }
}
function tagEditor(){
 const box=document.createElement('details');box.className='grow';
 box.innerHTML='<summary>Значки и цвета категорий</summary><form><label>Категория<select name="cat">'+opts([...new Set([...cats,...db.ops.map(o=>o.cat)])].map(esc))+'</select></label><label>Значок<input name="icon" required maxlength="6" value="●"></label><label>Цвет<input name="color" type="color" value="#37af87"></label><button>Применить к операциям</button></form>';
 $('view').querySelector('.grow').append(box);
 const f=box.querySelector('form');
 f.elements.cat.onchange=()=>{const t=studio().tags?.find(t=>t.cat===f.elements.cat.value);f.elements.icon.value=t?.icon||'●';f.elements.color.value=t?.color||'#37af87'};
 f.elements.cat.onchange();
 f.onsubmit=e=>{e.preventDefault();e.stopPropagation();if(saving)return;const t=Object.fromEntries(new FormData(f)),s=clone(studio());s.tags=[...(s.tags||[]).filter(x=>x.cat!==t.cat),t];db.studio=s;save()};
}

