'use strict';
function fcGroup(days){
 const map=new Map();
 for(const r of days){
  let key=r.date.slice(0,7),m=map.get(key);
  if(!m){m={income:0,expense:0,names:[]};map.set(key,m)}
  m.date=r.date;m.balance=r.balance;
  m.income=(cents(m.income)+cents(r.income))/100;
  m.expense=(cents(m.expense)+cents(r.expense))/100;
  m.delta=(cents(m.income)-cents(m.expense))/100;
  for(const name of r.names)m.names.push(r.date.slice(8)+ ' · '+name);
 }
 return [...map.values()];
}
function fcLayout(rows,width,monthly){
 const vals=rows.map(r=>r.balance),low=Math.min(...vals),high=Math.max(...vals);
 const pad=high===low?Math.max(1,Math.abs(high)*.05):(high-low)*.13;
 const bottom=low-pad,top=high+pad;
 const left=8,right=width-9,height=width<450?158:212;
 const x=i=>left+(right-left)*i/Math.max(1,rows.length-1);
 const y=n=>12+height*(top-n)/(top-bottom);
 const points=vals.map((n,i)=>[x(i),y(n)]);
 let labels=Math.min(rows.length,Math.max(2,Math.floor(width/(monthly?78:64))));
 while(labels>2&&Math.floor((rows.length-1)/(labels-1))*(right-left)/(rows.length-1)<(monthly?60:48))labels--;
 const ticks=labels===1?[0]:Array.from({length:labels},(_,i)=>Math.round(i*(rows.length-1)/(labels-1)));
 const path=points.map(([a,b],i)=>i===0?`M${a} ${b}`:monthly?`L${a} ${b}`:`H${a}V${b}`).join(' ');
 return {low,high,x,y,height,path,points,ticks,zero:bottom<=0&&top>=0?y(0):null};
}
function fcDate(date,monthly=false,short=false){
 const [year,m,d]=date.split('-');
 if(!monthly)return short?d+'.'+m:d+'.'+m+'.'+year;
 const month=(short?'янв фев мар апр май июн июл авг сен окт ноя дек':'Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь').split(' ')[+m-1];
 return month+' '+(short?year.slice(2):year);
}
let fcMonthly=false,fcObserver;
document.addEventListener('click',e=>{if(e.target.closest('[data-year-chart]'))fcMonthly=true},true);
function forecastUI(){
 fcObserver?.disconnect();
 const box=document.createElement('section');box.className='fcPanel';
 const simulator=$('forecast')?.closest('section');
 if(simulator){
  const fold=document.createElement('details');fold.className='fcFold';fold.innerHTML='<summary>Сценарий накоплений до 20 лет</summary>';
  simulator.before(fold);fold.append(simulator);
 }
 box.innerHTML=`<h2>Прогноз остатка</h2><div class="fcControls"><label>Счёт<select id="dailyRef"><option value="">Все счета бюджета</option></select></label><label>Период<select id="horizon"><option value="7">7 дней</option><option value="30">30 дней</option><option value="90">90 дней</option><option value="365">365 дней</option><option value="year">12 месяцев</option></select></label></div><div id="dailyBody"></div><details class="fcFold"><summary>Как считается остаток</summary><p>Прогноз начинается сегодня и не зависит от месяца в шапке. Показаны остатки на конец дня или месяца. В первом месяце учитывается оставшаяся часть месяца.</p><p>К балансу счетов и вкладов добавляются неподтверждённые планы. Учитываются долги. Планы без счёта входят только в общий прогноз. Внутренние переводы меняют отдельные счета. Просроченные планы не включены.</p></details>`;
 $('view').prepend(box);
 const ref=$('dailyRef'),period=$('horizon'),body=$('dailyBody');
 if(fcMonthly)period.value='year';fcMonthly=false;
 for(const x of ledgerRefs().filter(scoped))ref.append(new Option(x.budget+' · '+x.label,x.ref));
 function draw(){
  fcObserver?.disconnect();
  const monthly=period.value==='year',start=today();
  const count=monthly?Math.round((Date.parse(plusMonth(start.slice(0,7),12)+'-01')-Date.parse(start))/86400000):Number(period.value);
  const days=dailyForecast(ref.value,count),rows=monthly?fcGroup(days):days;
  const last=rows.at(-1),minimum=days.reduce((a,b)=>a.balance<=b.balance?a:b),negative=days.find(r=>r.balance<0);
  let index=rows.length-1,chart;
  body.innerHTML=`<div class="fcTotal"><small>На ${fcDate(last.date)}</small><strong class="${last.balance<0?'minus':''}">${money(last.balance)}</strong></div>
  <div class="fcScale"><span>Мин. ${money(Math.min(...rows.map(r=>r.balance)))}</span><span>Макс. ${money(Math.max(...rows.map(r=>r.balance)))}</span></div>
  <div id="fcPlot" role="slider" tabindex="0" aria-label="Остаток на выбранную дату" aria-valuemin="1" aria-valuemax="${rows.length}"></div>
  <div class="fcPick"><button aria-label="Назад" id="fcPrev">‹</button><div id="fcPoint" aria-live="polite"></div><button aria-label="Вперёд" id="fcNext">›</button></div>
  <div id="fcFlows"></div>
  <div class="fcNotice"><button class="reset" id="fcLow">Минимум по дням · ${fcDate(minimum.date)}<b>${money(minimum.balance)}</b></button>${negative?`<button id="fcRed" class="reset">Первый минус · ${fcDate(negative.date)}<b class="minus">${money(negative.balance)}</b></button>`:'<small>Остаток не опускается ниже нуля</small>'}</div>
  <details class="fcFold"><summary>Точные суммы ${monthly?'по месяцам':'по дням'}</summary><table><thead><tr><th>Дата</th><th>Остаток</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td><button data-point="${i}">${fcDate(r.date,monthly,true)}</button></td><td class="${r.balance<0?'minus':''}">${money(r.balance)}</td></tr>`).join('')}</tbody></table></details>`;
  const plot=$('fcPlot');
  function select(i){
   hideTip(plot);
   index=Math.min(rows.length-1,Math.max(0,i));
   const r=rows[index],date=fcDate(r.date,monthly);
   const [x,y]=chart.points[index];
   $('fcDot').setAttribute('transform',`translate(${x} ${y})`);
   $('fcDot').setAttribute('fill',r.balance<0?'#ff8178':'var(--accent)');
   $('fcGuide').setAttribute('transform',`translate(${x} 0)`);
   plot.setAttribute('aria-valuenow',index+1);plot.setAttribute('aria-valuetext',date+' '+money(r.balance));
   $('fcPrev').disabled=index===0;$('fcNext').disabled=index===rows.length-1;
   $('fcPoint').innerHTML=`<small>${date}</small><b class="${r.balance<0?'minus':''}">${money(r.balance)}</b>`;
   $('fcFlows').innerHTML=`<div><span>Поступления по плану</span><b class="plus">${money(r.income)}</b></div><div><span>Списания по плану</span><b class="minus">${money(r.expense)}</b></div>${r.names.length?`<details><summary>Платежи · ${r.names.length}</summary>${r.names.map(n=>`<p>${esc(n)}</p>`).join('')}</details>`:'<small>Платежей по плану нет</small>'}`;
  }
  function paint(){
   const w=Math.max(160,plot.clientWidth);chart=fcLayout(rows,w,monthly);
   const {height:h,path,ticks,zero,x}=chart,base=h+12,cut=zero===null?(chart.high<0?0:base):zero;
   plot.innerHTML=`<svg aria-hidden="true" width="100%" height="${base+33}" viewBox="0 0 ${w} ${base+33}"><defs>
   <linearGradient id="fcFill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--accent)" stop-opacity=".26"/><stop offset="1" stop-color="var(--accent)" stop-opacity=".015"/></linearGradient>
   <clipPath id="fcLoss"><rect x="0" y="${cut}" width="${w}" height="${base+3-cut}"/></clipPath></defs>
   ${[0,.25,.5,.75,1].map(n=>`<path d="M8 ${12+h*n}H${w-9}" stroke="var(--line)" stroke-dasharray="3 4"/>`).join('')}
   <path d="${path} V${base} H8 Z" fill="url(#fcFill)"/>
   ${zero!==null?`<path d="M8 ${zero}H${w-9}" stroke="#ee8079" stroke-dasharray="5 4"/><text x="12" y="${zero-4}" font-size="11" fill="var(--ink)">0 ₽</text>`:''}
   <g fill="none" stroke-width="2.6" stroke-linejoin="round"><path d="${path}" stroke="var(--accent)"/><path d="${path}" stroke="#ff8178" clip-path="url(#fcLoss)"/></g>
   ${ticks.map((k,i)=>`<text x="${x(k)}" y="${base+22}" text-anchor="${i===0?'start':i===ticks.length-1?'end':'middle'}" fill="var(--muted)" font-size="11">${fcDate(rows[k].date,monthly,true)}</text>`).join('')}
   <path id="fcGuide" d="M0 5V${base}" stroke="var(--muted)" stroke-dasharray="3 3"/><circle id="fcDot" r="6" stroke="var(--card)" stroke-width="2"/></svg>`;
   select(index);
  }
  paint();
  let width=plot.clientWidth;
  if(window.ResizeObserver){fcObserver=new ResizeObserver(()=>{if(plot.isConnected&&width!==plot.clientWidth){width=plot.clientWidth;paint()}});fcObserver.observe(plot)}
  function at(e){
   const rect=plot.getBoundingClientRect();if(rect.width<=17)return;
   const i=Math.min(rows.length-1,Math.max(0,Math.round((e.clientX-rect.left-8)/(rect.width-17)*(rows.length-1))));
   if(i!==index)select(i);
   const [x,y]=chart.points[i];chartTip(plot,x,y,fcDate(rows[i].date,monthly),money(rows[i].balance));
  }
  plot.onpointerleave=e=>{if(e.pointerType==='mouse')hideTip(plot)};plot.onpointercancel=plot.onblur=()=>hideTip(plot);
  plot.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;at(e);plot.setPointerCapture(e.pointerId)};
  plot.onpointermove=e=>{if(e.pointerType==="mouse"||plot.hasPointerCapture(e.pointerId))at(e)};
  plot.onkeydown=e=>{const target={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:rows.length-1}[e.key];if(Number.isInteger(target)){e.preventDefault();select(target)}};
  $('fcPrev').onclick=()=>select(index-1);$('fcNext').onclick=()=>select(index+1);
  function jump(r){if(monthly){if(days.length>365&&!period.querySelector('[value="366"]'))period.add(new Option('366 дней','366'));period.value=days.length>365?'366':'365';draw();body.querySelector(`[data-point="${days.indexOf(r)}"]`)?.click()}else select(days.indexOf(r))}
  $('fcLow').onclick=()=>jump(minimum);if(negative)$('fcRed').onclick=()=>jump(negative);
  body.querySelector('table').onclick=e=>{const b=e.target.closest('[data-point]');if(b){select(+b.dataset.point);plot.scrollIntoView({block:'center'})}};
 }
 ref.onchange=period.onchange=draw;draw();
}        	  	