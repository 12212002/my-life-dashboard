// Calendar sync on open and on return. Offline, made-up data. Run: node tests/calendar-sync-flow.cjs
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'};
(async()=>{const b=await chromium.launch();try{
 const page=await b.newPage({viewport:{width:390,height:844},timezoneId:'America/Toronto'});page.setDefaultTimeout(5000);
 const errors=[],google=[];page.on('pageerror',e=>errors.push(e.message));let title='Old title',broken=false;
 await page.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
  if(u.host==='dashboard.test'&&fs.existsSync(f))return r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]||'text/plain'});
  if(u.host==='www.googleapis.com'){google.push(u.pathname);const h={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
   if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:h});
   const body=u.pathname.endsWith('/calendarList')?{items:[{id:'me',summary:'Mine',primary:true,selected:true,accessRole:'owner'}]}:u.pathname.endsWith('/events')?{items:[{id:'e',status:'confirmed',summary:title,start:{dateTime:'2027-01-12T18:00:00-05:00'},end:{dateTime:'2027-01-12T19:00:00-05:00'}}]}:{};
   if(broken)return r.fulfill({status:500,json:{},headers:h});return r.fulfill({json:body,headers:h});}
  return r.abort();});
 await page.clock.install({time:new Date('2027-01-12T11:00:00-05:00')});await page.goto('https://dashboard.test/');
 await page.evaluate(()=>{googleOwner='fixture';cloudReady=true;accessOwner=true;cloudSave=async()=>{};state.aiConsent=true;window.calls=[];window.connected=true;
  calendarBackend=async a=>{calls.push(a);return a==='status'?{connected}:{connected:true,smartDepart:'unknown',accessToken:'t',expiresIn:3600};};
  window.hiddenNow=false;Object.defineProperty(document,'hidden',{get:()=>hiddenNow,configurable:true});
  document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');render();});
 const get=(f,a)=>page.evaluate(f,a),back=()=>get(async()=>{document.dispatchEvent(new Event('visibilitychange'));await new Promise(r=>r())}),home=()=>page.locator('#content').innerText(),settle=()=>page.waitForTimeout(400);
 await get(()=>calendarAutoSync(true));await settle();assert.deepEqual(await get(()=>calls),['status','refresh']);assert.match(await home(),/Old title/);
 // The sync box is gone on every page while synced, and comes back only when a sync fails.
 const box=async()=>await page.locator('[data-sync-once]').count()?page.locator('[data-sync-card]').innerText():'';
 for(const n of ['Home','Calendar','Smart Depart','Home']){await get(n=>go(n),n);await settle();assert.equal(await box(),'',n);}
 // Opening Smart Depart only reads its trip list; it adds no calendar sync.
 assert.deepEqual(await get(()=>calls.slice(2).filter(x=>['status','refresh'].includes(x))),[]);await get(()=>{calls.length=2});
 // Coming back soon does nothing. After five minutes it syncs once.
 title='New title';let n=google.length;await back();await settle();assert.equal(google.length,n);
 await page.clock.fastForward(301000);await settle();assert.equal(google.length,n,'no timer');await get(()=>{hiddenNow=true});await back();await settle();assert.equal(google.length,n,'not while hidden');
 await get(()=>{hiddenNow=false});await back();await back();await settle();assert.match(await home(),/New title/);n=google.length;assert.equal(await get(()=>calls.length),2);await back();await settle();assert.equal(google.length,n);
 broken=true;await page.clock.fastForward(301000);await back();await settle();assert.match(await box(),/Calendar not synced/);
 for(const n of ['Calendar','Home']){await get(n=>go(n),n);assert.match(await box(),/Try again/,n);}
 broken=false;await page.locator('[data-sync-once]').click();await settle();await settle();assert.equal(await box(),'','hidden after a good sync');assert.match(await page.locator('#toast').innerText(),/synced/);assert.match(await home(),/New title/);n=google.length;
 // Typing in a form is never interrupted.
 await page.clock.fastForward(301000);await get(()=>{const f=document.createElement('div');f.id='typing';f.innerHTML='<input>';$('content').append(f);f.firstChild.focus();});await back();await settle();assert.equal(google.length,n);await get(()=>$('typing').remove());
 // Disconnected on purpose stays disconnected.
 await get(()=>{googleDisconnect(false);rememberCalendar(false);calls.length=0;render()});assert.match(await box(),/Manual calendar sync/);await page.clock.fastForward(301000);await get(()=>calendarAutoSync(true));await back();await settle();assert.deepEqual(await get(()=>calls),[]);
 // A server problem is quiet and not repeated.
 await get(()=>{rememberCalendar(true);calendarBackend=async a=>{calls.push(a);throw Error('down')}});await page.clock.fastForward(301000);await back();await back();await settle();assert.equal(await get(()=>calls.length),1);
 assert(!google.some(x=>/route|maps/i.test(x)));assert.deepEqual(errors,[]);console.log('PASS calendar sync');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
