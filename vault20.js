'use strict';
(()=>{
const utf=new TextEncoder(),limit=8*1024*1024;
function encode(a){
 let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)
}
function decode(s){return Uint8Array.from(atob(s),x=>x.charCodeAt(0))}
async function derive(secret,salt){
 const base=await crypto.subtle.importKey('raw',utf.encode(secret),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function seal(data,secret){
 requireOK(secret.trim().length>=12,'Нужно минимум 12 символов');
 const bytes=utf.encode(JSON.stringify({version:1,data:validate(data),created:new Date().toISOString()}));
 requireOK(bytes.length<=limit,'Копия больше 8 МБ');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const key=await derive(secret,salt);
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes);
 return JSON.stringify({format:'MF20',salt:encode(salt),iv:encode(iv),cipher:encode(new Uint8Array(cipher))});
}
async function unseal(raw,secret){
 try{
  if(typeof raw!=='string'||raw.length>12*1024*1024)throw Error();
  const x=JSON.parse(raw),salt=decode(x.salt),iv=decode(x.iv);
  if(x.format!=='MF20'||salt.length!==16||iv.length!==12)throw Error();
  const key=await derive(secret,salt);
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,decode(x.cipher));
  const result=JSON.parse(new TextDecoder().decode(bytes));
  if(result.version!==1||!Number.isFinite(Date.parse(result.created)))throw Error();
  validate(result.data);return result;
 }catch{throw Error('Неверная фраза или повреждённая копия. База не изменена.')}
}
const path='/rest/v1/finance_backups_v20';
function mount(v){
 const el=document.createElement('section');el.className='vault20';
 el.innerHTML='<h2>Защищённые копии</h2><p>Все бюджеты, включая ИП и документы. Сеанс, ключи подключения и PIN в копию не входят.</p><form autocomplete="off"><label>Отдельная парольная фраза<input type="password" maxlength="256" placeholder="Минимум 12 символов" autocomplete="new-password"></label><label>Повтор для создания<input type="password" maxlength="256" autocomplete="new-password"></label><small>Без фразы восстановить копию нельзя. Сохраните её отдельно.</small><button type="button">Скачать зашифрованную копию</button><details><summary>Личное облако Supabase</summary><p>Требуются вход и таблица из backups.sql. Отправка только вручную. Семейный обмен работает отдельно.</p><button type="button">Сохранить в облаке</button><button type="button" class="reset">Последние 10 копий</button><div class="versions20"></div></details><details><summary>Восстановить из файла</summary><label>Файл .mf20<input type="file" accept=".mf20"></label><button type="button" class="reset">Проверить и восстановить</button></details><p role="status"></p></form><small>Обычные JSON-копии ниже и локальная база остаются без шифрования.</small>';
 const bank=v.querySelector('.bank20');if(bank)bank.after(el);else v.prepend(el);
 const form=el.querySelector('form'),[pw,again,file]=form.querySelectorAll('input'),[local,cloud,list,restore]=form.querySelectorAll('button'),msg=el.querySelector('[role=status]'),versions=el.querySelector('.versions20');
 form.onsubmit=e=>{e.preventDefault();e.stopPropagation()};
 let running=false,generation=0;
 const watch=new MutationObserver(()=>{if(financeLock.locked()){generation++;form.reset();versions.replaceChildren()}if(!el.isConnected)watch.disconnect()});
 watch.observe(document.documentElement,{attributes:true,attributeFilter:['data-pin-lock']});watch.observe(v,{childList:true});
 function bind(b,fn){
  b.onclick=async()=>{
   if(running)return;
   const epoch=generation,rev=current.rev,uid=session?.user?.id,origin=cfg.url;
   function check(){requireOK(!financeLock.locked()&&epoch===generation&&el.isConnected&&rev===current.rev&&!saving,'Данные изменились. Повторите действие.')}
   const request=(suffix,method,body)=>serial(()=>{
    check();requireOK(uid&&uid===session?.user?.id&&cfg.url===origin,'Войдите в Supabase через раздел «Синхронизация»');
    return api(path+suffix,method,body);
   });
   running=true;b.disabled=true;msg.textContent='Проверяю…';
   try{
    check();requireOK(crypto.subtle,'Откройте приложение по HTTPS');
    msg.textContent=await fn(check,request,uid)||'Готово';
   }catch(e){msg.textContent=/^HTTP/.test(e.message)?'Облако недоступно. Проверьте вход и настройку backups.sql. '+e.message:e.message}
   finally{running=false;b.disabled=false;if(b!==list)pw.value=again.value=''}
  };
 }
 async function create(){
  requireOK(pw.value===again.value,'Фразы не совпадают');
  return seal(current.data,pw.value);
 }
 async function recover(raw,check){
  requireOK(pw.value,'Введите парольную фразу в первое поле');
  const copy=await unseal(raw,pw.value);check();
  const label=new Date(copy.created).toLocaleString('ru-RU');
  return await restoreData(copy.data,'Копия от '+label+' · счетов '+(copy.data.accounts||[]).length+'. Будут заменены все бюджеты. ')?'Копия восстановлена':'Восстановление отменено';
 }
 bind(local,async check=>{
  const raw=await create();check();download('MyFinance-'+today()+'.mf20',raw,'application/octet-stream');return 'Файл подготовлен';
 });
 bind(cloud,async(check,request,uid)=>{
  requireOK(uid,'Сначала войдите в Supabase');
  const payload=await create();check();
  if(!confirm('Сохранить зашифрованную копию всех бюджетов в '+new URL(cfg.url).hostname+'?'))return 'Отменено';
  await request('','POST',{owner:uid,payload});return 'Копия сохранена в облаке';
 });
 bind(list,async(check,request,uid)=>{
  versions.replaceChildren();
  const rows=await request('?select=id,created_at&owner=eq.'+encodeURIComponent(uid)+'&order=created_at.desc&limit=10');check();
  for(const x of rows){
   const b=document.createElement('button');b.type='button';b.className='reset';b.textContent='Восстановить · '+new Date(x.created_at).toLocaleString('ru-RU');versions.append(b);
   bind(b,async(guard,get,user)=>{
    requireOK(uid===user&&pw.value,'Проверьте вход и введите фразу в первое поле');
    const [row]=await get('?select=payload&owner=eq.'+encodeURIComponent(uid)+'&id=eq.'+encodeURIComponent(x.id)+'&limit=1');
    return recover(row?.payload,guard);
   });
  }
  return rows.length?'Введите фразу и выберите копию':'Копий пока нет';
 });
 bind(restore,async check=>{
  const f=file.files[0];requireOK(f&&f.size<=12*1024*1024,'Выберите файл .mf20 до 12 МБ');return recover(await f.text(),check);
 });
}
const prev=render;render=function(){prev();if(tab==='Данные')mount($('view'))};
render();
})();
