// Smart Depart Departure tab. Offline, made-up data. Run: node tests/depart-trips-flow.cjs [screenshot folder]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),out=process.argv[2];if(out)fs.mkdirSync(out,{recursive:true});
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'};
async function run(browser,name,width,height,theme){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:2,timezoneId:'America/Toronto'});page.setDefaultTimeout(5000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
  if(u.host==='dashboard.test'&&fs.existsSync(f))return r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]||'text/plain'});return r.abort();});
 await page.clock.install({time:new Date('2027-01-12T11:00:00-05:00')});
 await page.goto('https://dashboard.test/');
 await page.evaluate(theme=>{
  googleOwner='fixture';cloudReady=true;accessOwner=true;state.departHidden=false;cloudSave=async()=>{};state.theme=theme;state.aiConsent=true;window.calls=[];
  const at=(h,d='12')=>Date.parse('2027-01-'+d+'T'+h+':00-05:00');window.at=at;
  window.reply={state:'on',alerts:true,trips:[
   {state:'planned',title:'Dentist <b>',start:at('13:00'),destination:'100 Example Ave, Toronto',origin:'12 Sample St',bufferMinutes:15,departureTime:at('12:18'),durationSeconds:1620,staticDurationSeconds:1200,routeName:'ON-400 N <i>',distanceMeters:18200,mode:'prediction',trafficAt:at('10:48'),nextCheckAt:at('12:08')},
   {state:'failed',title:'Study group',start:at('16:00'),destination:'Room B201',origin:'12 Sample St',bufferMinutes:15,attempts:1,retryAt:null},
   {state:'later',title:'Lunch',start:at('12:00','13'),destination:'5 Sample Rd',origin:'12 Sample St',bufferMinutes:15}]};
  calendarBackend=async action=>{calls.push(action);if(window.fail)throw Error(window.fail);return action==='getSmartDepartTrips'?structuredClone(reply):{};};
  document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');render();
 },theme);
 const get=(f,a)=>page.evaluate(f,a),box=page.locator('[data-depart-trips]'),text=()=>box.innerText(),n=()=>get(()=>calls.length);
 const shot=async x=>{if(out)await page.screenshot({path:path.join(out,name+'-'+x+'.png'),fullPage:true});};
 assert.equal(await n(),0);await get(()=>go('Smart Depart'));await box.getByText('Leave at 12:18').waitFor();
 let t=await text();for(const x of [/Dentist <b>/,/Today · 1:00/,/12:18/,/1h 1[78]m/,/27 min drive/,/18\.2 km/,/Total drive\s+27 min\s*7 min of traffic/,/Via ON-400 N <i>/,/12:45/,/Arrive 15 min early/,/last checked 10:48/,/Next check 12:08/,/Leave from 12 Sample St/,/No route found/,/Tomorrow · 12:00/,/Planned the day before/])assert.match(t,x);
 assert.equal(await box.locator('h3 b').count(),0,'titles are escaped');await page.waitForTimeout(400);await shot('trip');
 assert.doesNotMatch(t,/m\.\./);assert.equal(await get(()=>{const r=document.createRange();r.selectNodeContents(document.querySelector('.depart-ring b'));return new Set([...r.getClientRects()].map(x=>Math.round(x.top))).size}),1,'countdown stays on one line');
 assert(await get(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scrolling');
 // The map: a setup note first, then one frame that ticking and redrawing never reload.
 const map=page.locator('[data-depart-map]');assert.match(await map.innerText(),/map key once/);
 await get(()=>{state.smartDeparture={...state.smartDeparture,mapKey:'k'.repeat(39)};render()});
 const src=new URL(await map.locator('iframe').getAttribute('src'));assert.equal(src.host+src.pathname,'www.google.com/maps/embed/v1/directions');
 assert.deepEqual(['origin','destination','mode','waypoints'].map(k=>src.searchParams.get(k)),['12 Sample St','100 Example Ave, Toronto','driving',null]);
 await get(()=>{window.frame=document.querySelector('[data-depart-map] iframe');paintDepartTrips()});await page.clock.runFor(3000);
 assert(await get(()=>frame===document.querySelector('[data-depart-map] iframe')),'map is not reloaded');await shot('map');
 // One read while nothing is due, however often it is redrawn.
 await page.clock.runFor(120000);await get(()=>{render();render()});assert.equal(await n(),1);assert.match(await text(),/1h 1[56]m/);
 await page.clock.fastForward(33*60000);await page.clock.runFor(2000);assert.equal(await n(),2,'every 15 minutes at most, once after a long pause');assert.match(await text(),/4[1-3]\s+min to go/);assert.equal(await box.locator('.depart-ring.soon,.depart-ring.now').count(),0);await shot('42-min');
 await page.clock.fastForward(29*60000);await page.clock.runFor(2000);assert.equal(await box.locator('.depart-ring.soon').count(),1);await shot('soon');
 await page.clock.fastForward(6*60000);await page.clock.runFor(2000);const due=await n();assert(due<=5,'reads '+due);
 await page.clock.fastForward(12*60000);await page.clock.runFor(2000);assert.match(await text(),/Leave now/);assert.match(await text(),/Arrive if you leave now/);assert(await n()<=6);assert.equal(await box.locator('.depart-ring.now').count(),1);await shot('now');
 await page.clock.fastForward(40*60000);await page.clock.runFor(2000);assert.match(await text(),/Study group/);assert.match(await text(),/full street address/);assert.doesNotMatch(await text(),/Dentist/);await shot('no-route');
 // A failed refresh keeps the last trips and does not repeat.
 await get(()=>{window.fail='offline'});await box.locator('[data-depart-refresh]').click();await box.getByText('Could not update your trips. offline').waitFor();
 assert.match(await text(),/Study group/);const after=await n();await page.clock.runFor(60000);assert.equal(await n(),after);
 await get(()=>{window.fail='';reply={state:'on',alerts:false,trips:[reply.trips[2]]}});await box.locator('[data-depart-refresh]').click();
 await box.getByText('about a day before the trip').waitFor();assert.match(await text(),/Leave alerts are off/);await shot('tomorrow');
 for(const [r,x] of [[{state:'on',alerts:true,trips:[]},'No trips today or tomorrow'],[{state:'setup',trips:[]},'Finish setting up'],[{state:'off',trips:[]},'Smart Depart is off']]){
  await get(r=>{reply=r},r);await box.locator('[data-depart-refresh]').click();await box.getByText(x).waitFor();}
 // Settings holds everything the page had before, in the same order.
 await box.locator('[data-depart-tab=Settings]').click();
 const cards=await get(()=>$('content').innerText);let last=-1;for(const x of ['Check status','Trip settings and alerts','Manual calendar sync','Manual directions','Backend usage']){const i=cards.indexOf(x);assert(i>last,x);last=i;}
 assert.equal(await box.count(),0);await page.waitForTimeout(300);await shot('settings');
 assert(await get(()=>calls.every(c=>c==='getSmartDepartTrips')),'only trip reads');
 // Switching it on or saving settings makes the next look at the tab read again. Otherwise it does not.
 const again=async()=>{await page.locator('.depart-tabs [data-depart-tab=Departure]').click();await page.waitForTimeout(50);const x=await n();await page.locator('.depart-tabs [data-depart-tab=Settings]').click();return x;};
 const k=await n();assert.equal(await again(),k);
 await get(()=>{const real=calendarBackend;calendarBackend=async a=>a==='getSmartDepartTrips'?real(a):({requested:false,enabled:false,version:'v',connected:true,pending:[]});return sdSwitch(false)});
 assert.equal(await again(),k+1);
 assert.equal(await get(()=>{const d=sdSettings(),old=d.favourites;state.smartDeparture={...d,favourites:[{id:'h',name:'Home',address:'12 Sample St'}]};const x=departPlace('12 sample st');state.smartDeparture={...d,favourites:old};return x}),'home');
 // Change opens the arrival setting, ready to type in, and reads settings once.
 await get(()=>{reply={state:'on',alerts:true,trips:[{state:'later',title:'Lunch',start:Date.now()+80000000,destination:'5 Sample Rd',origin:'12 Sample St',bufferMinutes:5}]};window.reads=0;const real=calendarBackend;calendarBackend=async a=>a==='getSmartDepartSettings'?(reads++,{enabled:true,origin:'12 Sample St',bufferMinutes:5,notificationsEnabled:true,calendarIds:['primary']}):real(a);departTrips.at=0});
 await page.locator('.depart-tabs [data-depart-tab=Departure]').click();await box.locator('[data-depart-refresh]').click();await box.getByText('Arrive 5 min early').waitFor();await box.locator('[data-depart-buffer]').click();
 await page.waitForFunction(()=>document.activeElement?.name==='buffer');assert.equal(await get(()=>document.activeElement.value),'5');assert.equal(await get(()=>reads),1);await shot('change');
 // Someone who is not the owner sees no trips and makes no request.
 const c=await n();await get(()=>{go('Home');accessOwner=false;go('Smart Depart')});assert.equal(await box.count(),0);assert.equal(await n(),c);
 assert.deepEqual(errors,[]);await page.close();console.log('PASS',name);
}
(async()=>{const b=await chromium.launch();try{await Promise.all([run(b,'phone',390,844,'light'),run(b,'small',320,640,'dark'),run(b,'desktop',1280,900,'dark')]);}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
