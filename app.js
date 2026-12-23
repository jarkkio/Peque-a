'use strict';
const $=id=>document.getElementById(id), esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const labels={inicio:'Inicio',calendario:'Calendario',gustos:'Gustos',comida:'Comida',bienestar:'Bienestar',notas:'Notas',favoritos:'Favoritos'};
const paths={
 inicio:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
 calendario:'M3 5h18v16H3ZM3 10h18M8 3v4m8-4v4M8 14h1m3 0h1m3 0h1m-9 3h1m3 0h1',
 gustos:'M12 21 4 13C-3 5 7-1 12 7c5-8 15-2 8 6Z',
 comida:'M4 3v5q0 4 3 4t3-4V3M7 3v18M19 21V3q-5 1-5 10h5',
 bienestar:'M3 12h5l3-9 4 18 2-9h4',
 notas:'M5 3h14v18H5ZM9 8h6m-6 4h6m-6 4h4',
 favoritos:'M6 3h12v18l-6-4.5L6 21Z',
 plus:'M5 12h14M12 5v14',close:'M6 6l12 12M18 6 6 18',next:'m9 6 6 6-6 6',prev:'m15 6-6 6 6 6',
 lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
 menu:'M3 6h9m4 0h5M3 12h3m4 0h11M3 18h9m4 0h5M12 4h4v4h-4zM6 10h4v4H6zM12 16h4v4h-4z',
 addfile:'M12 3v12m-4-4 4 4 4-4M4 15v6h16v-6',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
 edit:'M4 16 17 3l4 4L8 20l-5 1ZM14 6l4 4',play:'M4 5h16v14H4ZM4 10h16M8 5l3 5m3-5 3 5',
 star:'M12 3l2.5 6 6.5.5-5 4.5 1.5 7-5.5-3.5L6.5 21 8 14 3 9.5 9.5 9Z',
 moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z'
};
const icon=k=>`<svg aria-hidden="true" class="i" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
const btn=(op,html,cls='',name='')=>`<button type="button" data-a="${op}" class="${cls}" ${name?'aria-label="'+esc(name)+'" title="'+esc(name)+'"':''}>${html}</button>`;
const ib=(op,i,n,cls='round')=>btn(op,icon(i),cls,n);
const navs=Object.keys(labels).slice(0,6);
const colors={calendario:'sage',comida:'gold',gustos:'pink',bienestar:'blue',notas:'purple'};
const groups={calendario:'Fecha',comida:'Comida',gustos:'Gustos',bienestar:'Bienestar',notas:'Nota'};
const modal=$('modal'),storageKey='pequena:v1:'+location.pathname.replace(/index\.html$/,'');
modal.addEventListener('close',()=>{if(!modal.open)modal.replaceChildren()});
const empty=()=>({format:'pequena.1',name:'Mi libreta',since:'',items:[]});
const getStore=k=>{try{return localStorage.getItem(k)}catch{return null}};
let raw=getStore(storageKey), vault=null, book=raw?null:(window.initialBook?sanitize(window.initialBook):null);
let view='inicio',month=today().slice(0,7),selection='',filter='',q='',searching=false,timeout,revision=0;
let idle;function resetIdle(){clearTimeout(idle);if(vault)idle=setTimeout(lock,600000)}
document.documentElement.dataset.theme=getStore('pequena-tone')||'light';
function toast(t){clearTimeout(timeout);$('toast').textContent=t;$('toast').className='on';timeout=setTimeout(()=>$('toast').className='',3400)}
function show(title,content){
 modal.innerHTML=`<div class="modalHead row"><h2 id="modalName">${esc(title)}</h2>${ib('close','close','Cerrar')}</div><div class="body">${content}</div>`;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
function form(id,content,submit,extra=''){
 return `<form id="${id}" class="form">${content}<p class="error" role="alert"></p><div class="control">${extra}<button class="cta">${submit}</button></div></form>`;
}
function handle(id,fn){
 const el=$(id);
 el.onsubmit=async ev=>{ev.preventDefault();if(el.ariaBusy==='true')return;
 const submit=el.querySelector('button:not([type])');el.ariaBusy='true';submit.disabled=true;
 try{await fn(Object.fromEntries(new FormData(el)))}catch(e){el.querySelector('.error').textContent=e.message}
 finally{el.ariaBusy='false';submit.disabled=false}};
}
const menu=()=>navs.map(k=>`<button data-a="go:${k}" class="navlink ${!searching&&view===k?'active':''}" ${!searching&&view===k?'aria-current="page"':''}>${icon(k)}${labels[k]}</button>`).join('');
const search=(sm=false)=>`<label class="search ${sm?'sm':''}">${icon('search')}<input type="search" enterkeyhint="search" id="query" autocomplete="off" value="${esc(q)}" placeholder="${sm?'Buscar en '+labels[view].toLowerCase()+'…':'Buscar gustos, fechas, notas…'}" aria-label="Buscar en la libreta"><kbd>⌘ K</kbd></label>`;
const heart=`<svg viewBox="0 0 64 54" aria-hidden="true"><path d="M30 49C21 37-2 16 6 7c7-8 20 4 23 16C34 10 49-2 56 7c9 11-9 28-28 42M29 50c-2-4-21-27-21-34" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
const star=r=>ib('fav:'+r.id,'favoritos',r.favorite?'Quitar de favoritos':'Guardar en favoritos','mark '+(r.favorite?'filled':''));
const templates=[
 ['flowers','gustos','Flores','Anota qué flores le gustan y cómo prefiere recibirlas.'],
 ['drink','comida','Su bebida','Recuerda su pedido y los ingredientes que prefiere.'],
 ['cinema','gustos','Una salida','Guarda una película o un plan para el fin de semana.'],
 ['cake','calendario','Día especial','Añade una fecha y cómo les gustaría celebrarla.']
].map(([art,kind,title,summary],i)=>({art,kind,title,summary,id:i}));
function spot(r,template=false){
 const caption=r.art==='cinema'?'Planes':groups[r.kind];
 return `<div class="spot ${r.art}"><button class="openSpot" data-a="${template?'example':'open'}:${r.id}"><span class="topic">${icon(r.art==='cinema'?'play':r.kind)}${caption}</span><span class="st">${esc(r.title)}</span><span class="summary">${esc(r.summary||r.detail||r.group)}</span>${r.art?'<span class="art '+r.art+'"></span>':''}</button>${template?ib('example:'+r.id,'plus','Crear ficha','mark'):star(r)}</div>`;
}
const list=()=>book?.items||[];
const events=()=>list().filter(r=>r.kind==='calendario');
const byId=id=>list().find(r=>r.id===id);
const dateLabel=s=>{let d=distance(today(),s);return d<0?'Hace '+(-d)+' días':d===0?'Hoy':d===1?'Mañana':'En '+d+' días'};
function entry(r,when='',compact=false){
 const tag=when?`<div class="sq ${r.status==='Por confirmar'?'gold':'pink'}"><span>${Number(when.slice(8))}</span><em>${format(when,{month:'short'}).replace('.','').slice(0,3)}</em></div>`:`<div class="itemIcon ${colors[r.kind]}">${icon(r.kind)}</div>`;
 const meta=when?[dateLabel(when),r.status||r.group]:[labels[r.kind],r.group,r.status];
 return `<div class="entry ${compact?'compact':''}">${tag}<button class="grow" data-a="open:${r.id}"><strong>${esc(r.title)}</strong>${!compact&&r.summary?'<span class="subtext clamp">'+esc(r.summary)+'</span>':''}<small>${esc([...new Set(meta.filter(Boolean))].join(' · '))}</small></button>${compact?icon('next'):star(r)}</div>`;
}
const blank=(msg,action='',small=false)=>`<div class="empty ${small?'small':''}"><p>${msg}</p>${action}</div>`;
function grid(small){
 const first=month+'-01',start=addDays(first,-((day(first).getDay()+6)%7)),end=shift(month,1)+'-01';
 let html='',count=Math.ceil(distance(start,end)/7)*7;const evs=events();
 for(let i=0;i<count;i++){
  const dt=addDays(start,i);let n=evs.filter(r=>occurs(r,dt)).length;
  html+=btn('day:'+dt,'<b>'+Number(dt.slice(-2))+'</b>',['day',dt===today()?'today':'',dt===selection?'selected':'',n?'has':'',dt.startsWith(month)?'':'out'].join(' '),format(dt)+(n?' · '+n+(n===1?' evento':' eventos'):''));
 }
 return `<div class="calTop">${small?btn('go:calendario',titleMonth(month),'serif'):'<h3>'+titleMonth(month)+'</h3>'}<div class="actions">${ib('prev','prev','Mes anterior')}${ib('next','next','Mes siguiente')}</div></div><div class="calWeek">${Array.from('LMXJVSD').map(c=>'<span>'+c+'</span>').join('')}</div><div class="calGrid">${html}</div>`;
}
function upcoming(n=3){
 const l=agenda(list(),today()).slice(0,n);
 return l.map(x=>entry(x.r,x.when,true)).join('')||blank('Aquí verás tus próximas fechas.',btn('add:calendario','Añadir fecha','link'),true);
}
function calendar(){
 const inMonth=events().map(r=>({r,when:next(r,month+'-01')})).filter(a=>a.when.startsWith(month)&&(!selection||selection===a.when)).sort((a,b)=>a.when.localeCompare(b.when));
 return `<div class="monthPage"><div class="panel">${grid(false)}<div class="row calBottom">${btn('today','Hoy','pill')}${btn('add:calendario',icon('plus')+' Añadir fecha','link')}</div></div><div><div class="panel"><div class="section"><h2>${selection?format(selection,{day:'numeric',month:'long'}):'Este mes'}</h2>${selection?btn('allMonth','Ver mes','link'):''}</div>${inMonth.map(x=>entry(x.r,x.when,true)).join('')||blank('Sin fechas guardadas para '+(selection?'este día.':'este mes.'),btn('add:calendario','Añadir fecha','link'),true)}</div><div class="panel up"><h3>Próximas fechas</h3>${upcoming(7)}</div></div></div>`;
}
const privateLink='<a href="https://loto-mi-libreta-k9v2.humaneion32.chatgpt.site/" class="cta privateLink" rel="noreferrer">'+icon('lock')+'Abrir mi libreta privada</a>';
function home(){
 const pin=list().filter(r=>r.favorite),notes=list().filter(r=>r.kind==='notas').slice(0,3);
 const date=today(),t=duration(book?.since,date);
 return `<section class="hero"><div class="heroMain"><div class="smallTitle">${icon('calendario')}${capitalize(format(date,{weekday:'long',day:'numeric',month:'long'}))}</div><h1><span>${esc(book?.name||'Mi libreta')}</span>${heart}</h1><div class="time">${t?'<strong>'+t+'</strong><span class="dot"></span>Desde el '+format(book.since,{day:'numeric',month:'short',year:'numeric'}):book?'Un lugar para los detalles que importan.':'Abre tus fichas con tu cuenta de ChatGPT.'}</div>${book?search():'<div class="cluster">'+privateLink+btn('import',icon('addfile')+'Importar datos','cta ghost')+'</div>'}</div></section>
 <div aria-live="polite" id="homeResults"></div><div id="board" class="home"><div class="homeLeft">${book?'<div class="well">'+privateLink+'</div>':''}<section><div class="section"><h2>${book?'Siempre a mano':'Crear una libreta local'}</h2>${book?btn('go:favoritos','Ver favoritos','link'):''}</div>
 ${!book||pin.length?'<div id="favorites">'+(book?pin.slice(0,4):templates).map(r=>spot(r,!book)).join('')+'</div>':blank('Usa el marcador de una ficha para tenerla aquí.',btn('add:notas','Añadir nota','cta soft'))}</section>
 <section class="noteblock"><div class="section"><h2>Notas</h2>${btn('go:notas','Ver todas','link')}</div><div class="panel entries">${notes.map(r=>entry(r)).join('')||blank('Guarda una idea para su próxima cita.',btn('add:notas','Escribir nota','link'),true)}</div></section></div>
 <aside class="side panel widget">${grid(true)}<div class="up"><div class="row"><h3>Próximas fechas</h3>${btn('go:calendario','Ver todas','link')}</div>${upcoming()}</div></aside></div>`;
}
const descriptions={calendario:'Elige un día para consultar o añadir una fecha.',comida:'Qué pedir, qué ingredientes revisar y por qué.',gustos:'Lo que le gusta, planes para compartir y detalles para regalar.',bienestar:'Historial personal. Una molestia anotada no equivale a un diagnóstico.',notas:'Ideas, proyectos y recuerdos.',favoritos:'Las cuatro primeras fichas se muestran en Inicio.'};
function page(){
 return `<div class="page"><div class="pageHead"><div><h1>${labels[view]}</h1><p class="muted">${descriptions[view]}</p></div>${search(true)}</div><div aria-live="polite" id="results"></div></div>`;
}
function results(){
 const front=view==='inicio',out=$(front?'homeResults':'results');
 if(front){$('board').hidden=!!q;if(!q){out.innerHTML='';return}}
 if(!front&&view==='calendario'&&!q){out.innerHTML=calendar();return}
 const l=findAll(q).filter(r=>(front||view==='favoritos'&&r.favorite||r.kind===view));
 const subs=front||view==='favoritos'?navs.slice(1):kinds[view];
 const isSub=(r,c)=>!c||((front||view==='favoritos'?r.kind:r.group)===c);
 let choices=['',...subs].filter(c=>!c||l.some(r=>isSub(r,c)));
 if(!choices.includes(filter))filter='';
 const tags=choices.length>1?'<div class="filters">'+choices.map(c=>btn('filter:'+c,(c?(labels[c]||c):'Todo')+' <span>'+l.filter(r=>isSub(r,c)).length+'</span>','pill '+(c===filter?'active':''))).join('')+'</div>':'';
 const shown=l.filter(r=>isSub(r,filter));
 const more=front||view==='favoritos'?'notas':view;
 out.innerHTML=`<div class="section ${front?'noteblock':''}"><h2>${q?'Resultados':view==='favoritos'?'Guardados':'Fichas'} <span class="muted">${shown.length}</span></h2>${q?btn('clear','Limpiar','link'):btn('add:'+more,icon('plus')+'Añadir','link')}</div>${tags}<div class="panel entries catalog">${shown.map(r=>entry(r,r.date?(next(r,today())||r.date):'')).join('')||blank(q?'No encontramos coincidencias. Prueba con otra palabra.':view==='favoritos'?'Usa el marcador para guardar una ficha en favoritos.':'Todavía no hay fichas en esta sección.',q?btn('clear','Borrar búsqueda','link'):btn('add:'+more,'Crear ficha','cta soft'))}</div>`;
}
let localMode=false;
function gateway(){
 $('tabs').innerHTML='';
 $('bar').innerHTML='<div class="wrap"><span class="brand"><img src="./assets/lotus.svg" alt="">Pequeña</span>'+ib('settings','menu','Ajustes y copias','circle')+'</div>';
 const cards=templates.map(r=>`<article class="spot ${r.art}"><div class="openSpot"><span class="topic">${icon(r.kind)}${groups[r.kind]}</span><span class="st">${esc(r.title)}</span><span class="summary">${esc(r.summary)}</span><span class="art ${r.art}"></span></div></article>`).join('');
 $('main').innerHTML=`<section class="hero"><div class="heroMain"><div class="smallTitle">${icon('calendario')}${capitalize(format(today(),{weekday:'long',day:'numeric',month:'long'}))}</div><h1><span>Mi libreta</span>${heart}</h1><div class="time">Tus fichas en todos tus dispositivos.</div><div class="cluster">${privateLink}</div></div></section>
 <div class="home"><section><div class="section"><h2>Ideas para recordar</h2></div><div id="favorites">${cards}</div></section>
 <aside class="panel widget"><h2>Una sola libreta</h2><p class="muted">Entra con tu cuenta de ChatGPT. Lo que guardes en el teléfono también aparecerá en tu computadora.</p><p>Usa la lupa para buscar en todas las secciones o pulsa <strong>+ Añadir</strong> para guardar una ficha.</p></aside></div>
 <div class="footer">${btn('local','Usar una libreta local sin sincronización','link')}</div>`;
}
function render(){
 if(!raw&&!book&&!localMode){gateway();return}
 if(raw&&!book){locked();return}
 $('bar').innerHTML=`<div class="wrap">${btn('go:inicio','<img src="./assets/lotus.svg" alt="">Pequeña','brand')}<nav class="tabs" aria-label="Secciones">${menu()}</nav><div class="actions">${book&&view!=='inicio'?ib('quick','search','Buscar en todo','circle'):''}${vault?ib('lock','lock','Bloquear','circle'):''}${ib('settings','menu','Ajustes y copias','circle')}${btn('add',icon('plus')+'Añadir','cta')}</div></div>`;
 $('tabs').innerHTML=menu();
 $('main').innerHTML=(view==='inicio'?home():page())+`<div class="footer">${icon('lock')}${vault?'Libreta cifrada en este navegador':book?'Vista privada · Cambios locales':'Acceso privado con ChatGPT'} · ${btn('settings','Ajustes y copias')}</div>`;
 if($('query')){$('query').oninput=ev=>{q=ev.target.value.trim();filter='';results()};results()}
}
function go(k,dt=''){view=k;filter=q='';selection=dt;month=(dt||today()).slice(0,7);render();window.scrollTo(0,0)}


function detail(r){
 const ev=!!r.date;
 show(labels[r.kind],`<div class="row"><span class="topic ${colors[r.kind]}">${icon(r.kind)}${esc(r.group)}</span>${star(r)}</div><h2>${esc(r.title)}</h2>
 ${ev?'<div class="well">'+icon('calendario')+format(r.date)+' · '+({unica:'Una vez',anual:'Cada año',mensual:'Cada mes'})[r.repeat]+(next(r,today())&&r.date!==next(r,today())?'<br>Próxima fecha · '+format(next(r,today())):'')+'</div>':''}
 ${r.status?'<p class="meta">'+esc(r.status)+'</p>':''}
 <p class="space detail">${esc(r.summary)}</p><p class="detail">${esc(r.detail)}</p>
 ${r.links.length?'<p class="cluster">'+r.links.map((v,j)=>'<a href="'+esc(v)+'" rel="noopener noreferrer" target="_blank">Referencia '+(j+1)+'</a>').join('')+'</p>':''}
 ${r.source?'<details class="sources"><summary>Fuentes y fechas</summary><p>'+esc(r.source)+'</p><p>'+r.sources.map(d=>format(d)).join(' · ')+'</p></details>':''}
 ${r.modified?'<p class="meta">Editado el '+format(r.modified)+'</p>':''}
 <div class="bottomActions">${btn('edit:'+r.id,icon('edit')+'Editar','cta')}${btn((ev?'ics:':'remind:')+r.id,icon('calendario')+(ev?'Descargar .ics':'Crear fecha'),'cta soft')}</div>`);
}
const option=(value,t,v)=>`<option value="${esc(value)}" ${v===value?'selected':''}>${esc(t)}</option>`;
function editor(k,initial={},id=''){
 const r={kind:k,group:kinds[k][0],...initial};
 const fields=`<div class="duo"><label>Sección<select id="kind" name="kind">${Object.keys(kinds).map(v=>option(v,labels[v],r.kind)).join('')}</select></label>
 <label>Categoría<select name="group" id="group"></select></label></div>
 <label>Título<input name="title" autocomplete="off" required maxlength="100" value="${esc(r.title)}" placeholder="Un detalle importante"></label>
 <div id="dates" class="duo"><label>Fecha<input id="date" type="date" name="date" min="1000-01-01" max="9998-12-31" value="${r.date||selection||(view==='calendario'&&month!==today().slice(0,7)?month+'-01':today())}"></label><label>Repetición<select name="repeat">${['unica','mensual','anual'].map((v,j)=>option(v,['Una vez','Cada mes','Cada año'][j],r.repeat)).join('')}</select></label></div>
 <label>Resumen<textarea name="summary" rows="2" maxlength="1200" placeholder="¿Qué quieres recordar?">${esc(r.summary)}</textarea></label>
 <label>Motivo o contexto<textarea name="detail" rows="2" maxlength="4000" placeholder="¿Por qué? ¿Hay alguna excepción?">${esc(r.detail)}</textarea></label>
 <label class="inline"><input type="checkbox" name="favorite" ${r.favorite?'checked':''}>Guardar en favoritos</label>
 <label class="inline"><input type="checkbox" name="pending" ${r.status==='Por confirmar'?'checked':''}>Por confirmar</label>`;
 show(id?'Editar ficha':'Nueva ficha',form('entryForm',fields,'Guardar',id?btn('remove:'+id,'Eliminar','link left'):''));
 function refresh(){const type=$('kind').value;$('group').innerHTML=kinds[type].map(g=>option(g,g,r.group)).join('');$('dates').hidden=type!=='calendario';$('date').disabled=$('dates').hidden;$('date').required=!$('dates').hidden}
 refresh();$('kind').onchange=refresh;
 handle('entryForm',async f=>{
  if(!f.title.trim())throw Error('Escribe un título.');
  const row={...r,...f,id:id||crypto.randomUUID(),favorite:!!f.favorite,status:f.pending?'Por confirmar':r.status==='Por confirmar'?'':r.status,modified:today()};
  const updated={...book,items:[row,...list().filter(t=>t.id!==id)]};
  await saveChange(updated,()=>{if(!id||row.kind!==k)go(row.kind,row.kind==='calendario'?row.date:'');else render();toast('Ficha guardada')});
 });
}
function profile(){
 show('Tu libreta',form('profile',`<label>Nombre en la portada<input name="name" maxlength="48" required value="${esc(book.name)}"></label><label>Juntos desde<input type="date" name="since" min="1000-01-01" max="${today()}" value="${book.since}"><span class="note">Opcional. Se usa para calcular el tiempo juntos en la portada.</span></label>`,'Guardar'));
 handle('profile',async f=>saveChange({...book,...f},()=>go('inicio')));
}
function settings(){
 const dark=document.documentElement.dataset.theme==='dark';
 show('Ajustes y copias',`<div class="well">${icon('lock')}${vault?'Tus cambios se guardan cifrados en este navegador. La libreta se bloquea tras 10 minutos de inactividad.':book?'Vista inicial privada. Crea tu contraseña al guardar el primer cambio o al exportar.':'La libreta privada guarda en la base de datos. Crear o importar aquí solo afecta a este navegador.'}</div>
 <div class="listActions">${privateLink}${book?btn('profile',icon('edit')+'Editar portada'):btn('start',icon('plus')+'Crear libreta local')}
 ${btn('import',icon('addfile')+'Importar copia local') }
 ${book?btn('export',icon('lock')+'Descargar copia cifrada'):''}
 ${btn('tone',icon('moon')+'Modo oscuro<span>'+(dark?'Activado':'Desactivado')+'</span>')}
 ${vault?btn('lock',icon('lock')+'Bloquear ahora'):''}
 </div><p class="muted">El modo local no se sincroniza. Para guardar en todos tus dispositivos, abre la libreta privada. Descarga una copia antes de cambiar de dispositivo o borrar datos del navegador. Conserva la contraseña. No se puede recuperar.</p>
 ${book?.asof?'<p class="meta">Datos de partida hasta el '+format(book.asof)+'</p>':''}`);
}
function download(content,name,mime){
 const url=URL.createObjectURL(new Blob([content],{type:mime})),tag=document.createElement('a');
 tag.href=url;tag.download=name;document.body.appendChild(tag);tag.click();tag.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function localCommit(data,key,serialized){
 if(getStore(storageKey)!==raw)throw Error('Hay cambios en otra pestaña. Recarga antes de guardar.');
 try{localStorage.setItem(storageKey,serialized)}catch{throw Error('No hay espacio o permiso para guardar en este navegador.')}
 revision++;book=data;vault=key;raw=serialized;searchIndex=null;resetIdle();modal.close();modal.innerHTML='';render()
}
async function saveChange(data,done=render){
 data=sanitize(data);
 if(!vault)return setPassword(data,done);
 const current=revision;const payload=JSON.stringify(await seal(data,vault));
 if(current!==revision)throw Error('Vuelve a abrir la libreta para continuar.');
 localCommit(data,vault,payload);done()
}
const passwordField=(isNew=false)=>`<label>Contraseña<input name="pass" type="password" required ${isNew?'minlength="10"':''} autocomplete="${isNew?'new':'current'}-password"></label>`;
function setPassword(data,done,askName=false){
 show('Guardar en este dispositivo',form('protect',`<p class="muted">${data.items.length} fichas. Elige una contraseña de al menos 10 caracteres. La necesitarás para abrir esta libreta y sus copias. No hay recuperación.</p>
 ${askName?'<label>Nombre en la portada<input type="text" name="name" maxlength="48" placeholder="Mi libreta"></label>':''}
 ${passwordField(true)}<label>Repetir contraseña<input type="password" name="again" required autocomplete="new-password"></label>
 ${raw?'<label class="inline"><input type="checkbox" required>Reemplazar mi libreta local. Ya guardé una copia de lo que quiero conservar.</label>':''}`,'Guardar y abrir'));
 handle('protect',async f=>{
  if(f.pass!==f.again)throw Error('Las contraseñas no coinciden.');
  const initial=askName?sanitize({...data,name:f.name}):data;
  const key=await newKey(f.pass),payload=JSON.stringify(await seal(initial,key));
  if(!$('protect')||!modal.open)return;
  localCommit(initial,key,payload);done()
 })
}
function lock(){
 clearTimeout(idle);revision++;vault=null;book=null;q=filter='';searchIndex=null;selection='';view='inicio';month=today().slice(0,7);
 modal.close();modal.innerHTML='';$('toast').textContent='';render();scrollTo(0,0);
}
function locked(){
 $('bar').innerHTML=$('tabs').innerHTML='';
 $('main').innerHTML=`<div class="panel lockbox"><div class="brand"><img src="./assets/lotus.svg" alt=""></div>${form('unlock','<h1>Pequeña</h1><p class="muted">Tu libreta está bloqueada.</p>'+passwordField(),'Abrir libreta')}<div class="space">${privateLink}</div><div class="space">${btn('import','Importar otra copia','link')}</div></div>`;
 handle('unlock',async f=>{
  const x=await unseal(JSON.parse(raw),f.pass);vault=x.vault;book=x.book;resetIdle();go('inicio')
 });
}

$('openFile').onchange=async ev=>{
 const file=ev.target.files?.[0];ev.target.value='';if(!file)return;
 try{
  if(file.size>9000000)throw Error('El archivo supera los 9 MB.');
  const obj=JSON.parse(await file.text());
  if(obj?.format==='pequena.segura.1'){
   show('Abrir copia',form('restore','<p>Usa la contraseña de la copia.</p>'+passwordField()+(raw?'<label class="inline"><input type="checkbox" required>Reemplazar las fichas locales con esta copia.</label>':''),'Abrir'));
   handle('restore',async f=>{const x=await unseal(obj,f.pass);localCommit(x.book,x.vault,JSON.stringify(obj));go('inicio');toast('Copia abierta')})
  }else setPassword(sanitize(obj),()=>{go('inicio');toast('Libreta importada')})
 }catch(e){show('No se pudo importar','<p>'+esc(e instanceof SyntaxError?'Elige un archivo JSON de Pequeña.':e.message)+'</p>')}
};
function backup(){download(raw,'Pequena-'+today()+'.json','application/json')}
function start(fn=()=>go('inicio')){setPassword(empty(),fn,true)}
async function act(x){
 const [op,id]=x.split(':'),r=byId(id);
 switch(op){
 case 'local':localMode=true;go('inicio');break;
 case 'go': go(id);break;
 case 'close':modal.close();break;
 case 'settings':settings();break;
 case 'tone':{const tone=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=tone;try{localStorage.setItem('pequena-tone',tone)}catch{}settings();break}
 case 'import':modal.close();$('openFile').click();break;
 case 'start':start();break;
 case 'profile':profile();break;
 case 'export':if(vault)backup();else setPassword(book,()=>{settings();toast('Ya puedes descargar tu copia cifrada.')});break;
 case 'lock':lock();break;
 case 'filter':filter=id;results();break;
 case 'clear':q=filter='';$('query').value='';results();$('query').focus();break;
 case 'prev':case 'next':month=shift(month,op==='next'?1:-1);selection='';render();break;
 case 'today':go('calendario',today());break;
 case 'allMonth':selection='';results();break;
 case 'day':if(view==='inicio')go('calendario',id);else{selection=selection===id?'':id;month=id.slice(0,7);results()}break;
 case 'example':{const it=templates[id];start(()=>editor(it.kind,{title:it.title,art:it.art,favorite:true}));break}
 case 'add':{const k=id||(kinds[view]?view:'notas');const create=()=>editor(k,{group:k===view&&kinds[k].includes(filter)?filter:kinds[k][0]});if(book)create();else start(create);break}
 case 'edit':editor(r.kind,r,id);break;
 case 'open':detail(r);break;
 case 'remind':editor('calendario',{title:r.title,summary:r.summary,group:'Pendiente'});break;
 case 'ics':download(calendarFile(r),'Fecha-'+r.date+'.ics','text/calendar;charset=utf-8');break;
 case 'fav':{const updated={...r,favorite:!r.favorite},items=list().filter(t=>t.id!==id),was=modal.open;
 if(updated.favorite)items.unshift(updated);else items.splice(list().indexOf(r),0,updated);
 await saveChange({...book,items},()=>{render();if(was)detail(updated);else toast(updated.favorite?'En favoritos':'Fuera de favoritos')});break}
 case 'remove':show('Eliminar ficha',`<p>¿Eliminar “${esc(r.title)}” de esta libreta?</p><div class="bottomActions">${btn('edit:'+id,'Volver','cta ghost')}${btn('yes:'+id,'Eliminar','cta danger')}</div>`);break;
 case 'yes':await saveChange({...book,items:list().filter(t=>t.id!==id)},()=>{render();toast('Ficha eliminada')});break;
 case 'quick':quick();break;
 }
}
document.addEventListener('click',e=>{const a=e.target.closest('[data-a]');if(a)act(a.dataset.a).catch(err=>show('No se completó el cambio','<p>'+esc(err.message)+'</p>'))});
for(const t of ['pointerdown','keydown','input','scroll'])document.addEventListener(t,resetIdle,{passive:true});
window.addEventListener('pagehide',()=>{if(vault)lock()});
window.addEventListener('storage',ev=>{if(ev.key===storageKey||ev.key===null)location.reload()});


/* Índice local en memoria. Nunca se escriben términos de búsqueda en la URL. */
let searchIndex=null;
function tokens(str){
 return normal(str).replace(/[^a-z0-9]+/g,' ').trim().split(/ +/).filter(w=>w&&!['a','el','la','las','los','un','del','de','en','le','se','que','con','y','una','puede','puedo','ella','su','para','al','por'].includes(w))
}
const keywords={comida:'comer cenar comida almuerzo restaurante desayuno menu cena alimentos',gustos:'gustos gusta',bienestar:'salud bienestar enfermedad molestias sintomas',calendario:'fecha cuando calendario',notas:'apuntes nota'};
function buildIndex(){
 const words=new Map(),heads=new Map();
 for(const r of list()){
  const dates=[r.date,...r.sources].filter(Boolean).map(s=>s+' '+format(s)+' '+s.split('-').reverse().join('/')).join(' ');
  const hints=r.kind==='comida'?(r.group==='Evita'?'evitar evita restricciones no come':r.group==='Sí come'||r.group==='Antojos'?'pedir ordenar':''):'';
  const wordsForEntry=tokens([hints,r.title,r.kind,r.group,r.summary,r.detail,r.source,r.status,dates,keywords[r.kind],r.tags,r.favorite?'favoritos':''].join(' '));
  heads.set(r.id,normal(r.title+' '+r.group+' '+r.tags));
  for(let w of new Set(wordsForEntry)){
   if(!words.has(w))words.set(w,new Set());words.get(w).add(r.id)
  }
 }
 return {words,heads}
}
function findAll(query){
 if(!query.trim())return list();
 searchIndex??=buildIndex();
 const {words,heads}=searchIndex;
 const term=normal(query).replace(/[^a-z0-9]+/g,' ').trim();
 const numeric=term.match(/^(\d{1,2}) (\d{1,2})(?: (\d{4}))?$/);
 const written=term.match(/^(\d{1,2}) (?:de )?([a-z]+)(?: (?:de )?(\d{4}))?$/);
 const m=written?['','enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'].indexOf(written[2]):0;
 if(numeric||m>0||/^\d{4} \d{2} \d{2}$/.test(term)){
  const parts=numeric||written;
  const date=parts?(parts[3]||'')+'-'+pad(m||numeric[2])+'-'+pad(parts[1]):term.replaceAll(' ','-');
  return list().filter(r=>[r.date,...r.sources].some(d=>d.endsWith(date))).sort((a,b)=>Number(b.date.endsWith(date))-Number(a.date.endsWith(date)));
 }
 const negative=/^(que )?no (puede )?(come|comer|pedir)$|^(que )?(debe )?evitar$/.test(term);
 const positive=/^(que )?(si )?(puede )?(come|comer|pedir|pedirle|ordenar)$/.test(term);
 if(negative||positive)return list().filter(r=>r.kind==='comida'&&(negative?r.group==='Evita':['Sí come','Antojos'].includes(r.group)));
 const keys=tokens(query).slice(0,20);
 if(!keys.length)return list().filter(r=>matches(r,query));
 const sets=keys.map(k=>{const ids=new Set();for(const [w,refs] of words)if(w.startsWith(k)||(k.length>=4&&w.includes(k)))for(const id of refs)ids.add(id);return ids});
 const rank=r=>keys.reduce((s,t)=>s+(heads.get(r.id).includes(t)?5:0),normal(r.title).includes(normal(query))?10:0);
 return list().filter(r=>sets.every(s=>s.has(r.id))).sort((a,b)=>rank(b)-rank(a))
}
function quick(){
 if(modal.open)modal.close();go('inicio');if($('query'))$('query').focus()
}
document.addEventListener('keydown',e=>{
 const typing=/INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
 if(!modal.open&&book&&(((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k')||(!typing&&e.key==='/'))){e.preventDefault();quick()}
 if(e.target.id==='query'){
  if(e.key==='Escape'){e.preventDefault();act('clear')}
  if(e.key==='Enter'&&q){e.preventDefault();document.querySelector('#homeResults .grow,#results .grow')?.click()}
 }
});
render();

