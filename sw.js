'use strict';

const scope=new URL(self.registration.scope);
const cacheTag='finance-app:'+scope.pathname+':';
const C=cacheTag+'3.0.0';
const files=['./','index.html','pin.js','store.js','sync.js','planning.js','forecast.js','journal.js','app.js','design.js','deposits.js','balances.js','calendar.js','ledger.js','design.css','graphite.css','graphite.js','ip.js','extra.js','pension.js','cloud.js','xlsx.js','manifest.json','wallet.svg','rules.js','schedule.js','studio.js','ui.js','growth.js','premium.js','premium.css','bank20.js','vault20.js','push21.js','more22.js','more22.css'];
const assets=new Set(files.map(path=>new URL(path,scope).href));

self.addEventListener('install',event=>{
 // Do not seed a new worker's cache from a still-fresh HTTP copy of the previous release.
 event.waitUntil((async()=>{
  const cache=await caches.open(C);
  await cache.addAll([...assets].map(url=>new Request(url,{cache:'reload'})));
  for(const path of files){
   const response=await cache.match(new URL(path,scope).href);
   if(!response||!response.ok)throw Error('Missing '+path);
   const mime=response.headers.get('content-type')||'';
   if(path.endsWith('.js')&&!/(java|ecma)script/i.test(mime))throw Error('Bad script '+path);
   if(path.endsWith('.css')&&!/text\/css/i.test(mime))throw Error('Bad style '+path);
   const text=await response.text();
   if(!text.trim())throw Error('Empty '+path);
   if((path==='./'||path==='index.html')&&!text.includes('name="application-version" content="3.0.0"'))throw Error('Wrong page version');
   if(['more22.js','graphite.js'].includes(path)&&!text.includes('Мои финансы · 3.0.0<'))throw Error('Wrong script version');
  }
 })());
});
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 let key=u.href;
 if(req.mode==='navigate'&&(u.pathname===scope.pathname||u.pathname===new URL('index.html',scope).pathname)){
  key=scope.href;
 }
 if(!assets.has(key))return;
 event.respondWith(caches.open(C).then(cache=>cache.match(key)).then(hit=>hit||fetch(req)));
});
self.addEventListener('message',event=>{
 if(event.data==='safe-update')event.waitUntil(
  self.clients.matchAll({includeUncontrolled:true,type:'window'}).then(list=>{
   if(list.filter(client=>client.url.startsWith(scope.href)).length<=1)return self.skipWaiting();
  })
 );
});

self.addEventListener('push',event=>{
 let p={};try{p=event.data.json()||{}}catch{}
 const type=p.kind==='expense'?'expense':p.kind==='income'?'income':'test';
 const when=({0:'Сегодня',1:'Завтра',3:'Через 3 дня',7:'Через неделю'})[p.lead]||'Сегодня';
 const body=type==='income'?'Сегодня ожидается доход. Проверьте календарь.':type==='expense'?when+' запланирован платёж. Откройте календарь.':'Push-уведомления работают.';
 event.waitUntil(self.registration.showNotification('Мои финансы',{body,tag:'mf21-'+type+'-'+p.day,data:{lead:type==='expense'?Number(p.lead)||0:0}}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const lead=event.notification.data?.lead||0;
 event.waitUntil((async()=>{
  for(const win of await self.clients.matchAll({type:'window'})){
   if(win.url.startsWith(scope.href)){win.postMessage({type:'mf21open',lead});return win.focus()}
  }
  return self.clients.openWindow(scope.href+'#reminders21-'+lead);
 })());
});
