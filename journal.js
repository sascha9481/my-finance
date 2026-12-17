'use strict';
const logName='finance-exchange-log';
function recordSync(message,d={}){
 try{
  const log=readCloud(logName,[]);
  const entry={time:Date.now(),rev:d.revision,kind:d.error?'Ошибка обмена':d.sending?'Отправлены изменения':d.received?'Получены изменения':'Сверка без изменений'};
  if(!d.error&&!d.sending&&!d.received&&log[0]?.kind===entry.kind)log.shift();
  localStorage.setItem(logName,JSON.stringify([entry,...log].slice(0,100)));
 }catch{}
}
function syncPanel(){
 const panel=$('syncDetails');if(!panel)return;
 panel.replaceChildren();
 const h=document.createElement('h2');h.textContent='Состояние обмена';panel.append(h);
 const msg=document.createElement('p');msg.textContent=current?.paused?'Восстановление · автоматический обмен остановлен':!session?'Вход не выполнен':!current?.base?'Ожидается первая сверка':same(current.base,familyData())?'Нет локальных изменений':'Есть изменения к отправке';panel.append(msg);
 if(issue&&session){
  const c=issue;
  const title=document.createElement('h3');title.textContent='Конфликт · '+c.k+' · '+c.i;panel.append(title);
  const versions=document.createElement('div');versions.className='versions';
  for(const [key,label,value] of [['local','Это устройство',c.l],['remote','Облако',c.r]]){
   const col=document.createElement('article'),pre=document.createElement('pre'),b=document.createElement('button');
   pre.textContent=value?JSON.stringify(value,null,2):'Удалено';
   b.textContent='Выбрать · '+label;
   b.onclick=()=>{if(confirm('Применить вариант «'+label+'» и продолжить сверку?'))sync(true,c.mode,{...c,choices:{...c.choices,[c.tag]:key}})};
   col.append(pre,b);versions.append(col);
  }
  panel.append(versions);
  const defer=document.createElement('button');defer.textContent='Отложить решение';defer.onclick=()=>{issue=null;blocked=true;showCloud('Обмен приостановлен. Нажмите «Синхронизировать» для сверки');syncPanel()};panel.append(defer);
 }
 const title=document.createElement('h2');title.textContent='Журнал устройства';panel.append(title);
 const log=readCloud(logName,[]);
 const b=document.createElement('button');b.textContent='Скачать журнал JSON';b.onclick=()=>download('sync-log.json',JSON.stringify(log),'application/json');panel.append(b);
 for(const x of log){
  const p=document.createElement('p');p.textContent=new Date(x.time).toLocaleString('ru-RU')+' · '+x.kind+(x.rev!=null?' · версия '+x.rev:'');panel.append(p);
 }
}
const renderPrevious=render;
render=function(){
 renderPrevious();
 if(tab==='Синхронизация'){
  $('view').insertAdjacentHTML('beforeend','<section id="syncDetails"></section>');syncPanel();
 }
 if(tab==='Операции')transferUI();
 if(tab==='Счета')cardUI();
 if(tab==='Календарь')planFields();
 if(tab==='Главная'){
  reminders();
  $('view').insertAdjacentHTML('afterbegin','<div class="quick"><button data-tab="Счета">Счета</button><button data-tab="Календарь">Календарь</button><button data-tab="Прогноз">Остатки по дням</button></div>');
 }
 if(tab==='Прогноз')forecastUI();
};
render();                                                                                 		 