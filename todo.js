/* Scoped UI. Dialog edits live in a draft until the existing strict save resolves. */
const Todo=(()=>{
 'use strict';
 const M=TodoModel,{copy,must,by,statuses}=M,L=TodoLogic;
 const colors=['#2474b5','#268263','#805abc','#c65158','#bc691e','#287f87','#b44481','#435681','#7b7451','#5b687b'];
 const swatches=colors.concat(colors.map(c=>c+'aa'),colors.map(c=>c+'66'));
 const views=['Simple','Board','Table','Calendar','Timeline','Dashboard','Locations','Overview','Classic'];
 let user='',p,d,b,session,clock,version='',pending=false,selected=[],drag,hover='',prefix=0,layers=[],undo=[],redo=[],repeat,scroll={},callbacks=[],classicDraft,notice='',mobile,openTask='';
 const key=()=> 'mylife.todo.1.'+user,root=()=>$('td'),todayET=()=>easternToday(),ink=n=>colors[n]||colors[0];
 const signature=()=>cloudStateKey([state.work,state.todo||null]);
 const allowed=()=>cloudReady&&!!cloudSave&&googleOwner===user&&!!user;
 function remember(){try{localStorage.setItem(key(),JSON.stringify(p))}catch{}}
 function reset(){
   TodoFiles.cleanup();
   stop();layers.splice(0).forEach(x=>x.node.remove());user='';p=d=b=drag=repeat=classicDraft=null;
   undo=[];redo=[];selected=[];hover=version=notice='';scroll={};pending=false;prefix=0;callbacks=[];
 }
 function init(){
   if(user!==googleOwner||!p){
     reset();user=googleOwner;
     let saved={};try{saved=JSON.parse(localStorage.getItem(key()))||{}}catch{}
     p={view:'Simple',panels:['Board'],board:'tasks',recent:[],filters:{},queries:[],dismiss:[],read:[],widths:{},date:todayET(),...saved};
     // Everyone starts on the simple board once. After that the last view used is remembered.
     if(!p.simple){p.simple=1;p.view='Simple'}
   }
   must(allowed(),'Sign in to view your tasks.');
   d=M.open(state,user);version=signature();b=by(d.t.boards,p.board);
   if(!b||b.closed)b=d.t.boards.find(x=>!x.closed);
   if(b)p.board=b.id;
   selected=selected.filter(id=>d.active(id));
   mobile=matchMedia('(max-width:760px)').matches;
   if(!p.panels.length)p.panels=['Board'];
 }
 const lists=(board=b,all=false)=>d.t.lists.filter(l=>l.board===board?.id&&(all||!l.archived));
 const boards=()=>d.t.boards.filter(x=>!x.closed);
 const active=()=>d.cards.filter(x=>d.active(x.id));
 const boardRows=x=>active().filter(a=>d.parent(a.id)===x);
 const own=id=>d.parent(id)?.id===b?.id;
 const live=id=>d.active(id)||d.meta(id)?.list==='inbox'&&!d.meta(id)?.archived;
 const buttons=()=>layers.at(-1)?.node||root();
 const msg=s=>{notice=s;const out=buttons()?.querySelector('[data-message]');if(out){out.textContent=s;out.hidden=false;out.scrollIntoView({block:'nearest'})}else notify(s)};
 const catchIt=fn=>async(...args)=>{try{await fn(...args)}catch(e){msg(e.message)}};
 const hook=(fn,event='click')=>' data-td-'+event+'="'+(callbacks.push([event,fn])-1)+'"';
 const btn=(name,fn,cls='',tip=name,raw=false)=>`<button type="button" class="${cls}" title="${esc(tip)}" aria-label="${esc(tip)}"${hook(fn)}>${raw?name:esc(name)}</button>`;
 const icon=(name,fn,tip,cls='')=>btn(name,fn,'icon '+cls,tip);
 const inp=(label,name,v='',type='text',extra='')=>`<label>${esc(label)}<input type="${type}" name="${name}" value="${esc(v)}" ${extra}></label>`;
 const area=(label,name,v='',rows=3)=>`<label>${esc(label)}<textarea rows="${rows}" name="${name}">${esc(v)}</textarea></label>`;
 const check=(label,name,v)=>`<label class="check"><input type="checkbox" name="${name}" ${v?'checked':''}>${esc(label)}</label>`;
 function select(label,name,items,v,fn,extra=''){
   return `<label>${esc(label)}<select name="${name}" ${fn?hook(e=>fn(e.target.value,e.target),'change'):''} ${extra}>${items.map(o=>{
     const [k,n]=Array.isArray(o)?o:[o,o];return `<option value="${esc(k)}" ${(Array.isArray(v)?v.map(String).includes(String(k)):String(k)===String(v))?'selected':''}>${esc(n)}</option>`
   }).join('')}</select></label>`;
 }
 const row=(...v)=>'<div class="tr">'+v.join('')+'</div>',stack=(...v)=>'<div class="ts">'+v.join('')+'</div>';
 const small=s=>'<small>'+esc(s)+'</small>',heading=s=>'<h3>'+esc(s)+'</h3>';
 const opts=a=>a.map(x=>[x.id,x.name]),destinations=()=>boards().flatMap(x=>lists(x).map(l=>[l.id,x.name+' / '+l.name]));
 const message=()=>'<p role="alert" data-message '+(notice?'':'hidden')+'>'+esc(notice)+'</p>';
 let invokingButton;
 function wire(node){
   for(const el of node.querySelectorAll('*'))for(const attr of Array.from(el.attributes)){
     if(!attr.name.startsWith('data-td-'))continue;
     const [type,fn]=callbacks[+attr.value];el.removeAttribute(attr.name);
     el.addEventListener(type,catchIt(e=>{
       if(type!=='click')return fn(e,el);
       e.stopPropagation();
       invokingButton=el;
       try{return fn(e,el)}finally{invokingButton=null}
     }));
   }
   callbacks=[];
 }
 function restoreFocus(el){
   if(el?.isConnected)el.focus({preventScroll:true});
   else (root()?.querySelector('[data-card="'+hover+'"]')||root()?.querySelector('button'))?.focus({preventScroll:true});
 }
 function close(all=false,back=true){
   do{
     const x=layers.pop();if(!x)return;
     x.node.close();x.node.remove();restoreFocus(x.focus);
     if(x.url&&back&&location.hash.startsWith('#todo-'))history.replaceState(null,'',location.pathname+location.search);
   }while(all&&layers.length);
   notice='';
 }
 function dialog(title,html,ok,submit='Save',wide=false){
   const node=document.createElement('dialog'),focus=document.activeElement;
   const layer={node,focus,rev:version};layers.push(layer);node.className='td modal'+(wide?' wide':'');
   node.setAttribute('aria-label',title);
   node.innerHTML=`<form><header class="tr"><h2>${esc(title)}</h2>${icon('×',()=>close(),'Close')}</header>${message()}<div class="ts body">${html}</div>${ok?'<footer>'+btn('Cancel',()=>close())+'<button class="primary" type="submit">'+esc(submit)+'</button></footer>':''}</form>`;
   document.body.append(node);wire(node);
   node.oncancel=e=>{e.preventDefault();close()};
   node.querySelector('form').onsubmit=catchIt(async e=>{
     e.preventDefault();if(!ok||pending)return;
     if(layer.rev!==signature()){
       if(!confirm('Tasks changed elsewhere. OK reapplies this draft against the latest version and may replace edits. Cancel keeps the draft open.'))return;
       layer.rev=signature();
     }
     const data=new FormData(e.target);
     await ok(Object.fromEntries(data),data,node);
   });
   node.showModal();TodoFiles.render(node,user);
   const trigger=invokingButton||focus;
   if(!ok&&!wide&&trigger?.matches('button'))MyLifeMotion.menu(node,trigger,title==='Search To Do');
   return node;
 }
 function choose(title,html){return dialog(title,html)}
 function ask(title,fields,fn,save){return dialog(title,fields,async(v,f,node)=>{await fn(v,f,node);if(layers.at(-1)?.node===node)close()},save)}
 function snapshot(){return copy({work:state.work,todo:state.todo||null})}
 async function write(next,old){
   must(allowed()&&!pending,'Wait for the current save.');
   const saver=cloudSave,who=user,original=state;
   const candidate={...state,...next};if(!next.todo)delete candidate.todo;
   M.checkSize(candidate);M.validate(candidate,who);
   pending=true;
   try{
     state=candidate;await saver(copy(candidate),true);
     must(saver===cloudSave&&allowed()&&who===user,'Session changed');
     must(state===candidate,'Newer changes received. Check your tasks.');
   }catch(err){
     if(saver===cloudSave&&state===candidate){Object.assign(state,old);if(!old.todo)delete state.todo}
     throw Error('Save could not be confirmed. Check your tasks before retrying.');
   }finally{if(saver===cloudSave)pending=false}
 }
 async function change(label,fn,id='',event='',action=null,permanent=false){
   must(allowed()&&!pending,'Wait for the current save.');
   if(version!==signature()){init();throw Error('Tasks changed. Review the latest version and try again.')}
   const old=snapshot(),u=M.open(state,user),time=new Date().toISOString();
   const result=fn(u);
   const target=id||((typeof result==='string'&&u.get(result))?result:'');
   if(target&&u.get(target))u.meta(target).edited=u.day;
   if(event&&target&&u.active(target))L.trigger(u,target,event);
   const board=u.parent(target)?.id||(!target?b?.id:'')||'';
   u.t.log.unshift({time,actor:'Me',label,card:target,board});u.t.log=u.t.log.slice(0,100);u.t.rev++;
   const next=u.project();await write(next,old);
   if(permanent){undo=[];repeat=null}else{
     undo.push({old,next,after:signature(),label});undo=undo.slice(-8);if(action)repeat=action;
   }
   redo=[];notice='';init();refresh();return result;
 }
 async function travel(forward){
   const a=forward?redo:undo,x=a.at(-1);must(x,'Nothing to '+(forward?'redo':'undo'));
   must(signature()===x.after,'Tasks changed since this operation. Undo unavailable.');
   await write(forward?x.next:x.old,snapshot());a.pop();(forward?undo:redo).push({...x,after:signature()});init();refresh();
 }
 function external(fn){
   if(!allowed()||!root())init();
   return fn().catch(e=>{notify(e.message);render()});
 }
 function complete(id,button){
   button.disabled=true;
   const from=state.work.find(a=>String(a.id)===String(id))?.status||'To do';
   return external(async()=>{
     await change('Completed task',u=>u.status(id,'Done'),id,'complete');
     const now=state.work.find(a=>String(a.id)===String(id));
     if(now?.status==='Done'&&typeof MyLifeMoves!=='undefined')MyLifeMoves.offer('Task completed.',async()=>{await external(()=>change('Moved task',u=>u.status(id,from),id,'move'));notify('Task reopened.')});
   });
 }
 function classicSave(a,id){
   return external(async()=>{
     const key=await change('Saved task',u=>{
       if(!id)return u.add(a.title,u.fallback(a.status),undefined,a);
       must(u.active(id));
       const {status,...attrs}=a;Object.assign(u.get(id),attrs);u.status(id,status);
     },id,id?'edit':'create');
     edit=null;workFormOpen=false;render();
   });
 }
 function beforeRender(){
   if(!cloudReady||googleOwner!==user){reset();return}
   if(page!=='To Do'){stop();close(true);return}
   capture();
   const f=$('workTaskFormPanel')?.querySelector('form');
   if(f&&f.matches(':focus-within'))classicDraft={id:edit?.id,data:Object.fromEntries(new FormData(f))};
 }
 function shell(){
   try{init();if(edit?.key==='work'){
       if(p.view!=='Classic'&&d.get(edit.id)){openTask=edit.id;edit=null;workFormOpen=false}else p.view='Classic';
     }
     return '<div id="td" class="td"></div>'+(p.view==='Classic'?classicWork():'');
   }catch(e){return '<p class="notice">To Do could not open. Export your backup in Settings. '+esc(e.message)+'</p>'}
 }
 function capture(){
   root()?.querySelectorAll('[data-scroll]').forEach(el=>scroll[el.dataset.scroll]=[el.scrollLeft,el.scrollTop]);
   root()?.querySelectorAll('.composer textarea').forEach(el=>scroll['draft-'+el.name]=el.value);
 }
 function stop(){
   TodoFiles.cleanup();
   session?.abort();session=null;clearInterval(clock);clock=null;drag=null;
 }
 function mount(){
   if(!root()||page!=='To Do'){stop();return}
   stop();session=new AbortController();
   const on=(el,type,fn)=>el.addEventListener(type,fn,{signal:session.signal});
   on(document,'keydown',catchIt(keys));on(window,'popstate',()=>{close(true,false);direct()});
   on(window,'resize',()=>{if(mobile!==matchMedia('(max-width:760px)').matches){init();paint()}});
   function tick(){
     clearInterval(clock);clock=null;
     if(!document.hidden&&allowed()&&page==='To Do'){
       const n=root()?.querySelector('[data-bell]');if(n){n.textContent=alerts().length||'';const bell=n.closest('.sb-bell');if(bell)bell.hidden=!alerts().length}
       clock=setInterval(tick,60000);
     }
   }
   on(document,'visibilitychange',tick);tick();
   paint();
   if(classicDraft&&p.view==='Classic'&&classicDraft.id===edit?.id){
     const f=$('workTaskFormPanel')?.querySelector('form');
     if(f)for(const [name,value] of Object.entries(classicDraft.data))f.elements.namedItem(name).value=value;
   }
   classicDraft=null;
   const wanted=openTask;openTask='';
   if(!layers.length&&wanted&&d.get(wanted))taskForm(wanted);
   else if(!layers.length)direct();
   else if(layers.at(-1).rev!==signature())msg('Tasks changed elsewhere. Your draft is still here. Review changes before saving.');
 }
 function refresh(){
   if(!allowed())return;
   if(page==='To Do'&&root()&&p.view!=='Classic'){paint();refreshActiveEventSearch()}
   else render();
 }
 function paint(){
   const el=root();if(!el||!allowed())return;
   capture();callbacks=[];
   const focus=document.activeElement?.closest('[data-card]')?.dataset.card;
   el.classList.toggle('classic',p.view==='Classic');el.classList.toggle('simple',p.view==='Simple');
   const counts=()=>new Map([...el.querySelectorAll('[data-count]')].map(x=>[x.dataset.count,x])),was=new Map([...counts()].map(([k,x])=>[k,x.getAttribute('data-n')]));
   const settle=typeof MyLifeMoves==='undefined'?()=>{}:MyLifeMoves.cards(el);TodoFiles.cleanup();el.innerHTML=layout();wire(el);TodoFiles.render(el,user);
   el.querySelectorAll('[data-scroll]').forEach(x=>{const a=scroll[x.dataset.scroll];if(a){x.scrollLeft=a[0];x.scrollTop=a[1]}});
   el.querySelectorAll('.composer textarea').forEach(x=>{x.value=scroll['draft-'+x.name]||'';if(x.value)x.parentNode.hidden=false});
   if(focus)el.querySelector('[data-card="'+focus+'"]')?.focus({preventScroll:true});
   const grid=el.querySelector('.plan');
   if(grid&&!scroll.planner)grid.scrollTop=7*88;
   bindDrag(el);remember();settle();
   for(const [k,x] of counts())MyLifeMotion.count(x,was.get(k));
 }
 function view(v){
   const full=v==='Classic'||p.view==='Classic';p.view=v;p.panels=['Board'];p.saved='';selected=[];remember();
   if(full){edit=null;render()}else paint();
 }
 function switchTo(id){
   close(true);p.board=id;p.recent=[id,...p.recent.filter(x=>x!==id)].slice(0,8);init();view('Board');
 }
 function toggle(panel){
   if(['Classic','Simple'].includes(p.view))p.view='Board';
   if(mobile)p.panels=[panel];
   else p.panels=p.panels.includes(panel)?p.panels.filter(x=>x!==panel):[...p.panels,panel];
   if(!p.panels.length)p.panels=['Board'];remember();render();
 }
 function direct(){
   const [,id,comment]=location.hash.match(/^#todo-([a-z0-9-]+)(?:~([a-z0-9-]+))?$/i)||[];
   if(id&&d.get(id)&&(live(id)||!d.meta(id).archived&&!d.parent(id)?.closed&&!d.list(d.meta(id).list)?.archived)){details(id,false);if(comment)$('note-'+comment)?.scrollIntoView({block:'center'})}
 }
 function layout(){
   if(p.view==='Simple')return simpleBoard();
   const filter=p.filters[b?.id]||{},count=Object.keys(filter).filter(k=>k!=='mode'&&filter[k]?.length).length;
   const header=`<div class="tr toolbar">${btn('‹ Simple',()=>view('Simple'),'primary','Back to the simple board')}${btn('▤  Boards',switcher,'boardname','Switch boards')}${select('','view',views,p.view,view,'aria-label="View"')}${b?icon(b.star?'★':'☆',()=>change('Star board',u=>by(u.t.boards,b.id).star=!b.star),'Star board'):''}<span class="private">▣ Private</span><span class="grow"></span>${btn('⌕  Search',searchBox,'desktop')}${icon('⌕',searchBox,'Search','phone')}${btn('＋ Create',createMenu,'primary')}${btn('♢<sup data-bell>'+ (alerts().length||'')+'</sup>',notifications,'icon','Notifications',true)}${icon('?',help,'Help','desktop')}</div>`;
   if(p.view==='Classic')return header;
   if(!b)return header+btn('Create board',()=>boardForm())+btn('Closed boards',switcher)+inbox();
   const available=['Inbox','Planner','Board'],panels=available.filter(x=>p.panels.includes(x));
   if(mobile)panels.splice(0,panels.length,p.panels.at(-1));
   else if(p.pin)panels.unshift('Switch');
   const bar=`<div class="tr boardbar">${btn(b.name,()=>boardForm(b),'boardname','Edit board')}${btn('Tools',toolsMenu,'desktop')}${btn('Automation',automation,'desktop')}<span class="grow"></span>${selected.length?btn(selected.length+' selected',()=>moveDialog(selected),'primary'):''}${btn('Filter'+(count?' · '+count:''),filterBox,count?'chosen':'')}${icon('•••',menu,'Board menu')}</div>`;
   const content=panels.map((x,i)=> (i?'<div role="separator" aria-label="Resize panels" aria-orientation="vertical" tabindex="0" class="resize"></div>':'')+`<section class="part" data-pane="${x}" style="flex:${+p.widths[x]||(x==='Board'?3:x==='Planner'?2:1)} 1 0%">${x==='Board'?bar+boardView():x==='Planner'?planner():x==='Switch'?switchContent():inbox()}</section>`).join('');
   return header+message()+'<div class="panes">'+content+'</div><div class="dock">'+available.map((x,i)=>btn(['▱ ','▦ ','▥ '][i]+x,()=>toggle(x),panels.includes(x)?'chosen':'')).join('')+btn('⇄ Boards',switcher)+'</div><small class="privacy">Keep confidential employer and client data out of this personal dashboard.</small>';
 }
 function createMenu(){choose('Create',stack(btn('New card',()=>{close();quickAdd()}),btn('Inbox capture',()=>{close();quickAdd('inbox')}),btn('New list',()=>listForm()),btn('New board',()=>boardForm()),btn('Board group',()=>groupForm())))}
 // The simple board: every open task from every board and the Inbox, in three columns.
 const stages=['To do','In progress','Done'],stageName={'To do':'To do','In progress':'Doing','Done':'Done'};
 const columnOf=a=>a.status==='Done'?'Done':a.status==='In progress'||a.status==='Waiting'?'In progress':'To do';
 const catName=c=>c==='All'?'Work and Personal':c||'Work';
 const inCategory=a=>!p.cat||p.cat==='All'||(a.category||'Work')===p.cat||a.category==='All'&&p.cat!=='School';
 const visible=()=>d.cards.filter(a=>live(a.id)&&!d.meta(a.id).kind);
 function dueName(a){
   if(!a.date)return '';
   const n=M.days(d.day,a.date),day=dateObj(a.date);
   const text=n===0?'Today':n===1?'Tomorrow':n===-1?'Yesterday':n>1&&n<7?day.toLocaleDateString('en-CA',{weekday:'long'}):
     day.toLocaleDateString('en-CA',{month:'short',day:'numeric',...(a.date.slice(0,4)===d.day.slice(0,4)?{}:{year:'numeric'})});
   return text+(d.meta(a.id).time?', '+timeLabel(d.meta(a.id).time):'');
 }
 const dated=(x,y)=>(x.date||'9999').localeCompare(y.date||'9999')||(d.meta(x.id).time||'99').localeCompare(d.meta(y.id).time||'99')||d.meta(x.id).order-d.meta(y.id).order;
 function setStatus(id,s){
   const repeats=s==='Done'&&d.meta(id).repeat&&d.get(id).date;
   const from=d.get(id).status;
   return change(s==='Done'?'Completed task':'Moved task',u=>u.status(id,s),id,s==='Done'?'complete':'move').then(()=>{
     if(repeats)notify('Done. Next one is '+dueName(d.get(id))+'.');
     else if(s==='Done'&&typeof MyLifeMoves!=='undefined')MyLifeMoves.offer('Task completed.',async()=>{await setStatus(id,from);notify('Moved back to '+(from==='Waiting'?'Doing':stageName[from]||'To do')+'.')});
   });
 }
 function simpleCard(a){
   const m=d.meta(a.id),done=a.status==='Done',late=!done&&a.date&&a.date<d.day,items=(m.checks||[]).flatMap(c=>c.items);
   const bits=[a.date&&`<span class="sb-due${late?' sb-late':''}">${esc(dueName(a))}</span>`,`<span class="sb-tag">${esc(catName(a.category))}</span>`,
     a.status==='Waiting'&&'<span class="sb-tag sb-wait">Waiting</span>',!done&&a.priority==='High'&&'<span class="sb-tag sb-high">High priority</span>',
     m.repeat&&`<span class="sb-due">${esc(m.repeat)}</span>`,items.length&&`<span class="sb-due">${items.filter(i=>i.done).length} of ${items.length} done</span>`].filter(Boolean).join('');
   return `<article class="sb-card${done?' sb-finished':''}" data-card="${a.id}" draggable="${!mobile}">${btn('<span aria-hidden="true">'+(done?'✓':'')+'</span>',()=>setStatus(a.id,done?m.previous||'To do':'Done'),'sb-check',(done?'Reopen ':'Complete ')+a.title,true)}${btn('<span class="sb-title">'+esc(a.title)+'</span><span class="sb-meta">'+bits+'</span>',()=>taskForm(a.id),'sb-open','Edit '+a.title,true)}</article>`;
 }
 function simpleBoard(){
   const rows=visible().filter(inCategory),col=s=>rows.filter(a=>columnOf(a)===s),now=stages.includes(p.col)?p.col:'To do';
   const todo=col('To do').sort(dated),doing=col('In progress').sort((x,y)=>(x.status==='Waiting')-(y.status==='Waiting')||dated(x,y));
   const done=col('Done').sort((x,y)=>(d.meta(y.id).edited||'').localeCompare(d.meta(x.id).edited||'')||d.meta(y.id).order-d.meta(x.id).order);
   const week=shiftDay(d.day,6),group=a=>!a.date?'Later':a.date<d.day?'Overdue':a.date===d.day?'Today':a.date<=week?'This week':'Later';
   const grouped=['Overdue','Today','This week','Later'].map(g=>{const x=todo.filter(a=>group(a)===g);return x.length?'<h3 class="sb-group">'+g+'</h3>'+x.map(simpleCard).join(''):''}).join('');
   const empty=s=>'<p class="sb-empty">'+s+'</p>',add=s=>btn('+ Add a task',()=>taskForm('',s),'sb-add','Add a task to '+stageName[s]);
   const lane=(s,n,body,extra='')=>`<section class="sb-lane${now===s?' sb-now':''}" data-simple="${s}" aria-label="${stageName[s]}"><h2><span>${stageName[s]}</span><span data-count="${s}" data-n="${n}">${n}</span>${extra}</h2>${body}</section>`;
   const open=p.doneOpen||mobile,limit=p.doneAll?done.length:10;
   const doneLane=open?lane('Done',done.length,(done.slice(0,limit).map(simpleCard).join('')||empty('Nothing finished yet.'))+(done.length>limit?btn('Show '+(done.length-limit)+' more',()=>{p.doneAll=true;paint()},'sb-add'):''),mobile?'':btn('Hide',()=>{p.doneOpen=p.doneAll=false;paint()},'sb-hide','Hide finished tasks')):
     `<div class="sb-strip" data-simple="Done">${btn('<span class="sb-tick" aria-hidden="true">✓</span><strong>Done</strong><span data-count="Done" data-n="'+done.length+'">'+done.length+'</span>',()=>{p.doneOpen=true;paint()},'','Show '+done.length+' finished tasks',true)}</div>`;
   const pick=(items,value,set,label,cls)=>`<div class="sb-seg ${cls}" role="group" aria-label="${label}">${items.map(([k,n])=>`<button type="button" aria-pressed="${k===value}"${hook(()=>{set(k);paint()})}>${n}</button>`).join('')}</div>`;
   const count=alerts().length;
   return `<div class="sb-top">${pick([['All','All'],['School','School'],['Work','Work'],['Personal','Personal']],p.cat||'All',k=>p.cat=k,'Show tasks from','sb-cats')}<span class="sb-bell"${count?'':' hidden'}>${btn('Reminders <span data-bell>'+(count||'')+'</span>',notifications,'','Reminders',true)}</span>${btn('•••',moreMenu,'sb-more','More tools')}</div>${message()}
    ${pick(stages.map(s=>[s,stageName[s]+' '+col(s).length]),now,k=>p.col=k,'Column','sb-tabs')}
    <div class="sb-grid${open&&!mobile?' sb-three':''}">${lane('To do',todo.length,(grouped||empty(p.cat&&p.cat!=='All'?'No '+p.cat+' tasks to do.':'Nothing to do. Nice.'))+add('To do'))}${lane('In progress',doing.length,(doing.map(simpleCard).join('')||empty(mobile?'Open a task and choose Doing to move it here.':'Drag a task here when you start it.'))+add('In progress'))}${doneLane}</div>`;
 }
 function moreMenu(){
   const go=(name,fn)=>btn(name,()=>{close();return fn()});
   choose('More tools',stack(go('Search tasks',searchBox),go('Reminders',notifications),undo.length?go('Undo: '+undo.at(-1).label,()=>travel(false)):'',
     go('Full board with lists and labels',()=>view('Board')),go('Table',()=>view('Table')),go('Calendar',()=>view('Calendar')),go('Timeline',()=>view('Timeline')),go('Dashboard',()=>view('Dashboard')),
     go('Planner and focus time',()=>toggle('Planner')),go('Archive',archive),go('Automation',automation),go('Templates',()=>templates()),
     small('Nothing was removed. In the full board, press ‹ Simple to come back here.')));
 }
 function taskForm(id='',stage='To do'){
   must(allowed(),'Sign in to view your tasks.');
   const a=id?d.get(id):{title:'',date:'',notes:'',status:stage,category:p.cat&&p.cat!=='All'?p.cat:p.lastCat||'Personal'},m=id?d.meta(id):{};
   must(a&&!m.archived,'Unavailable card');
   const radios=(label,name,items,value)=>`<fieldset class="sb-pick"><legend>${label}</legend><div>${items.map(([k,n])=>`<label><input type="radio" name="${name}" value="${esc(k)}" ${k===value?'checked':''}><span>${esc(n)}</span></label>`).join('')}</div></fieldset>`;
   const cats=[['School','School'],['Work','Work'],['Personal','Personal'],...(a.category==='All'?[['All','Both']]:[])];
   const node=dialog(id?'Edit task':'New task',inp('Task','title',a.title,'text','required maxlength="1000" autocomplete="off"'+(id?'':' autofocus'))+
     row(inp('Due','date',a.date,'date'),select('Repeats','repeat',[['','Never'],['Daily','Every day'],['Weekly','Every week'],['Monthly','Every month'],['Yearly','Every year']],m.repeat||''))+
     radios('Column','status',[['To do','To do'],['In progress','Doing'],['Waiting','Waiting'],['Done','Done']],a.status||'To do')+
     radios('Category','category',cats,a.category||'Work')+area('Notes','notes',a.notes,3)+
     (id?row(btn('Delete',()=>removeTask(id),'sb-delete'),'<span class="grow"></span>',btn('More details',()=>{close();details(id)},'subtle','Checklist, reminder, labels and more')):''),async v=>{
       const title=v.title.trim();must(title,'Enter a task name.');must(v.date||!v.repeat,'Pick a due date for a repeating task.');
       if(m.time&&v.date)easternInstant(v.date+'T'+m.time);
       const attrs={title,date:v.date,category:v.category,notes:v.notes};
       const same=id&&Object.keys(attrs).every(k=>attrs[k]===(a[k]??''))&&v.repeat===(m.repeat||'')&&v.status===a.status;
       if(same){close();return}
       const plan=(u,k)=>{
         const x=u.meta(k);
         if(v.repeat){if(v.repeat!==m.repeat||v.date!==a.date){x.repeat=v.repeat;x.anchor=v.date;delete x.nextDue;delete x.last}}
         else for(const f of ['repeat','anchor','nextDue','last'])delete x[f];
         if(!v.date)for(const f of ['time','start','reminder'])delete x[f];
         else if(x.start&&x.start>v.date)delete x.start;
       };
       if(id)await change('Saved task',u=>{must(u.get(id),'This task was removed on another device.');Object.assign(u.get(id),attrs);plan(u,id);if(v.status!==u.get(id).status)u.status(id,v.status)},id,v.status!==a.status?(v.status==='Done'?'complete':'move'):v.date!==a.date?'date':'edit');
       else{p.lastCat=v.category;await change('Added task',u=>{const k=u.add(title,u.fallback(v.status),undefined,{...attrs,status:v.status});plan(u,k);return k},'','create')}
       if(layers.at(-1)?.node===node)close();
       if(!id&&p.cat&&p.cat!=='All'&&p.cat!==v.category){p.cat='All';paint()}
     },id?'Save':'Add task');
   node.classList.add('sb-form');
 }
 async function removeTask(id){
   const layer=layers.at(-1);
   // Undo is offered straight after, so this only asks when undo can't be shown.
   if(typeof MyLifeMoves==='undefined'&&!confirm('Delete this task?'))return;
   must(layers.at(-1)===layer&&layer.rev===signature(),'Tasks changed. Review the latest version.');
   await change('Deleted task',u=>u.remove(id));close(true);
   if(typeof MyLifeMoves!=='undefined')MyLifeMoves.offer('Task deleted.',async()=>{await travel(false);notify('Restored.')});
   else notify('Task deleted.');
 }
 function menu(){choose('Board menu',stack(small('Private · Only you'),small(b.description||'No description'),btn('Board settings',()=>boardForm(b)),btn('Lists and sorting',()=>choose('Lists',stack(...lists().map(l=>btn(l.name,()=>listMenu(l))),btn('Add list',()=>listForm())))),btn('Labels and fields',definitions),btn('Templates',()=>templates()),btn('Archive',archive),btn('Activity',()=>activity()),btn('Automation',automation),btn('Tools and exports',toolsMenu),btn('Multi-board views',()=>savedForm()),btn('Help and preferences',help),row(btn('Undo',()=>{close();return travel(false)}),btn('Redo',()=>{close();return travel(true)}))))}
 function switchContent(){
   const link=x=>btn((x.star?'★ ':'')+x.name,()=>switchTo(x.id),x.id===b?.id?'chosen':'');
   const group=(name,body)=>'<details open><summary>'+esc(name)+'</summary><div class="'+(p.grid?'tiles':'ts')+'">'+body+'</div></details>';
   return '<div class="ts pad">'+inp('Find board','find','','search',hook((e,el)=>{el.closest('.pad').querySelectorAll('details button').forEach(x=>x.hidden=!x.textContent.toLowerCase().includes(el.value.toLowerCase()))},'input'))+
     row(btn('＋ Board',()=>boardForm()),btn('＋ Group',()=>groupForm()),btn(p.grid?'List':'Grid',()=>{p.grid=!p.grid;close(true);paint();if(!p.pin||mobile)switcher()}),mobile?'':btn(p.pin?'Unpin':'Pin',()=>{p.pin=!p.pin;close(true);paint()}))+
     group('Favourites',boards().filter(x=>x.star).map(link).join(''))+group('Recent',p.recent.map(k=>by(boards(),k)).filter(Boolean).map(link).join(''))+
     d.t.groups.map(g=>group(g.name,boards().filter(x=>x.group===g.id).map(link).join('')+btn('Edit group',()=>groupForm(g),'subtle'))).join('')+
     group('Saved views',d.t.views.map(v=>row(btn(v.name,()=>{close(true);view(v.view);p.saved=v.id;paint()}),icon('✎',()=>savedForm(v),'Edit view'))).join('')+btn('＋ Multi-board view',()=>savedForm()))+
     group('Closed boards',d.t.boards.filter(x=>x.closed).map(x=>btn(x.name,()=>boardForm(x))).join(''))+'</div>';
 }
 function switcher(){choose('Switch boards',switchContent())}
 function deleteConfirm(kind,detail,fn){
   const title='Delete '+kind;
   dialog(title,small(detail+' This is permanent. Undo will be cleared.')+btn('Download backup',backup)+check('I understand this cannot be undone','yes'),async v=>{
     must(v.yes,'Confirm deletion first.');
     if(kind==='board'||kind==='list'){
       const layer=layers.at(-1);
       if(!await MyLifeMotion.confirmRemoval(title+'?',detail+' This cannot be undone.'))return;
       must(layers.at(-1)===layer&&layer.rev===signature(),'Tasks changed. Review the latest version.');
     }
     await change('Permanent deletion',fn,'','',null,true);close(true);
   },'Delete permanently');
 }
 function backup(){download('MyLife-before-change.json',JSON.stringify(state),'application/json')}
 function groupForm(g){
   ask('Board group',inp('Group name','name',g?.name,'text','required')+(g&&!d.t.boards.some(x=>x.group===g.id)&&d.t.groups.length>1?check('Remove empty group','remove'):''),
   v=>change('Group settings',u=>{if(v.remove)u.t.groups=u.t.groups.filter(x=>x.id!==g.id);else if(g)by(u.t.groups,g.id).name=v.name;else u.t.groups.push({id:uid(),name:v.name})}).then(()=>close(true)));
 }
 const colorPick=(name,v=0)=>select('Colour',name,colors.map((c,i)=>[i,['Ocean','Pine','Violet','Rose','Amber','Teal','Berry','Dusk','Olive','Slate'][i]]),v);
 function boardForm(x,source){
   const n=x?d.cards.filter(a=>d.parent(a.id)===x).length:0;
   const fields=inp('Board name','name',x?.name,'text','required maxlength="100"')+area('Description','description',x?.description)+row(select('Board group','group',opts(d.t.groups),x?.group||b?.group),colorPick('color',x?.color))+
     inp('Collection','collection',x?.collection)+(!x?select('Start with','from',['Blank','Personal','University','Project',...boards().map(z=>[z.id,(z.template?'Template · ':'')+z.name])],source?.id||'Blank')+small('Board copies omit archived cards, comments, assignments and activity.') :
     row(inp('Position','pos',d.t.boards.indexOf(x)+1,'number','min="1"'),check('Star','star',x.star),check('Watch','watch',x.watch),check('Use as template','template',x.template))+
     row(btn('Copy board',()=>boardForm(null,x)),btn(x.closed?'Reopen':'Close board',async()=>{if(confirm((x.closed?'Reopen':'Close')+' board with '+n+' cards?')){await change('Board visibility',u=>by(u.t.boards,x.id).closed=!x.closed);close(true)}}),x.closed?btn('Delete permanently',()=>deleteConfirm('board',n+' cards, including archives.',u=>{
       for(const a of [...u.cards])if(u.parent(a.id)?.id===x.id)u.remove(a.id);
       u.t.lists=u.t.lists.filter(l=>l.board!==x.id);u.t.boards=u.t.boards.filter(y=>y.id!==x.id);
     }),'danger'):''));
   ask(x?'Board settings · Private':'New private board',fields,async v=>{
     const id=await change('Board settings',u=>{
       const y=x?by(u.t.boards,x.id):M.board(v.name,v.group);
       Object.assign(y,{name:v.name,description:v.description,color:+v.color,collection:v.collection,group:v.group,star:!!v.star,watch:!!v.watch,template:!!v.template});
       if(x){reorder(u.t.boards,y,+v.pos-1);return y.id}
       u.t.boards.push(y);
       const src=by(u.t.boards,v.from);
       if(src){
         y.fields=copy(src.fields);y.labels=copy(src.labels);
         for(const l of u.t.lists.filter(l=>l.board===src.id&&!l.archived))copyList(u,l,y.id,true);
       }else for(const name of ({Personal:['Today','This week','Later'],University:['Reading','Assignments','Review','Finished'],Project:['Backlog','Doing','In review','Shipped'],Blank:['To do']}[v.from]))u.t.lists.push({name,id:uid(),board:y.id});
       return y.id;
     });close(true);if(!x)switchTo(id);
   });
 }
 function reorder(a,x,i){a.splice(a.indexOf(x),1);a.splice(Math.max(0,i),0,x)}
 function copyList(u,l,dest,omit=false){
   const target={...l,id:uid(),board:dest};delete target.status;u.t.lists.push(target);
   for(const a of u.rows(l.id))u.move(a.id,target.id,undefined,true,omit);
 }
 function listForm(l){
   ask('List settings',inp('Name','name',l?.name,'text','required')+row(colorPick('color',l?.color),inp('Position','pos',l?lists().indexOf(l)+1:lists().length+1,'number','min="1"'))+
     (l?check('Watch list','watch',l.watch)+(l.status?small('Linked to Classic status “'+l.status+'”.'):select('Board','board',opts(boards()),b.id)):''),
   async v=>{await change('List settings',u=>{
     const y=l?u.list(l.id):{id:uid(),board:b.id};if(!l)u.t.lists.push(y);
     if(v.board&&v.board!==b.id){
       const tmp={...y,id:uid(),board:v.board};u.t.lists.push(tmp);
       for(const a of u.rows(l.id,true)){const before=u.meta(a.id).archived;u.move(a.id,tmp.id);u.meta(a.id).list=y.id;u.meta(a.id).archived=!!before}
       u.t.lists.pop();y.board=v.board;
     }
     Object.assign(y,{name:v.name,color:+v.color,watch:!!v.watch});
     const peers=u.t.lists.filter(z=>z!==y&&z.board===y.board&&!z.archived);
     u.t.lists.splice(u.t.lists.indexOf(y),1);const before=peers[+v.pos-1];u.t.lists.splice(before?u.t.lists.indexOf(before):u.t.lists.length,0,y);
   });close(true)});
 }
 function listMenu(l){
   const ids=d.rows(l.id).map(a=>a.id);
   const act=(name,fn)=>btn(name,async()=>{await change(name,u=>fn(u,u.list(l.id)));close(true)});
   choose(l.name,stack(btn('Edit list',()=>listForm(l)),btn('Add at top',()=>{close();quickAdd(l.id,0)}),
     btn('Copy list',()=>ask('Copy list',select('To board','dest',opts(boards()),b.id),async v=>{await change('Copy list',u=>copyList(u,u.list(l.id),v.dest));close(true)})),
     act('Collapse / expand',(u,y)=>y.fold=!y.fold),act('Collapse all',u=>u.t.lists.filter(x=>x.board===b.id).forEach(x=>x.fold=true)),act('Expand all',u=>u.t.lists.filter(x=>x.board===b.id).forEach(x=>x.fold=false)),
     row(...['title','date','created'].map(k=>act('Sort by '+k,u=>L.sort(u,l.id,k)))),
     btn('Move all '+ids.length,()=>moveDialog(ids)),btn('Automation',automation),
     btn('Archive all cards',async()=>{if(confirm('Archive '+ids.length+' cards?')){await change('Archive cards',u=>ids.forEach(id=>u.meta(id).archived=true));close(true)}}),
     btn('Archive list',async()=>{if(confirm('Hide list with '+ids.length+' cards?')){await change('Archive list',u=>u.list(l.id).archived=true);close(true)}})));
 }
 function quickAdd(lid=lists()[0]?.id,at,date=''){
   ask('New card',area('Title · paste multiple lines to add several','title')+select('Destination','dest',[['inbox','Inbox'],...destinations()],lid)+inp('Due','date',date,'date')+area('Notes','notes'),v=>create(v.title,v.dest,at,{date:v.date,notes:v.notes}),'Add');
 }
 async function create(text,lid,at,fields={}){
   const lines=text.split(/\r?\n/).filter(x=>x.trim());
   must(lines.length,'Enter a title.');
   const names=lines.length>1&&confirm('Create '+lines.length+' cards? Cancel keeps one multiline card.')?lines:[text];
   await change('Added card',u=>{
     let id;names.forEach((s,i)=>{id=u.add(s,lid,at==null?undefined:at+i,fields);if(u.active(id))L.trigger(u,id,'create')});return id;
   });
 }
 function composer(lid){
   return `<div class="composer"><textarea aria-label="New card" name="${lid}" rows="2" placeholder="Enter a title…" ${hook((e,el)=>{
     if(e.isComposing)return;
     if(e.key==='Escape'){e.preventDefault();el.value='';el.parentNode.hidden=el.name!=='inbox'}
     if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();return submitComposer(el)}
   },'keydown')}></textarea>${btn('Add card',(e,el)=>submitComposer(el.previousElementSibling),'primary')}${icon('×',(e,el)=>{el.parentNode.hidden=lid!=='inbox';el.parentNode.querySelector('textarea').value=''},'Cancel')}</div>`;
 }
 async function submitComposer(el){
   const name=el.name;await create(el.value,name);
   scroll['draft-'+name]='';const field=root().querySelector('textarea[name="'+name+'"]');
   if(field){field.value='';field.parentNode.hidden=false;field.focus()}
 }
 function cardTag(m,x){
   return (m.labels||[]).map(k=>by(x?.labels||[],k)).filter(Boolean).map((l,i)=>`<span class="tag" title="${esc(l.name||'Label')}" style="--tag:${swatches[l.color]||'#888'}">${p.symbols?'◆'+(l.color+1)+' ':''}${p.compact?'':esc(l.name)}</span>`).join('');
 }
 function flip(id){
   return change('Completion',u=>{const done=u.get(id).status==='Done';u.status(id,done?u.meta(id).previous||'To do':'Done')},id,d.get(id).status==='Done'?'edit':'complete');
 }
 function face(a,mirror){
   const id=a.id,m=d.meta(id),x=d.parent(id),done=a.status==='Done',items=(m.checks||[]).flatMap(c=>c.items);
   const due=items.filter(i=>!i.done&&i.date).map(i=>i.date).sort()[0],count=k=>m[k]?.length;
   const badges=[m.repeat&&'↻ '+m.repeat,a.notes&&'≡ Notes',count('comments')&&'◯ '+count('comments'),count('files')&&'Files '+count('files'),count('links')&&'↗ '+count('links'),items.length&&'☑ '+items.filter(i=>i.done).length+'/'+items.length,due&&'Next '+due.slice(5),m.watch&&'◉',m.me&&'● Me',a.category==='All'?'Work & Personal':a.category||'Work',a.priority!=='Normal'&&a.priority,...(x?.fields||[]).filter(f=>f.front&&m.values?.[f.id]!=null).map(f=>f.name+' '+m.values[f.id])].filter(Boolean);
   const age=x?.aging&&(m.edited||m.created)&&M.days(m.edited||m.created,d.day)>13;
   if(m.kind==='divider')return '<div class="tr"><hr>'+icon('•••',()=>quick(id),'Divider options')+'</div>';
   const pick=(e)=>{if(e.ctrlKey||e.metaKey||e.shiftKey)selectCard(id,e.shiftKey);else details(id)};
   return `<article tabindex="0" aria-label="${esc(a.title)}" data-card="${id}" draggable="${!mirror&&!mobile}" class="face ${selected.includes(id)?'picked':''} ${done?'finished':''} ${m.full?'full':''}" style="--cover:${m.cover?ink(+m.cover-1):'transparent'}" ${hook(pick)} ${hook(e=>{e.preventDefault();quick(id,mirror)},'contextmenu')} ${hook(()=>hover=id,'focus')} ${hook(()=>hover=id,'mouseenter')}>
    ${m.coverImage?imageLabel(m.coverImage,'cover'):m.cover?'<div class="cover"></div>':''}
    ${m.stickerImage?imageLabel(m.stickerImage,'sticker'):''}${mirror?small('↪ '+x.name):''}${cardTag(m,x)}
    <div class="title">${!m.kind&&!p.noCheck?icon(done?'✓':'',()=>flip(id),done?'Reopen':'Complete','circle'):''}<strong>${esc(m.sticker||'')} ${esc(a.title)}</strong>${icon('•••',()=>quick(id,mirror),'Quick edit','pencil')}</div>
    ${m.kind?small(m.kind):`<div class="badges">${a.date?'<span class="due '+L.due(a,m,d.day)+'">'+esc((done?'✓ ':L.due(a,m,d.day)==='late'?'Overdue · ':'')+a.date.slice(5)+(m.time?' '+timeLabel(m.time):''))+'</span>':''}${badges.map(small).join('')}${age?small('Idle since '+(m.edited||m.created)):''}</div>`}
   </article>`;
 }
 function column(l){
   const all=d.rows(l.id),rows=all.filter(a=>(d.meta(a.id).kind!=='template'||b.showTemplates)&&matches(a));
   const mirrors=d.t.mirrors.filter(x=>x.list===l.id);
   const head=row(btn(l.name,()=>l.fold?change('Expand list',u=>u.list(l.id).fold=false):listForm(l),'boardname'),small(rows.length),icon('•••',()=>listMenu(l),'List actions'));
   return `<section class="lane ${l.fold?'fold':''}" data-lane="${l.id}" style="--stripe:${ink(l.color??lists().indexOf(l)%10)}">
    <header draggable="${!mobile}" data-list="${l.id}">${head}</header>${l.fold?'':`<div class="pile" data-scroll="${l.id}" data-drop="${l.id}" ${hook(e=>{if(!e.target.closest('article'))quickAdd(l.id)},'dblclick')}>
    ${rows.map(a=>'<div class="gap" '+hook(()=>quickAdd(l.id,all.indexOf(a)),'dblclick')+'></div>'+face(a)).join('')}
    ${mirrors.map(m=>d.active(m.source)&&matches(d.get(m.source))?face(d.get(m.source),m):!d.active(m.source)?btn('Unavailable mirror · Remove',()=>removeMirror(m)):'').join('')}
    ${!rows.length&&!mirrors.length?small(all.length?'No matching cards':'Drop a card here'):''}</div>
    ${composer(l.id).replace('<div class="composer"','<div hidden class="composer"')}
    ${row(btn('＋ Add a card',(e,el)=>{const c=el.closest('.lane').querySelector('.composer');c.hidden=false;c.querySelector('textarea').focus()},'grow subtle'),icon('▣',()=>templates(l.id),'From template'))}`}</section>`;
 }
 function selectCard(id,range){
   const a=selected.at(-1);
   if(a&&range&&d.meta(a).list===d.meta(id).list){
     const ids=d.rows(d.meta(id).list).filter(x=>matches(x)&&d.active(x.id)).map(x=>x.id);
     const [i,j]=[ids.indexOf(a),ids.indexOf(id)].sort((x,y)=>x-y);selected=ids.slice(i,j+1).slice(0,20);
   }else if(selected.includes(id))selected=selected.filter(x=>x!==id);
   else{must(selected.length<20,'Select up to 20 cards');selected.push(id)}
   paint();
 }
 function moveDialog(ids,mode='Move'){
   must(ids.length,'No cards to move');
   const id=ids[0],m=d.meta(id);
   ask('Move or copy · '+ids.length,select('Action','mode',d.active(id)?['Move','Copy','Mirror']:['Move','Copy'],mode)+select('Destination','dest',destinations(),m.list)+inp('Position · blank for end','at','','number','min="1"')+
     small('Labels and populated fields match by name and type. Missing definitions and options are added. Incompatible types block the change. Comments, links and personal assignment travel with cards. Mirrors only reference the source.'),
     async v=>{await batch(ids,v.dest,v.at?+v.at-1:undefined,v.mode);close(true)});
 }
 async function batch(ids,dest,at,mode='Move'){
   const ordered=[...ids].sort((i,j)=>d.meta(i).list===d.meta(j).list?d.meta(i).order-d.meta(j).order:0);
   await change(mode+' cards',u=>{
     const anchor=u.rows(dest,true).filter(a=>mode!=='Move'||!ids.includes(a.id))[at]?.id;
     for(const id of ordered){
       if(mode==='Mirror'){
         must(u.active(id)&&!u.t.mirrors.some(m=>m.list===dest&&m.source===id),'Duplicate or inaccessible mirror');
         u.t.mirrors.push({id:uid(),list:dest,source:id});continue;
       }
       const i=anchor?u.rows(dest,true).filter(x=>mode==='Copy'||x.id!==id).findIndex(x=>x.id===anchor):undefined;
       const target=u.move(id,dest,i,mode==='Copy');if(u.active(target))L.trigger(u,target,mode==='Copy'?'create':'move');
     }
   },ids[0],'',target=>batch([target],dest,at,mode));selected=[];paint();
 }
 const removeMirror=m=>change('Remove mirror',u=>u.t.mirrors=u.t.mirrors.filter(x=>x.id!==m.id));
 function quick(id,mirror){
   const a=d.get(id),m=d.meta(id);
   const act=(name,fn)=>btn(name,()=>{close();return fn()});
   choose('Quick edit',stack(heading(a.title),act('Open card',()=>details(id)),act('Edit title',()=>rename(id)),act('Device files and covers',()=>attachments(id)),
     row(act('Move',()=>moveDialog([id])),act('Copy',()=>moveDialog([id],'Copy')),d.active(id)?act('Mirror',()=>moveDialog([id],'Mirror')):''),
     mirror?act('Remove mirror',()=>removeMirror(mirror)):'',d.active(id)?act('Select / deselect',()=>selectCard(id)):'',
     m.kind?act('Convert to task',()=>change('Convert',u=>{delete u.meta(id).kind;u.get(id).status=u.list(m.list)?.status||'To do'},id)):
     row(act('Dates',()=>details(id,true,'date')),act('Checklist',()=>details(id,true,'checklist'))),
     act('Archive source',()=>archiveOne(id))));
 }
 function rename(id){ask('Edit title',inp('Title','title',d.get(id).title,'text','required'),v=>editOne(id,{title:v.title}))}
 function editOne(id,patch,extra={},event='edit'){
   return change('Edit card',u=>{must(!('title' in patch)||patch.title.trim(),'Title required');Object.assign(u.get(id),patch);Object.assign(u.meta(id),extra);if(extra.me)u.meta(id).watch=true},id,event,k=>{must(d.parent(k)===d.parent(id),'Repeat within this board');return editOne(k,patch,extra,event)});
 }
 async function archiveOne(id,flag=true){
   const collapse=flag&&MyLifeMotion.removal(root()?.querySelector('.face[data-card="'+CSS.escape(id)+'"]'));
   await change(flag?'Archive card':'Restore card',u=>u.meta(id).archived=flag,id,'',k=>archiveOne(k,flag));
   if(collapse)collapse();
 }
 function archive(){
   const archived=d.cards.filter(a=>d.meta(a.id).archived&&(own(a.id)||d.meta(a.id).list==='inbox'));
   const html=inp('Find archived items','q','','search',hook((e,el)=>el.parentNode.parentNode.querySelectorAll('.tr').forEach(x=>x.hidden=!x.textContent.toLowerCase().includes(el.value.toLowerCase())),'input'))+
     btn('Archive completed',async()=>{const ids=boardRows(b).filter(a=>a.status==='Done').map(a=>a.id);if(confirm('Archive '+ids.length+' completed cards?')){await change('Archive completed',u=>ids.forEach(id=>u.meta(id).archived=true));close(true)}})+
     lists(b,true).filter(l=>l.archived).map(l=>row(btn('Restore list · '+l.name,async()=>{await change('Restore list',u=>u.list(l.id).archived=false);close(true)}),btn('Delete',()=>deleteConfirm('list',d.rows(l.id,true).length+' cards including archived items.',u=>{
       for(const a of u.rows(l.id,true))u.remove(a.id);u.t.lists=u.t.lists.filter(x=>x.id!==l.id);
     })))).join('')+
     archived.map(a=>row(btn('Restore · '+a.title,async()=>{if(d.list(d.meta(a.id).list)?.archived)return moveDialog([a.id]);await archiveOne(a.id,false);close(true)}),btn('Delete',()=>deleteConfirm('card',a.title,u=>u.remove(a.id))))).join('');
   choose('Archive',html);
 }
 function templates(lid=lists()[0]?.id){
   choose('Templates',stack(btn('Show / hide templates',async()=>{await change('Show templates',u=>by(u.t.boards,b.id).showTemplates=!b.showTemplates);close(true)}),
     ...d.cards.filter(a=>own(a.id)&&d.meta(a.id).kind==='template'&&!d.meta(a.id).archived).map(a=>row(btn('Use · '+a.title,async()=>{
       await change('Use template',u=>{const id=u.move(a.id,lid,undefined,true,true),m=u.meta(id);delete m.kind;delete m.start;delete m.time;delete m.repeat;delete m.reminder;delete m.anchor;u.get(id).date='';u.get(id).status=u.list(lid).status||'To do';for(const c of m.checks||[])for(const i of c.items){i.done=false;i.date=''}return id});close(true);
     }),btn('Edit',()=>details(a.id)))),small('Mark a card as a template in its details. New cards start without deadlines or checklist progress.')));
 }
 function definitions(){
   const item=(x,isField)=>row(btn(x.name||'Unnamed',()=>define(x,isField)),isField?small(x.type):cardTag({labels:[x.id]},b),
     btn('Remove',async()=>{const n=d.cards.filter(a=>own(a.id)&&(isField?x.id in (d.meta(a.id).values||{}):d.meta(a.id).labels?.includes(x.id))).length;
       if(!confirm('Remove from '+n+' cards, including archives?'))return;
       await change('Remove definition',u=>{
         const y=by(u.t.boards,b.id),k=isField?'fields':'labels';y[k]=y[k].filter(z=>z.id!==x.id);
         for(const a of u.cards)if(u.parent(a.id)===y){const m=u.meta(a.id);if(isField&&m.values)delete m.values[x.id];else if(m.labels)m.labels=m.labels.filter(k=>k!==x.id)}
       });close(true)}));
   choose('Labels and fields',stack(btn('＋ Label',()=>define()),...b.labels.map(x=>item(x)),btn('＋ Field',()=>define(null,true)),...b.fields.map(x=>item(x,true))));
 }
 function define(x,field=false){
   const key=field?'fields':'labels';
   ask(field?'Custom field':'Board label',inp('Name','name',x?.name,'text',field?'required maxlength="25"':'maxlength="50"')+
    (field?(x?small(x.type+' · type locked'):select('Type','type',['Text','Checkbox','Date','Number','Dropdown'],'Text'))+area('Dropdown options · one per line','options',x?.options.join('\n'))+check('Show on front','front',x?.front):
      '<div class="palette">'+[...swatches,'transparent'].map((c,i)=>`<label style="background:${c}"><input type="radio" name="color" value="${i}" aria-label="Colour ${i+1}" ${i===(x?.color??0)?'checked':''}></label>`).join('')+'</div>')+
    inp('Position','pos',x?b[key].indexOf(x)+1:b[key].length+1,'number','min="1"'),async v=>{
      await change('Update definition',u=>{
        const defs=by(u.t.boards,b.id)[key],obj=x?by(defs,x.id):{id:uid()};
        if(field){
          must(!defs.some(y=>y.id!==obj.id&&y.name===v.name),'Choose a unique field name.');
          const options=[...new Set(v.options.split('\n').filter(Boolean))];
          must(options.length<=50,'Maximum 50 options.');
          if(x?.type==='Dropdown')must(!u.cards.some(a=>u.parent(a.id)?.id===b.id&&u.meta(a.id).values?.[x.id]&&!options.includes(u.meta(a.id).values[x.id])),'An option is still in use.');
          Object.assign(obj,{type:x?.type||v.type,options,front:!!v.front});
        }else obj.color=+v.color;
        obj.name=v.name;if(!x)defs.push(obj);reorder(defs,obj,+v.pos-1);
      });close(true);
   });
 }
 function fileLabel(id){
   return '<button type="button" data-file="'+esc(id)+'" data-action="download">Missing on this device</button>';
 }
 function imageLabel(id,cls){return '<div class="'+cls+' missing" data-file="'+esc(id)+'"><small class="missing-note">Image missing here</small></div>'}
 async function localFile(id,usage){
   const node=ask('Device-only '+usage,small('Optional. Files remain on this browser for your account. Other devices see a missing-file label. Maximum 2 MiB each, 25 files. Export or clean up under Tools.')+
   '<input name="upload" type="file" required '+(usage==='file'?'':'accept="image/png,image/jpeg,image/webp"')+'>'+check('Store on this device','opt'),async(v,f)=>{
     must(v.opt,'Opt in to device storage.');
     const owner=user,boardId=b?.id;
     const key=await TodoFiles.put(owner,f.get('upload'),usage);
     try{
       must(user===owner,'Account changed.');
       await change('Attach device file',u=>{
         if(usage==='background')by(u.t.boards,boardId).image=key;
         else if(usage==='file')(u.meta(id).files??=[]).push(key);
         else u.meta(id)[usage+'Image']=key;
       },id);close(true);
     }catch(e){await TodoFiles.remove(owner,key);throw e}
   },'Attach');
 }
 function attachments(id){
   const m=d.meta(id);
   choose('Device files',stack(...['file','cover','sticker'].map(k=>btn('Attach '+k,()=>localFile(id,k))),
     ...[...(m.files||[]),m.coverImage,m.stickerImage].filter(Boolean).map(k=>row(fileLabel(k),btn('Detach',async()=>{
       await change('Detach file',u=>{const obj=u.meta(id);obj.files=(obj.files||[]).filter(i=>i!==k);if(k===obj.coverImage)delete obj.coverImage;if(k===obj.stickerImage)delete obj.stickerImage},id);close(true);
     })))));
 }
 async function manageFiles(){
   const ids=await TodoFiles.keys(user);
   const used=new Set([...d.cards.flatMap(a=>{const m=d.meta(a.id);return [...(m.files||[]),m.coverImage,m.stickerImage]}),...d.t.boards.map(x=>x.image)]);
   choose('Device files',stack(small('Download before deleting. Deletion affects all local references including copied cards and older backups.'),
     ...ids.map(k=>row(fileLabel(k),small(used.has(k)?'In use':'Unused'),btn('Delete',async()=>{if(confirm('Delete this file permanently from this browser?')){await TodoFiles.remove(user,k);close(true);paint()}})))));
 }
 function details(id,push=true,focus='title'){
   must(allowed()&&d.get(id)&&!d.meta(id).archived,'Unavailable card');
   hover=id;
   const original=copy(d.get(id)),m=copy(d.meta(id)),x=d.parent(id),inbox=!x;
   const vals=m.values||{},checks=m.checks??=[],comments=m.comments??=[],links=m.links??=[];
   let hide=false;
   const labels=x?x.labels.map(l=>check(l.name||'Label '+(l.color+1),'lab'+l.id,m.labels?.includes(l.id))).join(''):'';
   const fields=x?x.fields.map(f=>{
     const k='field'+f.id,v=vals[f.id]??'';
     return f.type==='Checkbox'?check(f.name,k,v):f.type==='Dropdown'?select(f.name,k,['',...f.options],v):inp(f.name,k,v,f.type.toLowerCase(),'step="any"');
   }).join(''):'';
   const inkCover=select('Cover','cover',[['','None'],...colors.map((c,i)=>[i+1,['Blue','Green','Purple','Red','Orange','Teal','Pink','Navy','Olive','Grey'][i]])],m.cover||'');
   const activityRows=d.t.log.filter(r=>r.card===id).map(r=>small('Me · '+r.label+' · '+r.time)).join('');
   const html=row(inp('Title','title',original.title,'text','required'),select('List','list',inbox?[['inbox','Inbox'],...destinations()]:destinations(),m.list))+
     row(btn('Dates',()=>form.date.focus()),btn('Checklist',()=>form.checklist.focus()),x?btn('Labels',()=>node.querySelector('.labels').scrollIntoView()):'',btn('Comment',()=>form.comment.focus()),btn('Copy link',()=>copyLink(id)))+
     row(check('Completed','done',original.status==='Done'),select('Category','category',['School','Work','Personal','All'],original.category||'Work'),select('Priority','priority',['High','Normal','Low'],original.priority),x?check('Assign to me','me',m.me)+check('Watch','watch',m.watch):'')+
     '<div class="labels tr">'+labels+'</div>'+
     row(inp('Start','start',m.start,'date'),inp('Due date','date',original.date,'date'),inp('Eastern time','time',m.time,'time'),select('Reminder','reminder',[['','None'],['0','At due time'],['15','15 min before'],['60','1 hour before'],['1440','1 day before']],m.reminder||''),select('Repeat','repeat',['','Daily','Weekly','Monthly','Yearly'],m.repeat||''))+
     '<small data-preview></small>'+small((m.history||[]).map(h=>'✓ '+h.date).join(' · '))+
     area('Description · Markdown or / to insert','notes',original.notes,4)+row(btn('Preview',()=>choose('Preview',L.markdown(form.notes.value))),btn('Insert formatting',()=>insert()))+
     '<div class="checklists ts"></div>'+row(inp('New checklist','checklist'),btn('＋ Checklist',()=>{checks.push({name:form.checklist.value||'Checklist',id:uid(),items:[]});form.checklist.value='';draw()}),btn('Hide / show checked',()=>{hide=!hide;draw()}))+
     '<details><summary>Attachments, cover and sticker</summary>'+row(inkCover,check('Full cover','full',m.full),select('Sticker','sticker',['','⭐','💡','🎯','📌','🌱','🔥','📚','🏆'],m.sticker))+
     (m.files||[]).map(fileLabel).join('')+small('Add device files through Quick edit → Device files and covers.')+links.map((a,i)=>row('<a target="_blank" rel="noopener noreferrer" href="'+esc(a.url)+'">'+esc(a.url)+'</a>',check('Remove','remove'+i,false))).join('')+
     inp('Attach link · no preview request','url','','url')+'</details>'+
     (x?'<details><summary>Fields, prerequisites and card type</summary>'+row(fields)+select('Must finish first','needs',active().filter(a=>a.id!==id).map(a=>[a.id,a.title]),m.needs||[],null,'multiple')+
     select('Type','kind',[['','Task'],['template','Template'],['divider','Divider'],['link','Link'],['board','Board link']],m.kind||'')+inp('Link destination','target',m.url,'url')+select('Linked board','boardLink',[['','None'],...opts(boards())],m.boardLink)+small('Templates keep the original completion state. Copies start fresh.')+'</details>':'')+
     (m.url?'<a rel="noopener noreferrer" target="_blank" href="'+esc(m.url)+'">Open link</a>':'')+
     (m.kind==='board'&&by(boards(),m.boardLink)?btn('Open linked board',()=>switchTo(m.boardLink)):'')+
     '<details><summary>Location</summary>'+inp('Location','place',m.place)+row(inp('Latitude','lat',m.lat,'number','step="any" min="-90" max="90"'),inp('Longitude','lng',m.lng,'number','step="any" min="-180" max="180"'))+'</details>'+
     heading('Comments')+comments.map((c,i)=>'<div id="note-'+esc(c.id)+'">'+small('Me · '+c.time)+area('Edit comment','text'+i,c.text,2)+row(check('♥','heart'+i,c.heart),check('Remove','del'+i,false),btn('Copy link',()=>copyLink(id,c.id)))+'</div>').join('')+
     area('Add comment','comment','',2)+'<details><summary>Activity · latest 100 changes across To Do</summary>'+stack(activityRows)+'</details>'+
     row(btn('Print',()=>printCards([original],true)),btn('More actions',()=>{close();quick(id)}),...((x?.rules||[]).filter(r=>r.enabled&&r.type==='Card button'&&!r.hidden&&!x.off).map(r=>btn(r.name,()=>runRule(r,[id])))));
   // Include in-memory checklist ticks and ordering, which FormData alone omits.
   const draftKey=f=>JSON.stringify([Array.from(f),checks]);
   const node=dialog('Card details',html,async(v,f)=>{
     if(draftKey(f)===initialDraft){close(true);return}
     const attrs={title:v.title.trim(),notes:v.notes,date:v.date,category:v.category,priority:v.priority};
     must(attrs.title,'Enter a title.');
     must(!v.start||!v.date||v.start<=v.date,'Start must be on or before due date.');
     must(v.date||!(v.time||v.repeat||v.reminder),'Set a due date or clear repeat, time and reminder.');
     if(v.time)easternInstant(v.date+'T'+v.time);
     if(v.url)must(M.safe(v.url),'Only http or https links are supported');

     if(v.kind==='link')must(M.safe(v.target),'Enter a safe web link');
     if(v.kind==='board')must(v.boardLink,'Choose a board');
     const updated=copy(m);
     for(const k of ['start','time','reminder','repeat','place','lat','lng','cover','sticker'])updated[k]=v[k];
     updated.full=!!v.full;
     if(v.repeat&&v.repeat!==m.repeat){updated.anchor=v.date;delete updated.nextDue;delete updated.last}
     if(!v.repeat){delete updated.anchor;delete updated.last;delete updated.nextDue}
     if(x){
       updated.kind=v.kind;updated.url=v.kind==='link'?v.target:'';updated.boardLink=v.boardLink;
       updated.me=!!v.me;updated.watch=!!v.watch||!!v.me&&!m.me;
       updated.labels=x.labels.filter(l=>v['lab'+l.id]).map(l=>l.id);updated.values={};
       for(const def of x.fields){
         const value=v['field'+def.id];if(value!==''||def.type==='Checkbox')updated.values[def.id]=def.type==='Checkbox'?!!value:def.type==='Number'?+value:value;
       }
     }
     updated.links=links.filter((_,i)=>!v['remove'+i]);if(v.url)updated.links.push({url:v.url});
     updated.comments=comments.map((c,i)=>({...c,text:v['text'+i],heart:!!v['heart'+i]})).filter((_,i)=>!v['del'+i]);
     if(v.comment.trim())updated.comments.push({text:v.comment,id:uid(),time:new Date().toISOString()});
     const done=!!v.done,was=original.status==='Done';
     const event=done&&!was?'complete':v.list!==m.list?'move':v.date!==original.date?'date':JSON.stringify(checks)!==JSON.stringify(d.meta(id).checks||[])?'checklist':JSON.stringify(updated.labels)!==JSON.stringify(m.labels)?'label':'field';
     await change('Saved details',u=>{
       must(u.get(id),'Card removed remotely.');
       Object.assign(u.get(id),attrs);u.t.meta[id]=updated;
       if(x){u.meta(id).needs=[];for(const k of f.getAll('needs'))u.link(id,k)}
       if(v.list!==m.list)u.move(id,v.list);
       if(done!==was&&!updated.kind&&u.get(id).status===original.status&&!(v.list!==m.list&&u.meta(id).last===u.day&&u.list(v.list)?.status==='Done'))u.status(id,done?'Done':m.previous||'To do');
     },id,event);
     close(true);
   },'Save card',true);
   const form=node.querySelector('form').elements;
   function insert(){
     choose('Insert formatting',stack(...['# Heading','**Bold**','*Italic*','~~Strike~~','- List','`Code`','```\nCode\n```','[Link](https://)'].map(s=>btn(s,()=>{close();form.notes.setRangeText(s,form.notes.selectionStart,form.notes.selectionEnd,'end');form.notes.focus()}))));
   }
   form.notes.onkeydown=e=>{if(e.key==='/'&&!e.isComposing&&(!form.notes.selectionStart||form.notes.value[form.notes.selectionStart-1]==='\n')){e.preventDefault();insert()}};
   function preview(){
     const a=form.date.value,r=form.repeat.value;
     node.querySelector('[data-preview]').textContent=a&&r?'Next '+M.next(m.repeat===r?m.anchor:a,r,[d.day,a,m.repeat===r?m.nextDue||m.anchor:a].sort().at(-1))+'. Anchored to the original date. Short months clamp to month end. Missed dates are skipped.':'';
   }
   form.date.oninput=form.repeat.onchange=preview;preview();
   function draw(){
     const host=node.querySelector('.checklists');
     const edit=(obj,k,type='text',name=k)=>inp(name,'item-'+k,obj[k],type,hook(e=>obj[k]=e.target.value,'input'));
     host.innerHTML=checks.map((c,n)=>{
       const done=c.items.filter(i=>i.done).length;
       return '<section>'+row(edit(c,'name','text','Checklist'),small(done+'/'+c.items.length+' · '+Math.round(100*done/(c.items.length||1))+'%'),btn('Copy',()=>{checks.push({...copy(c),id:uid(),items:c.items.map(i=>({...i,id:uid()}))});draw()}),btn('Delete',()=>{if(confirm('Remove checklist?')){checks.splice(n,1);draw()}}))+
         c.items.map((i,j)=>hide&&i.done?'':row(icon(i.done?'✓':'○',()=>{i.done=!i.done;draw()},'Check item'),edit(i,'name','text','Item'),edit(i,'date','date'),inbox?'':select('Owner','who',['','Me'],i.me?'Me':'',v=>i.me=!!v),
         icon('↑',()=>{if(j)reorder(c.items,i,j-1);else if(n)checks[n-1].items.push(...c.items.splice(j,1));draw()},'Move item up'),
         icon('↓',()=>{if(j===c.items.length-1&&checks[n+1])checks[n+1].items.unshift(...c.items.splice(j,1));else reorder(c.items,i,j+1);draw()},'Move item down'),
         icon('↗',async()=>{
           const next=copy(checks);next[n].items.splice(j,1);
           must(version===layers.at(-1).rev,'Changes received. Reopen first.');
           await change('Promote item',u=>{const fresh=u.add(i.name,m.list,u.rows(m.list,true).findIndex(a=>a.id===id)+1,{date:i.date||''});u.meta(fresh).me=!!i.me;u.meta(id).checks=next;return fresh});
           c.items.splice(j,1);layers.at(-1).rev=version;draw();
         },'Promote to card'),icon('×',()=>{c.items.splice(j,1);draw()},'Remove item'))).join('')+
         row(area('Paste items','newItems','',2),btn('Add items',(e,el)=>{for(const line of el.previousElementSibling.querySelector('textarea').value.split('\n').filter(Boolean))c.items.push({id:uid(),name:line,done:false});draw()}))+'</section>';
     }).join('');wire(host);
   }
   draw();
   const initialDraft=draftKey(new FormData(node.querySelector('form')));
   form[focus]?.focus();
   if(push)history.pushState(null,'','#todo-'+id);layers.at(-1).url=true;
 }
 async function copyLink(id,c=''){await navigator.clipboard.writeText(location.origin+location.pathname+'#todo-'+id+(c?'~'+c:''));msg('Link copied')}

 function matches(a){return L.filter(d,a,p.filters[b.id])}
 function filters(f={}){
   const opts={member:['Me','Unassigned'],is:['Complete','Incomplete','Watched'],label:['None',...b.labels.map(x=>x.name).filter(Boolean)],due:['Overdue','Today','Week','Month','Undated'],edited:['Day','Week','Month'],priority:['High','Normal','Low'],category:['Work','Personal'],status:statuses};
   return inp('Keyword, "phrase" or query','keyword',f.keyword)+select('Mode','mode',['Any','Exact'],f.mode)+small('Any matches one choice per section. Exact requires every choice. Hold Ctrl or Cmd for multiple options.')+
     row(...Object.entries(opts).map(([k,items])=>select(k,k,items,f[k]||[],null,'multiple size="3"')));
 }
 function filterBox(){
   ask('Filter cards',filters(p.filters[b.id])+btn('Reset',()=>{delete p.filters[b.id];close(true);paint()}),(v,f)=>{
     L.query(v.keyword);p.filters[b.id]=Object.fromEntries(Object.keys(v).map(k=>[k,['keyword','mode'].includes(k)?v[k]:f.getAll(k)]));paint();
   },'Apply');
 }
 function searchBox(){
   const node=choose('Search To Do',inp('Search across boards','q','','search')+row(check('Archived','arch'),check('Closed boards','closed'),btn('Save query',()=>{L.query(q.value);p.queries=[...new Set([q.value,...p.queries])].slice(0,20);remember();draw()}))+'<div class="results ts"></div>');
   const form=node.querySelector('form'),q=form.elements.q;
   function draw(){
     const host=node.querySelector('.results');
     try{
       const {order,test}=L.query(q.value),s=q.value.toLowerCase();
       const found=d.cards.filter(a=>{
         const m=d.meta(a.id),closed=d.parent(a.id)?.closed,arch=m.archived||d.list(m.list)?.archived;
         return (!closed||form.elements.closed.checked)&&(!arch||form.elements.arch.checked)&&test(d,a);
       });
       if(order)found.sort(L.compare(d,order));
       host.innerHTML=(q.value?'':p.queries.map((s,i)=>row(btn(s,()=>{q.value=s;draw()}),icon('×',()=>{p.queries.splice(i,1);remember();draw()},'Forget search'))).join(''))+
         boards().filter(x=>[x.name,x.collection,by(d.t.groups,x.group).name].some(v=>v?.toLowerCase().includes(s))).map(x=>btn('▤ '+x.name,()=>switchTo(x.id))).join('')+
         small(found.length+' results')+found.map(a=>btn(a.title+' · '+(d.parent(a.id)?.name||'Inbox')+' · '+(a.notes||'').slice(0,55),()=>{
           close(true);
           if(d.parent(a.id)?.closed)return boardForm(d.parent(a.id));
           if(d.meta(a.id).archived||d.list(d.meta(a.id).list)?.archived){if(d.parent(a.id))switchTo(d.parent(a.id).id);return archive()}
           details(a.id);
         })).join('');
       wire(host);
     }catch(e){host.textContent=e.message}
   }
   form.oninput=draw;draw();q.focus();
 }
 function inbox(){
   const items=d.rows('inbox').filter(a=>L.filter(d,a,p.inboxFilter));
   if(p.inboxSort==='Alphabetical')items.sort(L.compare(d,'title'));else if(p.inboxSort!=='Oldest')items.reverse();
   return `<div class="pad ts" style="border-top:4px solid ${ink(p.inboxColor)}">${row(heading('Inbox'),icon('•••',()=>{
      const f=p.inboxFilter||{};
      ask('Personal Inbox',select('Order','order',['Newest','Oldest','Alphabetical'],p.inboxSort)+colorPick('color',p.inboxColor)+inp('Keywords','keyword',f.keyword)+select('Created','created',['','Day','Week','Month'],f.created)+select('Due','due',['','Overdue','Today','Week','Undated'],f.due)+select('State','is',['','Complete','Incomplete'],f.is)+
      row(btn('Archive',archive),btn('Archive all',async()=>{if(confirm('Archive every Inbox item?')){await change('Archive Inbox',u=>u.rows('inbox').forEach(a=>u.meta(a.id).archived=true));close(true)}})),v=>{
        L.query(v.keyword);p.inboxFilter={keyword:v.keyword,created:v.created,due:v.due,is:v.is};p.inboxColor=+v.color;p.inboxSort=v.order;paint();
      });
   },'Inbox settings'))}${composer('inbox')}${items.map(a=>face(a)).join('')||small('Capture a thought or paste a link. File it when ready.')}</div>`;
 }
 const dayLabel=s=>dateObj(s).toLocaleDateString('en-CA',{weekday:'short',month:'short',day:'numeric'});
 const times=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 const minutes=s=>{const [h,m]=s.split(':');return h*60+(+m)};
 function block(day=p.date,from=540,ids=[],existing){
   const y=existing||{day,from,to:Math.min(from+60,1440),ids};
   ask('Private focus time',inp('Title','title',y.title||'Focus')+row(inp('Date','day',y.day,'date','required'),inp('Start','from',times(y.from),'time','required'),inp('End · 00:00 for midnight','to',times(y.to%1440),'time','required'))+
     small('Only visible in Planner. Deadlines and external calendars stay unchanged.')+
     d.cards.filter(a=>live(a.id)).map(a=>check(a.title,'task'+a.id,y.ids.includes(a.id))).join('')+
     (existing?btn('Delete block',async()=>{if(confirm('Remove this focus block?')){await change('Remove focus',u=>u.t.blocks=u.t.blocks.filter(x=>x.id!==y.id));close()}}):''),
     v=>change('Schedule focus',u=>L.focus(u,{...y,title:v.title,day:v.day,from:minutes(v.from),to:minutes(v.to)||1440,ids:u.cards.filter(a=>v['task'+a.id]).map(a=>a.id)})));
 }
 function nav(step){
   const jump=n=>{p.date=n?step==='month'?addMonths(p.date,n):shiftDay(p.date,n*step):d.day;paint()};
   return row(icon('‹',()=>jump(-1),'Previous'),btn('Today',()=>jump(0)),icon('›',()=>jump(1),'Next'),small(dayLabel(p.date)+' '+p.date.slice(0,4)));
 }
 function planner(){
   const n=+(p.span||(mobile?1:3)),dates=Array.from({length:n},(_,i)=>shiftDay(p.date,i));
   const rows=active().filter(a=>!p.planFilter||d.parent(a.id).id===p.planFilter||p.planFilter==='Me'&&d.meta(a.id).me||p.planFilter==='Personal'&&['All','Personal'].includes(a.category));
   const events=[...state.calendar,...googleEvents.filter(e=>googleVisible.has(e.calendarId))];
   return '<div class="pad ts">'+row(heading('Planner'),btn('＋ Focus',()=>block()),select('','span',[1,3,7],n,v=>{p.span=+v;paint()},'aria-label="Days"'),select('','scope',[['','All tasks'],'Me','Personal',...opts(boards())],p.planFilter||'',v=>{p.planFilter=v;paint()},'aria-label="Planner filter"'))+nav(n)+
     small('Read-only commitments · '+(googleEvents.length?'loaded calendar data may be stale':'no external events loaded'))+
     `<div class="plan" data-scroll="planner" style="--n:${n}">${dates.map(day=>'<section><header>'+heading(dayLabel(day))+rows.filter(a=>a.date===day).map(a=>chip(a)).join('')+events.filter(a=>a.date===day).map(a=>small((a.time||'All day')+' '+a.title)).join('')+'</header>'+
     Array.from({length:24},(_,i)=>i).map(h=>`<div class="slot" data-slot="${day}" data-min="${h*60}">${btn(times(h*60),()=>block(day,h*60),'subtle')}${d.t.blocks.filter(z=>z.day===day&&Math.floor(z.from/60)===h).map(z=>'<div draggable="true" data-block="'+z.id+'">'+btn(times(z.from)+'–'+times(z.to)+' '+z.title+' '+z.ids.filter(live).map(k=>d.get(k).title).join(', '),()=>block(day,0,[],z),'chosen')+'</div>').join('')}</div>`).join('')+'</section>').join('')}</div></div>`;
 }
 function alerts(){
   const now=Date.now(),out=[];
   for(const a of active()){
     const m=d.meta(a.id);if(a.status==='Done'||!a.date||!m.reminder)continue;
     const key=[a.id,a.date,m.time,m.reminder].join('/');
     try{if(!p.read.includes(key)&&Date.parse(easternInstant(a.date+'T'+(m.time||'09:00')))-m.reminder*60000<=now)out.push({a,key})}catch{}
   }
   return out;
 }
 function notifications(){
   choose('Notifications',stack(small('Reminders are evaluated while To Do is open. Date-only reminders use 9 AM Eastern. No delivery while closed.'),
     ...alerts().map(({a,key})=>row(btn(a.title,()=>details(a.id)),btn('Read',()=>{p.read.push(key);close();paint();notifications()}))),
     btn('Mark all unread',()=>{p.read=[];close();paint();notifications()}),heading('Watching'),...active().filter(a=>d.meta(a.id).watch||d.parent(a.id).watch||d.list(d.meta(a.id).list).watch).map(a=>btn(a.title,()=>details(a.id)))));
 }
 function overview(){
   const rows=active().filter(a=>a.status!=='Done').sort(L.compare(d,'date'));
   return '<div class="pad ts">'+heading('Up next')+rows.filter(a=>a.date&&a.date>=shiftDay(d.day,-14)&&a.date<=shiftDay(d.day,30)&&!p.dismiss.includes(a.id+a.date)).map(a=>row(chip(a),btn('Complete',()=>flip(a.id)),btn('Dismiss',()=>{p.dismiss.push(a.id+a.date);paint()}))).join('')+
     heading('Assigned checklist items')+rows.flatMap(a=>(d.meta(a.id).checks||[]).flatMap(c=>c.items.filter(i=>i.me&&!i.done).map(i=>btn(i.name+' · '+a.title,()=>details(a.id))))).join('')+
     row(heading('My cards'),btn('Sort by '+(p.byBoard?'date':'board'),()=>{p.byBoard=!p.byBoard;paint()}))+
     (p.byBoard?rows.sort((x,y)=>d.parent(x.id).name.localeCompare(d.parent(y.id).name)):rows).map(a=>row(small(d.parent(a.id).name),chip(a))).join('')+
     heading('Highlights')+stack(...d.t.log.slice(0,8).map(r=>small(r.label+' · '+r.time)))+'</div>';
 }
 function help(){
   ask('To Do help',stack(small('G then I / P / B toggles panels. B boards, F filters, Q mine, X clear, ? help, ] menu. J / K or arrows navigate, Enter opens, N inserts.'),
     small('T title, E quick edit, D dates, A members, L labels, digits toggle labels, semicolon toggles names. Space assigns, S watches, C archives. Z undo, Shift+Z redo, R repeat. Ctrl or Cmd selects, Shift extends. Use Move for touch or keyboard.'),
     small('Search accepts quotes, minus exclusions, *, @me, #label, board:, list:, field:, label:, member:, name:, description:, comment:, checklist:, created:, edited:, due:, is:, has:, sort:. Dates include day, week, month, overdue or 7d.'),
     check('Disable shortcuts','off',p.off),check('Hide front checkbox','noCheck',p.noCheck),check('Compact labels','compact',p.compact),check('Label symbols','symbols',p.symbols)),v=>{for(const k of ['off','noCheck','compact','symbols'])p[k]=!!v[k];paint()});
 }
 function keys(e){
   if(!allowed()||page!=='To Do'||e.isComposing||e.metaKey||e.altKey||e.ctrlKey||e.defaultPrevented||layers.length||document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable],#mylifeAiDialog'))return;
   const key=e.key.toLowerCase();
   if(key==='escape'){if(drag){drag=null;paint();return}selected=[];paint();return}
   if((p.off&&key!=='?')||['Classic','Simple'].includes(p.view)||e.repeat)return;
   if(key==='g'){prefix=Date.now();return}
   if(Date.now()-prefix<1200&&['i','p','b'].includes(key)){prefix=0;return toggle(({i:'Inbox',p:'Planner',b:'Board'})[key])}
   const faces=[...root().querySelectorAll('[data-card]')],id=hover,m=d.meta(id);
   const go=n=>faces[(faces.findIndex(el=>el.dataset.card===id)+n+faces.length)%faces.length]?.focus();
   const simple={b:switcher,f:filterBox,'?':help,']':menu,x:()=>{delete p.filters[b.id];paint()},q:()=>{p.filters[b.id]={member:['Me']};paint()},';':()=>{p.compact=!p.compact;paint()},z:()=>travel(e.shiftKey),j:()=>go(1),k:()=>go(-1),arrowup:()=>go(-1),arrowdown:()=>go(1),arrowleft:()=>go(-1),arrowright:()=>go(1),n:()=>quickAdd(m?.list,m?d.rows(m.list,true).indexOf(d.get(id))+1:undefined)};
   if(simple[key]){e.preventDefault();return simple[key]()}
   if(!m||!faces.some(el=>el.dataset.card===id)||e.target.closest('button'))return;
   const fn={enter:()=>details(id),t:()=>rename(id),e:()=>quick(id),d:()=>details(id,true,'date'),a:()=>details(id,true,'me'),l:()=>details(id,true,'lab'+d.parent(id)?.labels[0]?.id),' ':()=>editOne(id,{},{me:!m.me}),s:()=>editOne(id,{},{watch:!m.watch}),c:()=>archiveOne(id),r:()=>repeat?.(id)}[key];
   if(fn){e.preventDefault();return fn()}
   if(/^\d$/.test(key)){
     const label=d.parent(id)?.labels[(+key+9)%10],set=new Set(m.labels);
     if(label){if(set.has(label.id))set.delete(label.id);else set.add(label.id);return editOne(id,{},{labels:[...set]},'label')}
   }
 }
 function savedForm(v){
   const node=ask('Multi-board view',inp('View name','name',v?.name,'text','required')+row(select('View','view',['Table','Calendar'],v?.view),select('Group','group',opts(d.t.groups),v?.group||b.group,(s,el)=>el.form.querySelectorAll('[data-group]').forEach(e=>e.hidden=e.dataset.group!==s)),select('Sort','sort',['Manual','title','due','created','edited'],v?.sort))+
     inp('Search filter','query',v?.query)+boards().map(x=>'<div data-group="'+x.group+'" '+(x.group===(v?.group||b.group)?'':'hidden')+'>'+check(x.name,x.id,v?.boards.includes(x.id))+'</div>').join('')+(v?btn('Delete view',async()=>{await change('Delete view',u=>u.t.views=u.t.views.filter(z=>z.id!==v.id));close(true)}):''),async val=>{
       const ids=boards().filter(x=>x.group===val.group&&val[x.id]).map(x=>x.id);
       must(ids.length&&ids.length<=20,'Choose 1–20 boards in a single group.');L.query(val.query);
       const id=v?.id||uid();
       await change('Save view',u=>{u.t.views=u.t.views.filter(z=>z.id!==id);u.t.views.push({id,boards:ids,name:val.name,group:val.group,query:val.query,view:val.view,sort:val.sort})});
       close(true);view(val.view);p.saved=id;paint();
     });
 }
 function boardView(){
   const config=by(d.t.views,p.saved),f=p.filters[b.id]||{};
   const rows=config?active().filter(a=>config.boards.includes(d.parent(a.id)?.id)&&L.query(config.query).test(d,a)):boardRows(b).filter(matches);
   const chips=Object.entries(f).filter(([k,v])=>k!=='mode'&&v.length);
   const sub=config?row(btn(config.name,()=>savedForm(config)),btn('Exit view',()=>view(p.view))):chips.length?row(small(rows.length+' matches'),...chips.map(([k,v])=>btn(k+' · '+v+' ×',()=>{delete f[k];paint()},'chosen'))):'';
   switch(p.view){
     case 'Overview':return overview();
     case 'Calendar':return sub+calendar(rows,config);
     case 'Timeline':return sub+timeline(rows);
     case 'Dashboard':return sub+stats(rows);
     case 'Locations':return sub+'<div class="pad ts">'+(rows.filter(a=>d.meta(a.id).place||d.meta(a.id).lat).sort((a,z)=>String(d.meta(a.id).place).localeCompare(d.meta(z.id).place)).map(a=>row(small([d.meta(a.id).place,d.meta(a.id).lat,d.meta(a.id).lng].filter(Boolean).join(' · ')),chip(a))).join('')||small('Add a location in card details. No map service is used.'))+'</div>';
     case 'Table':{
       const order=config?.sort||p.sort||'Manual',sortable=!chips.length&&!config&&order==='Manual';
       if(order!=='Manual')rows.sort(L.compare(d,order));
       else rows.sort((a,z)=>d.t.lists.indexOf(d.list(d.meta(a.id).list))-d.t.lists.indexOf(d.list(d.meta(z.id).list))||d.meta(a.id).order-d.meta(z.id).order);
       const dest=config?destinations().filter(([id])=>config.boards.includes(d.list(id).board)):opts(lists());
       const inline=row(inp('','inlineTitle','','text','placeholder="New card title" aria-label="New card title"'),select('','inlineList',dest,dest[0]?.[0],null,'aria-label="Destination list"'),btn('＋ Add',()=>create(root().querySelector('[name=inlineTitle]').value,root().querySelector('[name=inlineList]').value),'primary'));
       return sub+inline+row(config?'':select('Sort','sort',['Manual','title','due','created','edited'],order,v=>{p.sort=v;paint()}),small(sortable?'Drag rows to reorder':'Clear filters and sorting in a single board to reorder.'))+
       '<div class="pad" data-scroll="table"><table><tr><th>Title</th><th>List</th><th>Due</th><th>Labels</th><th>Member</th></tr>'+
       rows.map(a=>{
         const m=d.meta(a.id),x=d.parent(a.id);
         return `<tr data-card="${a.id}" ${sortable?'draggable="true" data-drop="'+m.list+'"':''}><td>${config?small(x.name):''}${row(icon('↗',()=>details(a.id),'Details'),inp('','title',a.title,'text','aria-label="Title" '+hook(e=>editOne(a.id,{title:e.target.value}),'change')))}</td><td>${select('','list',opts(lists(x)),m.list,v=>batch([a.id],v),'aria-label="List"')}</td><td>${inp('','due',a.date,'date','aria-label="Due" '+hook(e=>reschedule(a.id,e.target.value),'change'))}</td>
         <td>${select('','labels',opts(x.labels),m.labels||[],(v,el)=>editOne(a.id,{},{labels:[...el.selectedOptions].map(o=>o.value)},'label'),'multiple size="2" aria-label="Labels"')}</td>
         <td>${select('','member',['','Me'],m.me?'Me':'',v=>editOne(a.id,{},{me:!!v}),'aria-label="Member"')}</td></tr>`;
       }).join('')+'</table></div>';
     }
     default:return sub+`<div class="canvas" ${b.image?'data-file="'+esc(b.image)+'"':''} style="--board:${ink(b.color)}" data-scroll="canvas-${b.id}">${b.image?'<small class="missing-note">Background missing on this device</small>':''}${lists().map(column).join('')}${btn('＋ Add another list',()=>listForm(),'more')}</div>`;
   }
 }
 function chip(a,pre='',resize=false){
   const id=a.id;
   const edge=k=>'<span title="Drag '+k+'" data-edge="'+k+'" draggable="true">┃</span>';
   return `<div class="chip" data-card="${id}" draggable="true">${resize?edge('start'):''}${btn(pre+a.title,()=>details(id),'grow')}${resize?edge('end'):''}</div>`;
 }
 function reschedule(id,date,edge){
   const m=d.meta(id),a=d.get(id);
   if(!date)return editOne(id,{date},{start:'',time:'',repeat:'',reminder:''},'date');
   if(edge==='start'){must(!a.date||date<=a.date,'Start after deadline');return editOne(id,{date:a.date||date},{start:date},'date')}
   if(m.time)easternInstant(date+'T'+m.time);
   const start=m.start&&a.date&&edge!=='end'?shiftDay(m.start,M.days(a.date,date)):m.start||'';
   must(start<=date,'Deadline before start');return editOne(id,{date},{start},'date');
 }
 function calendar(rows,cfg){
   const week=p.week,start=weekStart(week?p.date:p.date.slice(0,7)+'-01');
   return row(nav(week?7:'month'),btn(week?'Month':'Week',()=>{p.week=!week;paint()}))+
     '<div class="days" data-scroll="cal">'+Array.from({length:week?7:42},(_,i)=>{
       const date=shiftDay(start,i);
       return `<section data-day="${date}" class="${date===d.day?'now':''}">${btn(dayLabel(date),()=>quickAdd(cfg?lists(by(boards(),cfg.boards[0]))[0]?.id:undefined,undefined,date),'subtle','Add on '+dayLabel(date))}${rows.map(a=>{
         const m=d.meta(a.id);
         return ((m.start||a.date)<=date&&a.date>=date?chip(a,cfg?d.parent(a.id).name+' · ':'',true):'')+(cfg?'':(m.checks||[]).flatMap(c=>c.items.filter(i=>i.date===date).map(i=>btn('☐ '+i.name,()=>details(a.id)))).join(''));
       }).join('')}</section>`;
     }).join('')+'</div>';
 }
 function timeline(rows){
   const n=({Day:1,Week:7,Month:31,Quarter:92,Year:365})[p.zoom]||31;
   const group=p.groupBy||'List';
   const days=Array.from({length:n},(_,i)=>shiftDay(p.date,i));
   const groups=new Map();
   for(const a of rows){
     const m=d.meta(a.id),names=!a.date?['Unscheduled']:group==='None'?['Cards']:L.bins(d,[a],group).map(x=>x[0]);
     for(const name of names){if(!groups.has(name))groups.set(name,[]);groups.get(name).push(a)}
   }
   const targets=days.map((day,i)=>'<div data-day="'+day+'" style="grid-column:'+(i+1)+';grid-row:1">'+day.slice(5)+'</div>').join('');
   return row(nav(n),select('Zoom','zoom',['Day','Week','Month','Quarter','Year'],p.zoom||'Month',v=>{p.zoom=v;paint()}),select('Group','group',['List','Member','Label','None'],group,v=>{p.groupBy=v;paint()}))+
   `<div data-scroll="timeline" class="timeline" style="--n:${n}"><div class="track">${targets}</div>${[...groups].map(([k,items])=>heading(k)+items.map(a=>{
     if(!a.date)return chip(a);
     const start=Math.max(0,M.days(p.date,d.meta(a.id).start||a.date)),end=Math.min(n-1,M.days(p.date,a.date));
     if(start>end)return '';
     return '<div class="track" data-track="'+p.date+'"><section style="grid-column:'+(start+1)+' / '+(end+2)+'">'+chip(a,'',true)+'</section></div>';
   }).join('')).join('')}</div>`;
 }
 function stats(rows){
   const tile=x=>ask('Dashboard tile',select('Count by','key',['List','Member','Label','Due'],x?.key)+select('Chart','style',['Bar','Pie'],x?.style)+(x?check('Remove','remove'):''),
     v=>change('Update tile',u=>{const y=by(u.t.boards,b.id);if(v.remove)y.tiles=y.tiles.filter(z=>z.id!==x.id);else if(x)Object.assign(by(y.tiles,x.id),v);else y.tiles.push({...v,id:uid()})}));
   return row(btn('＋ Chart',()=>tile()),small('One count per card in each matching bucket. Mirrors excluded.'))+
   '<div class="tiles pad">'+b.tiles.map(x=>{
     const data=L.bins(d,rows,x.key),total=data.reduce((s,[,v])=>s+v,0);let at=0;
     const pie=data.map(([,v],i)=>ink(i%10)+' '+at+'% '+(at+=100*v/total)+'%').join(',');
     return '<section class="plot">'+row(heading(x.key),icon('✎',()=>tile(x),'Edit tile'))+(!total?small('No matching tasks'): (x.style==='Pie'?'<div class="pie" style="background:conic-gradient('+pie+')"></div>':'')+
       data.map(([k,v],i)=>`<p tabindex="0" title="${esc(k)} · ${v}">${esc(k)} <strong>${v}</strong><span style="display:block;height:6px;background:${ink(i%10)};width:${x.style==='Pie'?8:100*v/total}%"></span></p>`).join(''))+'</section>';
   }).join('')+'</div>';
 }
 function bindDrag(el){
   const target='[data-simple],[data-drop],[data-slot],[data-day],[data-track],[data-lane]';
   function clear(){el.querySelectorAll('.drop,.insert').forEach(x=>x.classList.remove('drop','insert'))}
   const lower=()=>el.querySelectorAll('.ml-lift').forEach(n=>n.classList.remove('ml-lift'));
   el.ondragstart=e=>{
     const src=e.target.closest('[draggable=true]');if(!src||mobile){e.preventDefault();return}
     drag={id:src.closest('[data-card]')?.dataset.card,edge:src.dataset.edge,block:src.dataset.block,list:src.dataset.list,rev:version};
     e.dataTransfer.setData('text/plain','MyLife card');e.dataTransfer.effectAllowed='move';
     if(src.matches('.face,.sb-card,[data-list]'))src.classList.add('ml-lift');
     el.style.setProperty('--gap',(src.matches('.face,.sb-card')?src.offsetHeight:52)+'px');
   };
   el.ondragend=()=>{drag=null;lower();clear()};
   el.ondragover=e=>{
     const to=e.target.closest(target);if(!drag||!to)return;e.preventDefault();clear();
     const card=!to.dataset.simple&&e.target.closest('[data-card]');(card||to).classList.add(card?'insert':'drop');
     for(const x of [to.closest('.pile'),to.closest('.canvas,.plan,.days,.timeline')].filter(Boolean)){
       const r=x.getBoundingClientRect();
       x.scrollLeft+=e.clientX<r.left+38?-20:e.clientX>r.right-38?20:0;
       x.scrollTop+=e.clientY<r.top+32?-16:e.clientY>r.bottom-32?16:0;
     }
   };
   el.ondrop=catchIt(async e=>{
     const to=e.target.closest(target);if(!drag||!to)return;e.preventDefault();const {id,list,block:key,edge,rev}=drag;drag=null;lower();clear();
     must(rev===signature(),'Tasks changed. Try dragging again.');
     const v=to.dataset;
     if(list){const other=to.closest('[data-lane]')?.dataset.lane;if(other&&other!==list)await change('Reorder list',u=>reorder(u.t.lists,u.list(list),u.t.lists.indexOf(u.list(other))));return}
     if(v.slot){
       const prev=by(d.t.blocks,key),from=+v.min;
       if(!prev&&!id)return;
       return change('Schedule focus',u=>L.focus(u,{...(prev||{title:'Focus',ids:[id]}),day:v.slot,from,to:Math.min(1440,from+(prev?prev.to-prev.from:60))}));
     }
     if(!id)return;
     if(v.simple){if(columnOf(d.get(id))!==v.simple)await setStatus(id,v.simple);return}
     if(v.day||v.track)return reschedule(id,v.day||shiftDay(v.track,Math.floor((e.clientX-to.getBoundingClientRect().left)/to.offsetWidth*to.children.length*parseInt(to.closest('.timeline').style.getPropertyValue('--n')))),edge);
     const lid=v.drop||v.lane,anchor=e.target.closest('[data-card]')?.dataset.card,ids=selected.includes(id)?selected:[id];
     if(ids.includes(anchor))return;
     if(d.parent(id)?.id!==d.list(lid).board&&d.meta(id).list!=='inbox'&&!confirm('Transfer cards with comments, links and assignment? Matching fields and labels merge. Incompatible types stop the move.'))return;
     const at=anchor?d.rows(lid,true).filter(a=>!ids.includes(a.id)).findIndex(a=>a.id===anchor):-1;
     await batch(ids,lid,at<0?undefined:at);
   });
   el.onwheel=e=>{const x=e.target.closest('.canvas,.timeline');if(e.shiftKey&&x&&e.deltaY){e.preventDefault();x.scrollLeft+=e.deltaY}};
   for(const handle of el.querySelectorAll('.resize')){
     const left=handle.previousElementSibling,right=handle.nextElementSibling;
     const resize=n=>{
       for(const x of el.querySelectorAll('.part'))p.widths[x.dataset.pane]=x.offsetWidth;
       for(const [x,k] of [[left,1],[right,-1]])p.widths[x.dataset.pane]=Math.max(180,x.offsetWidth+n*k);
       el.querySelectorAll('.part').forEach(x=>x.style.flexGrow=p.widths[x.dataset.pane]);remember();
     };
     handle.onpointerdown=e=>{handle.setPointerCapture(e.pointerId);let prev=e.clientX;handle.onpointermove=v=>{resize(v.clientX-prev);prev=v.clientX}};
     handle.onlostpointercapture=()=>handle.onpointermove=null;
     handle.ondblclick=()=>{p.widths={};paint()};
     handle.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();e.stopPropagation();resize(e.key==='ArrowLeft'?-25:25)}};
   }
 }
 function activity(){
   choose('Board activity',stack(small('Latest 100 changes across To Do. Older activity rolls off.'),...d.t.log.filter(r=>r.board===b.id).map(r=>small('Me · '+r.time+' · '+r.label))));
 }
 function scheduleDate(r){
   if(!r.start||d.day<r.start)return '';
   if(!r.frequency)return r.start;
   if(r.frequency==='Daily')return d.day;
   const n=M.next(r.start,r.frequency,shiftDay(d.day,-1));
   if(n===d.day)return n;
   if(r.frequency==='Weekly')return shiftDay(n,-7);
   const step=r.frequency==='Monthly'?1:12;
   return M.next(r.start,r.frequency,shiftDay(addMonths(n,-step),-4))>d.day?'':M.next(r.start,r.frequency,shiftDay(addMonths(n,-step),-4));
 }
 function catchUps(){
   const rows=boardRows(b),out=[];
   if(b.off)return out;
   for(const r of b.rules.filter(r=>r.enabled)){
     if(r.type==='Scheduled'){
       const dt=scheduleDate(r);
       if(dt&&dt>=(d.t.seen[r.id]||'')&&dt!==d.t.seen[r.id])out.push(btn(r.name+' · '+dt,()=>runRule(r,rows.map(a=>a.id),r.id)));
     }
     if(r.type==='Due date')for(const a of rows){
       const key=r.id+'-'+a.id;if(a.date&&a.date<=d.day&&a.status!=='Done'&&d.t.seen[key]!==a.date)out.push(btn(r.name+' · '+a.title,()=>runRule(r,[a.id],key)));
     }
   }
   for(const a of rows){
     const r=d.meta(a.id).repeater;
     if(!r||r.pause||r.start>d.day||r.last===d.day||!d.list(r.list)||d.list(r.list).archived)continue;
     if(r.weekdays?.length){
       const recent=Array.from({length:7},(_,i)=>shiftDay(d.day,-i)).find(dt=>dt>=r.start&&r.weekdays.includes(dateObj(dt).getDay()));
       if(!recent||recent<=r.last)continue;
     }else if(!scheduleDate(r)||scheduleDate(r)<=r.last)continue;
     out.push(btn('Repeat · '+a.title,async()=>{
       if(!confirm('Create an independent card in '+d.list(r.list).name+'?'))return;
       await change('Repeat card',u=>{must(u.meta(a.id).repeater.last!==u.day,'Already repeated');u.meta(a.id).repeater.last=u.day;return u.move(a.id,r.list,undefined,true,true)});close(true);
     }));
   }
   return out;
 }
 function automation(){
   const rows=boardRows(b),jobs=catchUps();
   const recipe=(name,event,kind,value='',list='',type='Event')=>btn(name,()=>ruleForm({name,type,event,list,allChecked:event==='checklist',actions:[{kind,value}]}));
   choose('Automation',stack(small('Local rules run on edits while using To Do. Review scheduled and due actions here. No background runs or unattended saves.'),
     row(btn('＋ Rule',()=>ruleForm()),btn(b.off?'Turn on':'Turn off',async()=>{await change('Toggle automation',u=>by(u.t.boards,b.id).off=!b.off);close(true)})),
     heading('Ready for review · '+jobs.length),...jobs.slice(0,30),
     ...b.rules.map(r=>row(btn((r.enabled?'● ':'○ ')+(r.icon||'')+r.name+' '+(r.tags||''),()=>ruleForm(r)),small(r.type),btn('Copy',()=>ruleForm({...r,id:'',enabled:false})),r.type==='Board button'&&r.enabled&&!r.hidden?btn('Run',()=>runRule(r,rows.map(a=>a.id))):'')),
     heading('Recipes · disabled by default'),recipe('Waiting → Follow up','move','Label','Follow up','Waiting'),recipe('Checklist finished → Done','checklist','Complete'),recipe('Sort open work','edit','Sort','','','Board button'),
     heading('Recent runs · last 40'),...d.t.runs.map(r=>small(r.name+' · '+r.day+' · '+r.count))));
 }
 function ruleForm(r={}){
   const actions=['Move','Sort','Assign','Complete','Due','Clear date','Label','Unlabel','Field','Checklist','Comment','Copy','Archive'];
   const pair=(a={},i)=>row(select('Action '+(i+1),'op'+i,['',...actions],a.kind),inp('Value','v'+i,a.value));
   const node=ask('Automation editor',inp('Name','name',r.name,'text','required')+
    row(select('Type','type',['Event','Card button','Board button','Scheduled','Due date'],r.type),select('On event','event',['create','move','label','date','complete','checklist','field','edit'],r.event),inp('List name · optional','list',r.list))+
    row(inp('Schedule starts','start',r.start||d.day,'date'),select('Repeat','frequency',['','Daily','Weekly','Monthly','Yearly'],r.frequency),inp('Icon','icon',r.icon),inp('Tags','tags',r.tags))+
    inp('Condition · To Do search','condition',r.condition)+row(check('Enabled','enabled',r.enabled),check('Hide button','hidden',r.hidden),check('All checks done','allChecked',r.allChecked))+
    small('Actions run in order. Move takes a list name. Due takes a day offset. Field uses Name=value. Text supports {title} and {today}.')+
    Array.from({length:Math.max(5,r.actions?.length||0)},(_,i)=>pair(r.actions?.[i],i)).join('')+
    row(btn('Dry run',()=>runRule(read(Object.fromEntries(new FormData(node.querySelector('form')))),boardRows(b).map(a=>a.id),'',true)),r.id?check('Remove','remove'):''),
    async v=>{const rule=read(v);await change('Edit automation',u=>{const y=by(u.t.boards,b.id);y.rules=y.rules.filter(a=>a.id!==rule.id);if(!v.remove)y.rules.push(rule)});close(true)});
   function read(v){
     L.query(v.condition);const steps=[];
     for(let i=0;i<12;i++)if(v['op'+i])steps.push({kind:v['op'+i],value:v['v'+i]});
     must(v.remove||steps.length,'Add an action');
     return {id:r.id||uid(),board:b.id,name:v.name,condition:v.condition,type:v.type,list:v.list,icon:v.icon,tags:v.tags,allChecked:!!v.allChecked,event:v.event,enabled:!!v.enabled,hidden:!!v.hidden,start:v.start,frequency:v.frequency,actions:steps};
   }
 }
 async function runRule(r,ids,key='',dry=false){
   const trial=M.open(state,user);
   const targets=ids.filter(k=>(!r.list||d.list(d.meta(k).list).name===r.list)&&(!r.allChecked||(d.meta(k).checks||[]).flatMap(c=>c.items).every(i=>i.done))&&L.query(r.condition).test(d,d.get(k)));
   const count=L.execute(trial,{...r,enabled:true},targets,'');
   M.checkSize({...state,...trial.project()});
   const text=r.name+' · '+count+' affected\n'+targets.slice(0,15).map(k=>d.get(k).title).join('\n')+'\n'+r.actions.map(a=>a.kind+' '+a.value).join('\n');
   if(dry)return choose('Dry run',area('Preview','preview',text,10));
   if(count&&confirm(text+'\nApply once?')){
     await change('Automation',u=>{
       if(key&&r.type==='Due date'){
         const occurrence=u.get(targets[0]).date;
         must(u.t.seen[key]!==occurrence,'Already applied');
         delete u.t.seen[key];L.execute(u,r,targets,key);u.t.seen[key]=occurrence;
       }else L.execute(u,r,targets,key);
     });close(true);
   }
 }
 function nextCopy(r){
   if(!r||r.pause)return 'Paused';
   const start=[r.start,r.last?shiftDay(r.last,1):d.day,d.day].sort().at(-1);
   if(r.weekdays?.length)return Array.from({length:7},(_,i)=>shiftDay(start,i)).find(s=>r.weekdays.includes(dateObj(s).getDay()));
   return M.next(r.start,r.frequency,shiftDay(start,-1));
 }
 function repeater(id){
   const r=d.meta(id).repeater||{};
   ask('Card Repeater',small((r.start?'Next '+nextCopy(r)+'. ':'')+'Creates an independent copy on confirmation. Archived sources pause. Weekdays override frequency.')+
     select('Destination','list',opts(lists()),r.list)+row(inp('First run','start',r.start||d.day,'date','required'),select('Frequency','frequency',['Daily','Weekly','Monthly','Yearly'],r.frequency))+
     row(...['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((s,i)=>check(s,'w'+i,r.weekdays?.includes(i))))+
     row(check('Pause','pause',r.pause),check('Stop','stop')),async v=>{
       await editOne(id,{},{repeater:v.stop?null:{...r,start:v.start,frequency:v.frequency,list:v.list,pause:!!v.pause,weekdays:[0,1,2,3,4,5,6].filter(i=>v['w'+i])}});close(true);
     });
 }
 function dashcard(){
   const prev=b.dash||{};
   ask('Dashcard',inp('Filter','q',prev.q)+select('Numeric field','field',[['','Count only'],...opts(b.fields.filter(f=>f.type==='Number'))],prev.field)+btn('View saved results',()=>show(prev)),async v=>{L.query(v.q);await change('Dashcard',u=>by(u.t.boards,b.id).dash=v);close(true);show(v)},'Save and view');
   function show(v){
     const rows=boardRows(b).filter(a=>L.query(v.q).test(d,a)),nums=rows.map(a=>d.meta(a.id).values?.[v.field]).filter(Number.isFinite).sort((a,b)=>a-b),n=nums.length,total=nums.reduce((s,x)=>s+x,0);
     choose('Dashcard · '+rows.length,stack(n?small('Sum '+total+' · min '+nums[0]+' · max '+nums[n-1]+' · median '+((nums[Math.floor((n-1)/2)]+nums[Math.floor(n/2)])/2)+' · mean '+(total/n)):small('Count '+rows.length),btn('CSV',()=>csv(rows)),...rows.map(a=>btn(a.title,()=>details(a.id)))));
   }
 }
 function toolsMenu(){
   choose('Board tools',stack(btn('Calendar',()=>{close(true);view('Calendar')}),btn('Card Aging · '+(b.aging?'on':'off'),async()=>{await change('Card Aging',u=>by(u.t.boards,b.id).aging=!b.aging);close(true)}),
     btn('Card Repeater',()=>choose('Card Repeater',stack(...boardRows(b).map(a=>btn(a.title+(d.meta(a.id).repeater?' · scheduled':''),()=>repeater(a.id))),small('Confirm due copies in Automation.')))),btn('Dashcard',dashcard),
     btn('Export board or group',exportForm),btn('Device files',manageFiles),btn('Upload background',()=>localFile('','background')),b.image?btn('Remove background',async()=>{await change('Remove background',u=>delete by(u.t.boards,b.id).image);close(true)}):'',btn('Full backup',backup),btn('Print board',()=>printCards(boardRows(b))),btn('Restore legacy task view',rollback),
     small('Estimated dashboard size '+Math.ceil(M.measure(state).estimate/1024)+' KiB · 908 KiB safety threshold.')));
 }
 function csv(rows){
   download('tasks.csv',M.csv([['Board','List','Title','Status','Category','Priority','Date','Notes'],...rows.map(a=>[d.parent(a.id)?.name,d.list(d.meta(a.id).list)?.name,a.title,a.status,a.category,a.priority,a.date,a.notes])]),'text/csv');
 }
 function exportForm(){
   ask('Export',select('Scope','scope',['Board','Group'])+select('Format','format',['JSON','CSV'])+check('Include archived and closed','arch'),async v=>{
     const data=L.exportScope(d,b.id,v.scope==='Group',!!v.arch);
     const refs=[...new Set([...data.boards.map(x=>x.image),...Object.values(data.meta).flatMap(m=>[...(m.files||[]),m.coverImage,m.stickerImage])].filter(Boolean))];
     if(refs.length){const keys=await TodoFiles.keys(user).catch(()=>[]);data.files=refs.map(id=>({id,availableHere:keys.includes(id)}))}
     if(v.format==='CSV')csv(data.cards);else download('todo-export.json',JSON.stringify(data,null,2),'application/json');
   },'Download');
 }
 function printCards(rows,detail=false){
   const include=detail&&confirm('Include comments?');
   const node=choose('Print preview',stack(...rows.map(a=>'<section>'+heading(a.title)+small(d.list(d.meta(a.id).list)?.name||'Inbox')+small(' '+(a.date||''))+(detail?'<pre>'+esc(a.notes)+'</pre>'+ (include?(d.meta(a.id).comments||[]).map(c=>'<p>'+esc(c.text)+'</p>').join(''):''):'')+'</section>'),btn('Print',()=>window.print())));
   node.classList.add('printing');
 }
 async function rollback(){
   if(!confirm('Download a backup and remove board data? Current active tasks stay in Classic. Parked cards, comments, boards and focus time will remain only in the backup. Other tabs stay intact.'))return;
   backup();await write({work:state.work,todo:null},snapshot());reset();init();view('Classic');
 }
 // The existing auth gate removes #content on revoke and logout.
 new MutationObserver(()=>{if(user&&(!cloudReady||googleOwner!==user))reset()}).observe($('content'),{childList:true});
 // Rejects on failure so the caller can keep its form open.
 async function quickSave(a){
   if(!allowed()||!root())init();
   await change('Added task',u=>u.add(a.title,u.fallback(a.status),undefined,a),'','create');
 }
 return {clear:reset,beforeRender,mount,shell,complete,classicSave,quickSave,
   changeStatus:(id,s)=>external(()=>change('Change status',u=>u.status(id,s),id,s==='Done'?'complete':'move')),
   deleteTask:id=>external(()=>change('Delete task',u=>u.remove(id))),
   undoDelete:()=>travel(false)};
})();
