// How many requests the calendar makes, and that every colour is the same as before. Offline, made-up data.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const root=path.join(__dirname,'..'),types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'};
const colours={event:{'5':{background:'#fbd75b'},'11':{background:'#dc2127'}},calendar:{'3':{background:'#f83a22'}}};
// plain: the newer format leaves the standard colour out, so MyLife must keep reading both.
async function run(b,plain){
 const x=await b.newContext({viewport:{width:1200,height:900},timezoneId:'America/Toronto'}),errors=[];
 let log=[],ids=['me','b','c','d','e'],labels={L1:'#112233'},stamp={},denied='',disconnected=false,events={
  me:[{id:'1',colorId:'11'},{id:'2',eventLabelId:'L1'},{id:'3'}],b:[{id:'4',colorId:'5',day:'2027-01-18'}],c:[{id:'5',colorId:'5',private:true}],d:[{id:'6',allDay:true}],e:[]};
 const make=e=>{const d=e.day||'2027-01-12';return {id:e.id,status:'confirmed',summary:'Event '+e.id+(e.name||''),...(e.eventLabelId?{eventLabelId:e.eventLabelId}:{}),...(e.colorId?{colorId:e.colorId}:{}),...(e.private?{extendedProperties:{private:{mylifeDepart:'1'}}}:{}),start:e.allDay?{date:d}:{dateTime:d+'T18:00:00-05:00'},end:e.allDay?{date:'2027-01-13'}:{dateTime:d+'T19:00:00-05:00'}}};
 async function open(){
  const p=await x.newPage();p.setDefaultTimeout(5000);p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname),h={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
   if(u.host==='dashboard.test'&&fs.existsSync(f))return r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]||'text/plain'});
   if(u.host!=='www.googleapis.com')return r.abort();if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:h});
   const q=u.searchParams,cal=u.pathname.match(/calendars\/([^/]+)/)?.[1],send=(json,status=200)=>r.fulfill({json,status,headers:h});
   if(u.pathname.endsWith('/colors')){log.push('palette');return send(colours);}
   if(u.pathname.endsWith('/calendarList')){log.push('list');return send({items:ids.map((id,i)=>({id,summary:id,primary:!i,selected:true,accessRole:'owner',...(i%2?{colorId:'3'}:{backgroundColor:'#445566'})}))});}
   if(q.has('updatedMin')){log.push('check');return send({items:stamp[cal]>=q.get('updatedMin')?[{id:'n',updated:stamp[cal]}]:[]});}
   if(u.pathname.endsWith('/events')){const newer=q.has('eventLabelVersion');log.push((newer?'new ':'old ')+cal);
    return send({items:(events[cal]||[]).map(make).filter(e=>Date.parse(e.start.dateTime||e.start.date+'T00:00:00-05:00')<Date.parse(q.get('timeMax'))&&Date.parse(e.end.dateTime||e.end.date+'T00:00:00-05:00')>Date.parse(q.get('timeMin'))).map(e=>{if(newer){if(plain)delete e.colorId;}else delete e.eventLabelId;return e;})});}
   log.push('colours '+cal);return cal===denied?send({},403):send({labelProperties:{eventLabels:Object.entries(labels).map(([id,backgroundColor])=>({id,backgroundColor}))}});});
  clock=new Date(Date.parse(clock)+600000).toISOString();await p.clock.install({time:new Date(clock)});await p.goto('https://dashboard.test/');
  await p.evaluate(off=>{googleOwner='fixture';cloudReady=true;accessOwner=true;cloudSave=async()=>{};state.aiConsent=true;window.calls=[];
   calendarBackend=async a=>{calls.push(a);if(off)throw Object.assign(Error('Google Calendar not connected.'),{status:401});return {connected:true,smartDepart:'unknown',accessToken:'t',expiresIn:3600};};
   document.body.classList.add('authenticated');$('authGate').hidden=true;render();},disconnected);
  await p.evaluate(()=>calendarAutoSync(true));await p.waitForTimeout(250);return p;
 }
 let clock='2027-01-12T11:00:00-05:00';const take=()=>{const l=log;log=[];return l;},n=(l,s)=>l.filter(y=>y.startsWith(s)).length;
 const look=p=>p.evaluate(()=>{const f=a=>Object.fromEntries(a.map(e=>[e.id,calendarEventColor(e)]));return {home:f(homeAgendaRows),cal:f(googleEvents)}});
 const right={'1':'#dc2127','2':'#112233','3':'#445566','4':'#fbd75b','5':'#f6bf26','6':'#f83a22'},week=Object.fromEntries(Object.entries(right).filter(([k])=>k!=='4'));
 // First time in this browser: learn the colours.
 let p=await open(),l=take();assert.deepEqual([n(l,'list'),n(l,'palette'),n(l,'colours'),n(l,'new'),n(l,'old')],[1,1,5,5,5]);assert.deepEqual(await look(p),{home:right,cal:await p.evaluate(()=>calView)==='Week'?week:right});assert.deepEqual(await p.evaluate(()=>calls),['refresh']);
 const kept=await p.evaluate(()=>localStorage.getItem(calendarColourPrefix+'fixture'));assert(kept&&!/Event|2027|summary/.test(kept),'colour codes only');await p.close();
 // Opening again: no colour requests at all when one format is enough.
 p=await open();l=take();assert.deepEqual([n(l,'list'),n(l,'palette'),n(l,'colours'),n(l,'new'),n(l,'old')],[1,0,0,5,plain?5:0]);assert.equal(l.length,plain?11:6);assert.deepEqual((await look(p)).home,right);
 // A new calendar is asked about once.
 await p.close();ids.push('f');events.f=[{id:'7',eventLabelId:'L1'}];p=await open();l=take();assert.equal(n(l,'colours'),1);assert.equal(n(l,'palette'),0);assert.equal((await look(p)).home['7'],'#112233');await p.close();
 p=await open();assert.equal(n(take(),'colours'),0);
 // One change reloads one calendar, and the rest stay.
 const tick=async ms=>{await p.clock.runFor(ms);await p.waitForTimeout(300);};await tick(61000);take();stamp.b=await p.evaluate(()=>new Date().toISOString());events.b[0].name=' moved';await tick(61000);l=take();
 assert.deepEqual(l.filter(y=>y!=='check'),plain?l.filter(y=>/ b$/.test(y)):['new b']);assert(l.length>6);assert.match(await p.locator('#content').innerText(),/Event 4 moved/);assert.equal(Object.keys((await look(p)).home).length,7);
 // A colour made since then is found with one question, and an unknown one is not asked about again and again.
 labels.L2='#abcdef';events.c.push({id:'8',eventLabelId:'L2'},{id:'9',eventLabelId:'gone'});stamp.c=await p.evaluate(()=>new Date().toISOString());await tick(61000);assert.equal(n(take(),'colours'),1);assert.equal((await look(p)).home['8'],'#abcdef');
 stamp.c=await p.evaluate(()=>new Date().toISOString());await tick(61000);assert.equal(n(take(),'colours'),0);
 // Next week only loads what is on screen, and Home keeps its days. Refresh asks for the colours again.
 await p.evaluate(()=>go('Calendar'));await p.waitForTimeout(100);take();await p.locator('[data-cal="1"]').click();await p.waitForTimeout(250);l=take();assert.deepEqual([n(l,'list'),n(l,'colours'),n(l,'palette'),n(l,'new')],[0,0,0,6]);assert.equal((await look(p)).cal['4'],'#fbd75b');assert.equal((await look(p)).home['1'],'#dc2127');
 labels.L1='#998877';await p.evaluate(()=>googleAction('refresh'));await p.waitForTimeout(250);l=take();assert.equal(n(l,'colours'),6);assert.equal((await look(p)).home['2'],'#998877');
 // Away from today, both Home and the week on screen are still loaded on a full sync.
 await p.evaluate(()=>{calAnchor='2027-03-10';render();return googleRefresh(true)});await p.evaluate(()=>refreshHomeAgenda(true));assert.equal((await look(p)).home['1'],'#dc2127');take();
 // A calendar that hides its colours is not asked again that day.
 await p.close();denied='f';clock='2027-01-13T14:00:00-05:00';p=await open();l=take();assert.equal(n(l,'colours'),6,'once a day');assert.equal(n(l,'old'),6);await p.close();p=await open();assert.equal(n(take(),'colours'),0);
 // Disconnecting clears the saved colours. Not connected on the server still shows the reconnect path.
 await p.evaluate(()=>googleDisconnect(true));assert.equal(await p.evaluate(()=>localStorage.getItem(calendarColourPrefix+'fixture')),null);await p.close();
 disconnected=true;await x.clearCookies();p=await open();assert.equal(await p.evaluate(()=>googleToken),'');assert(!take().length);
 assert.deepEqual(errors,[]);await x.close();console.log('PASS calendar requests, newer format '+(plain?'without':'with')+' standard colours');
}
(async()=>{const b=await chromium.launch(),rs=await Promise.allSettled([run(b,false),run(b,true)]);await b.close();const bad=rs.filter(r=>r.status==='rejected');bad.forEach(r=>console.error(String(r.reason.stack).slice(0,1200)));process.exit(bad.length?1:0)})();
