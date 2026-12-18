'use strict';
(()=>{
const old=render,root=document.documentElement,v=$('view'),nav=$('nav'),head=document.querySelector('header');
const names=['Главная','Счета','Операции','Аналитика','Бюджет','Цели','Ипотека','Ещё'];
const icons=[paths[0],'M3 6h18v14H3z M3 10h18 M6 16h4',paths[1],'M5 20v-6m7 6V8m7 12V3',paths[2],'M5 21V4l7-1 7 3v10l-7-3-7 1','M2 9l10-6 10 6zM5 12v6m7-6v6m7-6v6M3 21h18','M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0','M12 4v16M4 12h16','M12 3v18m-8-8 8 8 8-8','M12 21V3m-8 8 8-8 8 8'];
const svg=i=>`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[i]}"/></svg>`;
const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
const waves=`<svg class="waves" viewBox="0 0 440 170" preserveAspectRatio="none" aria-hidden="true">${Array.from({length:34},(_,i)=>`<path fill="none" stroke="currentColor" stroke-opacity="${.18+i/100}" stroke-width=".7" d="M-5 ${95+i*2} C140 ${5+i*4} 200 ${325-i*6} 325 ${100-i*2} Q390 ${-10+i*3} 450 ${42+i*2}"/>`).join('')}</svg>`;
const themes=$('themeChoice');themes.add(new Option('Графит','graphite'));themes.value=localStorage.getItem('mf3-theme')||'graphite';root.dataset.theme=themes.value;
themes.onchange=()=>{root.dataset.theme=themes.value;localStorage.setItem('mf3-theme',themes.value)};
const title=head.querySelector('h1'),toolsBox=head.querySelector('.toptools');
const lockNow=document.createElement('button');lockNow.type='button';lockNow.dataset.lockNow='';lockNow.textContent='Заблокировать';lockNow.hidden=!localStorage.getItem('mf-pin-v1');lockNow.onclick=financeLock.pause;head.append(lockNow);
head.querySelector('.controls').append($('hideMoney'));
const types=['Расход','Доход','Перевод'];
const actions=types.map((t,i)=>`<button data-newop="${t}">${svg([9,10,2][i])}${t}</button>`).join('');
const palette=['#85f6bd','#bc96fb','#78baff','#ffbb94','#f083ac','#f7dd82'];
function plot(rows,type){
 const month=$('month').value,days=month?new Date(+month.slice(0,4),+month.slice(5),0).getDate():31;
 const a=Array(days).fill(0);
 for(const x of rows)if(x.type===type)a[+x.date.slice(-2)-1]+=x.amount;
 const peak=Math.max(1,...a);
 return `<section class="plot"><h2>${type==='Расход'?'Расходы':'Доходы'} за месяц</h2><strong class="sensitive">${fmt(sum(rows,type))}</strong><div class="bars sensitive" data-month="${esc(month)}" data-kind="${type}">${a.map((x,i)=>`<i data-value="${x}" style="height:${x?Math.max(4,x/peak*100):2}%;opacity:${x?1:.22}"></i>`).join('')}</div><small>1 <span style="float:right">${days}</span></small></section>`;
}
function analysis(rows,type){
 const group=new Map(),total=sum(rows,type);let p=0;
 for(const x of rows)if(x.type===type)group.set(x.cat,(group.get(x.cat)||0)+x.amount);
 const list=[...group].sort((a,b)=>b[1]-a[1]),color=i=>palette[i%6];
 const stops=list.map(([,x],i)=>{let start=p;p+=100*x/total;return `${color(i)} ${start}% ${p}%`});
 $('charts').innerHTML=`<section><h2>По категориям</h2><div class="donut sensitive" style="background:${total?`conic-gradient(${stops})`:'var(--line)'}"><b>${fmt(total)}</b></div>${list.map(([k,x],i)=>`<p><span style="color:${color(i)}">●</span> ${esc(k)} <b style="float:right">${fmt(x)}</b></p>`).join('')||'<p>За месяц нет операций этого типа.</p>'}</section>`+plot(rows,type);
}
function operations(rows){
 const f=$('op'),a=f.elements,box=f.closest('section'),history=box.nextElementSibling;
 box.querySelector('h2').textContent=edit?'Изменить операцию':'Новая операция';
 box.classList.add('editor');box.hidden=!edit;
 history.insertAdjacentHTML('afterbegin','<button class="create" data-newop="Расход">＋ Добавить</button>');
 history.querySelector('h2').insertAdjacentHTML('afterend',`<div class="filters"><input id="findOp" type="search" placeholder="Поиск по операциям"><select id="kindOp"><option value="">Все операции</option>${opts(types.concat('Перемещение'))}</select><select id="bankOp"><option value="">Все счета</option>${ledgerRefs().filter(scoped).map(x=>`<option value="${esc(x.ref)}">${esc(x.label)}</option>`).join('')}</select></div>`);
 const tr=[...history.querySelectorAll('tr')].slice(1),ordered=rows.slice().sort((x,y)=>y.date.localeCompare(x.date));
 function filter(){ordered.forEach((o,i)=>{
 const r=tr[i],bank=$('bankOp').value;if(!r)return;
 r.hidden=!!(($('kindOp').value&&o.type!==$('kindOp').value)||(bank&&![o.account,o.toAccount].includes(bank))||!r.textContent.toLowerCase().includes($('findOp').value.toLowerCase()));
 r.cells[2].className=['minus','plus','move'][types.indexOf(o.type)]||'move';
 })}
 for(const id of ['findOp','kindOp','bankOp'])$(id).oninput=filter;filter();
 f.insertAdjacentHTML('beforeend','<button type="button" class="reset" data-tab="Операции">Закрыть</button>');
 f.insertAdjacentHTML('afterend',`<div class="choices">${cats.map(t=>`<button type="button">${t}</button>`).join('')}</div>`);
 const choices=f.nextElementSibling;choices.onclick=e=>{if(e.target.matches('button')){a.cat.value=e.target.textContent;a.amount.focus()}};
 const toggle=()=>choices.hidden=a.type.value==='Перевод';a.type.addEventListener('change',toggle);toggle();
}
document.addEventListener('click',e=>{
 const d=e.target.closest('button')?.dataset;if(!d)return;
 if(d.choose){navKeyboard=false;chooseEntry();return} if(d.newop){tab='Операции';edit=null;render();const f=$('op');f.closest('section').hidden=false;f.elements.type.value=d.newop;f.elements.type.dispatchEvent(new Event('change'));if(d.mode){f.elements.entryMode.value=d.mode;f.elements.entryMode.dispatchEvent(new Event('change'))}openEntry(f)}
 if(d.tab||d.newop||d.edit)window.scrollTo(0,0);
});
render=function(){
 head.append($('assets'),$('stats')); old();
 const rows=monthly(),refs=ledgerRefs().filter(scoped);
 const index=names.indexOf(tab),active=tab==='Вклады'?1:index<0?7:index;
 nav.innerHTML=`<div class="brand">${svg(1)} Мои финансы</div>`+names.map((t,i)=>`<button data-tab="${t}" class="n${i} ${active===i?'active':''}">${svg(i)}${i===7?'Ещё':t}</button>`+(i===1?`<button class="fab" data-choose="1" aria-label="Новая операция">${svg(8)}</button>`:'')).join('');
 title.textContent=({Главная:'Мои финансы',Счета:'Счета и вклады',Ипотека:'Кредиты и ипотека',Ещё:'Настройки и разделы',Цели:'Финансовые цели'})[tab]||tab;
 v.dataset.page=tab;
 $('stats').hidden=tab!=='Главная';
 if(tab!=='Ещё'){toolsBox.hidden=true;head.append(toolsBox)}else{toolsBox.hidden=false;
 v.insertAdjacentHTML('afterbegin','<section id="prefs"><h2>Оформление</h2><small>Мои финансы · 3.0.0-beta.19</small></section>');
 $('prefs').append(toolsBox);$('prefs').insertAdjacentHTML('beforebegin','<section id="pinOptions"></section>');financeLock.mount($('pinOptions'));
 v.querySelector('.menu-grid').insertAdjacentHTML('afterbegin','<button data-tab="Операции">Операции</button>');
 }
 const chip=x=>x.kind==='Кредитная карта'?'purple':x.ref.startsWith('d:')?'blue':'';
 if(tab==='Главная'){
 const total=$('assets').querySelector('.asset-total');total.querySelector('b').textContent=fmt(refs.reduce((s,x)=>s+ledgerBalance(x),0));
 total.classList.add('wave');total.insertAdjacentHTML('afterbegin',waves);
 const hero=document.createElement('div');hero.className='hero';
 hero.innerHTML=`<div class="actions">${actions}</div>${plot(rows,'Расход')}<section class="accounts"><h2>Мои счета</h2>${refs.slice(0,5).map(x=>`<button data-tab="${x.ref.startsWith('d:')?'Вклады':'Счета'}"><i class="wave ${chip(x)}">${waves}</i><span>${esc(x.label)}</span><b class="sensitive">${fmt(ledgerBalance(x))}</b></button>`).join('')||'<button data-tab="Счета">＋ Добавить счёт</button>'}</section>`;
 hero.prepend(total);v.prepend(hero);
 v.append($('stats'),$('assets'));
 }else{
 head.append($('assets'),$('stats'));
 }
 if(['Счета','Вклады'].includes(tab)){
 v.insertAdjacentHTML('afterbegin',`<div class="quick"><button data-tab="Счета">Карты и счета</button><button data-tab="Вклады">Вклады</button></div><div class="deck">${refs.filter(x=>x.ref.startsWith(tab==='Счета'?'a:':'d:')).map(x=>`<div class="wave ${chip(x)}">${waves}<small>${esc(x.kind||x.budget)}</small><h2>${esc(x.label)}</h2><strong class="sensitive">${fmt(ledgerBalance(x))}</strong></div>`).join('')}</div>`);
 }
 if(tab==='Операции')operations(rows);
 if(tab==='Аналитика'){
 v.innerHTML='<div class="quick"><button id="expenses">Расходы</button><button id="incomes">Доходы</button></div><div class="dashboard" id="charts"></div>';
 for(const [id,t] of [['expenses','Расход'],['incomes','Доход']])$(id).onclick=()=>{analysis(rows,t);$('expenses').classList.toggle('chosen',t==='Расход');$('incomes').classList.toggle('chosen',t==='Доход')};
 $('expenses').click();
 }
 if(tab==='Бюджет'||tab==='Цели'){
 const goal=tab==='Цели',items=(goal?db.goals:db.limits.filter(x=>x.month===$('month').value)).filter(scoped),total=items.reduce((s,x)=>s+x.amount,0),used=goal?items.reduce((s,x)=>s+x.saved,0):sum(rows,'Расход');
 v.insertAdjacentHTML('afterbegin',`<section class="wave">${waves}<h2>${goal?'Накоплено':total?'Осталось по бюджету':'Расходы за месяц'}</h2><strong class="sensitive">${fmt(goal||!total?used:total-used)}</strong><p>${total?`${goal?'Цель':'Сумма лимитов'} · ${fmt(total)}<progress value="${used}" max="${total}"></progress>`:goal?'Добавьте первую цель':'Задайте лимиты по категориям'}</p></section>`);
 if(goal)v.querySelectorAll('#goal ~ p').forEach((el,i)=>{el.classList.add('wave',i%2?'blue':'purple');el.insertAdjacentHTML('afterbegin',waves)});
 }
 if(tab==='Ипотека'){
 const f=$('loan');f.insertAdjacentHTML('afterend','<div id="schedule"></div>');
 const chart=()=>{let b=+f.elements.p.value,r=+f.elements.r.value/1200,n=+f.elements.y.value*12,p=r?b*r/(1-(1+r)**-n):b/n,arr=[b];
 for(let m=1;m<=n&&b>.005;m++){b=Math.max(0,b*(1+r)-p-Number(f.elements.e.value));arr.push(b)}
 $('schedule').innerHTML=`<section class="wave">${waves}<h2>Расчётный платёж</h2><strong class="sensitive">${fmt(p)}</strong><p>Остаток долга · ${arr.length-1} мес.</p><svg class="sensitive" width="100%" viewBox="0 0 400 85"><polyline fill="none" stroke="#91ffcc" stroke-width="3" points="${arr.map((x,i)=>`${i*398/(arr.length-1)},${82-79*x/arr[0]}`).join(' ')}"/></svg></section>`};
 f.addEventListener('submit',chart);f.addEventListener('input',()=>{$('schedule').replaceChildren();$('result').replaceChildren()});chart();
 for(const x of refs.filter(q=>q.kind==='Кредитная карта'))v.insertAdjacentHTML('beforeend',`<section class="wave purple">${waves}<h2>${esc(x.label)}</h2>Долг · <b class="sensitive">${fmt(Math.max(0,-ledgerBalance(x)))}</b></section>`);
 }
};
render()
})();
