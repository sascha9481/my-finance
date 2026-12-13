const C='finance-v300-beta4';self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(['./','./index.html','./store.js','./sync.js','./planning.js','./forecast.js','./journal.js','./app.js','./design.js','./deposits.js','./balances.js','./calendar.js','./ledger.js','./design.css','./graphite.css','./graphite.js','./ip.js','./extra.js','./pension.js','./cloud.js','./xlsx.js','./manifest.json','./wallet.svg','./rules.js','./schedule.js']))));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>/^finance-v[0-9]+$/.test(k)&&Number(k.slice(9))<Number(C.slice(9))).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{if(!new URL(e.request.url).pathname.includes('/api/')&&e.request.method==='GET'&&new URL(e.request.url).origin===location.origin)e.respondWith(caches.open(C).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))});

self.addEventListener('message',e=>{
 if(e.data==='safe-update')e.waitUntil(self.clients.matchAll({includeUncontrolled:true,type:'window'}).then(list=>{
  if(list.filter(x=>x.url.startsWith(self.registration.scope)).length<=1)return self.skipWaiting();
 }));
});
                                                                    	