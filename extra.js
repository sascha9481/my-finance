'use strict';
const extraTabs=['Налоги','Зарплата','Вклады','Прогноз','Синхронизация'];
const oldRender=render; const num=(n,label,v=0)=>`<label>${label}<input type="number" step="any" min="0" name="${n}" value="${v}" required></label>`;
const tax=x=>[[2400000,.13],[2600000,.15],[15000000,.18],[30000000,.20],[Infinity,.22]].reduce((s,[cap,r])=>{let a=Math.min(Math.max(x,0),cap);x-=a;return s+a*r},0);
const form=(name,body)=>`<section><form id="${name}">${body}<button>Рассчитать</button></form><div id="extraResult"></div></section>`;
function result(rows){$('extraResult').innerHTML=rows.map(([k,v])=>`<p>${esc(k)}: <b>${typeof v==='number'?money(v):esc(v)}</b></p>`).join('')}
render=function(){oldRender();$('nav').insertAdjacentHTML('beforeend',extraTabs.map(t=>`<button data-tab="${t}">${t}</button>`).join(''));let v=$('view');if(tab==='Налоги')v.innerHTML='<section><h2>НДФЛ — основная база, шкала с 2025 года</h2><p>Введите допустимые вычеты после проверки права и лимитов. Расчёт для одного резидента за год.</p></section>'+form('tax',num('income','Доход за год')+num('paid','Удержано НДФЛ')+num('property','Покупка: доступный остаток вычета')+num('interest','Ипотечные проценты: доступный вычет')+num('social','Социальные вычеты (допустимая сумма)')+num('standard','Стандартные вычеты')+num('bank','Проценты по вкладам')+num('free','Необлагаемый процентный доход'))+ipMarkup();if(tab==='Налоги'){v.prepend($('ipBox'));connectIp()}
if(tab==='Зарплата')v.innerHTML=form('salary',num('salary','Оклад')+num('index','Индексация %')+num('hours','Норма месяца, ч',168)+'<label>Фактически отработано, ч<input type="number" step="any" min="0" inputmode="decimal" name="worked" aria-describedby="hoursHint"></label><small id="hoursHint" class="wide">Укажите часы по графику без переработок. Пустое поле означает полную норму. Например, при норме 168 ч и двух днях за свой счёт по 8 ч введите 152.</small><h3 class="wide">Переработки сверх отработанных часов</h3>'+num('h0','Часы × 1,0 (без повышения)')+num('h1','Часы × 1,5')+num('h2','Часы × 2')+num('hc','Часы с индивидуальным коэффициентом')+num('kc','Индивидуальный коэффициент',1)+num('bonus','Премии')+num('prior','Налоговая база ранее')+num('ded','Допустимый вычет'))+'<section><h2>Отпускные и больничные</h2><form id="benefit">'+num('avg','Средний дневной заработок для отпускных')+num('days','Дни отпуска')+num('sickavg','Средний дневной для больничного после ограничений')+num('sickdays','Дни болезни')+num('factor','Процент по стажу',80)+'<button>Рассчитать</button></form><div id="benefitResult"></div><small>Средний заработок и законные пределы вводятся вручную.</small></section>';
if(tab==='Зарплата'){
 const f=$('salary'),{hours,worked}=f.elements;
 hours.min='0.01';
 const update=()=>{
  $('extraResult').replaceChildren();
  worked.placeholder=hours.value||'Полная норма';
  worked.setCustomValidity(worked.valueAsNumber>hours.valueAsNumber?'Укажите часы в пределах нормы. Переработки внесите отдельно.':'');
 };
 f.addEventListener('input',update);update();
}
if(tab==='Прогноз')v.innerHTML=form('forecast',num('start','Начальные накопления')+num('income','Чистый доход в месяц')+num('expense','Расходы в месяц')+num('growth','Рост доходов в год %')+num('inflation','Рост расходов в год %')+num('rate','Доходность накоплений %')+num('years','Лет (до 20)',20));
if(tab==='Вклады')v.innerHTML='<section><h2>Вклады и счета</h2><button id="offers">Как проверить актуальные ставки</button><div id="offerResult"></div></section>';
if(tab==='Синхронизация')v.innerHTML='<section><h2>Семейный обмен</h2><p>Серверная версия: настройте HTTPS и аккаунты по инструкции. Обмен только семейными записями, вручную.</p><form id="sync"><input name="user" placeholder="Логин" required><input name="password" type="password" placeholder="Пароль" required><button name="action" value="push">Отправить</button><button name="action" value="pull">Получить</button></form><p id="syncResult"></p><p>Биометрическая авторизация не подключена.</p></section>';
if(tab==='Данные')v.insertAdjacentHTML('beforeend','<section><button id="xlsx">Экспорт XLSX (через сервер)</button></section>');};
document.addEventListener('submit',async e=>{let f=e.target;if(!['tax','usn','salary','benefit','forecast','deposit'].includes(f.id))return;e.preventDefault();e.stopImmediatePropagation();let x=Object.fromEntries(new FormData(f)),n=k=>Math.max(0,+x[k]||0);if(f.id==='tax'){let t=tax(Math.max(0,n('income')-Math.min(n('property'),2000000)-Math.min(n('interest'),3000000)-n('social')-n('standard'))),b=Math.max(0,n('bank')-n('free'));result([['НДФЛ основной',t],['Возврат (если положительный)',n('paid')-t],['Налог на проценты',Math.min(b,2400000)*.13+Math.max(0,b-2400000)*.15]])}if(f.id==='usn'){drawIp(f);return}if(f.id==='salary'){
 const norm=n('hours'),worked=x.worked===''?norm:n('worked');
 if(!norm||worked>norm)return;
 const base=n('salary')*(1+n('index')/100),rate=base/norm;
 const earned=worked===norm?base:rate*worked;
 const ot=rate*(n('h0')+1.5*n('h1')+2*n('h2')+n('hc')*n('kc'));
 const gross=earned+ot+n('bonus'),ndfl=tax(n('prior')+Math.max(0,gross-n('ded')))-tax(n('prior'));
 const hours=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:4})+' ч';
 result([['Оклад за полный месяц',base],['Часовая ставка',rate],['Отработано по графику',hours(worked)],['Не отработано',hours(norm-worked)],['Уменьшение оклада',base-earned],['За отработанное время',earned],['Без повышения',rate*n('h0')],['Переработки всего',ot],['Премии',n('bonus')],['Начислено',gross],['НДФЛ',ndfl],['На руки',gross-ndfl]]);
}if(f.id==='benefit')$('benefitResult').textContent=`До НДФЛ: отпускные ${money(n('avg')*n('days'))}; больничные ${money(n('sickavg')*n('sickdays')*Math.min(100,n('factor'))/100)}`;if(f.id==='forecast'){let b=n('start'),rows=[];for(let y=0;y<Math.min(20,Math.floor(n('years')));y++){for(let m=0;m<12;m++)b+=Math.max(0,b)*n('rate')/1200+n('income')*(1+n('growth')/100)**y-n('expense')*(1+n('inflation')/100)**y;rows.push([`Год ${y+1}`,b])}result(rows)}if(f.id==='deposit'){(db.deposits??=[]).push({...x,id:id(),amount:n('amount')});save()}},true);
render();
