
'use strict';
function planWorkday(date,rule){
 if(!date||!['prev','next'].includes(rule))return date;
 const off=['2026-01-09','2026-03-09','2026-05-11','2026-12-31','2027-02-22','2027-05-03','2027-05-10','2027-06-14','2027-11-05','2027-12-31'];
 let d=new Date(date+'T12:00:00Z');
 for(let i=0;i<20;i++){
  const iso=d.toISOString().slice(0,10),md=iso.slice(5);
  if(iso==='2027-02-20'||(d.getUTCDay()%6!==0&&!off.includes(iso)&&!(md<='01-08'||['02-23','03-08','05-01','05-09','06-12','11-04'].includes(md))))return iso;
  d.setUTCDate(d.getUTCDate()+(rule==='prev'?-1:1));
 }
 throw Error('Проверьте дату платежа');
}
function plusMonth(m,n){
 return new Date(Date.UTC(+m.slice(0,4),+m.slice(5)-1+n,1)).toISOString().slice(0,7);
}
function instance(p,m){
 if(m<p.date.slice(0,7)||(p.repeat==='once'&&m!==p.date.slice(0,7)))return;
 const day=Math.min(+p.date.slice(8),new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).getUTCDate());
 const nominal=m+'-'+String(day).padStart(2,'0');
 if(p.end&&nominal>p.end)return;
 const x=p.changes?.[m];
 if(x?.skip)return;
 return {...p,key:p.id+':'+m,nominal,date:x?.date||planWorkday(nominal,p.shift),amount:x?.amount??p.amount,monthKey:m};
}
function dueMonth(p,m){
 const months=new Set([plusMonth(m,-1),m,plusMonth(m,1),...Object.keys(p.changes||{}).filter(k=>p.changes[k]?.date?.slice(0,7)===m)]);
 return [...months].map(k=>instance(p,k)).filter(x=>x&&x.date.slice(0,7)===m);
}
function listDue(plans,day,paid){
 let rows=[];
 for(const p of plans){
  if(p.post!=='auto'||!p.autoStart)continue;
  const start=p.autoStart>p.date?p.autoStart:p.date;
  for(let m=plusMonth(start.slice(0,7),-1);m<=plusMonth(day.slice(0,7),1);m=plusMonth(m,1)){
   const r=instance(p,m);
   if(r&&r.date>=p.autoStart&&r.date<=day&&!paid(r))rows.push(r);
  }
  for(const [m,x] of Object.entries(p.changes||{})){
   if(!x.date||x.date<p.autoStart||x.date>day)continue;
   const r=instance(p,m);
   if(r&&!paid(r)&&!rows.some(q=>q.key===r.key))rows.push(r);
  }
 }
 return rows.sort((a,b)=>a.date.localeCompare(b.date)||Number(b.type==='Доход')-Number(a.type==='Доход'));
}
function postBatch(rows,ops){
 const added=[],failed=[];
 for(const r of rows){
  if(ops.some(o=>o.planKey===r.key||o.id===eventId(r.key)))continue;
  const o={id:eventId(r.key),planKey:r.key,date:r.date,type:r.type||'Доход',cat:r.name,amount:r.amount,account:r.account||'',budget:r.budget,note:r.note||'Автоматически по календарю'};
  try{
   if(ops.some(q=>q.date===o.date&&q.type===o.type&&q.budget===o.budget&&q.amount===o.amount&&(q.account||'')===o.account&&!q.planKey))throw Error('Есть похожая операция, проверьте вручную');
   ledgerValidate(o,[...ops,o]);ops.push(o);added.push(r);
  }catch(e){failed.push([r,e.message])}
 }
 return {added,failed};
}
            			 