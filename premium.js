'use strict';
function chooseEntry(){
 const dialog=document.createElement('dialog');dialog.className='entrySheet picker19';dialog.setAttribute('aria-labelledby','chooseTitle');
 dialog.innerHTML='<section><button class="sheetClose" aria-label="Закрыть">×</button><h2 id="chooseTitle">Добавить операцию</h2></section>';
 const box=dialog.firstChild;
 for(const [text,icon,mode] of [['Расход','−'],['Доход','+'],['Перевод','⇄'],['Разовый платёж','1','once'],['Регулярный платёж','↻','monthly']]){
  const b=document.createElement('button');b.className='pick19';b.dataset.newop=mode?'Расход':text;if(mode)b.dataset.mode=mode;
  b.innerHTML='<i aria-hidden="true">'+icon+'</i>'+text+'<span aria-hidden="true">›</span>';
  b.onclick=()=>dialog.close();box.append(b);
 }
 box.firstChild.onclick=()=>dialog.close();dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
 dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
 if(!motionOff.matches&&dialog.animate)dialog.animate([{transform:'translateY(100%)'},{transform:'none'}],{duration:245,easing:'cubic-bezier(.18,.82,.22,1)'});
}
function entryPreview(f){
 const a=f.elements,saveButton=f.querySelector('button:not([type=button])'),out=document.createElement('div');
 out.className='impact19 sensitive';out.setAttribute('aria-live','polite');saveButton.before(out);
 const show=()=>{
  const plan=a.entryMode.value!=='fact',type=a.type.value,transfer=type==='Перевод',amount=cents(a.amount.value);
  const title=transfer?'Перевод':plan?(a.entryMode.value==='once'?'Разовый платёж':'Регулярный платёж'):type==='Доход'?'Новый доход':'Новый расход';
  $('entryTitle').textContent=title;
  saveButton.textContent=transfer?'Сохранить перевод':plan?'Сохранить план':type==='Доход'?'Сохранить доход':'Сохранить расход';
  out.replaceChildren();out.hidden=true;
  const from=ledgerRef(a.account.value),to=ledgerRef(a.toAccount.value);
  if(!from||!amount||amount<0||(!transfer&&plan)||!a.date.value||a.date.value>today()||(transfer&&(!to||to.ref===from.ref)))return;
  const showValue=(k,x,n)=>{
   const p=document.createElement('div'),b=document.createElement('b');
   b.textContent=money((cents(ledgerBalance(x))+n)/100);p.append(k,b);out.append(p);
  };
  out.hidden=false;showValue(transfer?'После списания':'Остаток после операции',from,type==='Доход'?amount:-amount);
  if(transfer)showValue('После зачисления',to,amount);
 };
 f.addEventListener('input',show);f.addEventListener('change',show);show();
}
(()=>{
 const old=render,fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
 const row=(k,v,n='')=>`<div class="pRow"><span>${esc(k)}<small>${esc(n)}</small></span><b class="sensitive">${esc(v)}</b></div>`;
 const day=d=>new Date(d+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long',...(d.slice(0,4)!==today().slice(0,4)?{year:'numeric'}:{})});
 function home(v){
  const hero=v.querySelector('.hero'),next=document.createElement('section');
  next.className='next19';const upcoming=[];
  for(let i=0;i<12&&upcoming.length<5;i++){
   for(const r of planRows(plusMonth(today().slice(0,7),i))){
    if(r.date>=today()&&!planPaid(r)&&!r.notice&&(r.type==='Расход'||r.card))upcoming.push(r);
   }
  }
  next.innerHTML='<h2>Ближайший платёж</h2>';
  for(const [i,r] of upcoming.slice(0,5).entries()){
   const b=document.createElement('button');b.innerHTML=row(r.name,fmt(r.amount),day(r.date)+(r.date===today()?' · сегодня':''));b.className='event19';
   b.onclick=()=>{$('month').value=r.date.slice(0,7);tab='Календарь';render();scrollTo(0,0)};
   if(!i)next.append(b);
   else{
    if(i===1)next.insertAdjacentHTML('beforeend','<details><summary>Следующие платежи</summary></details>');
    next.lastElementChild.append(b);
   }
  }
  if(!upcoming.length)next.insertAdjacentHTML('beforeend','<button class="event19" data-tab="Календарь">Запланировать расход</button>');
  hero.querySelector('.wallet').after(next);
  const latest=monthly().slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
  if(latest.length){
   const el=document.createElement('section');el.className='recent19';
   el.innerHTML='<h2>Последние операции · '+esc(monthLabel($('month').value))+'</h2>'+latest.map(o=>row(o.cat,(o.type==='Перевод'?'⇄ ':o.type==='Доход'||o.side==='in'?'+':'−')+fmt(o.amount),day(o.date))).join('')+'<button class="reset" data-tab="Операции">Все операции</button>';
   v.querySelector('.layoutEdit').before(el);
  }
 }
 function accounts(v){
  const f=$('accountForm');
  if(f){
   const current=db.accounts?.find(x=>x.id===accountEdit);
   f.elements.kind.closest('label').insertAdjacentHTML('afterend','<label>Последние 4 цифры карты (необязательно)<input name="last4" maxlength="4" pattern="[0-9]{4}" inputmode="numeric" autocomplete="off"></label>');
   f.elements.last4.value=current?.last4||'';
   const toggle=()=>{const el=f.elements.last4;el.disabled=el.closest('label').hidden=!/карта/i.test(f.elements.kind.value)};
   f.elements.kind.addEventListener('change',toggle);toggle();
  }
  const cards=v.querySelectorAll('.deck>.wave');
  ledgerRefs().filter(scoped).filter(x=>x.ref.startsWith(tab==='Счета'?'a:':'d:')).forEach((x,i)=>{
   const el=cards[i];if(!el)return;
   if(/^[0-9]{4}$/.test(x.last4))el.querySelector('h2').textContent+='  •• '+x.last4;
   if(x.kind==='Кредитная карта'){
    const debt=Math.max(0,-ledgerBalance(x)),limit=+x.creditLimit||0;
    el.querySelector('strong').textContent='Долг '+fmt(debt);
    if(limit)el.insertAdjacentHTML('beforeend',`<progress class="sensitive" max="${limit}" value="${Math.min(debt,limit)}"></progress><small class="sensitive">${Math.round(debt*100/limit)}% лимита · ${fmt(limit)}</small>`);
    const due=creditRows().find(r=>r.toAccount===x.ref&&!planPaid(r)&&!r.notice);
    if(due)el.insertAdjacentHTML('beforeend',row(due.name.replace(x.name+' · ',''),fmt(due.amount),day(due.date)));
   }else if(x.ref.startsWith('d:')){
    const end=x.kind==='Вклад'&&x.date;
    const interest=x.start&&x.start<today()?depCalc(x,x.start,end&&end<today()?end:today()):0;
    if(Number.isFinite(interest))el.insertAdjacentHTML('beforeend',row('Проценты за период',fmt(interest),'Расчёт с открытия'));
    if(end){const n=Math.round((depTime(end)-depTime(today()))/depDay);el.insertAdjacentHTML('beforeend','<small>'+day(end)+' · '+(n>0?'Осталось дней: '+n:n===0?'Срок истекает сегодня':'Срок истёк')+'</small>')}
   }
  });
 }
 function analytics(v){
  const m=$('month').value||today().slice(0,7),prev=plusMonth(m,-1);
  const end=k=>+shiftDay(plusMonth(k,1)+'-01',-1).slice(-2);
  const days=Math.min(end(m),end(prev),m===today().slice(0,7)?+today().slice(8):31);
  const range=k=>(days===1?'':'1–')+new Date(k+'-'+String(days).padStart(2,'0')+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
  const el=document.createElement('section');el.className='compare19';
  v.prepend(el);
  function paint(type){
   const ops=db.ops.filter(o=>scoped(o)&&o.type===type&&+o.date.slice(-2)<=days);
   const rows=ops.filter(o=>o.date.startsWith(m)),a=sum(rows,type),b=sum(ops.filter(o=>o.date.startsWith(prev)),type),max=Math.max(a,b,1);
   const delta=cents(a)-cents(b);
   const change=delta?'На '+fmt(Math.abs(delta)/100)+(delta>0?' больше':' меньше')+(b?' ('+(Math.abs(delta)/b).toFixed(1).replace('.',',')+'%)':''):'Без изменений';
   const group=new Map();for(const o of rows)group.set(o.cat,(group.get(o.cat)||0)+o.amount);
   el.innerHTML='<div class="pTop"><small>'+(type==='Расход'?'Расходы':'Доходы')+' · '+range(m)+'</small><strong class="sensitive">'+fmt(a)+'</strong><span class="sensitive">'+change+'</span></div>'+[a,b].map((n,i)=>row(range(i?prev:m),fmt(n))+'<progress class="sensitive" max="'+max+'" value="'+n+'"></progress>').join('')+'<h3>По категориям за период</h3>';
   if(!rows.length)el.insertAdjacentHTML('beforeend','<small>Операций за этот период пока нет</small>');
   for(const [name,value] of [...group].sort((a,b)=>b[1]-a[1])){
    const d=document.createElement('details');d.innerHTML='<summary>'+row(name,fmt(value))+'</summary>'+rows.filter(o=>o.cat===name).map(o=>row(day(o.date),fmt(o.amount),o.note||o.budget)).join('');el.append(d);
   }
  }
  $('incomes').addEventListener('click',()=>paint('Доход'));$('expenses').addEventListener('click',()=>paint('Расход'));
  paint('Расход');
  const controls=$('expenses').parentElement;el.before(controls);
 }
 function office(v){
  const y=$('month').value.slice(0,4)||today().slice(0,4),m=yearIP(y),box=v.querySelector('.grow');
  const due=studio().items.filter(x=>x.kind==='bill'&&!x.closed).map(x=>({...x,left:itemRows(x)[0].left})).filter(x=>x.left).sort((a,b)=>a.date.localeCompare(b.date));
  const top=document.createElement('section');top.className='business19';
  top.innerHTML='<div class="pTop"><small>Поступило за '+y+' год</small><strong class="sensitive">'+fmt(m.income/100)+'</strong><span class="sensitive">После расходов и резерва '+fmt((m.income-m.expense-m.held)/100)+'</span></div><h2>К оплате заказчиками</h2><small>Открытые договоры за все годы</small>'+ (due.map(x=>row(x.name,fmt(x.left/100),x.date<today()?'Просрочка, дней: '+Math.round((depTime(today())-depTime(x.date))/depDay):'Срок · '+day(x.date))).join('')||'<p>Нет ожидаемых оплат</p>')+'<button id="contractLink" class="reset">Договоры, счета и акты</button>';
  box.querySelector('.duo').remove();box.querySelector('.mfLine').remove();box.querySelector('h2').textContent='Расходы и налоги · '+y;
  box.insertAdjacentHTML('beforeend','<button id="taxLink">Открыть расчёт налогов</button>');
  v.prepend(top);
  for(const [btn,selector] of [['contractLink','#mfAdd'],['taxLink','#ipBox']])$(btn).onclick=()=>{tab='Налоги';render();v.querySelector(selector).closest('section').scrollIntoView()};
 }
 render=function(){
  old();const v=$('view');
  if(tab==='Главная')home(v);
  if(tab==='Счета'||tab==='Вклады')accounts(v);
  if(tab==='Аналитика')analytics(v);
  if(tab==='Кабинет ИП')office(v);
  if(tab==='Налоги')v.insertAdjacentHTML('afterbegin','<button data-tab="Кабинет ИП" class="reset">Кабинет ИП</button>');
 };
 render();
})();
