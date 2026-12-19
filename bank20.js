'use strict';
(()=>{
const norm=s=>String(s||'').trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ');
const presets=[['пятерочк','Продукты'],['перекресток','Продукты'],['магнит','Продукты'],['вкусвилл','Продукты'],['такси','Транспорт'],['метро','Транспорт'],['аптек','Здоровье'],['зарплат','Зарплата'],['заработная плата','Зарплата'],['азс','Топливо']];
function rub(s){
 s=s.replace(/[−–]/g,'-').replace(/\s*(₽|руб\.?|rub|rur)$/i,'').trim();
 requireOK(/^[+-]?(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d{1,2})?$/.test(s),'Сумма');
 const n=Number(s.replace(/\s/g,'').replace(',','.'));requireOK(okNum(n),'Сумма');return n;
}
function decode(s,account){
 let rows,idx,head;
 for(const sep of [';','\t',',']){
  try{rows=parseCSV(s,sep)}catch{continue}
  idx=rows.slice(0,30).findIndex(r=>r.length>=2&&r.some(c=>/^(дата( операции| платежа| проводки| транзакции| и время операции)?|date)$/.test(norm(c))));
  if(idx>=0){head=rows[idx].map(norm);break}
 }
 requireOK(head,'Не нашёл заголовок. Нужны дата, сумма и описание в CSV.');
 const col=re=>head.findIndex(h=>re.test(h)),dt=col(/^(дата( операции| платежа| проводки| транзакции| и время операции)?|date)$/),
 debit=col(/^(дебет|списание|расход|debit|сумма списания)(,? руб\.?)?$/),credit=col(/^(кредит|приход|зачисление|credit|сумма зачисления)(,? руб\.?)?$/),
 pay=col(/^сумма платежа$/),amt=pay>=0?pay:col(/^(сумма( операции| в рублях)?|amount)(,? (руб\.?|₽|rub))?$/),
 cur=pay>=0&&head.includes('валюта платежа')?head.indexOf('валюта платежа'):col(/^(валюта( операции| счета)?|currency)$/),
 note=col(/^(описание( операции)?|назначение( платежа)?|получатель|контрагент|комментарий|note|description|merchant|наименование операции)$/),
 kind=col(/^(тип( операции)?|направление|type)$/),status=col(/^(статус( операции)?|status)$/),category=col(/^(категория|category|cat)$/);
 const split=debit>=0&&credit>=0;
 requireOK((split||amt>=0)&&note>=0,'Нужны описание и сумма со знаком либо колонки «Списание» и «Зачисление».');
 const data=rows.slice(idx+1).filter(r=>r.some(c=>c.trim()));
 requireOK(data.length&&data.length<=1500,'Выберите от 1 до 1 500 операций.');
 const key=o=>[o.date,o.type,cents(o.amount)].join('|');
 const known=new Set(),history=new Map();
 for(const o of db.ops){
  if(o.budget!==account.budget)continue;
  if(!o.account||o.account===account.ref)known.add(key(o));
  if(o.type==='Перевод'&&[o.account,o.toAccount].includes(account.ref))known.add(key({...o,type:o.account===account.ref?'Расход':'Доход'}));
  if(o.note&&o.account===account.ref)history.set(o.type+norm(o.note),o.cat);
 }
 return data.map((r,i)=>{
  const get=j=>(r[j]||'').trim();
  try{
   requireOK(r.length===head.length,'Число колонок');
   if(cur>=0)requireOK(/^(rub|rur|руб\.?|₽|643)$/i.test(get(cur)),'Валюта');
   if(status>=0)requireOK(/^(ok|success|completed|исполнен[ао]?|успешно|проведен[ао]?|выполнен[ао]?)$/.test(norm(get(status))),'Статус');
   const date=get(dt).split(/[ T]/)[0].replace(/^(\d\d)[./](\d\d)[./](\d{4})$/,'$3-$2-$1');
   requireOK(realDate(date)&&date<=today()&&date>=account.opening,'Дата вне периода счёта');
   let n;
   if(split){
    const d=rub(get(debit)||'0'),c=rub(get(credit)||'0');
    requireOK(!(d&&c)&&c>=0,'Неясное направление');n=c-Math.abs(d);
   }else{
    n=rub(get(amt));
    if(get(kind)){
     const k=norm(get(kind));
     if(/^(списание|расход|дебет|debit|покупка)$/.test(k))n=-Math.abs(n);
     else requireOK(/^(зачисление|доход|приход|кредит|credit)$/.test(k)&&n>0,'Проверьте тип операции');
    }
   }
   requireOK(n!==0,'Нулевая сумма');
   const type=n>0?'Доход':'Расход',memo=get(note).slice(0,300),text=norm(memo);
   const cat=history.get(type+text)||get(category)||presets.find(([part])=>text.includes(part))?.[1]||'Прочее';
   const op={id:id(),date,type,budget:account.budget,account:account.ref,amount:Math.abs(n),cat:cat.slice(0,70),note:memo};
   const warning=!memo?'Нет описания':known.has(key(op))?'Возможный дубль':/перевод|transfer|сбп/.test(text)?'Проверьте перевод':!split&&!get(kind)&&n>0&&!get(amt).startsWith('+')?'Проверьте зачисление':'';
   known.add(key(op));return {op,warning};
  }catch(e){return {error:'Строка '+(i+idx+2)+' · '+e.message}}
 });
}
function mount(v){
 const el=document.createElement('section');el.className='bank20';
 const accounts=ledgerRefs().filter(x=>x.ref.startsWith('a:')&&scoped(x));
 el.innerHTML='<h2>Банковская выписка</h2><p>CSV в рублях · до 1 500 строк. Файл обрабатывается на устройстве.</p><form><label>Счёт и бюджет<select required><option value="">Выберите счёт</option>'+accounts.map(x=>'<option value="'+esc(x.ref)+'">'+esc(x.label+' · '+x.budget)+'</option>').join('')+'</select></label><label>Выписка<input type="file" accept=".csv,.tsv,.txt" required></label><button>Проверить выписку</button></form><button class="reset" type="button">Скачать пример CSV</button><div role="status"></div><div class="review20"></div>';
 v.prepend(el);
 const form=el.querySelector('form'),[select,file]=form.elements,msg=el.querySelector('[role=status]'),area=el.lastChild;
 if(!accounts.length)form.outerHTML='<button data-tab="Счета">Сначала добавьте счёт</button>';
 el.querySelector('.reset').onclick=()=>download('example.csv','\ufeffДата операции;Сумма;Описание;Валюта\r\n'+today()+';-410,25;Магнит;RUB\r\n'+today()+';+2500;Возврат;RUB','text/csv');
 let run=0;
 function clear(){run++;area.replaceChildren();msg.textContent=''}
 const watch=new MutationObserver(()=>{
  if(financeLock.locked()){clear();form.reset()}
  if(!el.isConnected)watch.disconnect();
 });
 watch.observe(document.documentElement,{attributes:true,attributeFilter:['data-pin-lock']});
 watch.observe(v,{childList:true});
 form.onchange=clear;
 form.onsubmit=async e=>{
  e.preventDefault();e.stopPropagation();clear();const flag=run,account=ledgerRef(select.value),f=file.files[0];
  try{
   requireOK(account&&f&&f.size<=2*1024*1024,'Проверьте счёт и размер файла до 2 МБ');
   const bytes=await f.arrayBuffer();if(flag!==run||!el.isConnected)return;
   let s;try{s=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{s=new TextDecoder('windows-1251').decode(bytes)}
   requireOK(!financeLock.locked()&&!s.includes('\0'),'Проверьте кодировку файла');
   const rows=decode(s,account),valid=rows.filter(x=>x.op),rev=current.rev;
   const warnings=valid.filter(x=>x.warning).length;
   msg.textContent='Всего '+rows.length+' · требуют проверки '+warnings+' · пропущено '+(rows.length-valid.length);
   const list=document.createElement('div');list.className='list20 sensitive';
   const total=document.createElement('p'),ok=document.createElement('button'),cancel=document.createElement('button');
   total.className='sensitive';cancel.textContent='Отменить';cancel.className='reset';cancel.onclick=()=>{clear();form.reset()};
   const picked=()=>valid.filter(x=>x.check.checked);
   function update(){
    const a=picked(),delta=a.reduce((n,x)=>n+(x.op.type==='Доход'?1:-1)*cents(x.op.amount),0);
    total.textContent='Изменение '+money(delta/100)+' · остаток '+money((cents(ledgerBalance(account))+delta)/100);
    ok.disabled=!a.length;ok.textContent='Добавить операции ('+a.length+')';
   }
   for(const x of rows){
    const line=document.createElement('article');list.append(line);
    if(!x.op){line.textContent=x.error;continue}
    const o=x.op;
    line.innerHTML='<label><input type="checkbox"> '+esc(o.date+' · '+o.type+' '+money(o.amount))+'</label><p>'+esc(o.note)+'</p><small>'+esc(x.warning)+'</small><input aria-label="Категория" maxlength="70">';
    [x.check,x.cat]=line.querySelectorAll('input');x.cat.value=o.cat;x.check.checked=!x.warning;x.check.onchange=update;
   }
   const hint=document.createElement('p');
   hint.textContent='Категории подобраны по истории и описанию. Свои переводы внесите отдельно. Проверьте суммы и даты.';
   const copy=document.createElement('button');copy.className='reset';copy.textContent='Применить категории к похожим строкам';
   copy.onclick=()=>{
    const categories=new Map();
    for(const x of valid)if(x.cat.value.trim()&&x.cat.value!==x.op.cat&&norm(x.op.note))categories.set(x.op.type+norm(x.op.note),x.cat.value.trim());
    let n=0;
    for(const x of valid){
     const next=categories.get(x.op.type+norm(x.op.note));
     if(next&&x.cat.value===x.op.cat&&next!==x.cat.value){x.cat.value=next;n++}
    }
    hint.textContent=n?'Обновлено строк: '+n:'Измените категорию у одной из строк с одинаковым описанием и типом операции.';
   };
   area.append(hint,list,copy,total,ok,cancel);update();
   ok.onclick=async()=>{
    try{
     const chosen=picked().map(x=>({...x.op,cat:x.cat.value.trim()}));
     requireOK(chosen.length&&chosen.every(validOp),'Укажите категории');
     if(!confirm('Добавить '+chosen.length+' операций на счёт «'+account.label+'»? '+(account.budget==='Семейный'?'Описания будут доступны семье. ': '')+total.textContent))return;
     ok.disabled=true;
     await serial(async()=>{
      requireOK(!saving&&el.isConnected&&!financeLock.locked()&&flag===run,'Повторите проверку');
      const state=await transaction(old=>{
       requireOK(old.rev===rev,'Данные изменились. Проверьте выписку ещё раз');
       return {...old,data:validate({...old.data,ops:old.data.ops.concat(chosen)})};
      });
      applyState(state);queueSync();
     });
     alert('Добавлено операций: '+chosen.length);
    }catch(err){ok.disabled=false;alert(err.message)}
   };
  }catch(err){msg.textContent=err.message}
 };
}
const prev=render;
render=function(){prev();if(tab==='Данные')mount($('view'));if(tab==='Операции')$('view').insertAdjacentHTML('afterbegin','<button class="reset" data-tab="Данные">Загрузить выписку CSV</button>')};
})();
