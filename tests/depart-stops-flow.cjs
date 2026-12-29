// Stops on a Smart Depart trip. Offline, made-up data. Run: node tests/depart-stops-flow.cjs [screenshot folder]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),out=process.argv[2];if(out)fs.mkdirSync(out,{recursive:true});
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'};
async function run(browser,name,width,height,theme){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:2,timezoneId:'America/Toronto'});page.setDefaultTimeout(5000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
  if(u.host==='dashboard.test'&&fs.existsSync(f))return r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]||'text/plain'});return r.abort();});
 await page.clock.install({time:new Date('2027-01-12T17:20:00-05:00')});await page.goto('https://dashboard.test/');
 await page.evaluate(theme=>{
  googleOwner='fixture';cloudReady=true;accessOwner=true;state.departHidden=false;cloudSave=async()=>{};state.theme=theme;state.aiConsent=true;window.calls=[];window.saves=[];
  const at=(h,d='12')=>Date.parse('2027-01-'+d+'T'+h+':00-05:00');window.at=at;
  const base={state:'planned',title:'Dinner',start:at('20:00'),destination:'48 Harbour St, Toronto',origin:'12 Sample St, Toronto',bufferMinutes:5,stops:[],calendarId:'primary',eventId:'d',mode:'live',trafficAt:at('17:10'),nextCheckAt:at('18:50')};
  window.plain={...base,departureTime:at('19:30'),durationSeconds:1500,distanceMeters:21000};
  window.stopped=(by=null)=>({...base,departureTime:at(by?'18:05':'18:55'),durationSeconds:3000,distanceMeters:40000,lastDriveSeconds:1500,stops:[{address:'5 Pickup Rd, Toronto',stayMinutes:10,arriveBy:by,arriveAt:at(by?'18:30':'19:20'),leaveAt:at('19:30'),driveSeconds:1500}]});
  window.later={state:'later',title:'Lunch',start:at('12:00','13'),destination:'9 Lake Rd',origin:'12 Sample St',bufferMinutes:5,stops:[],calendarId:'primary',eventId:'l'};
  window.reply={state:'on',alerts:true,trips:[plain,later]};
  calendarBackend=async(action,extra)=>{calls.push(action);if(action==='saveSmartDepartStops'){if(window.fail)throw Error(fail);saves.push(extra);return {saved:true,scheduled:1};}return structuredClone(reply);};
  document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');render();go('Smart Depart');
 },theme);
 const get=(f,a)=>page.evaluate(f,a),box=page.locator('[data-depart-trips]'),text=()=>box.innerText(),plan=box.locator('.depart-plan');
 const shot=async x=>{assert(await get(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scrolling: '+x);if(out)await page.screenshot({path:path.join(out,name+'-'+x+'.png'),fullPage:true});};
 const form=box.locator('[data-depart-stop-form]'),fill=(n,v)=>form.locator('[name='+n+']').fill(v),reads=()=>get(()=>calls.filter(x=>x==='getSmartDepartTrips').length);
 await plan.getByRole('button',{name:/^Add a stop/}).click();assert.equal(await get(()=>document.activeElement.name),'address');
 assert.equal(await form.locator('[name=stay]').inputValue(),'10');await page.waitForTimeout(200);await shot('form');
 await form.getByRole('button',{name:'Save stop'}).click();assert.match(await text(),/Enter the address of your stop/);
 await fill('address','5 Pickup Rd, Toronto');await fill('stay','-2');await form.getByRole('button',{name:'Save stop'}).click();assert.match(await text(),/whole minutes from 0 to 240/);
 // A redraw and the running countdown keep what was typed.
 await fill('stay','10');await page.clock.runFor(3000);await get(()=>paintDepartTrips());assert.equal(await form.locator('[name=address]').inputValue(),'5 Pickup Rd, Toronto');
 await get(()=>{window.fail='offline'});await form.getByRole('button',{name:'Save stop'}).click();await box.getByText('Not saved. offline').waitFor();assert.equal(await form.locator('[name=address]').inputValue(),'5 Pickup Rd, Toronto');
 await get(()=>{window.fail='';reply={...reply,trips:[stopped(),later]}});const n=await reads();await form.getByRole('button',{name:'Save stop'}).click();await box.getByText('working out your leave time').waitFor();
 assert.deepEqual(await get(()=>saves[0]),{calendarId:'primary',eventId:'d',start:await get(()=>at('20:00')),stops:[{address:'5 Pickup Rd, Toronto',stayMinutes:10,arriveBy:null}]});
 assert.match(await text(),/Stop at 5 Pickup Rd/);assert.equal(await reads(),n);await shot('waiting');
 // One automatic read once the plan should be ready.
 await page.clock.runFor(80000);await box.getByText('Leave at 6:55').waitFor();assert.equal(await reads(),n+1);await page.clock.runFor(120000);assert.equal(await reads(),n+1);
 let t=(await plan.innerText()).replace(/\s+/g,' ');assert.match(t,/6:55 Leave from 12 Sample St.*25 min drive.*7:20 Stop at 5 Pickup Rd.*10 min there.*7:30 Leave stop.*25 min drive.*7:55 Arrive 5 min early.*8:00 Event starts/);
 assert.equal(new URL(await box.locator('[data-depart-directions]').getAttribute('href')).searchParams.get('waypoints'),'5 Pickup Rd, Toronto');await shot('stop');
 // Too tight, with a time to be there.
 await get(()=>{reply={...reply,trips:[{...stopped('18:30'),freeAt:at('18:30')},later]}});await box.locator('[data-depart-refresh]').click();await box.getByText('This doesn’t fit').waitFor();assert.doesNotMatch(await text(),/m\.\./);assert.match(await text(),/no later than 6:30 p\.m\./);await shot('tight');
 // Editing keeps the saved values. Removing sends an empty list.
 await plan.getByRole('button',{name:/^Edit stop/}).click();assert.equal(await form.locator('[name=by]').inputValue(),'18:30');await form.getByRole('button',{name:'Cancel'}).click();assert.equal(await form.count(),0);
 await plan.getByRole('button',{name:/^Edit stop/}).click();await form.getByRole('button',{name:'Remove stop'}).click();await box.getByText('working out your leave time').waitFor();assert.deepEqual(await get(()=>saves.at(-1).stops),[]);
 // Tomorrow's trip can have a stop too, and stays planned for midnight.
 await box.locator('.depart-more').getByRole('button',{name:/^Add a stop/}).click();await fill('address','1 Shop St');await fill('by','11:15');await shot('later-form');await form.getByRole('button',{name:'Save stop'}).click();
 await box.getByText('via 1 Shop St').waitFor();assert.equal(await get(()=>saves.at(-1).stops[0].arriveBy),'11:15');assert.match(await box.locator('.depart-more').innerText(),/Planned the day before/);await shot('later');
 // The circle moves on: leave, on the way, at the stop, then leaving it.
 await get(()=>{reply={...reply,trips:[stopped(),later]}});await box.locator('[data-depart-refresh]').click();await box.getByText('Leave at 6:55').waitFor();
 const to=async h=>{await page.clock.fastForward(await get(h=>at(h)-Date.now(),h));await page.clock.runFor(1500);};
 await to('19:00');assert.match(await text(),/Leave now/);assert.match(await text(),/8:00\s+Arrive if you leave now/);
 await to('19:22');assert.match(await text(),/Leave stop at 7:30/);assert.equal(await box.locator('.depart-ring.soon').count(),1);await shot('at-stop');
 assert.equal(new URL(await box.locator('[data-depart-directions]').getAttribute('href')).searchParams.get('waypoints'),null);
 await to('19:31');assert.match(await text(),/Leave now/);assert.match(await text(),/7:56\s+Arrive if you leave now/);
 // An older server sends no event ID, so stops are not offered.
 await get(()=>{const {calendarId,eventId,stops,...old}=plain;reply={...reply,trips:[old]}});await box.locator('[data-depart-refresh]').click();await page.waitForTimeout(100);assert.equal(await box.locator('[data-depart-stop]').count(),0);
 assert.deepEqual(errors,[]);await page.close();console.log('PASS',name);
}
(async()=>{const b=await chromium.launch();try{await Promise.all([run(b,'phone',390,844,'light'),run(b,'small',320,640,'dark'),run(b,'desktop',1280,900,'light')]);}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
