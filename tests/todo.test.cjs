const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const read=f=>fs.readFileSync(f,'utf8'),html=read('index.html');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(x=>x[1].includes('function workTaskForm'))[1];
const doc={addEventListener(){},getElementById(){return {}},querySelectorAll(){return []}};
const ctx=vm.createContext({console,document:doc,window:doc,TextEncoder,URL,setInterval(){},setTimeout(){},clearTimeout(){},fetch(){throw Error('No network')}});
const run=s=>vm.runInContext(s,ctx);
run(js);run(read('todo-model.js'));
const M=run('TodoModel'),plain=x=>JSON.parse(JSON.stringify(x)),day='2026-12-16';
const fixture=()=>({work:[...M.statuses,'Unknown'].map((status,i)=>({id:'legacy-'+i,title:'Same',status,notes:'\n👋 '.repeat(120),followUp:' Do not trim  ',flag:false,other:{i},category:['All','Work','Personal'][i%3],priority:['High','Low','Normal'][i%3],date:i?'2026-11-22':''})),hideCompletedTasks:true,vehicle:[{id:'x'}]});
function load(data=fixture()){return M.open(data,'user',day)}
test('legacy mapping is pure, ordered, lossless, idempotent across backup and reload',()=>{
 const x=fixture(),d=load(x),p=d.project();
 assert.deepEqual(plain(p.work),x.work);assert.deepEqual(x,fixture());
 assert.deepEqual(plain(load(p).project()),plain(p));assert.deepEqual(plain(d.rows('lane-0').map(x=>x.id)),['legacy-0','legacy-4']);
 assert.equal(load({work:[]}).cards.length,0);
});
test('parked tasks never leak to Calendar, Classic or Home and custom Done is independent',()=>{
 const d=load(),id=d.add('Private','inbox'),a=d.add('One','lane-1',0,{date:day});
 d.t.lists.push({id:'custom',name:'Done',board:'tasks'});d.move(a,'custom');
 assert.equal(d.get(a).status,'In progress');d.move(a,'lane-3');assert.equal(d.get(a).status,'Done');
 d.status(a,d.meta(a).previous);assert.equal(d.meta(a).list,'lane-1');
 d.t.mirrors.push({id:'one',list:'lane-0',source:a});d.list('lane-1').archived=true;
 ctx.p=d.project();run('state={...defaults(),...p}');
 assert.equal(run("calItems('2026-12-16').length"),0);
 assert.ok(!run("classicWork()").includes("Private"));assert.ok(!run('classicWork()').includes('>One<'));
 d.list('lane-1').archived=false;ctx.p=d.project();run('state={...defaults(),...p}');
 assert.equal(run("calItems('2026-12-16').length"),1);assert.equal(d.active(id),false);
});
test('invalid import, wrong owner, depth and size fail safely',()=>{
 const p=load().project();
 for(const x of [{version:3},{owner:'stranger'},{lists:[]},{parked:p.work}])assert.throws(()=>load({...p,todo:{...p.todo,...x}}));
 assert.throws(()=>M.checkSize({large:'x'.repeat(931000)}));
 assert.throws(()=>M.checkSize(Array.from({length:20}).reduce(x=>({x}),{})));
 assert.throws(()=>load({work:[{id:'constructor',title:'a'}]}));
});
test('external task edit, deletion and undo reconcile by id',()=>{
 const d=load(),p=d.project();p.work[0].status='Waiting';p.todo.meta['legacy-0'].comments=[{id:'comment',time:day,text:'Private'}];
 const r=load(p);assert.equal(r.meta('legacy-0').list,'lane-2');
 const row=p.work.shift();assert.ok(!load(p).get(row.id));p.work.push(row);
 assert.equal(load(p).meta(row.id).comments[0].text,'Private');
});
run(read('todo-logic.js'));const L=run('TodoLogic');
function second(d){d.t.boards.push(M.board('Second','personal','other'));d.t.lists.push({id:'dest',board:'other',name:'Other'})}
test('copy, cross-board fields, conflicts, mirror and archive',()=>{
 const d=load();second(d);const id=d.add('Card','lane-0'),m=d.meta(id);
 d.parent(id).fields=['Checkbox','Number'].map((type,i)=>({name:type,type,id:'f'+i,options:[]}));
 m.values={f0:false,f1:0};m.comments=[{id:'comment',time:day,text:'test'}];
 const fresh=d.move(id,'dest',0,true);assert.deepEqual(plain(Object.values(d.meta(fresh).values)),[false,0]);
 d.meta(fresh).comments[0].text='other';assert.equal(m.comments[0].text,'test');
 d.parent(fresh).fields[0].type='Text';assert.throws(()=>d.move(id,'dest'));d.parent(fresh).fields[0].type='Checkbox';
 d.t.mirrors.push({source:id,list:'dest',id:'mirror'});d.meta(id).archived=true;
 const p=d.project();assert.ok(!p.work.some(x=>x.id===id));assert.equal(load(p).active(id),false);
 d.meta(id).archived=false;d.parent(id).closed=true;assert.equal(d.active(id),false);
});
test('manual placement and stable date sort leave completed and archived records recoverable',()=>{
 const d=load({work:[]});let ids=['z','a','b'].map(title=>d.add(title,'lane-1'));
 d.move(ids[2],'lane-1',0);assert.equal(d.rows('lane-1')[0].title,'b');
 L.sort(d,'lane-1','title');assert.deepEqual(plain(d.rows('lane-1').map(x=>x.title)),['a','b','z']);
 d.link(ids[0],ids[1]);assert.throws(()=>d.link(ids[1],ids[0]));assert.throws(()=>d.status(ids[0],'Done'));
});
test('malicious markup, links and CSV are inert',()=>{
 assert.ok(!L.markdown('<img onerror=alert()> [x](javascript:alert())').includes('<img'));
 assert.equal(M.safe('javascript:foo'),false);assert.ok(M.csv([[' =cmd','+4']]).includes("' =cmd"));
});
test('recurrence, DST, one-off shift, replay and archived guard',()=>{
 assert.equal(M.next('2024-01-31','Monthly','2024-02-29'),'2024-03-31');
 assert.equal(M.next('2024-02-29','Yearly','2027-03-01'),'2028-02-29');
 const d=load(),id=d.add('Weekly','lane-1',0,{date:'2026-12-19'});
 Object.assign(d.meta(id),{anchor:'2026-12-18',repeat:'Weekly'});
 d.status(id,'Done');assert.equal(d.get(id).date,'2026-12-25');assert.equal(d.get(id).status,'In progress');
 assert.throws(()=>d.status(id,'Done'));d.meta(id).archived=true;assert.throws(()=>d.status(id,'Done'));
 assert.throws(()=>run("easternInstant('2026-03-08T02:30')"));assert.equal(run("easternInstant('2026-11-01T01:30')"),'2026-11-01T05:30:00.000Z');
});
test('inbox → mirror → Thursday focus → Saturday due, shared source only',()=>{
 const d=load();second(d);
 const id=d.add('Review chapter 9','inbox',0,{date:'2026-12-18'});
 d.meta(id).time='17:00';d.meta(id).checks=[{id:'c',items:[{id:'i',name:'Study'}]}];
 d.move(id,'lane-1');d.t.mirrors.push({id:'m',source:id,list:'dest'});
 L.focus(d,{ids:[id],day:'2026-12-17',from:1140,to:1200});
 assert.equal(d.get(id).date,'2026-12-18');d.get(id).date='2026-12-19';
 d.get(d.t.mirrors[0].source).title='Changed';d.t.mirrors=[];
 const p=d.project();assert.equal(p.work.filter(x=>x.id===id).length,1);assert.equal(load(p).get(id).title,'Changed');
 assert.equal(p.todo.blocks[0].day,'2026-12-17');assert.equal(d.meta(id).list,'lane-1');
 assert.equal(p.calendar,undefined);
});
test('advanced searches, negatives, unknown syntax and filter semantics',()=>{
 const d=load(),id=d.add('Review chapter 9','lane-1',0,{date:'2026-12-18'}),a=d.get(id);
 const q=L.query('board:"My Tasks" list:"In progress" due:week -has:attachments');
 assert.ok(q.test(d,a));d.meta(id).links=[{url:'https://example.org'}];assert.ok(!q.test(d,a));
 a.date='2026-12-10';d.parent(id).labels.push({id:'school',name:'School'});
 Object.assign(d.meta(id),{me:true,labels:['school']});assert.ok(L.query('@me label:"School" due:overdue').test(d,a));
 assert.throws(()=>L.query('unrecognized:bad'));assert.ok(L.filter(d,d.get('legacy-0'),{category:['Personal','Work'],mode:'Exact'}));
});
test('views count real cards once per bucket, no mirrors or duplicate labels',()=>{
 const d=load(),id=d.add('test','lane-1');d.parent(id).labels=[{id:'abc',name:'School',color:0},{id:'xyz',name:'More',color:1}];
 d.meta(id).labels=['abc','abc','xyz'];d.t.mirrors.push({source:id,id:'mir',list:'lane-2'});
 assert.deepEqual(plain(L.bins(d,[d.get(id),d.get(id)],'Label')),[['School',1],['More',1]]);
 d.t.views=[{id:'a',group:'personal',boards:['tasks'],view:'Calendar',name:'combined'}];
 const p=d.project();assert.ok(load(p));p.todo.views[0].boards.push('missing');assert.throws(()=>load(p));
});
test('large board projection and search',()=>{
 const x={work:Array.from({length:1000},(_,i)=>({id:'x'+i,title:'Study '+i,status:'To do'}))};
 const start=performance.now(),d=load(x),q=L.query('name:"Study 9"');
 assert.equal(d.cards.filter(a=>q.test(d,a)).length,111);const size=M.checkSize(d.project());
 console.log('1000 synthetic tasks',size,'ms',performance.now()-start);
});
test('rule recipes, off switch, replay, caps and no recursive events',()=>{
 const u=load(),id='legacy-2',b=u.parent(id);
 const r={id:'waiting',board:b.id,type:'Event',enabled:false,event:'move',list:'Waiting',name:'Follow up',actions:[{kind:'Label',value:'Follow up'}]};
 b.rules.push(r);L.trigger(u,id,'move');assert.ok(!u.meta(id).labels);
 r.enabled=true;L.trigger(u,id,'move');assert.equal(u.meta(id).labels.length,1);
 u.meta(id).checks=[{items:[{done:true}]}];b.rules.push({...r,event:'checklist',allChecked:true,actions:[{kind:'Complete',value:''}]});
 L.trigger(u,id,'checklist');assert.equal(u.get(id).status,'Done');
 const action={...r,actions:[{kind:'Copy',value:''}]};
 assert.equal(L.execute(u,action,[id],'occurrence'),1);assert.equal(L.execute(u,action,[id],'occurrence'),0);
 assert.equal(u.cards.length,6);assert.notEqual(u.cards.at(-1).id,id);
 assert.throws(()=>L.execute(u,r,Array(201).fill(id)));
 b.off=true;assert.throws(()=>L.execute(u,r,[id]));
});
test('scoped export excludes Inbox, another board, private mirror source and archived children',()=>{
 const u=load();second(u);const x=u.add('PRIVATE','inbox'),y=u.add('PRIVATE','dest');u.t.mirrors.push({source:y,id:'one',list:'lane-0'});
 u.meta('legacy-0').archived=true;const out=L.exportScope(u,'tasks',false,false);
 assert.ok(!JSON.stringify(out).includes('PRIVATE'));assert.equal(out.cards.length,4);
 assert.equal(L.exportScope(u,'tasks',true,true).cards.length,6);
});
test('no new network clients, background sync, cloud SDK, assistant or calendar calls',()=>{
 const files=['todo.js','todo-files.js','todo-model.js','todo-logic.js','todo.css'];
 for(const f of files)assert.doesNotMatch(read(f),/(\bfetch|XMLHttpRequest|new WebSocket|onSnapshot|setDoc|sendBeacon|googleRefresh|googleRequest|aiCommit|sdAllowed|eval|new Function|setTimeout)\s*\(/);
 assert.equal(run('sdAllowed()'),false);
 assert.match(run('manualSyncCard()'),/Automatic refresh is off/);
});
test('inactive hierarchy, nested archive and template projection survive two restores',()=>{
 let d=load();const id=d.add('Template','lane-0'),div=d.add('---','lane-0'),url=d.add('https://example.org','lane-0');
 d.meta(id).kind='template';d.meta('legacy-0').archived=true;d.list('lane-0').archived=true;
 d.parent(id).closed=true;d=load(d.project());assert.equal(d.project().work.length,0);
 d.parent(id).closed=false;d=load(d.project());d.list('lane-0').archived=false;
 for(const k of [id,div,url,'legacy-0'])assert.equal(d.active(k),false);
 d.meta('legacy-0').archived=false;assert.equal(d.project().work.length,5);
});
test('board sort button places unfinished work by due date and leaves Done untouched',()=>{
 const u=load({work:[]}),id=u.add('z','lane-0',0,{date:'2026-12-31'});
 u.add('a','lane-0',1,{date:'2026-12-20'});u.add('done','lane-3');
 L.execute(u,{name:'Sort',type:'Board button',enabled:true,board:'tasks',actions:[{kind:'Sort',value:''}]},[id]);
 assert.equal(u.rows('lane-0')[0].title,'a');assert.equal(u.rows('lane-3')[0].title,'done');
});
test('unsupported references, active/inactive collision and malicious links reject restore',()=>{
 for(const corrupt of [p=>p.todo.meta['legacy-0'].links=[{url:'javascript:alert(1)'}],
 p=>p.todo.meta['legacy-0'].archived=true,p=>p.todo.blocks.push({id:'a',day,from:60,to:120,ids:['ghost']}),
 p=>p.todo.meta['legacy-0'].labels=['ghost'],p=>p.todo.meta['legacy-0'].comments=[{id:'"><img>',text:'',time:day}]]){
 const p=load().project();corrupt(p);assert.throws(()=>M.validate(p,'user'))}
});
test('recurring completion has one open placement and a single saved occurrence',()=>{
 const u=load({work:[]});const id=u.add('Review','lane-1',0,{date:'2026-11-30'});
 Object.assign(u.meta(id),{repeat:'Monthly',anchor:'2026-10-31'});u.move(id,'lane-3');
 assert.equal(u.get(id).date,'2026-12-31');assert.equal(u.meta(id).list,'lane-1');
 const restored=load(u.project());assert.equal(restored.meta(id).history.length,1);
 assert.throws(()=>restored.move(id,'lane-3'));
});
