'use strict';
function savePlan(p){
 const prior=(db.incomePlans||[]).find(q=>q.id===p.id);
 p.amount=Number(p.amount);p.name=p.name.trim();
 if(!p.name||!realDate(p.date)||p.amount<=0||!okNum(p.amount)||(p.end&&(!realDate(p.end)||p.end<p.date)))return alert('Проверьте название, сумму и даты');
 if(p.repeat==='once')p.end='';
 if(prior?.changes&&p.repeat==='monthly')p.changes=prior.changes;
 if(p.post==='auto'){
  if(!p.account)return alert('Укажите счёт для автоматического проведения');
  p.autoStart=prior?.post==='auto'&&prior.autoStart||today();
 }
 const first=instance(p,p.date.slice(0,7));
 if(first&&p.account&&first.date<ledgerRef(p.account)?.opening)return alert('Дата после переноса раньше открытия счёта');
 if(p.post==='auto'&&first&&first.date<p.autoStart&&!confirm('Первый платёж уже прошёл. Подтвердите его вручную в календаре. Сохранить план?'))return;
 const plans=[...(db.incomePlans||[]).filter(q=>q.id!==p.id),p];
 try{validate({...db,incomePlans:plans})}catch(e){return alert(e.message)}
 db.incomePlans=plans;planEdit=null;edit=null;tab='Календарь';
 $('month').value=(first?.date||p.date).slice(0,7);
 if(!scoped(p))$('scope').value=p.budget;
 save().then(ok=>{if(ok){window.scrollTo(0,0);setTimeout(autoPlans,50)}});
}
function fromOperation(f){
 const a=f.elements;
 if(!a.entryMode||a.type.value==='Перевод')return false;
 if(a.entryMode.value==='fact'){
  if(a.date.value<=today())return false;
  if(!confirm('Дата ещё не наступила. Сохранить операцию как разовый план?'))return true;
  a.entryMode.value='once';a.entryMode.dispatchEvent(new Event('change'));
 }
 savePlan({id:id(),budget:a.budget.value,type:a.type.value,account:a.account.value,name:a.cat.value,date:a.date.value,amount:a.amount.value,note:a.note.value,repeat:a.entryMode.value,shift:a.shift.value,post:a.post.value,end:a.end.value});
 return true;
}
function planControls(f,existing){
 const op=f.id==='op',a=f.elements;
 if(op&&edit)return;
 if(op)f.insertAdjacentHTML('afterbegin','<label style="order:-3">Режим<select name="entryMode"><option value="fact">Фактическая</option><option value="once">Запланированная</option><option value="monthly">Регулярная · ежемесячно</option></select></label>');
 const submit=f.querySelector('button:not([type=button])');
 submit.insertAdjacentHTML('beforebegin',`<fieldset class="rules"><legend>Правила платежа</legend>${op?'<label>Последняя дата (необязательно)<input type="date" name="end"></label>':''}<label>Если день нерабочий<select name="shift"><option value="none">Без переноса</option><option value="prev">Предыдущий рабочий день</option><option value="next">Следующий рабочий день</option></select></label><label>Проведение<select name="post"><option value="manual">С подтверждением</option><option value="auto">Автоматически при открытии</option></select></label><small class="preview"></small><small>Пятидневка РФ 2026–2027. Для других лет учтены только выходные и фиксированные праздники. Автоматический режим создаёт запись в приложении и не переводит деньги в банке.</small></fieldset>`);
 const rules=f.querySelector('.rules'),mode=op?a.entryMode:a.repeat;
 a.shift.value=existing?.shift||'none';a.post.value=existing?.post||'manual';
 let manual=!!existing;
 function draw(){
  const transfer=op&&a.type.value==='Перевод',enabled=!transfer&&mode.value!=='fact';
  if(op){mode.closest('label').hidden=transfer;mode.disabled=transfer;submit.textContent=enabled?'Сохранить план':'Сохранить'}
  rules.hidden=rules.disabled=!enabled;
  a.end.closest('label').hidden=a.end.disabled=mode.value!=='monthly'||!enabled;
  if(!manual)a.shift.value=a.type.value==='Доход'&&/зарплат|аванс|оклад/i.test((op?a.cat:a.name).value)?'prev':'none';
  rules.querySelector('.preview').textContent=a.date.value?'Первая дата с учётом переноса · '+planWorkday(a.date.value,a.shift.value):'Выберите дату';
 }
 a.shift.addEventListener('change',()=>{manual=true;draw()});
 for(const el of [mode,a.type,a.date,op?a.cat:a.name])el.addEventListener('change',draw);
 if(op)a.cat.addEventListener('input',draw);
 if(op)a.date.addEventListener('change',()=>{if(a.date.value>today()&&mode.value==='fact'&&a.type.value!=='Перевод'){mode.value='once';draw()}});
 draw();
}
function editSingle(r){
 const p=db.incomePlans.find(q=>q.id===r.id);if(!p||planPaid(r))return;
 const dlg=document.createElement('dialog');
 dlg.innerHTML=`<form class="stack"><h2>Один платёж</h2><label>Дата без дополнительного переноса<input type="date" name="date" required value="${esc(r.date)}"></label><label>Сумма, ₽<input type="number" step=".01" min=".01" name="amount" required value="${esc(r.amount)}"></label><button>Сохранить</button><button type="button" class="reset">Пропустить платёж</button><button type="button" class="reset">Отмена</button></form>`;
 document.body.append(dlg);dlg.onclose=()=>dlg.remove();
 const f=dlg.querySelector('form');
 function update(value){
  if(saving||planPaid(r)||!db.incomePlans.includes(p))return;
  if(value.date&&p.account&&value.date<ledgerRef(p.account)?.opening)return alert('Счёт ещё не открыт');
  p.changes={...p.changes,[r.monthKey]:value};
  if(value.date)$('month').value=value.date.slice(0,7);
  dlg.close();save().then(ok=>{if(ok)setTimeout(autoPlans,50)});
 }
 f.onsubmit=e=>{e.preventDefault();e.stopPropagation();update({date:f.elements.date.value,amount:+f.elements.amount.value})};
 f.querySelectorAll('button')[1].onclick=()=>{if(confirm('Пропустить только этот платёж?'))update({skip:true})};
 f.querySelectorAll('button')[2].onclick=()=>dlg.close();dlg.showModal();
}
function monthSummary(){
 let balance=0;const refs=ledgerRefs().filter(scoped);
 return Array.from({length:12},(_,i)=>{
 const month=plusMonth(today().slice(0,7),i);
 let income=0,expense=0;
 for(const r of planRows(month)){
  if(r.notice||r.date<today()||planPaid(r)||r.type==='Перевод')continue;
  if(r.type==='Расход')expense+=cents(r.amount);else income+=cents(r.amount);
 }
 balance+=income-expense;
 return {month,income:income/100,expense:expense/100,total:(balance+refs.reduce((s,x)=>s+cents(ledgerBalance(x,shiftDay(plusMonth(month,1)+"-01",-1))),0))/100};
 });
}
let autoErrors=[];
async function autoPlans(){
 if(financeLock.locked()||!current||current.paused||saving||busy||blocked||document.hidden||document.querySelector('dialog[open]')||document.activeElement?.closest('form'))return;
 const due=listDue(db.incomePlans||[],today(),planPaid);
 if(!due.length)return;
 const {added,failed}=postBatch(due,db.ops);
 autoErrors=failed;
 if(added.length)await save();else if(tab==='Главная'||tab==='Календарь')showFailures();
}
function showFailures(){
 $('failedPlans')?.remove();
 const issues=autoErrors.filter(([r])=>scoped(r)&&!planPaid(r)&&db.incomePlans?.some(p=>p.id===r.id&&p.post==='auto'));
 if(issues.length)$('view').insertAdjacentHTML('afterbegin',`<section id="failedPlans"><h2>Нужно подтверждение</h2>${issues.map(([r,s])=>`<p>${esc(r.date)} · ${esc(r.name)} · ${esc(s)}</p>`).join('')}<button data-tab="Календарь">Календарь</button></section>`);
}
const beforeSchedules=render;
render=function(){
 beforeSchedules();
 if(tab==='Операции')planControls($('op'));
 if(tab==='Календарь'){
  const p=db.incomePlans?.find(q=>q.id===planEdit);
  planControls($('incomePlan'),p);
  const rows=planRows($('month').value||today().slice(0,7));
  $('view').querySelectorAll('article').forEach((el,i)=>{
   const r=rows[i];if(!r?.monthKey)return;
   const b=el.querySelector('[data-plan-edit]');
   if(b&&r.repeat==='monthly'){
    b.textContent='Изменить серию';
    if(!planPaid(r)){
     const one=document.createElement('button');one.textContent='Один платёж';one.onclick=()=>editSingle(r);b.before(one,' ');
    }
   }
   const note=document.createElement('small');note.textContent=(r.post==='auto'?'Автоматически':'С подтверждением')+(r.date!==r.nominal?' · исходная дата '+r.nominal:'')+(r.note?' · '+r.note:'');el.append(note);
  });
  for(const d of document.querySelectorAll('[data-income-day]')){
   const list=rows.filter(q=>q.date===d.dataset.incomeDay),inc=list.some(q=>!q.type||q.type==='Доход'),out=list.some(q=>q.type==='Расход');
   if(inc||out)d.style.boxShadow='inset 0 -3px '+(inc&&out?'#d9acff':inc?'#56c894':'#f67d79');
  }
  showFailures();
 }
 if(tab==='Главная'){
  const a=monthSummary(),m=a[0];
  if(tab==='Главная'){
   $('view').querySelector('.hero').insertAdjacentHTML('afterend',`<section><h2>До конца месяца · ${m.month}</h2><p>Ожидаемые доходы <b class="plus">+${money(m.income)}</b></p><p>Плановые расходы <b class="minus">−${money(m.expense)}</b></p><h2 class="sensitive">Прогноз ${money(m.total)}</h2><small>С сегодняшнего дня, включая планы без счёта. Просроченные платежи не включены.</small><div class="quick"><button data-tab="Календарь">Календарь</button><button data-tab="Прогноз" data-year-chart>12 месяцев</button></div></section>`);
   showFailures();
  }
 }
};
window.addEventListener('load',()=>setTimeout(autoPlans,900));
window.addEventListener('focus',()=>setTimeout(autoPlans,500));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(autoPlans,500)});
setInterval(autoPlans,60000);
render();         		 	