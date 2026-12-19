'use strict';
(()=>{
 const icons={"ArrowLeftRight":"<path d=\"M8 3 4 7l4 4\"/><path d=\"M4 7h16\"/><path d=\"m16 21 4-4-4-4\"/><path d=\"M20 17H4\"/>","CalendarDays":"<path d=\"M8 2v4\"/><path d=\"M16 2v4\"/><rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M3 10h18\"/><path d=\"M8 14h.01\"/><path d=\"M12 14h.01\"/><path d=\"M16 14h.01\"/><path d=\"M8 18h.01\"/><path d=\"M12 18h.01\"/><path d=\"M16 18h.01\"/>","ChartPie":"<path d=\"M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z\"/><path d=\"M21.21 15.89A10 10 0 1 1 8 2.83\"/>","Target":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>","ChartSpline":"<path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/><path d=\"M7 16c.5-2 1.5-7 4-7 2 0 2 3 4 3 2.5 0 4.5-5 5-7\"/>","Landmark":"<path d=\"M10 18v-7\"/><path d=\"M11.12 2.198a2 2 0 0 1 1.76.006l7.866 3.847c.476.233.31.949-.22.949H3.474c-.53 0-.695-.716-.22-.949z\"/><path d=\"M14 18v-7\"/><path d=\"M18 18v-7\"/><path d=\"M3 22h18\"/><path d=\"M6 18v-7\"/>","Vault":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><circle cx=\"7.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/><path d=\"m7.9 7.9 2.7 2.7\"/><circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/><path d=\"m13.4 10.6 2.7-2.7\"/><circle cx=\"7.5\" cy=\"16.5\" r=\".5\" fill=\"currentColor\"/><path d=\"m7.9 16.1 2.7-2.7\"/><circle cx=\"16.5\" cy=\"16.5\" r=\".5\" fill=\"currentColor\"/><path d=\"m13.4 13.4 2.7 2.7\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>","BriefcaseBusiness":"<path d=\"M12 12h.01\"/><path d=\"M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2\"/><path d=\"M22 13a18.15 18.15 0 0 1-20 0\"/><rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\"/>","HandCoins":"<path d=\"M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17\"/><path d=\"m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9\"/><path d=\"m2 16 6 6\"/><circle cx=\"16\" cy=\"9\" r=\"2.9\"/><circle cx=\"6\" cy=\"5\" r=\"3\"/>","Building2":"<path d=\"M10 12h4\"/><path d=\"M10 8h4\"/><path d=\"M14 21v-3a2 2 0 0 0-4 0v3\"/><path d=\"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2\"/><path d=\"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16\"/>","Files":"<path d=\"M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8\"/><path d=\"M16.706 2.706A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.706-1.706z\"/><path d=\"M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1\"/>","RefreshCw":"<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>","LockKeyhole":"<circle cx=\"12\" cy=\"16\" r=\"1\"/><rect x=\"3\" y=\"10\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M7 10V7a5 5 0 0 1 10 0v3\"/>","Palette":"<path d=\"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z\"/><circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>","Database":"<ellipse cx=\"12\" cy=\"5\" rx=\"9\" ry=\"3\"/><path d=\"M3 5V19A9 3 0 0 0 21 19V5\"/><path d=\"M3 12A9 3 0 0 0 21 12\"/>","Settings":"<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","CreditCard":"<rect width=\"20\" height=\"14\" x=\"2\" y=\"5\" rx=\"2\"/><line x1=\"2\" x2=\"22\" y1=\"10\" y2=\"10\"/>","Bell":"<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/>","X":"<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>","ChevronRight":"<path d=\"m9 18 6-6-6-6\"/>","ChevronLeft":"<path d=\"m15 18-6-6 6-6\"/>"};
 const icon=k=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>';
 const glyph={'Календарь':'CalendarDays','Операции':'ArrowLeftRight','Бюджет':'ChartPie','Цели':'Target','Прогноз':'ChartSpline','Ипотека':'Landmark','Вклады':'Vault','Зарплата':'BriefcaseBusiness','Пенсия':'HandCoins','Кабинет ИП':'Building2','Налоги':'Files','Синхронизация':'RefreshCw','Данные':'Database','Счета':'CreditCard'};
 const labels={'Ипотека':'Кредиты и ипотека','Налоги':'Договоры и налоги'};
 const groups=[['Планирование',['Операции','Календарь','Бюджет','Цели','Прогноз']],['Деньги',['Ипотека','Вклады','Зарплата','Пенсия']],['Бизнес',['Кабинет ИП','Налоги']],['Приложение',['Синхронизация','Данные']]];
 const options=groups.slice(0,3).flatMap(x=>x[1]),defaults=['Календарь','Операции','Кабинет ИП','Зарплата'],key='mf-favorites-22';
 function read(){
  const raw=readCloud(key,null);
  const a=Array.isArray(raw)?[...new Set(raw.filter(k=>options.includes(k)))].slice(0,4):[];
  return a.length?a:defaults.slice();
 }
 const btn=(act,body,cls='',attrs='')=>'<button type="button" class="'+cls+'" '+act+' '+attrs+'>'+body+'</button>';
 const action=(a,body,cls,attrs)=>btn('data-m22="'+a+'"',body,cls,attrs);
 const line=(name,k,act,value='')=>btn(act,icon(k)+'<span>'+name+(value?'<small>'+esc(value)+'</small>':'')+icon('ChevronRight')+'</span>','row22');
 const entry=k=>line(labels[k]||k,glyph[k],'data-tab="'+k+'"');
 const old=render,head=document.querySelector('header');
 function mount(){
  const view=$('view'),prefs=$('prefs'),pin=$('pinOptions'),push=$('push21');
  head.querySelector('h1').textContent='Ещё';
  const gear=document.createElement('button');gear.id='gear22';gear.setAttribute('aria-label','Настройки');gear.innerHTML=icon('Settings');head.append(gear);
  const area=document.createElement('div');area.id='more22';
  area.innerHTML='<div class="top22"><h2>Избранное</h2>'+action('edit','Изменить','text22')+'</div><div class="grid22"></div><div class="sections22"></div>';
  const dlg=document.createElement('dialog');dlg.className='entrySheet sheet22';dlg.setAttribute('aria-labelledby','title22');
  dlg.innerHTML='<div class="handle22"><div class="top22">'+action('back',icon('ChevronLeft'),'round22','aria-label="Назад"')+'<h2 id="title22"></h2>'+action('close',icon('X'),'round22','aria-label="Закрыть"')+'</div></div><div class="body22"><div id="list22"></div><div id="edit22"></div></div><div class="foot22">'+action('save','Готово','ok22')+'</div>';
  const body=dlg.querySelector('.body22'),handle=dlg.querySelector('.handle22'),foot=dlg.querySelector('.foot22'),back=dlg.querySelector('[data-m22=back]');
  body.append(pin,prefs,push);view.replaceChildren(area,dlg);
  const pages={settings:$('list22'),edit:$('edit22'),pin,theme:prefs,push};
  let draft=[],page='',origin,closing=false;
  function paint(){
   const fav=read();
   area.querySelector('.grid22').innerHTML=fav.map(k=>btn('data-tab="'+k+'"',icon(glyph[k])+'<span>'+(labels[k]||k)+'</span>','tile22')).join('');
   area.querySelector('.sections22').innerHTML=groups.map(([label,keys])=>{
    const rows=keys.filter(k=>!fav.includes(k)).map(entry).join('');
    return rows?'<div class="group22"><h3>'+label+'</h3>'+rows+'</div>':'';
   }).join('');
  }
  function mark(){
   for(const b of pages.edit.querySelectorAll('[data-pick]')){
    const checked=draft.includes(b.dataset.pick);
    b.setAttribute('aria-pressed',String(checked));
    b.disabled=!checked&&draft.length>=4;
    b.querySelector('span').innerHTML=checked?String(draft.indexOf(b.dataset.pick)+1):'';
   }
   const done=foot.querySelector('button');done.textContent='Готово · '+draft.length+' из 4';done.disabled=!draft.length;
  }
  function show(next){
   page=next;const first=!dlg.open;
   if(first)origin=document.activeElement;
   for(const [k,node] of Object.entries(pages))node.hidden=k!==page;
   foot.hidden=page!=='edit';back.hidden=['settings','edit'].includes(page);
   $('title22').textContent=({settings:'Настройки',edit:'Избранное',pin:'Вход по PIN-коду',theme:'Оформление',push:'Push-уведомления'})[page];
   if(page==='settings'){
    const theme=$('themeChoice');
    pages.settings.innerHTML=line('Вход по PIN-коду','LockKeyhole','data-m22="pin"',localStorage.getItem('mf-pin-v1')?'Вкл.':'Выкл.')+
     line('Уведомления','Bell','data-m22="push"')+line('Оформление','Palette','data-m22="theme"',theme.selectedOptions[0]?.textContent)+entry('Синхронизация')+
     line('Резервные копии','Database','data-tab="Данные" data-backup22')+'<small>Мои финансы · 3.0.0</small>'+action('check','Проверить обновления','text22')+'<div role="status" id="update300"></div>';
   }
   if(page==='edit'){
    draft=read();
    pages.edit.innerHTML='<p>Выберите до четырёх разделов в нужном порядке. Чтобы заменить раздел, снимите с него отметку.</p>'+options.map(k=>btn('data-pick="'+k+'"',icon(glyph[k])+(labels[k]||k)+'<span></span>','pick22')).join('')+action('reset','Вернуть исходный набор','text22');
    mark();
   }
   body.scrollTop=0;
   if(first){
    dlg.showModal();
    if(!motionOff.matches&&dlg.animate)dlg.animate([{transform:'translateY(100%)'},{transform:'none'}],{duration:245,easing:'cubic-bezier(.2,.8,.2,1)'});
   }
   handle.querySelector(back.hidden?'[data-m22=close]':'[data-m22=back]').focus({preventScroll:true});
  }
  function dismiss(){
   if(closing)return;
   if(motionOff.matches||!dlg.animate){dlg.close();return}
   closing=true;
   const anim=dlg.animate([{transform:dlg.style.transform||'none'},{transform:'translateY(102%)'}],{duration:160,easing:'ease-in'});
   anim.finished.then(()=>{if(dlg.open)dlg.close()},()=>{});
  }
  dlg.oncancel=e=>{e.preventDefault();if(!back.hidden)show('settings');else dismiss()};
  dlg.onclose=()=>{closing=false;dlg.style.transform='';if(!financeLock.locked()&&origin?.isConnected)origin.focus({preventScroll:true})};
  gear.onclick=()=>show('settings');
  area.querySelector('[data-m22=edit]').onclick=()=>show('edit');
  dlg.onclick=e=>{
   if(e.target===dlg){if(e.clientY<dlg.getBoundingClientRect().top||e.clientX<dlg.getBoundingClientRect().left||e.clientX>dlg.getBoundingClientRect().right)dismiss();return}
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.tab){
    dlg.close();
    if(b.hasAttribute('data-backup22'))requestAnimationFrame(()=>document.querySelector('.vault20')?.scrollIntoView());
    return;
   }
   const k=b.dataset.pick,a=b.dataset.m22;
   if(k){draft=draft.includes(k)?draft.filter(x=>x!==k):draft.concat(k).slice(0,4);mark();return}
   if(a==='check'){
    const msg=$('update300');
    b.disabled=true;msg.textContent='Проверяю…';
    (async()=>{
     try{
      if(!navigator.onLine){msg.textContent='Нет сети. Попробуйте позже.';return}
      const reg=await navigator.serviceWorker?.getRegistration();
      if(!reg){msg.textContent='Обновите страницу через браузер.';return}
      await reg.update();
      const worker=reg.installing;
      if(worker&&worker.state==='installing')await new Promise(resolve=>{
       const end=()=>{clearTimeout(timer);worker.removeEventListener('statechange',end);resolve()};
       const timer=setTimeout(end,16000);worker.addEventListener('statechange',end);
      });
      msg.textContent=reg.waiting?'Обновление готово. Закройте приложение и все вкладки сайта, затем откройте снова.':worker?.state==='redundant'?'Обновление загрузилось не полностью. Повторите позже.':reg.installing?'Идёт загрузка. Проверьте ещё раз позже.':'Новых обновлений не найдено.';
     }catch{msg.textContent='Проверка не удалась. Проверьте сеть и повторите позже.'}
     finally{b.disabled=false}
    })();
    return;
   }
   if(a==='reset'){draft=defaults.slice();mark()}
   if(a==='close')dismiss();
   if(a==='back')show('settings');
   if(['theme','push','pin'].includes(a))show(a);
   if(a==='save'&&draft.length){
    try{localStorage.setItem(key,JSON.stringify(draft))}catch{alert('Не удалось сохранить избранное на устройстве');return}
    paint();dismiss();
   }
  };
  let start;
  handle.onpointerdown=e=>{if(e.target.closest('button')||closing)return;start=e.clientY;handle.setPointerCapture(e.pointerId)};
  handle.onpointermove=e=>{if(start!=null)dlg.style.transform='translateY('+Math.max(0,e.clientY-start)+'px)'};
  handle.onpointerup=handle.onpointercancel=e=>{
   if(start==null)return;
   if(e.type==='pointerup'&&e.clientY-start>70)dismiss();else dlg.style.transform='';
   start=null;
  };
  paint();
 }
 render=function(){
  $('gear22')?.remove();head.classList.toggle('moreHead22',tab==='Ещё');
  old();
  if(tab==='Ещё')mount();
 };
 window.addEventListener('storage',e=>{if(e.key===key&&tab==='Ещё'&&!document.querySelector('dialog[open]'))render()});
 render();
})();

/* ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
 */