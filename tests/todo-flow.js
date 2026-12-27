// This script only runs in the local harness, after removing cloud bootstrap.
const one=(s,root=document)=>{let el=root.querySelector(s);if(!el)throw Error('Missing '+s+' '+document.querySelector('[data-message]')?.textContent);return el};
const click=(selector,root)=>one(selector,root).click();
const wait=(ms=35)=>new Promise(r=>setTimeout(r,ms));
const snap=name=>new Promise(r=>{window.advance=r;document.title='shot '+name});
const ok=(x,s)=>{if(!x)throw Error(s)};
const setView=async value=>{const el=one('[name=view]');el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));await wait()};
const drop=async(from,to)=>{
 const dt=new DataTransfer();
 for(const [el,type] of [[from,'dragstart'],[to,'dragover'],[to,'drop'],[from,'dragend']])el.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:dt}));
 await wait(65);
};
const simple=async()=>{
 const button=s=>one('button[title="'+s+'"]');
 const key=(key,extra={})=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,...extra}));
 googleOwner='fixture';cloudReady=true;cloudSave=async data=>{saves++;window.saved=data};
 state.aiConsent=true;accessOwner=true;state.theme=mode;
 document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');$('cloudStatus').textContent='Offline test';
 const sizes=[4,3,2,2];
 const tasks=['Review chapter 9','Outline the case study','Plan winter courses','Pick up library holds','Finish the cost worksheet','Update project timeline','Book a study room','Check team feedback','Confirm office hours','Review chapter 8','Submit project proposal'];
 const before=JSON.stringify(state.vehicle);
 let idx=0;
 sizes.forEach((n,j)=>{for(let i=0;i<n;i++){
  const k=idx++;state.work.push({id:'task-'+k,title:tasks[k],date:['2026-12-18','2026-12-19','','','2026-12-16','2026-12-21','','2026-12-22','','',''][k],priority:k%4?'Normal':'High',notes:k%3===0?'Read the chapter, then work through practice questions.':'',status:['To do','In progress','Waiting','Done'][j],category:['Personal','Work','All'][k%3]});
 }});
 if(!baseRun){
  const draft=TodoModel.open(state,googleOwner);
  const b=draft.t.boards[0];
  b.labels=['School','Project','Personal'].map((name,i)=>({id:'tag'+i,name,color:[0,2,1][i]}));
  draft.t.lists.forEach((l,i)=>l.color=[0,2,4,1][i]);
  draft.cards.forEach((a,i)=>{const m=draft.meta(a.id);m.labels=['tag'+[0,1,0,2,0,1,2,1,0,0,1][i]];if(i===1||i===4)m.me=true});
  Object.assign(draft.meta('task-0'),{time:'17:00',cover:1,checks:[{id:'c',name:'Review',items:[{id:'a',name:'Read the notes',done:true},{id:'b',name:'Solve 9-17',done:false}]}]});
  draft.meta('task-5').cover=3;
  draft.add('Arrange group call','inbox');
  Object.assign(state,draft.project());
 }
 const count=intervals.size;
 localStorage.setItem('mylife.todo.1.fixture',JSON.stringify({view:'Board',simple:1}));go('To Do');await wait(100);
 if(baseRun){go('University');await wait();document.title='PASS baseline idle saves '+saves+' network '+net+' timers after exit '+(intervals.size-count);return}
 ok(innerWidth===document.documentElement.scrollWidth,'Page overflow '+document.documentElement.scrollWidth);
 ok(!saves&&!net,'Idle writes or connections');
 {if(!document.querySelector('.face'))throw Error($('content').innerText.slice(0,390)+' '+typeof Todo)};const card=()=>one('[data-card="task-0"]');card();
 await snap('board');
 card().click();await wait();one('dialog.td[open]');await snap('card');
 click('dialog.td button[title="Close"]');await wait();
 if(innerWidth>=768){
  await drop(card(),one('[data-drop="lane-1"]'));
  ok(state.todo.meta['task-0'].list==='lane-1','move failed');
  await snap('moved');
  button('▦ Planner').click();await wait();
  const slot=one('[data-slot="2026-12-17"][data-min="1140"]');
  await drop(one('.canvas [data-card="task-0"]'),slot);
  ok(state.todo.blocks[0]?.from===1140&&state.work[0].date==='2026-12-18','Planner drop failed');
  one('[data-block]').scrollIntoView({block:'center'});await snap('planner');
  await setView('Calendar');
  await drop(one('[data-card="task-0"]'),one('[data-day="2026-12-19"]'));
  ok(state.work[0].date==='2026-12-19'&&state.todo.blocks[0].day==='2026-12-17','date failed');
  one('[data-day="2026-12-19"]').scrollIntoView({block:'center'});await snap('calendar');
 }else{
  click('[data-card="task-0"] .pencil');await wait();button('Move').click();
  const f=Array.from(document.querySelectorAll('dialog.td form')).at(-1);
  f.elements.dest.value='lane-1';f.requestSubmit();await wait(100);
  ok(state.todo.meta['task-0'].list==='lane-1','mobile move');
  button('▱ Inbox').click();await wait();await snap('inbox');button('▥ Board').click();
 }
 for(const v of ['Dashboard','Locations','Table','Overview','Timeline','Classic','Board']){
  await setView(v);ok(one('[name=view]').value===v,v);
  if(v==='Dashboard'&&innerWidth===1440)await snap('dashboard');
 }
 await wait();
 if(innerWidth===1024)await coverage(button,key);
 if(innerWidth===768)await extraVerification();
 if(innerWidth===1440)await extendedTests(button,key);
 ok(!errors.length,errors.join(' '));ok(before===JSON.stringify(state.vehicle),'Vehicle changed');
 go('University');await wait();
 ok(intervals.size===count&&!net,'idle activity');ok(!document.querySelector('dialog.td'),'leaked dialog');
 document.title='PASS '+(window.flowChecks||window.storageCheck||'core')+' width '+innerWidth+' saves '+saves+' network '+net+' timers after exit '+(intervals.size-count);
};
simple().catch(e=>document.title='FAIL '+e.message+' '+e.stack+' '+errors.join(';'));
async function extendedTests(button,key){
 const input=(f,k,v)=>{f.elements.namedItem(k).value=v};
 const form=()=>one('dialog.td[open] form');
 const submit=async f=>{f.requestSubmit();await wait(90)};
 const clickCard=()=>click('.canvas [data-card="task-0"]');
 const editCard=async value=>{clickCard();input(form(),'title',value);const report='';await submit(form());ok(!document.querySelector('dialog.td'),report+document.querySelector('dialog.td [data-message]')?.textContent||'dialog still open')};
 const initial=state.work[0].title;
 await editCard('Renamed card');
 ok(state.work[0].title==='Renamed card'&&state.work[0].date==='2026-12-19','Card edit preserves due date');
 key('z');await wait();ok(state.work[0].title===initial,'Undo');
 key('Z',{shiftKey:true});await wait();ok(state.work[0].title==='Renamed card','Redo');
 clickCard();input(form(),'title','Unsaved draft');state=JSON.parse(JSON.stringify(state));state.work[1].title='Remote task';render();
 ok(form().elements.title.value==='Unsaved draft','Snapshot lost draft');
 window.confirm=()=>false;await submit(form());ok(state.work[0].title==='Renamed card','Stale edit');
 window.confirm=()=>true;button('Close').click();
 const saver=cloudSave;
 cloudSave=async()=>{throw Error('Permission denied')};
 clickCard();input(form(),'title','Offline');await submit(form());
 ok(state.work[0].title==='Renamed card'&&form().elements.title.value==='Offline','rollback on denied save');button('Close').click();cloudSave=saver;
 await setView('Classic');
 const f=one('form[data-form="work"]');
 input(f,'title','Classic item');input(f,'date','2026-12-17');input(f,'category','All');click('[data-save-form]',f);await wait(90);
 const added=state.work.find(x=>x.title==='Classic item');ok(added,'classic addition');
 await setView('Board');ok(document.querySelectorAll('[data-card="'+added.id+'"]').length===1,'one card');
 await drop(one('[data-card="'+added.id+'"]'),one('[data-drop="lane-3"]'));
 ok(!calItems('2026-12-17').some(x=>x.id===added.id),'Calendar completed');
 await setView('Classic');ok(one('[data-work-status="'+added.id+'"]').value==='Done','Classic completed');
 await setView('Board');click('[data-card="'+added.id+'"] .circle');await wait(70);
 ok(calItems('2026-12-17').some(x=>x.id===added.id),'Calendar reopened');
 go('Calendar');await wait();
 const markup=calEvent(calItems('2026-12-17').find(x=>x.id===added.id));
 ok(markup.includes('data-open-work'),'calendar task edit button');
 const calEl=one('[data-open-work="'+added.id+'"]');calEl.click();await wait();
 click('#googleDetails [title="Edit event"]');await wait();
 const edit=one('form[data-form="work"]');input(edit,'date','2026-12-20');click('[data-save-form]',edit);await wait(80);
 ok(calItems('2026-12-20').some(x=>x.id===added.id),'Calendar rescheduled');
 go('Home');await wait();
 await completeHomeTask(added.id,document.createElement('button'));
 ok(state.work.find(x=>x.id===added.id).status==='Done','Home complete');
 let toggles=0;$('mylifeAiOpen').onclick=()=>toggles++;key('i',{altKey:true});ok(toggles===1,'Alt+I');
 const ai=async item=>{const signature=JSON.stringify(aiContextValidate(item));await aiCommit([{item,signature}],true)};
 await ai({kind:'task',title:'Assistant example',category:'Work',priority:'High',date:'2026-12-21',notes:'Example'});
 await ai({kind:'edit',section:'work',target:{title:'Assistant example'},changes:{title:'Assistant edited'}});
 ok(state.work.some(a=>a.title==='Assistant edited'),'Assistant edit');
 if(aiActionHistory().length)await aiUndo(aiActionHistory()[0].id);else throw Error('No mock storage');
 ok(state.work.some(a=>a.title==='Assistant example'),'Assistant edit undo');
 await ai({kind:'delete_task',target:{title:'Assistant example'}});
 ok(!state.work.some(a=>a.title==='Assistant example'),'Assistant delete');
 let blocked=false;try{await aiUndo(aiActionHistory()[0].id)}catch{blocked=true}
 ok(blocked,'A permanent delete should invalidate stale assistant undo');
 await setView('Board');await wait();
 const el=one('.canvas [data-card="task-0"]');el.focus();key('Enter');await wait();ok(form().contains(document.activeElement),'dialog focus');
 button('Close').click();ok(document.activeElement===el,'return focus');
 const prev=JSON.stringify(state),originalSave=cloudSave;
 let release;cloudSave=()=>new Promise(resolve=>release=resolve);
 clickCard();input(form(),'title','Pending');form().requestSubmit();await wait();
 cloudReady=false;cloudSave=null;$('content').replaceChildren();await wait();
 ok(!document.querySelector('dialog.td'),'Revoked account clear');
 state=defaults();googleOwner='other';cloudReady=true;cloudSave=originalSave;state.aiConsent=false;go('To Do');release();await wait(70);
 ok(!state.work.length&&!$('content').textContent.includes('Renamed card'),'cross-user completion');
 ok(!JSON.stringify(state).includes('Pending'),'pending change data leak');
 window.flowChecks='editor undo redo conflict denied Classic Calendar Home AI add edit delete undo focus signout switch';
}
async function coverage(button,key){
 const f=()=>Array.from(document.querySelectorAll('dialog.td form')).at(-1);
 const close=()=>click('[title="Close"]',f());
 const submit=async()=>{f().requestSubmit();await wait(95);if(f()?.querySelector('[data-message]:not([hidden])'))throw Error(f().querySelector('[data-message]').textContent)};
 const first=one('.canvas .face');
 first.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:new DataTransfer()}));
 first.dispatchEvent(new DragEvent('dragend',{bubbles:true}));
 ok(saves===3,'cancelled drag');
 const comp=one('.composer textarea');
 comp.parentNode.hidden=false;comp.value='Paste first\nPaste second';
 comp.focus();key('Enter');await wait(70);
 ok(state.work.filter(x=>x.title.startsWith('Paste')).length===2,'Multi-paste failed');
 const pair=state.work.filter(x=>x.title.startsWith('Paste'));
 for(const a of pair)one('[data-card="'+a.id+'"]').dispatchEvent(new MouseEvent('click',{bubbles:true,ctrlKey:true}));
 button('2 selected').click();f().elements.dest.value='lane-2';await submit();
 ok(pair.every(x=>state.todo.meta[x.id].list==='lane-2'),'Selection did not move');
 button('Filter').click();f().elements.keyword.value='"Paste first"';await submit();
 ok(document.querySelectorAll('.canvas .face').length===1,'Filter');
 document.body.focus();document.activeElement.blur();key('x');
 button('Board menu').click();button('Labels and fields').click();button('＋ Field').click();
 f().elements.namedItem('name').value='Points';f().elements.type.value='Number';await submit();
 ok(state.todo.boards[0].fields[0].name==='Points','Field creation');
 button('Automation').click();button('Waiting → Follow up').click();f().elements.enabled.checked=true;await submit();
 ok(state.todo.boards[0].rules[0].enabled,'Recipe enable');
 const src=one('[data-card="task-1"]');const ev=new DataTransfer();
 src.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:ev}));
 one('[data-drop="lane-2"]').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:ev}));
 await wait(90);
 ok(state.todo.boards[0].labels.some(x=>x.name==='Follow up'),'Recipe on move');
 button('Switch boards').click();button('＋ Board').click();
 f().elements.namedItem('name').value='New board';f().elements.from.value='Project';await submit();
 ok(state.todo.boards.length===2&&document.querySelectorAll('.lane').length===4,'New board');
 button('Switch boards').click();button('My Tasks').click();
 const src2=one('[data-card="task-0"]');click('.pencil',src2);button('Mirror').click();
 f().elements.dest.value=state.todo.lists.at(-1).id;await submit();
 ok(state.todo.mirrors[0].source==='task-0','Mirror failed');
 button('Switch boards').click();button('New board').click();
 click('.face');f().elements.title.value='Edited through mirror';await submit();
 ok(state.work[0].title==='Edited through mirror','Mirror edit');
 click('.face .pencil');button('Remove mirror').click();await wait(85);
 ok(state.todo.mirrors.length===0&&state.work[0].title==='Edited through mirror','Mirror removal');
 const files=new File(['Sample attachment'],'notes.txt',{type:'text/plain'});
 let localId;
 try{
   localId=await TodoFiles.put(googleOwner,files,'file');
   ok((await TodoFiles.read(googleOwner,localId)).file.size===files.size,'Local file size');
   let blocked=false;try{await TodoFiles.read('different',localId)}catch{blocked=true}
   ok(blocked,'Device file owner');
   await TodoFiles.remove(googleOwner,localId);ok(!await TodoFiles.read(googleOwner,localId),'Remove file');
   window.storageCheck='IDB passed';
 }catch(e){if(localId)throw e;window.storageCheck='IDB skipped '+e.message}
 const oldData=JSON.stringify(state);
 go('Settings');await wait();
 const origDownload=download;let exported;
 download=(name,content)=>{exported=content};click('#export');
 ok(exported===JSON.stringify(state,null,2),'Settings export');
 const file={text:async()=>JSON.stringify(JSON.parse(oldData))};
 const restore=()=>$('importFile').onchange({target:{files:[file]}});
 const count=saves;
 window.confirm=()=>false;await restore();ok(saves===count,'Dry run saved data');
 window.confirm=()=>true;await restore();
 ok(JSON.stringify(state.todo)===JSON.stringify(JSON.parse(oldData).todo),'Settings restore');
 download=origDownload;go('To Do');await wait();
}

async function extraVerification(){
 const old=JSON.parse(JSON.stringify(state));
 const before=saves;
 state.work[0].title='LargeWord'.repeat(90);
 state.todo.meta['task-0'].files=['missing-file'];render();
 ok(document.documentElement.scrollWidth<=innerWidth,'Long title overflow');
 click('[data-card="task-0"]');
 ok(one('[data-action=download]').textContent.includes('Missing'),'Missing file');
 click('dialog.td [title=Close]');
 state=old;render();
 const top=one('.canvas');top.scrollLeft=110;
 const pos=top.scrollLeft;
 click('.canvas [data-card="task-0"]');
 click('dialog.td [title=Close]');await wait();
 ok(Math.abs(one('.canvas').scrollLeft-pos)<3,'Scroll changed');
 ok(saves===before,'read-only write');
 const previous=state;state={...defaults(),aiConsent:true,work:Array.from({length:325},(_,i)=>({title:'Study '+i,id:'task'+i,status:'To do'}))};
 const start=performance.now();render();await wait();
 window.denseMs=Math.round(performance.now()-start);
 ok(document.querySelectorAll('.face').length===325,'Dense board missing tasks');
 document.documentElement.style.zoom='1.25';await wait(90);ok(document.documentElement.scrollWidth<=innerWidth+2,'Zoom overflow');
 document.documentElement.style.zoom='';state=previous;render();await wait();
 const f=one('.canvas .face');const y=f.getBoundingClientRect();
 f.dispatchEvent(new Event('touchstart',{bubbles:true}));f.dispatchEvent(new Event('touchmove',{bubbles:true}));f.dispatchEvent(new Event('touchend',{bubbles:true}));
 ok(saves===before,'touch changed board');
 window.flowChecks='long title, unavailable file, scroll, 125% CSS zoom, touch events, 325 cards '+window.denseMs+'ms incl wait';
}
