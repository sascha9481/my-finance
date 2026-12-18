'use strict';
const motionOff=matchMedia('(prefers-reduced-motion: reduce)'),narrowNav=matchMedia('(max-width:899.98px)');
function monthLabel(m){
 return m?new Date(m+'-01T12:00:00').toLocaleDateString('ru-RU',{month:'long',year:'numeric'}):'выберите месяц';
}
let navKeyboard=false;
function activeNav(){
 const nav=$('nav');
 let el=Array.from(nav.querySelectorAll('[data-tab]')).find(b=>b.dataset.tab===(tab==='Вклады'?'Счета':tab))||nav.querySelector('.n7');
 if(narrowNav.matches&&el.matches('.n2,.n4,.n5,.n6'))el=nav.querySelector(tab==='Операции'?'.fab':'.n7');
 for(const b of nav.querySelectorAll('button')){
  b.classList.toggle('active',b===el);
  if(b===el)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
 return el;
}
narrowNav.addEventListener('change',activeNav);
document.addEventListener('click',e=>{
 if(e.target.closest('nav button')&&e.detail===0)navKeyboard=true;
},true);

function entryHint(f){
 const a=f.elements;
 const hint=document.createElement('small');hint.className='accountHint';hint.id='accountHint';
 a.account.closest('label').after(hint);a.account.setAttribute('aria-describedby',hint.id);
 const update=()=>{
  const planned=a.entryMode&&a.entryMode.value!=='fact';
  hint.hidden=!!a.account.value||a.type.value==='Перевод';
  hint.textContent=planned?'Без счёта план попадёт в общий прогноз. При подтверждении выберите счёт для изменения остатка.':'Только для статистики. Баланс и дневной лимит не изменятся. Чтобы учесть сумму в остатке, выберите счёт.';
 };
 f.addEventListener('change',update);update();
}
function openEntry(f){
 const box=f.closest('section'),dlg=document.createElement('dialog');
 dlg.className='entrySheet';dlg.setAttribute('aria-labelledby','entryTitle');
 box.querySelector('h2').id='entryTitle';box.before(dlg);dlg.append(box);
 const close=f.querySelector('.reset[data-tab]');close.removeAttribute('data-tab');
 const top=document.createElement('button');top.type='button';top.setAttribute('aria-label','Закрыть панель');top.textContent='×';top.className='sheetClose';
 box.prepend(top);
 function dismiss(){
  if(!dlg.open||dlg.dataset.closing)return;
  dlg.dataset.closing='1';
  if(motionOff.matches||!dlg.animate)return dlg.close();
  dlg.animate([{transform:'translateY(0)'},{transform:'translateY(102%)'}],{duration:160,easing:'ease-in',fill:'forwards'}).finished.then(()=>dlg.close(),()=>dlg.close());
 }
 top.onclick=close.onclick=dismiss;
 dlg.oncancel=e=>{e.preventDefault();dismiss()};
 dlg.onclick=e=>{if(e.target===dlg)dismiss()};
 dlg.onclose=()=>{if(dlg.isConnected){dlg.remove();if(!financeLock.locked())document.querySelector('.create')?.focus({preventScroll:true})}};
 entryPreview(f);f.elements.amount.autofocus=true;dlg.showModal();dlg.scrollTop=0;
 if(!motionOff.matches&&dlg.animate)dlg.animate([{transform:'translateY(100%)'},{transform:'translateY(0)'}],{duration:255,easing:'cubic-bezier(.18,.82,.22,1)'});
}

let deletion=null,noticeTimer;
function clearDeletion(){deletion=null;clearTimeout(noticeTimer);$('undoNotice')?.remove();$('undoLast')?.remove()}
function historyUndo(){
 if(!deletion||tab!=='Операции'||$('undoLast'))return;
 const b=document.createElement('button');b.id='undoLast';b.className='reset';b.textContent='Отменить последнее удаление';b.onclick=undoDeletion;
 $('view').querySelector('.filters')?.after(b);
}
async function saveDeletion(){
 if(saving)return save();
 const ids=new Set(db.ops.map(o=>o.id));
 const removed=displayed.ops.filter(o=>!ids.has(o.id));
 const changes=[];
 for(const p of displayed.incomePlans||[]){
  const after=db.incomePlans?.find(q=>q.id===p.id);
  if(after&&!same(p,after))changes.push({before:p,after});
 }
 const snapshot=clone({removed,changes});
 if(!await save()||!removed.length)return;
 clearDeletion();deletion=snapshot;historyUndo();
 const box=document.createElement('div');box.id='undoNotice';box.setAttribute('role','status');
 box.innerHTML='<span>'+(removed.length>1?'Перевод удалён':'Операция удалена')+'</span><button>Отменить</button><button aria-label="Скрыть сообщение">×</button>';
 box.firstElementChild.nextElementSibling.onclick=undoDeletion;box.lastElementChild.onclick=()=>box.remove();
 document.querySelector('main').append(box);noticeTimer=setTimeout(()=>box.remove(),10000);
}
async function undoDeletion(){
 if(!deletion||saving||financeLock.locked())return;
 const {removed,changes}=deletion;
 try{
  const next=clone(db);
  for(const {before,after} of changes){
   const i=next.incomePlans?.findIndex(p=>p.id===before.id)??-1;
   requireOK(i>=0&&same(next.incomePlans[i],after),'План изменён. Проверьте календарь.');
   next.incomePlans[i]=clone(before);
  }
  next.ops.push(...clone(removed));validate(next);db=next;
  if(await save())clearDeletion();
 }catch(e){alert('Не удалось вернуть операцию. '+e.message)}
}

function hideTip(plot){plot.querySelector('.chartTip')?.remove();plot.querySelector('.lit')?.classList.remove('lit')}
function chartTip(plot,x,y,date,value){
 if(document.body.classList.contains('privacy'))return;
 let tip=plot.querySelector('.chartTip');
 if(!tip){tip=document.createElement('span');tip.className='chartTip sensitive';tip.setAttribute('aria-hidden','true');plot.append(tip)}
 tip.textContent=date+' · '+value;
 tip.style.left=Math.max(0,Math.min(x-tip.offsetWidth/2,plot.clientWidth-tip.offsetWidth))+'px';
 tip.style.top=(y<tip.offsetHeight+6?y+12:y-tip.offsetHeight-8)+'px';
}
function barsUI(plot){
 if(plot.dataset.ready)return;plot.dataset.ready='1';
 const bars=Array.from(plot.querySelectorAll('i'));if(!bars.length)return;
 plot.tabIndex=0;plot.setAttribute('role','slider');plot.setAttribute('aria-label',plot.dataset.kind+' по дням');
 plot.setAttribute('aria-valuemin',1);plot.setAttribute('aria-valuemax',bars.length);
 let pos=0;
 function choose(i,show=true){
  pos=Math.max(0,Math.min(i,bars.length-1));const bar=bars[pos];
  const label=(pos+1)+'.'+plot.dataset.month.slice(-2),value=money(+bar.dataset.value);
  plot.setAttribute('aria-valuenow',pos+1);plot.setAttribute('aria-valuetext',label+' '+value);
  if(!show||document.body.classList.contains('privacy'))return;
  plot.querySelector('.lit')?.classList.remove('lit');bar.classList.add('lit');
  chartTip(plot,bar.offsetLeft+bar.offsetWidth/2,bar.offsetTop,label,value);
 }
 choose(0,false);
 const pointer=e=>{const r=plot.getBoundingClientRect();choose(Math.floor((e.clientX-r.left)*bars.length/r.width))};
 plot.onpointerdown=e=>{if(e.isPrimary){pointer(e);plot.setPointerCapture(e.pointerId)}};
 plot.onpointermove=e=>{if(e.pointerType==='mouse'||plot.hasPointerCapture(e.pointerId))pointer(e)};
 plot.onpointerleave=e=>{if(e.pointerType==='mouse')hideTip(plot)};
 plot.onblur=plot.onpointercancel=()=>hideTip(plot);
 plot.onfocus=()=>{if(plot.matches(':focus-visible'))choose(pos)};
 plot.onkeydown=e=>{
  const i={ArrowLeft:pos-1,ArrowRight:pos+1,Home:0,End:bars.length-1}[e.key];
  if(i!==undefined){e.preventDefault();choose(i)}else if(e.key==='Escape')hideTip(plot);
 };
}
document.addEventListener('pointerdown',e=>document.querySelectorAll('.chartTip').forEach(t=>{if(!t.parentElement.contains(e.target))hideTip(t.parentElement)}),true);
function refreshBars(){
 document.querySelectorAll('.bars[data-month]').forEach(barsUI);
}
const draw13=render;
let lastAmounts=[];
render=function(){
 const selectors=['.asset-total b','.summaryPair strong','.summaryPair div:last-child strong','.hero .plot strong'];
 const before=lastAmounts;
 draw13();
 if(tab==='Операции'){entryHint($('op'));historyUndo()}
 if(tab==='Аналитика')$('charts').parentElement.addEventListener('click',refreshBars);
 refreshBars();
 if(tab==='Главная')lastAmounts=selectors.map(s=>document.querySelector(s)?.textContent);
 if(tab==='Главная'&&!motionOff.matches&&!document.body.classList.contains('privacy')){
  selectors.forEach((s,i)=>{
   const el=document.querySelector(s);
   if(el?.animate&&before[i]&&before[i]!==el.textContent)el.animate([{opacity:.35,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:195,easing:'cubic-bezier(.2,.8,.2,1)'});
  });
 }
};
render();
