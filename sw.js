'use strict';

const scope=new URL(self.registration.scope);
const cacheTag='finance-app:'+scope.pathname+':';
const C=cacheTag+'3.0.0-beta.19';
const files=['./','index.html','pin.js','store.js','sync.js','planning.js','forecast.js','journal.js','app.js','design.js','deposits.js','balances.js','calendar.js','ledger.js','design.css','graphite.css','graphite.js','ip.js','extra.js','pension.js','cloud.js','xlsx.js','manifest.json','wallet.svg','rules.js','schedule.js','studio.js','ui.js','growth.js','premium.js','premium.css'];
const assets=new Set(files.map(path=>new URL(path,scope).href));

self.addEventListener('install',event=>{
 // Do not seed a new worker's cache from a still-fresh HTTP copy of the previous release.
 event.waitUntil(caches.open(C).then(cache=>cache.addAll(
  [...assets].map(url=>new Request(url,{cache:'reload'}))
 )));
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
