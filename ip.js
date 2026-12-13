
'use strict';
const ipRates={2026:[57390,321818],2027:[61154,342923]};
function ipSummary(x){
 const y=Number(x.year),cfg=ipRates[y],date=x.registered;
 if(!cfg||!realDate(date)||date>y+'-12-31')throw Error('Проверьте год и дату регистрации ИП');
 const start=date<y+'-01-01'?y+'-01-01':date;
 const m=+start.slice(5,7),d=+start.slice(-2),days=new Date(Date.UTC(y,m,0)).getUTCDate();
 const kopecks=n=>Math.round(Number(n)*100);
 const inc=kopecks(x.income),rate=kopecks(x.rate),prev=kopecks(x.prior||0),adv=kopecks(x.adv||0);
 if(![inc,rate,prev,adv].every(n=>Number.isSafeInteger(n)&&n>=0)||rate>600||inc>1e12)throw Error('Проверьте суммы и ставку УСН от 0 до 6%');
 const fixed=Math.round(cfg[0]*100*((12-m)*days+days-d+1)/(12*days));
 const over=Math.max(0,inc-30000000),extra=Math.min(cfg[1]*100,Math.round(over/100));
 const gross=Math.round(inc*rate/10000);
 const eligible=x.choice==='manual'?kopecks(x.eligible):fixed+(x.choice==='both'?extra:0)+prev;
 if(!Number.isSafeInteger(eligible)||eligible<0||eligible>fixed+extra+prev)throw Error('Проверьте сумму уменьшения. Она превышает доступные взносы.');
 const used=Math.min(gross,eligible),net=gross-used;
 return {start,fixed,over,extra,gross,used,net,total:net+fixed+extra,due:Math.max(net-adv,0),excess:Math.max(adv-net,0)};
}
function ipMarkup(){
 const y=ipRates[Number($('month').value.slice(0,4))]?$('month').value.slice(0,4):'2026';
 return `<section id="ipBox"><h2>ИП · УСН «Доходы»</h2><p>За год, без работников и совмещения режимов</p>
 <form id="usn">
 <label>Расчётный год<select name="year">${Object.keys(ipRates).map(k=>`<option ${k===y?'selected':''}>${k}</option>`).join('')}</select></label>
 <label>Дата регистрации ИП<input name="registered" type="date" required value="2026-04-01"></label>
 <label>Доход ИП за год, ₽<input type="number" step="0.01" min="0" max="10000000000" inputmode="decimal" name="income" placeholder="Введите сумму" required></label>
 <label>Ставка УСН, %<input type="number" name="rate" value="6" step=".01" min="0" max="6" required></label>
 <button type="button" class="reset" id="ipImport">Из операций ИП</button>
 <small id="ipHelp">Проверьте облагаемый доход. Планы и переводы не включаются.</small>
 <label class="wide">Уменьшение УСН<select name="choice"><option value="both">Фиксированные взносы и 1% за этот год</option><option value="fixed">Только фиксированные за этот год</option><option value="manual">Указать сумму вручную</option></select></label>
 <label>Неучтённый 1% за прошлый год, ₽<input type="number" min="0" step=".01" name="prior" value="0" required></label>
 <label>Авансы УСН за выбранный год, ₽<input type="number" min="0" step=".01" name="adv" value="0" required></label>
 <label hidden class="wide">Всего взносов к уменьшению, ₽<input name="eligible" type="number" min="0" step=".01" value="0" disabled required></label>
 <small class="wide">Взнос 1% можно учесть в текущем или следующем году. Не учитывайте одну сумму дважды. Прошлогодний остаток добавляется в автоматических режимах, в ручном укажите общий вычет.</small>
 <button class="wide">Рассчитать</button></form>
 <div id="usnResult" class="private" aria-live="polite"></div>
 <small>Оценка для планирования с точностью до копеек. ИП действует до конца года, без периодов освобождения. Расчёт не учитывает НДС, состояние ЕНС и округление декларации. Начисления не создают операции.</small></section>`;
}
function drawIp(f){
 const out=$('usnResult'),x=Object.fromEntries(new FormData(f));
 try{
 const s=ipSummary(x),cash=n=>money(n/100);
 const line=(label,n)=>`<div class="ipLine"><span>${label}</span><b>${cash(n)}</b></div>`;
 const card=(label,n,sub)=>`<article><small>${label}</small><strong>${cash(n)}</strong><small>${sub}</small></article>`;
 out.innerHTML=`<div class="ipCards">
 ${card('УСН после уменьшения',s.net,'До вычета авансов')}
 ${card('Фиксированные взносы',s.fixed,'С '+s.start.split('-').reverse().join('.')+' по 31.12.'+x.year)}
 ${card('Дополнительный взнос 1%',s.extra,'С превышения '+cash(s.over))}</div>
 <div class="wave"><small>УСН и оба взноса за ${x.year} год</small><strong>${cash(s.total)}</strong><small>Всего начислено за год</small></div>
 <h3>Как рассчитан УСН</h3>${line('Начислено по ставке '+esc(x.rate)+'%',s.gross)}${line('Уменьшение на взносы',-s.used)}${line('УСН за год',s.net)}${line('Авансы УСН',Math.round(Number(x.adv)*100))}${line(s.excess?'Авансы сверх расчёта':'УСН к доплате',s.excess||s.due)}
 <h3>Взносы за себя</h3>${line('Фиксированные за период',s.fixed)}${line('1% с дохода свыше 300 000 ₽',s.extra)}${line('Всего взносов',s.fixed+s.extra)}<p><small>За полный год ${money(ipRates[x.year][0])}. Максимум дополнительного взноса ${money(ipRates[x.year][1])}.</small></p>`;
 }catch(e){out.textContent=e.message}
}
function connectIp(){
 const f=$('usn'),a=f.elements;
 f.querySelector('#ipImport').onclick=()=>{
 const y=a.year.value,rows=db.ops.filter(o=>o.budget==='ИП'&&o.type==='Доход'&&o.date.startsWith(y+'-')&&o.date>=a.registered.value&&o.date<=today());
 a.income.value=rows.reduce((s,o)=>s+Math.round(o.amount*100),0)/100;
 $('ipHelp').textContent='Доходы ИП за '+y+' год · '+rows.length+' записей. Сверьте с КУДиР и при необходимости исправьте сумму.';
 if(f.checkValidity())drawIp(f);
 };
 f.oninput=e=>{
 $('usnResult').replaceChildren();
 const manual=a.choice.value==='manual';
 a.eligible.disabled=a.eligible.closest('label').hidden=!manual;
 if([a.year,a.registered].includes(e.target)){a.income.value='';a.adv.value=a.prior.value=a.eligible.value='0';$('ipHelp').textContent='Заново укажите доход за выбранный период и уплаченные авансы.'}
 if(e.target===a.income)$('ipHelp').textContent='Доход указан вручную. Сверьте с КУДиР.';
 };
}
              	 