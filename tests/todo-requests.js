// Offline only. Use tests/todo-webkit.py WIDTH THEME OUT [BASELINE] --requests.
// No Firebase imports, account credentials, SDK transports or live writes.
(async function measureRequests(){
 const totals={reads:0,writes:0,accepted:0,listeners:0,bytes:0,external:0};
 const listeners=new Map(),rows=[],downloads=[],minute=new Map(),encoder=new TextEncoder();
 let onAuth,remote=null,owner=true,deny=false,latest='',group='Session',current='',lastMeasured;
 const assert=(v,msg)=>{if(!v)throw Error(msg)};
 const clone=v=>JSON.parse(JSON.stringify(v));
 const pause=(ms=20)=>new Promise(resolve=>setTimeout(resolve,ms));
 async function until(ready){
   for(let n=0;n<100;n++){if(ready())return;await pause()}
   throw Error('Timed out waiting for '+current);
 }
 const forbidden=()=>{totals.external++;throw Error('External API request attempted')};
 window.fetch=forbidden;
 window.XMLHttpRequest.prototype.send=forbidden;
 window.WebSocket=window.EventSource=forbidden;
 navigator.sendBeacon=forbidden;
 const rawInterval=window.setInterval,rawClear=window.clearInterval;
 window.setInterval=(fn,ms,...args)=>{
   const id=rawInterval(fn,ms,...args);
   if(ms===60000)minute.set(id,fn);
   return id;
 };
 window.clearInterval=id=>{minute.delete(id);rawClear(id)};
 const fakeAuth={currentUser:null};
 const initializeApp=()=>({}),getAuth=()=>fakeAuth,getFirestore=()=>({}),doc=(db,...path)=>path.join('/');
 const onAuthStateChanged=(a,cb)=>{onAuth=cb};
 const getDocFromServer=async path=>{
   totals.reads++;
   if(path==='accessAdmin/owner'&&!owner)throw Error('Not an owner');
   const data=path.startsWith('users/')?remote:{status:'approved',email:'test@example.invalid'};
   return {exists:()=>!!data,data:()=>clone(data)};
 };
 const getDocsFromServer=async()=>{totals.reads++;return {docs:[],forEach(){}}};
 const onSnapshot=(path,options,fn)=>{
   totals.listeners++;listeners.set(path,fn);return ()=>listeners.delete(path);
 };
 const setDoc=async(path,value)=>{
   assert(path==='users/fixture/dashboard/state','Unexpected write '+path);
   totals.writes++;
   const payload=JSON.stringify(value);
   assert(!payload.includes('PRIVATE_FILE_DATA')&&!payload.includes('private-note.txt'),'Device contents escaped');
   totals.bytes+=encoder.encode(payload).length;
   if(deny)throw Error('Mock write denied');
   totals.accepted++;remote=clone(value);
 };
 const deleteDoc=forbidden,runTransaction=forbidden,updateDoc=forbidden;
 /* DASHBOARD_MODULE */
 download=(name,body)=>downloads.push({name,body});
 const one=(s,el=document)=>{const v=el.querySelector(s);assert(v,'Missing '+s);return v};
 const all=(s,el=document)=>Array.from(el.querySelectorAll(s));
 const dialog=()=>all('dialog.td[open]').at(-1);
 const root=()=>dialog()||one('#td');
 function btn(label,scope=root(),index=0){
   const options=all('button',scope);
   const el=options.filter(x=>x.title===label||x.textContent.trim()===label)[index];
   assert(el,'Missing '+label+' among '+options.map(x=>x.title||x.textContent).join(',').slice(0,230));
   el.click();
 }
 const close=()=>{for(let n=0;dialog()&&n<10;n++)btn('Close')};
 const form=()=>one('form',dialog());
 const field=(name,f=form())=>{const el=f.elements.namedItem(name);assert(el,'Missing field '+name);return el};
 function fill(vals,f=form()){
   for(const [name,v] of Object.entries(vals)){
     const el=field(name,f);
     if(typeof v==='boolean')el.checked=v;
     else{el.value=String(v);assert(el.value===String(v),'Invalid '+name+' option '+v)}
   }
 }
 const submit=(vals={})=>{fill(vals);assert(form().checkValidity(),'Invalid form '+dialog().ariaLabel+' '+all(':invalid',form()).map(e=>e.outerHTML.slice(0,120)+' '+e.validationMessage).join('|'));form().requestSubmit()};
 const confirmContainerDelete=()=>{
   submit({yes:true});
   const control=one('.ml-confirm details');control.open=true;
   input(one('input',control),'DELETE','input');
   one('button',control).click();
 };
 const key=(value,opts={},el=document.activeElement)=>el.dispatchEvent(new KeyboardEvent('keydown',{key:value,bubbles:true,cancelable:true,...opts}));
 const input=(el,v,type='change')=>{el.value=v;el.dispatchEvent(new Event(type,{bubbles:true}))};
 const view=v=>{close();input(one('#td [name=view]'),v)};
 const menu=label=>{close();btn('Board menu');btn(label)};
 const tools=label=>{close();btn('Tools');btn(label)};
 const card=(id='a')=>one('[data-card="'+id+'"]');
 const task=id=>state.work.find(a=>a.id===id);
 const meta=(id='a')=>state.todo.meta[id];
 const editCard=(v,id='a')=>{close();card(id).click();submit(v)};
 const quick=(name,id='a')=>{close();btn('Quick edit',card(id));btn(name)};
 const list=(name,id='lane-0')=>{close();btn('List actions',one('[data-lane="'+id+'"]'));btn(name)};
 const drag=(from,to,moves=1,fraction=.45)=>{
   const dataTransfer=new DataTransfer();
   const fire=(e,t)=>{const r=e.getBoundingClientRect();e.dispatchEvent(new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer,clientX:r.left+r.width*fraction,clientY:r.top+10}))};
   fire(from,'dragstart');
   for(let i=0;i<moves;i++)fire(to||from,'dragover');
   if(to)fire(to,'drop');
   fire(from,'dragend');
 };
 const pick=id=>card(id).dispatchEvent(new MouseEvent('click',{bubbles:true,ctrlKey:true}));
 const system=async(label,w,fn,extra={})=>{
   current=label;
   document.title='checking '+group+' / '+label;
   const before={...totals};
   if(lastMeasured)assert(JSON.stringify(lastMeasured)===JSON.stringify(before),'Unattributed calls after '+latest);
   await fn();await pause(extra.wait||10);await queue.catch(()=>{});await pause(5);
   const delta=Object.fromEntries(Object.keys(before).map(k=>[k,totals[k]-before[k]]));
   const err=dialog()?.querySelector('[data-message]:not([hidden])')?.innerText||one('body').querySelector('#td [data-message]:not([hidden])')?.innerText;
   assert(delta.reads===(extra.reads||0)&&delta.listeners===(extra.listeners||0)&&delta.writes===w&&delta.accepted===(extra.denied?0:w)&&!delta.external&&!net&&!errors.length&&!pending,JSON.stringify(delta)+' expected '+w+' writes. '+(err||errors.join(' ')));
   if(w&&!extra.denied)assert(cloudStateKey(remote.state)===cloudStateKey(state),'Saved snapshot differs from visible state');
   if(extra.verify)assert(extra.verify(),'Action did not take effect');
   rows.push({group,action:label,...delta});
   latest=label;lastMeasured={...totals};
 };
 const zero=(action,fn,verify)=>system(action,0,fn,{verify});
 const saveOne=(action,fn,verify)=>system(action,1,fn,{verify});
 const signIn=async()=>{
   fakeAuth.currentUser={uid:'fixture',email:'test@example.invalid'};
   await onAuth(fakeAuth.currentUser);
   assert(cloudReady,'Sign in failed '+message.textContent);
 };
 const fixture=()=>{
   const model=defaults();model.aiConsent=true;model.theme=mode;
   model.work=['Alpha','Beta','Gamma','Delta','Epsilon'].map((title,i)=>({
     title,id:'abcde'[i],date:i===0?'2026-12-18':i===2?'2026-12-16':'',category:'Work',status:i===4?'Done':'To do',notes:'',priority:'Normal'
   }));
   return {state:model};
 };
 async function session(){
   remote=fixture();
   await system('Sign in with saved data as owner',0,signIn,{reads:3,listeners:1});
   await zero('Open To Do with legacy data',()=>go('To Do'),()=>!state.todo&&listeners.size===1);
   await zero('Return to Home',()=>go('Home'));
   await zero('Reopen To Do',()=>go('To Do'));
   await zero('Receive a matching dashboard snapshot',()=>listeners.get('users/fixture/dashboard/state')({metadata:{},exists:()=>true,data:()=>clone(remote)}));
   await zero('Receive a changed snapshot from another device',()=>{
     remote.state.work[3].notes='Remote edit';
     listeners.get('users/fixture/dashboard/state')({metadata:{},exists:()=>true,data:()=>clone(remote)});
   },()=>task('d').notes==='Remote edit');
 }
 async function finish(){
   group='Account changes';
   await zero('Leave To Do',()=>go('University'),()=>!document.querySelector('#td'));
   await zero('Sign out and release listeners',()=>onAuth(null),()=>!listeners.size);
   owner=false;remote=fixture();
   await system('Sign in as an approved non-owner',0,signIn,{reads:3,listeners:2});
   await zero('Open To Do as an approved non-owner',()=>go('To Do'));
   await zero('Sign out of the approved account',()=>onAuth(null),()=>!listeners.size);
   owner=true;remote=null;
   await system('First sign-in with no dashboard document',1,signIn,{reads:3,listeners:1});
   await onAuth(null);await pause(100);
   assert(!listeners.size&&!errors.length&&!net&&JSON.stringify(lastMeasured)===JSON.stringify(totals),'Unattributed operations at exit');
   const blob=btoa(unescape(encodeURIComponent(JSON.stringify(rows))));
   for(let i=0;i<blob.length;i+=850)await new Promise(r=>{window.advance=r;document.title='part '+i/850+' '+blob.slice(i,i+850)});
   document.title='PASS '+rows.length+' actions, '+totals.reads+' explicit reads, '+totals.writes+' setDoc attempts, '+totals.accepted+' accepted, '+totals.listeners+' subscriptions, '+totals.external+' external calls';
 }
 try{
   await session();
   if(!baseRun){
     await navigation();
     if(innerWidth<760)await phone();
     else{await cards();await details();await plans();await boards();await automation();await files();await safety()}
   }
   await compareClassic();
   await finish();
 }catch(e){document.title='FAIL '+group+' / '+current+' after '+latest+' '+e.message+' '+(e.stack||'').slice(0,200)}


 async function navigation(){
   group='Views and reminders';
   const original=[...minute.keys()];
   await zero('Leave board open for 60 simulated reminder checks',()=>{
     const fn=[...minute.values()].find(x=>x.name==='tick');
     assert(fn,'No reminder timer');
     for(let i=0;i<60;i++)[...minute.values()].find(x=>x.name==='tick')();
   },()=>minute.size===original.length);
   await zero('Open a card',()=>card().click(),()=>!!dialog());
   await zero('Close a card without saving',close);
   await zero('Filter by keyword',()=>{btn('Filter');submit({keyword:'Alpha'})},()=>all('.face').length===1);
   await zero('Clear the board filter',()=>{document.activeElement.blur();key('x')},()=>all('.face').length===5);
   await zero('Type a search across boards',()=>{btn(innerWidth<760?'Search':'⌕  Search');input(field('q'),'Alpha','input')},()=>dialog().innerText.includes('Alpha'));
   await zero('Save a search on this device',()=>btn('Save query'));
   await zero('Read board activity',()=>menu('Activity'));
   await zero('View archived cards',()=>menu('Archive'));
   await zero('Browse boards',()=>{close();btn('Switch boards')});
   await zero('Open Notifications',()=>{close();btn('Notifications')});
   await zero('Toggle labels on card fronts',()=>{close();document.activeElement.blur();key(';')});
   for(const name of ['Table','Timeline','Locations','Calendar','Dashboard','Overview','Classic','Board'])
     await zero('Switch to '+name,()=>view(name),()=>one('#td [name=view]').value===name);
   await zero('Open Inbox',()=>btn('▱ Inbox'),()=>!!one('[data-pane=Inbox]'));
   await zero('Change Inbox sorting and colour',()=>{btn('Inbox settings');submit({order:'Alphabetical',color:'3'})});
   await zero('Open Planner',()=>btn('▦ Planner'),()=>!!one('[data-pane=Planner]'));
   await zero('Change Planner date range',()=>input(one('#td [name=span]'),'7'));
   await zero('Filter Planner',()=>input(one('#td [name=scope]'),'Me'));
   await zero('Return to single board',()=>view('Board'));
 }
 async function phone(){
   group='Phone controls';
   await zero('Open card menu on phone',()=>btn('Quick edit',card()));
   await zero('Select Move on phone',()=>btn('Move'));
   await saveOne('Move to In progress on phone',()=>submit({dest:'lane-1'}),()=>meta().list==='lane-1');
   await saveOne('Edit notes and due date on phone',()=>editCard({notes:'One save',date:'2026-12-21'}));
   await saveOne('Mark complete on phone',()=>btn('Complete',card()),()=>task('a').status==='Done');
   await saveOne('Reopen on phone',()=>btn('Reopen',card()));
   await saveOne('Add an Inbox item on phone',()=>{btn('▱ Inbox');const box=one('.composer textarea');box.value='Phone note';key('Enter',{},box)},()=>state.todo.parked.length===1);
   await zero('Swipe without changing a card',()=>{for(const type of ['touchstart','touchmove','touchend'])one('.face').dispatchEvent(new Event(type,{bubbles:true}))});
 }


 async function cards(){
   group='Cards and bulk actions';
   const lane=i=>one('[data-drop="lane-'+i+'"]');
   await zero('Start and cancel a drag after 50 pointer moves',()=>drag(card(),null,50));
   await zero('Drop a card onto itself',()=>drag(card(),card()));
   await saveOne('Drag to In progress after 100 pointer moves',()=>drag(card(),lane(1),100),()=>meta().list==='lane-1');
   await saveOne('Drag between lists',()=>drag(card(),lane(0)),()=>meta().list==='lane-0');
   await saveOne('Reorder a card in one list',()=>drag(card(),card('b')),()=>meta().order<meta('b').order);
   await saveOne('Mark complete',()=>btn('Complete',card()),()=>task('a').status==='Done');
   await saveOne('Reopen task',()=>btn('Reopen',card()),()=>task('a').status!=='Done');
   await saveOne('Undo last change',()=>{document.activeElement.blur();key('z')},()=>task('a').status==='Done');
   await saveOne('Redo last change',()=>{document.activeElement.blur();key('Z',{shiftKey:true})},()=>task('a').status!=='Done');
   await zero('Open composer and type 100 characters',()=>{
     btn('＋ Add a card',one('[data-lane="lane-0"]'));
     const el=one('.composer textarea');
     for(let i=1;i<=100;i++)input(el,'x'.repeat(i),'input');
   });
   await saveOne('Add one card with Enter',()=>{const el=one('.composer textarea');el.value='One';key('Enter',{},el)},()=>state.work.length===6);
   await system('Add five cards separately with Enter',5,async()=>{
     for(let i=0;i<5;i++){
       const el=one('.composer textarea');el.value='Separate '+i;key('Enter',{},el);await pause();
     }
   },{verify:()=>state.work.length===11});
   await saveOne('Paste and submit 20 titles together',()=>{
     const el=one('.composer textarea');el.value=Array.from({length:20},(_,i)=>'Bulk '+i).join('\n');key('Enter',{},el);
   },()=>state.work.length===31);
   const bulk=state.work.filter(a=>a.title.startsWith('Bulk ')).map(a=>a.id);
   await zero('Select 20 cards',()=>bulk.forEach(pick));
   await saveOne('Move 20 cards in one selection',()=>{btn('20 selected');submit({dest:'lane-2'})},()=>bulk.every(x=>meta(x).list==='lane-2'));
   await saveOne('Move all 20 cards through the list menu',()=>{list('Move all 20','lane-2');submit({dest:'lane-1'})},()=>bulk.every(x=>meta(x).list==='lane-1'));
   await saveOne('Archive all 20 cards in a list',()=>list('Archive all cards','lane-1'),()=>state.work.length===11);
   await saveOne('Add card at the top of a list',()=>{list('Add at top');submit({title:'Top'})});
   await saveOne('Rename via quick edit',()=>{quick('Edit title');submit({title:'Alpha edited'})},()=>task('a').title==='Alpha edited');
   await saveOne('Copy card',()=>{quick('Copy');submit({dest:'lane-1'})});
   await saveOne('Add a mirror',()=>{quick('Mirror');submit({dest:'lane-2'})},()=>state.todo.mirrors.length===1);
   await saveOne('Edit source through mirror',()=>{one('[data-lane="lane-2"] .face').click();submit({title:'Alpha'})},()=>task('a').title==='Alpha');
   await saveOne('Remove mirror',()=>{btn('Quick edit',one('[data-lane="lane-2"]'));btn('Remove mirror')},()=>!state.todo.mirrors.length);
   await saveOne('Archive one card',()=>quick('Archive source'),()=>!task('a'));
   await saveOne('Restore one archived card',()=>{menu('Archive');btn('Restore · Alpha')},()=>!!task('a'));
   await saveOne('Archive all completed cards',()=>{menu('Archive');btn('Archive completed')},()=>!task('e'));
   await zero('Preview permanent deletion then cancel',()=>{menu('Archive');btn('Delete');close()});
   await saveOne('Permanently delete an archived card',()=>{menu('Archive');btn('Delete');submit({yes:true})});
   await saveOne('Create a card template',()=>editCard({kind:'template'},'d'));
   await saveOne('Show templates on the board',()=>{menu('Templates');btn('Show / hide templates')});
   await saveOne('Create a card from a template',()=>{menu('Templates');btn('Use · Delta')});
   await saveOne('Change a task into a divider',()=>editCard({kind:'divider'},'b'));
   await saveOne('Convert a divider to a task',()=>{btn('Divider options');btn('Convert to task')});
   await saveOne('Set a link card destination without fetching it',()=>editCard({kind:'link',target:'https://example.invalid/'},'b'));
   await saveOne('Convert a link card back to a task',()=>quick('Convert to task','b'));
 }
 async function details(){
   group='Card details';
   await zero('Type in card description',()=>{card().click();input(field('notes'),'Draft text','input')});
   await zero('Preview Markdown',()=>{btn('Preview');btn('Close')});
   await zero('Cancel unsaved text',close);
   await zero('Save card without changing the form',()=>editCard({}),()=>!dialog());
   await zero('Change text and undo it before Save',()=>{
     card().click();const before=field('notes').value;input(field('notes'),'temp','input');input(field('notes'),before,'input');submit();
   },()=>!dialog());
   await saveOne('Double submit a single edit before the save finishes',()=>{
     card().click();fill({notes:'Double submission'});form().requestSubmit();form().requestSubmit();
   },()=>task('a').notes==='Double submission');
   await saveOne('Save title, due date, notes and priority together',()=>editCard({title:'Review',date:'2026-12-18',notes:'Saved',priority:'High'}));
   await saveOne('Save start date, due time and reminder together',()=>editCard({start:'2026-12-15',date:'2026-12-16',time:'09:00',reminder:'15'}));
   await zero('Mark reminder read',()=>{btn('Notifications');btn('Read')});
   await zero('Mark all reminders unread',()=>{btn('Mark all unread');close()});
   await saveOne('Save location and coordinates',()=>editCard({place:'Campus',lat:43,lng:-79}));
   await saveOne('Choose a colour cover and sticker',()=>editCard({cover:2,sticker:'⭐'}));
   await saveOne('Attach a URL without a preview',()=>editCard({url:'https://example.invalid/'}));
   await saveOne('Remove a URL',()=>editCard({remove0:true}));
   await saveOne('Post a comment',()=>editCard({comment:'First'}));
   await saveOne('Edit comment',()=>editCard({text0:'Edited comment'}));
   await saveOne('React to comment',()=>editCard({heart0:true}));
   await saveOne('Remove comment',()=>editCard({del0:true}));
   await saveOne('Add a prerequisite',()=>editCard({needs:'b'}));
   await saveOne('Clear a prerequisite',()=>editCard({needs:''}));
   await zero('Add a checklist to a draft',()=>{card().click();fill({checklist:'Study'});btn('＋ Checklist')});
   await zero('Paste three checklist items before saving',()=>{fill({newItems:'A\nB\nC'});btn('Add items')});
   await zero('Tick one item in the draft',()=>btn('Check item'));
   await zero('Reorder checklist items in the draft',()=>btn('Move item down'));
   await zero('Hide and show checked items',()=>{btn('Hide / show checked');btn('Hide / show checked')});
   await saveOne('Save all draft checklist changes',()=>submit(),()=>meta().checks[0].items.length===3);
   await saveOne('Check one item and save',()=>{card().click();btn('Check item');submit()},()=>meta().checks[0].items[0].done);
   await saveOne('Copy checklist and save',()=>{card().click();btn('Copy');submit()});
   await saveOne('Delete checklist and save',()=>{card().click();btn('Delete');submit()});
   await saveOne('Promote one item to a card',()=>{card().click();btn('Promote to card')});
   await saveOne('Remove one checklist item and save',()=>{close();card().click();btn('Remove item');submit()});
   const make=(name,v)=>{menu('Labels and fields');btn('＋ '+name);submit(v)};
   await saveOne('Create a label',()=>make('Label',{name:'School',color:3}));
   await saveOne('Create a custom field',()=>make('Field',{name:'Score',type:'Number'}));
   const board=()=>state.todo.boards[0];
   await saveOne('Save a numeric field value',()=>editCard({['field'+board().fields[0].id]:'9'}));
   await saveOne('Apply a label in card details',()=>editCard({['lab'+board().labels[0].id]:true}));
   for(const [k,name] of [['1','Toggle label by number'],['s','Toggle watch with S'],[' ','Assign with Space']])
     await saveOne(name,()=>{card().focus();key(k,{},card())});
   await saveOne('Set weekly recurrence',()=>editCard({repeat:'Weekly',start:'',reminder:'',time:''},'c'));
   await saveOne('Complete recurring card and advance next due date',()=>btn('Complete',card('c')),()=>task('c').date==='2026-12-23');
   await saveOne('Stop weekly recurrence',()=>editCard({repeat:''},'c'));
 }

 async function plans(){
   group='Inbox and Planner';
   await zero('Pin a panel',()=>{btn('Switch boards');btn('Pin')});
   await zero('Resize panels with keyboard',()=>key('ArrowRight',{},one('.resize')));
   await zero('Unpin a panel',()=>btn('Unpin'));
   await saveOne('Capture Inbox note',()=>{btn('▱ Inbox');const el=one('[data-pane=Inbox] textarea');el.value='Capture';key('Enter',{},el)});
   const id=state.todo.parked.find(a=>a.title==='Capture').id;
   await saveOne('Move Inbox note to board',()=>drag(card(id),one('[data-drop=lane-0]')),()=>!!task(id));
   await saveOne('Add two Inbox notes in one paste',()=>{const el=one('[data-pane=Inbox] textarea');el.value='First\nSecond';key('Enter',{},el)});
   await saveOne('Archive the entire Inbox',()=>{btn('Inbox settings');btn('Archive all')});
   await zero('See calendar data already loaded into Planner',()=>{view('Board');btn('▦ Planner')});
   const slot=(day,h)=>one('[data-slot="2026-12-'+day+'"][data-min="'+h*60+'"]');
   const deadline=task('a').date;
   await saveOne('Drop task into Planner',()=>drag(card(),slot(17,19)),()=>state.todo.blocks[0].from===1140&&task('a').date===deadline);
   await saveOne('Move a focus block by dragging',()=>drag(one('[data-block]'),slot(18,13)),()=>state.todo.blocks[0].from===780);
   await saveOne('Edit duration and link a second task',()=>{one('[data-block] button').click();submit({to:'14:30',taskb:true})},()=>state.todo.blocks[0].ids.length===2);
   await saveOne('Delete a focus block',()=>{one('[data-block] button').click();btn('Delete block')},()=>!state.todo.blocks.length);
   await saveOne('Add a focus block using the form',()=>{btn('＋ Focus');submit({title:'Deep work',taska:true})});
   group='Calendar and Timeline';
   await zero('Change week and return to today',()=>{view('Calendar');btn('Week');btn('Next');btn('Today');btn('Month')});
   const day=d=>one('[data-day="2026-12-'+d+'"]');
   await saveOne('Drag deadline to a different date',()=>drag(card(),day(19)),()=>task('a').date==='2026-12-19');
   await saveOne('Resize start of date range',()=>drag(one('[data-edge=start]',card()),day(17)),()=>meta().start==='2026-12-17');
   await saveOne('Resize end of date range',()=>drag(one('[data-edge=end]',card()),day(21)),()=>task('a').date==='2026-12-21');
   await saveOne('Add a card from a calendar day',()=>{one('button',day(24)).click();submit({title:'Calendar item'})});
   await zero('Zoom Timeline',()=>{view('Timeline');input(one('[name=zoom]'),'Week')});
   await zero('Change grouping on Timeline',()=>input(one('#td [name=group]'),'None'));
   await saveOne('Drag a timeline card to a day',()=>drag(card(),day(22)),()=>task('a').date==='2026-12-22');
   group='Table and reporting';
   await zero('Change table sort order',()=>{view('Table');input(one('#td [name=sort]'),'title')});
   for(const [k,v] of [['title','Updated'],['list','lane-1'],['member','Me'],['labels',state.todo.boards[0].labels[0].id],['due','2026-12-24']])
     await saveOne('Commit one Table edit · '+k,()=>input(one('[name='+k+']',card()),v));
   await saveOne('Add a card from Table',()=>{one('[name=inlineTitle]').value='Inline';btn('＋ Add')});
   await zero('Dismiss one upcoming task in Overview',()=>{view('Overview');btn('Dismiss')});
   await zero('Sort My cards by board',()=>btn('Sort by board'));
   await saveOne('Complete from Overview',()=>btn('Complete'));
   await saveOne('Add dashboard chart',()=>{view('Dashboard');btn('＋ Chart');submit({style:'Pie',key:'Label'})});
   await saveOne('Edit dashboard chart',()=>{btn('Edit tile');submit({style:'Bar'})});
   await saveOne('Remove dashboard chart',()=>{btn('Edit tile');submit({remove:true})});
   await saveOne('Save a Dashcard',()=>{view('Board');tools('Dashcard');submit({q:'Beta'})});
   await zero('Open saved Dashcard results',()=>{tools('Dashcard');btn('View saved results');close()});
   await saveOne('Toggle Card Aging',()=>tools('Card Aging · off'));
 }


 async function boards(){
   group='Lists';
   await saveOne('Create a list',()=>{btn('＋ Add another list');submit({name:'New list'})});
   const added=state.todo.lists.find(l=>l.name==='New list').id;
   await saveOne('Rename, colour and watch a list',()=>{list('Edit list',added);submit({name:'Edited',watch:true,color:2})});
   await saveOne('Drag a list to a new position',()=>drag(one('[data-list="'+added+'"]'),one('[data-lane=lane-0]')));
   await saveOne('Collapse list',()=>list('Collapse / expand'));
   await saveOne('Expand list',()=>btn('To do',one('[data-lane=lane-0]')));
   await saveOne('Collapse all lists',()=>list('Collapse all'));
   await saveOne('Expand all lists',()=>list('Expand all'));
   for(const k of ['title','date','created'])await saveOne('Save list order by '+k,()=>list('Sort by '+k));
   await saveOne('Copy a list with its cards',()=>{list('Copy list');submit()});
   await saveOne('Archive a list',()=>list('Archive list',added));
   await saveOne('Restore a list',()=>{menu('Archive');btn('Restore list · Edited')});
   await saveOne('Archive the restored list',()=>list('Archive list',added));
   await saveOne('Permanently delete an archived list',()=>{menu('Archive');btn('Delete');confirmContainerDelete()},()=>!state.todo.lists.some(l=>l.id===added));
   group='Boards and groups';
   const sw=label=>{close();btn('Switch boards');btn(label)};
   await saveOne('Create group',()=>{sw('＋ Group');submit({name:'Group'})});
   await saveOne('Rename group',()=>{btn('Switch boards');btn('Edit group',root(),1);submit({name:'Group two'})});
   await saveOne('Remove empty group',()=>{btn('Switch boards');btn('Edit group',root(),1);submit({remove:true})});
   await saveOne('Create board with four starter lists',()=>{sw('＋ Board');submit({name:'New board',from:'Project'})});
   const second=state.todo.boards.at(-1).id;
   await saveOne('Star a board',()=>btn('Star board'));
   await saveOne('Unstar a board',()=>btn('Star board'));
   await saveOne('Save board settings, colour, watch and template',()=>{btn('Edit board');submit({color:4,watch:true,template:true,description:'Description'})});
   await saveOne('Copy board',()=>{btn('Edit board');btn('Copy board');submit({name:'New copy'})});
   await saveOne('Close board',()=>{btn('Edit board');btn('Close board')});
   await saveOne('Reopen board',()=>{sw('New copy');btn('Reopen')});
   await saveOne('Close a reopened board',()=>{sw('New copy');btn('Edit board');btn('Close board')});
   await saveOne('Permanently delete closed board',()=>{sw('New copy');btn('Delete permanently');confirmContainerDelete()});
   await zero('Switch to another board',()=>sw('My Tasks'));
   await saveOne('Create saved view across two boards',()=>{menu('Multi-board views');submit({name:'Both',tasks:true,[second]:true})});
   await zero('Exit saved view',()=>btn('Exit view'));
   await zero('Open saved view',()=>sw('Both'));
   await saveOne('Edit saved view',()=>{btn('Both');submit({sort:'title'})});
   await saveOne('Delete saved view',()=>{btn('Both');btn('Delete view')});
   await saveOne('Move card to another board',()=>{view('Board');quick('Move','b');submit({dest:state.todo.lists.find(l=>l.board===second).id})});
   await saveOne('Copy card across boards',()=>{sw('New board');quick('Copy','b');submit({dest:'lane-0'})});
   await saveOne('Move custom list to another board',()=>{const id=meta('b').list;list('Edit list',id);submit({board:'tasks'})});
   await zero('Change the board switcher layout',()=>{sw('My Tasks');sw('Grid');close()});
   await saveOne('Rename a board label',()=>{menu('Labels and fields');btn('School');submit({name:'Class'})});
   await saveOne('Remove a label and its assignments',()=>{menu('Labels and fields');btn('Remove')});
   await saveOne('Remove a custom field and its values',()=>{menu('Labels and fields');btn('Remove')});
 }
 async function automation(){
   group='Automation';
   const show=()=>{close();btn('Automation')};
   await zero('Inspect automation queue',show);
   await zero('Dry run a rule',()=>{btn('Waiting → Follow up');btn('Dry run')},()=>!!dialog().querySelector('[name=preview]'));
   await saveOne('Enable an event rule',()=>{btn('Close');submit({enabled:true})});
   await saveOne('Move card and run its automatic label rule',()=>drag(card(),one('[data-drop=lane-2]')),()=>state.todo.boards[0].labels.some(l=>l.name==='Follow up'));
   await saveOne('Turn off board automation',()=>{show();btn('Turn off')});
   await saveOne('Turn on board automation',()=>{show();btn('Turn on')});
   await saveOne('Create board button',()=>{show();btn('Sort open work');submit({enabled:true})});
   await zero('Cancel board rule after preview',()=>{show();window.confirm=()=>false;btn('Run');window.confirm=()=>true});
   await saveOne('Confirm a board rule across cards',()=>btn('Run'));
   const addRule=(type,name)=>{show();btn('＋ Rule');submit({name,type,enabled:true,op0:'Label',v0:name,op1:'Comment',v1:'Reviewed'})};
   await saveOne('Create scheduled rule',()=>addRule('Scheduled','Routine'));
   await zero('Check for scheduled work without accepting',()=>{show();close()});
   await saveOne('Run scheduled rule with multiple actions',()=>{show();btn('Routine · 2026-12-16')});
   await saveOne('Create due-date rule',()=>addRule('Due date','Today'));
   await saveOne('Save task due today',()=>editCard({date:'2026-12-16',start:'2026-12-16',done:false},'a'));
   await saveOne('Run the due-date action manually',()=>{show();btn('Today · Updated')});
   await saveOne('Create a card button',()=>addRule('Card button','Flag'));
   await saveOne('Run a two-action card button',()=>{card().click();btn('Flag')});
   await saveOne('Copy a rule',()=>{show();btn('Copy');submit({name:'Copy recipe'})});
   await saveOne('Remove the copied rule',()=>{show();btn('○ Copy recipe');submit({remove:true})});
   await saveOne('Configure Card Repeater',()=>{tools('Card Repeater');btn('Updated');submit()});
   await zero('Inspect pending repeat without creating a copy',()=>{show();close()});
   await saveOne('Confirm a repeated copy',()=>{show();btn('Repeat · Updated')});
   await saveOne('Pause Card Repeater',()=>{tools('Card Repeater');btn('Updated · scheduled');submit({pause:true})});
   await saveOne('Stop Card Repeater',()=>{tools('Card Repeater');btn('Updated · scheduled');submit({stop:true})});
 }

 async function files(){
   group='Attachments and exports';
   const attach=(usage,asFile=false)=>{
     if(usage==='background')tools('Upload background');
     else{quick('Device files and covers');btn('Attach '+usage)}
     const dt=new DataTransfer();
     const png=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII='),c=>c.charCodeAt(0));
     dt.items.add(asFile?new File(['PRIVATE_FILE_DATA'.repeat(30000)],'private-note.txt',{type:'text/plain'}):new File([png],'image.png',{type:'image/png'}));
     field('upload').files=dt.files;submit({opt:true});
   };
   await system('Attach a 510 KB device file and save its reference',1,()=>attach('file',true),{wait:240,verify:()=>meta().files?.length===1&&totals.bytes>0});
   const fid=meta().files[0];
   await zero('Read attachment from device storage',async()=>{
     const item=await TodoFiles.read('fixture',fid);assert(item.file.size===510000,'File size');
   });
   await saveOne('Detach device file from card',()=>{quick('Device files and covers');btn('Detach')});
   await system('Delete unused local file',0,async()=>{
     tools('Device files');await until(()=>dialog()?.querySelector('[data-file="'+fid+'"]'));
     btn('Delete',one('[data-file="'+fid+'"]',dialog()).parentElement);
     await until(()=>!dialog());assert(!(await TodoFiles.read('fixture',fid)),'Local delete');
   });
   for(const usage of ['cover','sticker','background'])await system('Attach local '+usage+' and save reference',1,async()=>{
     const writes=totals.writes;
     attach(usage);
     await until(()=>totals.writes>writes);
   });
   await saveOne('Remove board background',()=>tools('Remove background'));
   async function exportData(options){
     const n=downloads.length;tools('Export board or group');submit(options);
     await until(()=>downloads.length===n+1);
   }
   await zero('Export board JSON',()=>exportData({format:'JSON'}),()=>downloads.at(-1).name==='todo-export.json');
   await zero('Export group CSV',()=>exportData({format:'CSV',scope:'Group',arch:true}),()=>downloads.at(-1).name==='tasks.csv');
   await zero('Download full dashboard backup',()=>tools('Full backup'),()=>JSON.parse(downloads.at(-1).body).todo.rev===state.todo.rev);
   await zero('Preview board for printing',()=>{tools('Print board');close()});
   await zero('Preview one card for printing',()=>{card().click();btn('Print');close()});
 }
 async function safety(){
   group='Other task entry points';
   const classic=()=>one('form[data-form=work]');
   await saveOne('Add task in Classic',()=>{
     view('Classic');fill({title:'Classic addition',date:'2026-12-17'},classic());one('[data-save-form]',classic()).click();
   });
   const added=state.work.find(x=>x.title==='Classic addition').id;
   await saveOne('Change status in Classic',()=>input(one('[data-work-status="'+added+'"]'),'In progress'));
   await zero('Open task from MyLife Calendar',()=>{go('Calendar');one('[data-open-work="'+added+'"]').click();one('#googleDetails [title="Edit event"]').click()});
   await saveOne('Change task due date from MyLife Calendar',()=>{fill({date:'2026-12-20'},classic());one('[data-save-form]',classic()).click()},()=>task(added).date==='2026-12-20');
   await saveOne('Complete from MyLife Home',()=>{go('Home');return completeHomeTask(added,document.createElement('button'))});
   const ai=async item=>{const signature=JSON.stringify(aiContextValidate(item));await aiCommit([{item,signature}],true)};
   await saveOne('Apply already confirmed assistant task creation',()=>ai({kind:'task',title:'Assistant task',category:'Work',priority:'High',date:'2026-12-21',notes:'Mock'}));
   await saveOne('Apply already confirmed assistant task edit',()=>ai({kind:'edit',section:'work',target:{title:'Assistant task'},changes:{title:'Assistant changed'}}));
   await saveOne('Undo assistant task edit',()=>aiUndo(aiActionHistory()[0].id));
   await saveOne('Apply already confirmed assistant task deletion',()=>ai({kind:'delete_task',target:{title:'Assistant task'}}));
   group='Safety and recovery';
   await zero('Reject invalid start and end dates',()=>{go('To Do');view('Board');editCard({start:'2026-12-20',date:'2026-12-17'})},()=>!!dialog());
   await zero('Reject unsafe URL',()=>editCard({url:'javascript:noop()'}),()=>!!dialog());
   await zero('Reject an oversized dashboard before saving',()=>{close();card().click();submit({notes:'x'.repeat(950000)})},()=>!!dialog()&&task('a').notes!=='x'.repeat(950000));
   await zero('Cancel a stale card save',()=>{
     close();card().click();fill({notes:'Stale edit'});
     remote.state.work.find(t=>t.id==='c').notes='Changed';
     listeners.get('users/fixture/dashboard/state')({metadata:{},exists:()=>true,data:()=>clone(remote)});
     window.confirm=()=>false;submit();window.confirm=()=>true;
   },()=>!!dialog()&&task('a').notes!=='Stale edit');
   const prior=task('a').title;
   deny=true;
   await system('Attempt a write rejected by the mock database',1,()=>editCard({title:'Denied'}),{denied:true,verify:()=>task('a').title===prior});
   deny=false;
   await saveOne('Retry the denied edit manually',()=>submit(),()=>task('a').title==='Denied');
   if(idleTest)await zero('Leave populated To Do open for 65 seconds',async()=>{
     const priorTick=[...minute.keys()];const start=performance.now();await pause(65000);
     assert(performance.now()-start>=64990&&[...minute.keys()].some(k=>!priorTick.includes(k)),'Reminder timer did not fire');
   });
   await zero('Export from Settings',()=>{go('Settings');$('export').click()});
   const backup=downloads.at(-1).body;
   const restore=text=>$('importFile').onchange({target:{files:[{text:async()=>text}]}});
   await zero('Reject damaged backup',()=>restore('bad-json'));
   await zero('Reject another account’s backup',()=>{const obj=JSON.parse(backup);obj.todo.owner='other';return restore(JSON.stringify(obj))});
   await zero('Check backup and cancel before restoring',async()=>{window.confirm=()=>false;await restore(backup);window.confirm=()=>true});
   await saveOne('Confirm dashboard restore',()=>restore(backup));
   await zero('Cancel rollback to Classic',()=>{go('To Do');view('Board');window.confirm=()=>false;tools('Restore legacy task view');window.confirm=()=>true;close()});
   await saveOne('Confirm rollback to Classic with backup',()=>tools('Restore legacy task view'),()=>!state.todo&&!!classic());
 }

 async function compareClassic(){
   group='Classic comparison';
   const classic=()=>one('form[data-form=work]');
   await zero('Display Classic task list',()=>{if(!baseRun)view('Classic')},()=>!!classic());
   await zero('Filter Classic by status',()=>input(one('[name=workFilter]'),'To do'));
   await zero('Filter Classic by category',()=>input(one('[name=workCategoryFilter]'),'Personal'));
   await zero('Clear Classic filters',()=>one('[data-clear-work]').click());
   await saveOne('Hide completed in Classic',()=>one('[data-toggle-completed]').click());
   await saveOne('Show completed in Classic',()=>one('[data-toggle-completed]').click());
   await saveOne('Submit a Classic task',()=>{fill({title:'Legacy test'},classic());one('[data-save-form]',classic()).click()});
   const id=state.work.find(t=>t.title==='Legacy test').id;
   await saveOne('Set Classic status to Waiting',()=>input(one('[data-work-status="'+id+'"]'),'Waiting'));
   await zero('Open Classic editor',()=>one('[data-edit="work:'+id+'"]').click());
   await saveOne('Save Classic task edit',()=>{fill({title:'Legacy updated'},classic());one('[data-save-form]',classic()).click()},()=>task(id).title==='Legacy updated');
   const del=()=>one('[data-delete="work:'+id+'"]').click();
   await zero('Cancel Classic deletion',()=>{del();one('[data-no]').click()});
   await saveOne('Confirm Classic deletion',()=>{del();one('[data-yes]').click()},()=>!task(id));
 }
})();
