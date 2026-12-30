// The Mastercard due date in the browser, with made-up data and a stand-in for Google Calendar. Run: node tests/card-due-flow.cjs [folder]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),out=process.argv[2],types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'};
async function run(browser,name,width,height,dark){
 const page=await browser.newPage({viewport:{width,height},timezoneId:'America/Toronto',deviceScaleFactor:out?2:1});page.setDefaultTimeout(5000);
 const errors=[],events=new Map(),calls=[];let google='ok';page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const q=r.request(),u=new URL(q.url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname),cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
  if(u.host==='www.googleapis.com'&&u.pathname.includes('/events')){
   const m=q.method(),id=decodeURIComponent(u.pathname.split('/events/')[1]||'');if(m==='OPTIONS')return r.fulfill({status:204,headers:cors});if(m==='GET')return r.fulfill({json:{items:[]},headers:cors});
   calls.push(m);if(google==='down')return r.fulfill({status:500,json:{},headers:cors});
   if(m==='POST'){const b=q.postDataJSON();assert.match(b.id,/^[a-v0-9]{5,60}$/);if(events.has(b.id))return r.fulfill({status:409,json:{},headers:cors});events.set(b.id,b);if(google==='lost'){google='ok';return r.abort();}return r.fulfill({json:b,headers:cors});}
   if(!events.has(id))return r.fulfill({status:404,json:{},headers:cors});
   if(m==='DELETE'){events.delete(id);return r.fulfill({status:204,headers:cors});}
   events.set(id,{...events.get(id),...q.postDataJSON()});return r.fulfill({json:{},headers:cors});}
  return u.host==='dashboard.test'&&fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]||'text/plain'}):r.abort();});
 await page.clock.install({time:new Date('2026-06-15T16:00:00Z')});await page.goto('https://dashboard.test/');
 const get=(f,a)=>page.evaluate(f,a);
 await get(dark=>{googleOwner='fixture';cloudReady=true;accessOwner=true;cloudSave=async d=>{if(window.failSave)throw Error('offline');window.saved=d;};
  Object.assign(state,{aiConsent:true,theme:dark?'dark':'light',accountOpening:{cutoff:'2026-06-01',balances:{Chequing:70000,'Budget account':20000,Mastercard:35000}},transactions:[]});
  document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');render();go('Finances');},dark);
 const D=page.locator('#cardDueDialog'),button=page.locator('[data-card-due]'),toast=()=>page.locator('#toast').innerText(),shut=()=>D.waitFor({state:'hidden'}),save=()=>D.locator('[type=submit]').click();
 const shot=async n=>{if(out){await page.clock.runFor(600);await page.screenshot({path:path.join(out,name+'-'+n+'.png')});}},fits=async n=>assert(await get(()=>document.documentElement.scrollWidth<=innerWidth),n+' fits');
 const set=async v=>{await button.click();await D.locator('[name=date]').fill(v);},error=async re=>{const e=D.locator('[role=alert]:not([hidden])');await e.waitFor();assert.match(await e.innerText(),re);};
 // Without Google Calendar: only MyLife's own reminder.
 assert.equal(await button.innerText(),'Add due date');await shot('empty');await set('2026-06-10');await save();await error(/today or a later/);await D.locator('[name=date]').fill('2027-06-10');await save();await error(/2 months/);
 assert(await D.locator('[name=phone]').isDisabled());await D.locator('[name=date]').fill('2026-06-30');assert.match(await D.innerText(),/from .*Jun.* 23/);
 await get(()=>{failSave=true});await save();await error(/Not saved/);assert.equal(await get(()=>state.cardDue),undefined);await get(()=>{failSave=false});await save();await shut();
 assert.match(await button.innerText(),/Jun.* 30 · in 15 days/);assert.equal(await page.locator('.card-due-notice').count(),0);assert.deepEqual(await get(()=>saved.cardDue),{date:'2026-06-30'});assert.deepEqual(calls,[]);
 // With it: one private event, even when Google's reply gets lost and Save is pressed again.
 await get(()=>{googleToken='t';googleExpiry=Date.now()+9e9;googlePersistent=false;googleCalendars=[{id:'ro',summary:'Holidays',accessRole:'reader'},{id:'me',summary:'Personal',accessRole:'owner',primary:true}];render()});
 google='lost';await set('2026-06-20');await D.locator('[name=phone]').check();assert.match(await D.innerText(),/Personal/);await fits('form');await shot('form');await save();await error(/didn’t confirm/);assert.deepEqual(await get(()=>state.cardDue),{date:'2026-06-30'});
 await save();await shut();assert.match(await toast(),/phone alert 1 week before/);assert.equal(events.size,1);const id=[...events.keys()][0];assert.deepEqual(await get(()=>state.cardDue),{date:'2026-06-20',event:{calendarId:'me',id}});
 await page.locator('.card-due-notice').waitFor();await fits('tracking');await shot('tracking');
 // Changing the date moves the same event. A failed cloud save puts it back.
 await get(()=>{failSave=true});await set('2026-06-25');await save();await error(/Not saved/);assert.equal(events.get(id).start.date,'2026-06-20');await get(()=>{failSave=false});await save();await shut();
 assert.equal(events.size,1);assert.equal(events.get(id).start.date,'2026-06-25');
 // Deleted in Google: a new one is made. Google down: nothing changes.
 events.clear();await set('2026-06-21');await save();await shut();assert.equal(events.size,1);google='down';await set('2026-06-28');await save();await error(/nothing was saved/);google='ok';assert.equal((await get(()=>state.cardDue)).date,'2026-06-21');await D.locator('[data-due-close]').click();
 // Home shows it too, and its button opens Finances.
 await get(()=>go('Home'));await page.locator('.card-due-notice').waitFor();await fits('home');await shot('home');await page.locator('.card-due-notice [data-go]').click();await button.waitFor();
 // Disconnected: the date can't move without its phone alert, which would then be wrong.
 await get(()=>{googleToken='';render()});await set('2026-06-27');await save();await error(/Reconnect/);await D.locator('[data-due-close]').click();
 await get(()=>{googleToken='t';render()});await button.click();await D.locator('[name=phone]').uncheck();await save();await shut();assert.equal(events.size,0);assert.deepEqual(await get(()=>state.cardDue),{date:'2026-06-21'});
 await set('2026-06-21');await D.locator('[name=phone]').check();await save();await shut();assert.equal(events.size,1);await button.click();await D.locator('[data-due-remove]').click();await shut();
 assert.equal(events.size,0);assert.equal(await get(()=>'cardDue' in state),false);assert.equal(await button.innerText(),'Add due date');
 assert.deepEqual(errors,[]);console.log('PASS '+name);await page.close();
}
(async()=>{const browser=await chromium.launch();try{await Promise.all([run(browser,'phone',390,844),run(browser,'small',360,640,true),run(browser,'desktop',1440,900)]);}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
