/* Fechas civiles. El mediodía local evita cambiar de fecha al cruzar zonas horarias. */
'use strict';
const kinds={
 calendario:['Cumpleaños','Aniversario','Recuerdo','Plan','Pendiente','Otra fecha'],
 gustos:['Le gusta','Evitar','Regalos','Planes','Estilo','Otro'],
 comida:['Sí come','Evita','A veces','Antojos','Por confirmar'],
 bienestar:['Molestias','Cuidados','Seguimiento','Diagnóstico confirmado','Por confirmar'],
 notas:['Ideas','Recuerdos','Acuerdos','Proyectos','Por confirmar','General']
};
const pad=x=>String(x).padStart(2,'0');
const iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const day=s=>new Date(s+'T12:00:00');
const validDate=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&s.slice(0,4)>='1000'&&iso(day(s))===s;
const addDays=(s,n)=>{const d=day(s);d.setDate(d.getDate()+n);return iso(d)};
const shift=(month,n)=>{const d=day(month+'-01');d.setMonth(d.getMonth()+n);return iso(d).slice(0,7)};
const distance=(s,end)=>Math.round((day(end)-day(s))/86400000);
const today=()=>iso(new Date());
const capitalize=t=>t? t[0].toUpperCase()+t.slice(1):'';
const format=(s,opts={day:'numeric',month:'long',year:'numeric'})=>day(s).toLocaleDateString('es-MX',opts);
const titleMonth=s=>capitalize(format(s+'-01',{month:'long',year:'numeric'}).replace(' de ',' '));
const normal=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function duration(from,to){
 if(!validDate(from)||from>to)return '';
 if(from===to)return 'Hoy empieza su historia';
 let y=day(to).getFullYear()-day(from).getFullYear();
 const based=n=>{const t=(day(from).getFullYear()+n)+from.slice(4);return validDate(t)?t:t.slice(0,4)+'-02-28'};
 if(based(y)>to)y--;
 const n=distance(based(y),to);
 return [y?y+' año'+(y===1?'':'s'):'',n?n+' día'+(n===1?'':'s'):''].filter(Boolean).join(' y ')+' juntos';
}
function occurs(r,s){
 if(r.kind!=='calendario'||!validDate(s)||s<r.date)return false;
 return r.repeat==='anual'?s.slice(5)===r.date.slice(5):r.repeat==='mensual'?s.slice(8)===r.date.slice(8):r.date===s;
}
function next(r,from){
 if(r.kind!=='calendario')return '';
 if(r.date>=from)return r.date;
 if(r.repeat==='anual'){
  for(let y=Number(from.slice(0,4));y<=Number(from.slice(0,4))+8;y++){
   const res=String(y)+r.date.slice(4);if(res>=from&&occurs(r,res))return res;
  }
 }
 if(r.repeat==='mensual'){
  for(let m=0;m<4;m++){
   const res=shift(from.slice(0,7),m)+r.date.slice(7);
   if(res>=from&&occurs(r,res))return res;
  }
 }
 return '';
}
function agenda(items,from){
 return items.filter(r=>r.kind==='calendario').map(r=>({r,when:next(r,from)})).filter(a=>a.when).sort((a,b)=>a.when.localeCompare(b.when));
}
const clean=(x,n)=>typeof x==='string'?x.trim().slice(0,n):'';
const TAGS=['','flowers','cake','drink','cinema'];
function sanitize(x){
 if(!x||x.format!=='pequena.1'||!Array.isArray(x.items)||x.items.length>3000)throw Error('Elige una copia de Pequeña. El chat y los documentos PDF no son copias de la app.');
 const ids=new Set();
 const items=x.items.map(r=>{
  if(!r||!Object.hasOwn(kinds,r.kind)||!kinds[r.kind].includes(r.group)||!clean(r.title,100)||typeof r.id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(r.id)||ids.has(r.id))throw Error('Hay una ficha incompatible o repetida. La libreta actual sigue intacta.');
  ids.add(r.id);
  const ev=r.kind==='calendario';
  if(ev&&(!validDate(r.date)||!['anual','unica','mensual'].includes(r.repeat)))throw Error('Revisa las fechas del archivo.');
  return {id:r.id,kind:r.kind,group:r.group,title:clean(r.title,100),summary:clean(r.summary,1200),detail:clean(r.detail,4000),favorite:r.favorite===true,art:TAGS.includes(r.art)?r.art:'',
   date:ev?r.date:'',repeat:ev?r.repeat:'',status:clean(r.status,50),source:clean(r.source,80),
   sources:Array.isArray(r.sources)?r.sources.filter(validDate).slice(0,100):[],
   links:Array.isArray(r.links)?r.links.filter(t=>typeof t==='string'&&/^https:\/\/vt\.tiktok\.com\/[A-Za-z0-9]+\/?$/.test(t)).slice(0,15):[],
   tags:clean(r.tags,400),modified:validDate(r.modified)?r.modified:''};
 });
 return {format:'pequena.1',name:clean(x.name,48)||'Mi libreta',since:validDate(x.since)?x.since:'',asof:validDate(x.asof)?x.asof:'',items};
}
const matches=(r,text)=>{const source=normal([r.title,r.summary,r.detail,r.group,r.kind,r.status,r.date,r.date?format(r.date):'',r.sources.join(' ')].join(' '));return normal(text).trim().split(/\s+/).every(w=>source.includes(w))};
function calendarFile(r){
 const esc=t=>t.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,a=>'\\'+a);
 const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
 const lines=['BEGIN:VCALENDAR','PRODID:-//Pequena//Libreta//ES','VERSION:2.0','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+r.id+'-date@libreta.local','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+r.date.replaceAll('-',''),'DTEND;VALUE=DATE:'+addDays(r.date,1).replaceAll('-',''),'SUMMARY:'+esc(r.title)];
 if(r.repeat!=='unica')lines.push('RRULE:FREQ='+(r.repeat==='anual'?'YEARLY':'MONTHLY'));
 lines.push('END:VEVENT','END:VCALENDAR');
 const folded=[];for(const l of lines){let part='';for(const ch of l){if(new TextEncoder().encode(part+ch).length>74){folded.push(part);part=' '}part+=ch}folded.push(part)}
 return folded.join('\r\n')+'\r\n';
}
/* Solo se guarda la copia cifrada. La clave vive en memoria durante el uso. */
const enc=new TextEncoder();
function b64(buff){const ar=new Uint8Array(buff);let t='';for(let i=0;i<ar.length;i+=8192)t+=String.fromCharCode(...ar.subarray(i,i+8192));return btoa(t)}
function un64(v){return Uint8Array.from(atob(v),ch=>ch.charCodeAt(0))}
async function derive(pass,salt){
 if(!globalThis.crypto?.subtle)throw Error('Abre la app en una conexión HTTPS para guardar tu libreta.');
 const material=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function newKey(pass){
 const salt=crypto.getRandomValues(new Uint8Array(16));
 return {salt:b64(salt),key:await derive(pass,salt)};
}
async function seal(book,vault){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},vault.key,enc.encode(JSON.stringify(book)));
 return {format:'pequena.segura.1',iv:b64(iv),salt:vault.salt,data:b64(data)};
}
async function unseal(obj,pass){
 try{
  if(obj.format!=='pequena.segura.1'||obj.salt.length!==24||obj.iv.length!==16)throw Error();
  const key=await derive(pass,un64(obj.salt));
  const buf=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(obj.iv)},key,un64(obj.data));
  return {book:sanitize(JSON.parse(new TextDecoder().decode(buf))),vault:{salt:obj.salt,key}};
 }catch{throw Error('No se pudo abrir. Comprueba la contraseña y que la copia esté completa.')}
}
