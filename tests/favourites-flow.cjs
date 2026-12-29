// Favourite places in Smart Depart. Offline, made-up data. Run: node tests/favourites-flow.cjs [screenshot folder]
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
  googleOwner='fixture';cloudReady=true;accessOwner=true;state.departHidden=false;window.cloud=0;cloudSave=async()=>{cloud++};state.theme=theme;state.aiConsent=true;window.calls=[];window.saves=[];
  const at=(h,d='12')=>Date.parse('2027-01-'+d+'T'+h+':00-05:00');window.at=at;
  const base={state:'planned',title:'Dinner',start:at('20:00'),destination:'48 Harbour St, Toronto',origin:'12 Sample St, Toronto',bufferMinutes:5,stops:[],calendarId:'primary',eventId:'d',mode:'live',trafficAt:at('17:10'),nextCheckAt:at('18:50')};
  window.plain={...base,departureTime:at('19:30'),durationSeconds:1500,distanceMeters:21000};
  window.stopped=(by=null)=>({...base,departureTime:at(by?'18:05':'18:55'),durationSeconds:3000,distanceMeters:40000,lastDriveSeconds:1500,stops:[{address:'5 Pickup Rd, Toronto',stayMinutes:10,arriveBy:by,arriveAt:at(by?'18:30':'19:20'),leaveAt:at('19:30'),driveSeconds:1500}]});
  window.later={state:'later',title:'Lunch',start:at('12:00','13'),destination:'9 Lake Rd',origin:'12 Sample St',bufferMinutes:5,stops:[],calendarId:'primary',eventId:'l'};
  window.reply={state:'on',alerts:true,trips:[plain,later]};
  calendarBackend=async(action,extra)=>{calls.push(action);if(action==='saveSmartDepartStops'){if(window.fail)throw Error(fail);saves.push(extra);return {saved:true,scheduled:1};}if(action==='getSmartDepartSettings')return {enabled:true,origin:'1 Old St',bufferMinutes:5,notificationsEnabled:true,calendarIds:['primary']};return structuredClone(reply);};
  document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');render();go('Smart Depart');
 },theme);
 const get=(f,a)=>page.evaluate(f,a),box=page.locator('[data-depart-trips]'),text=()=>box.innerText(),plan=box.locator('.depart-plan');
 const shot=async x=>{assert(await get(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scrolling: '+x);if(out)await page.screenshot({path:path.join(out,name+'-'+x+'.png'),fullPage:true});};
 const tab=n=>page.locator('.depart-tabs').getByRole('button',{name:n}).click(),content=()=>page.locator('#content').innerText(),form=page.locator('[data-fav-form]'),names=()=>get(()=>favPlaces().map(p=>p.name).join());
 await tab('Favourites');assert.match(await content(),/No favourites yet/);await page.waitForTimeout(300);await shot('empty');const quiet=await get(()=>calls.length);
 // Checks, then a one-tap name.
 await form.getByRole('button',{name:'Save favourite'}).click();assert.match(await content(),/Give this place a name/);
 await form.getByRole('button',{name:'Home',exact:true}).click();assert.equal(await form.locator('[name=name]').inputValue(),'Home');
 await form.locator('[name=address]').fill('12 Sample St, Toronto');await get(()=>render());assert.equal(await form.locator('[name=address]').inputValue(),'12 Sample St, Toronto','a redraw keeps what was typed');
 await form.getByRole('button',{name:'Save favourite'}).click();assert.equal(await names(),'Home');assert.equal(await form.locator('[name=name]').inputValue(),'');assert(await get(()=>JSON.stringify(state)).then(x=>x.includes('12 Sample St, Toronto')));
 const add=async(n,a)=>{await form.locator('[name=name]').fill(n);await form.locator('[name=address]').fill(a);await form.getByRole('button',{name:'Save favourite'}).click();};
 await add('home','9 Other Rd');assert.match(await content(),/already have a favourite called home/);await add('Mom <b>','12 sample st,  toronto');assert.match(await content(),/already saved as Home/);
 await add('Mom <b>','77 Family Ave, Bolton');assert.equal(await names(),'Home,Mom <b>');assert.equal(await page.locator('.fav-list b').count(),0);
 assert.equal(new URL(await page.getByRole('link',{name:'Directions to Home'}).getAttribute('href')).searchParams.get('destination'),'12 Sample St, Toronto');
 // Edit, delete, undo.
 await page.getByRole('button',{name:'Edit Mom <b>'}).click();await form.locator('[name=name]').fill('Mom');await form.getByRole('button',{name:'Save changes'}).click();assert.equal(await names(),'Home,Mom');await page.waitForTimeout(300);await shot('list');
 await page.getByRole('button',{name:'Delete Home'}).click();assert.equal(await names(),'Mom');await page.locator('#toast button').click();assert.equal(await names(),'Home,Mom');
 assert.equal(await get(()=>calls.length),quiet,'favourites ask the server for nothing');
 // The trip knows Home, and its destination can be saved.
 await tab('Departure');assert.match(await text(),/Leave home/);await plan.getByRole('button',{name:'☆ Save to favourites'}).click();
 assert.equal(await form.locator('[name=address]').inputValue(),'48 Harbour St, Toronto');assert.equal(await get(()=>document.activeElement.name),'name');await form.locator('[name=name]').fill('Dinner spot');await form.getByRole('button',{name:'Save favourite'}).click();
 await tab('Departure');assert.match(await plan.innerText(),/★ Dinner spot/);
 // One tap fills a stop, the starting address, directions and a new event.
 await plan.getByRole('button',{name:/^Add a stop/}).click();const stop=box.locator('[data-depart-stop-form]');await stop.getByRole('button',{name:'★ Mom'}).click();assert.equal(await stop.locator('[name=address]').inputValue(),'77 Family Ave, Bolton');await page.waitForTimeout(300);await shot('stop');
 await stop.getByRole('button',{name:'Save stop'}).click();await box.getByText('Stop at Mom').waitFor();assert.equal(await get(()=>saves[0].stops[0].address),'77 Family Ave, Bolton');
 await tab('Settings');await page.locator('.depart-setup summary').click();const setup=page.locator('.depart-setup form');await setup.getByRole('button',{name:'★ Home'}).click();assert.equal(await setup.locator('[name=origin]').inputValue(),'12 Sample St, Toronto');assert.equal(await get(()=>departSetup.draft.origin),'12 Sample St, Toronto');
 const manual=page.locator('#directionsOnce');await manual.getByRole('button',{name:'★ Mom'}).click();assert.equal(await manual.locator('[name=destination]').inputValue(),'77 Family Ave, Bolton');
 await get(()=>$('quickAdd').click());const event=page.locator('#quickAddDialog');await event.locator('[data-qa-kind="Event"]').click();await event.getByRole('button',{name:'★ Mom'}).click();assert.equal(await event.locator('[name=location]').inputValue(),'77 Family Ave, Bolton');await page.waitForTimeout(300);if(out)await page.screenshot({path:path.join(out,name+'-event.png')});
 // Another account sees none of it.
 await get(()=>{$('quickAddDialog').close();googleOwner='other';state.smartDeparture=undefined;go('Home');go('Smart Depart')});await tab('Favourites');assert.match(await content(),/No favourites yet/);
 assert.deepEqual(errors,[]);console.log('PASS '+name);await page.close();
}
(async()=>{const b=await chromium.launch();try{await Promise.all([run(b,'phone',390,844,'light'),run(b,'small',320,640,'dark'),run(b,'desktop',1280,900,'light')]);}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
