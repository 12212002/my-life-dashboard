// Smart Depart settings and alerts. Offline, made-up data. Run: node tests/depart-setup-flow.cjs [screenshot folder]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),out=process.argv[2];
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'};
async function run(browser,name,width,height,theme){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:2,timezoneId:'America/Toronto'});page.setDefaultTimeout(5000);
 const errors=[],outside=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
  if(u.host==='dashboard.test'&&fs.existsSync(f))return r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]||'text/plain'});
  if(/cloudfunctions|run\.app|routes\.|maps\./.test(u.host))outside.push(u.host);return r.abort();});
 await page.goto('https://dashboard.test/');
 await page.evaluate(theme=>{
  googleOwner='fixture';cloudReady=true;accessOwner=true;state.departHidden=false;cloudSave=async()=>{};state.theme=theme;state.aiConsent=true;window.calls=[];window.toasts=[];
  window.server={enabled:false,origin:'1 Main St',bufferMinutes:10,notificationsEnabled:false,calendarIds:['me@example.com','gone'],calendarOutput:{enabled:false,calendarId:'out'}};
  calendarBackend=async(action,data)=>{if(action==='getSmartDepartTrips')return {state:'off',trips:[]};calls.push({action,...data});if(window.fail)throw Error(window.fail);
   if(action==='getSmartDepartSettings')return structuredClone(server);
   if(action==='saveSmartDepartSettings'){Object.assign(server,data.settings);return {saved:true,scheduled:window.live?2:0};}
   return {sent:true};};
  googleCalendars=[{id:'me@example.com',summary:'My calendar',primary:true},{id:'w',summary:'Work <b>'},{id:'out',summary:'Departures'},{id:'x',summary:'Smart Depart'}];
  document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');render();go('Smart Depart');sdTab='Settings';render();calls.length=0;
 },theme);
 await page.waitForTimeout(600);
 const get=(f,a)=>page.evaluate(f,a),box=page.locator('.depart-setup'),save=()=>box.locator('[type=submit]').click(),status=()=>box.locator('[data-depart-setup-status]').innerText();
 const shot=async n=>{if(out){await box.scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,name+'-'+n+'.png')});}};
 assert.equal(await get(()=>calls.length),0,'visiting costs nothing');
 // A failed load offers a retry and does not repeat by itself.
 await get(()=>{window.fail='offline'});await box.locator('summary').click();await box.locator('[data-depart-reload]').waitFor();
 await get(()=>render());await page.waitForTimeout(100);assert.equal(await get(()=>calls.length),1);
 await get(()=>{window.fail=''});await box.locator('[data-depart-reload]').click();await box.locator('form').waitFor();
 assert.deepEqual(await box.locator('[name=calendar]').evaluateAll(x=>x.map(i=>[i.value,i.checked])),[['primary',true],['w',false]]);
 assert.equal(await box.locator('b').count(),0,'names are escaped');
 // Mistakes are explained, and typed values survive a redraw.
 await box.locator('[name=origin]').fill('');await save();assert.match(await status(),/address/);
 await box.locator('[name=origin]').fill('22 "New" St');await box.locator('[name=buffer]').fill('500');await save();assert.match(await status(),/0 to 120/);
 await box.locator('[name=buffer]').fill('15');await box.locator('[value=primary]').uncheck();await save();assert.match(await status(),/at least one calendar/);
 await box.locator('[value=w]').check();await box.locator('[name=alerts]').check();await get(()=>render());
 assert.equal(await box.locator('[name=origin]').inputValue(),'22 "New" St');assert.equal(await get(()=>calls.length),2);
 await shot('settings');
 await get(()=>{window.fail='busy'});await save();await box.getByText('Not saved. busy').waitFor();assert.equal(await box.locator('[name=buffer]').inputValue(),'15');
 await get(()=>{window.fail=''});await save();await box.getByText('does not turn Smart Depart on or off').waitFor();
 assert.deepEqual(await get(()=>calls.at(-1)),{action:'saveSmartDepartSettings',settings:{enabled:true,origin:'22 "New" St',bufferMinutes:15,notificationsEnabled:true,calendarIds:['w']}});
 await shot('saved');
 await get(()=>{window.live=true});await save();await box.getByText('Today’s trips are being updated').waitFor();
 // Without a calendar connection the saved calendars are left alone.
 await get(()=>{googleCalendars=[];render()});await save();await page.waitForTimeout(80);
 assert.equal(await get(()=>'calendarIds' in calls.at(-1).settings),false);
 assert(!await get(()=>calls.some(c=>/Master|Route/.test(c.action))),'never starts Smart Depart');
 await box.locator('[data-sd-push=test]').click();await box.getByText('Test alert sent').waitFor();
 // Status explains itself: connecting, connected except one calendar, and no device for alerts.
 const status2=async(extra)=>{await get(x=>{calendarBackend=async()=>({requested:true,enabled:false,version:'v',connected:true,ready:true,pending:[],protocol:'owner-switch-v1',smartDepart:'waiting',alerts:'ready',...x});},extra);await page.locator('[data-master-check]').click();await page.waitForTimeout(120);return get(()=>[$('content').querySelector('[data-master-label]').textContent,document.querySelector('[data-depart-status]').innerText,document.querySelector('[data-depart-switch]').innerText]);};
 await get(()=>{googleCalendars=[{id:'me@example.com',summary:'My calendar',primary:true},{id:'h',summary:'Holidays <i>'}];rememberCalendar(true)});
 let [label,notice,panel]=await status2({waiting:['primary'],failed:['h'],alerts:'no-device'});
 assert.equal(label,'On · Connecting calendars');assert.match(notice,/Still connecting: My calendar/);assert.match(panel,/No device is set up/);await page.evaluate(()=>scrollTo(0,0));if(out)await page.screenshot({path:path.join(out,name+'-connecting.png')});
 [label,notice,panel]=await status2({waiting:[],failed:['h']});
 assert.equal(label,'On');assert.match(notice,/Holidays <i> are only picked up at midnight, 7 AM and 7 PM/);assert.doesNotMatch(panel,/No device/);if(out)await page.screenshot({path:path.join(out,name+'-partial.png')});
 assert.equal((await status2({smartDepart:'paused'}))[0],'On · Paused');assert.equal((await status2({smartDepart:'watching',enabled:true}))[0],'On');
 // An alert that arrives while MyLife is on screen is shown; unrelated messages are ignored.
 const post=d=>get(d=>navigator.serviceWorker.dispatchEvent(new MessageEvent('message',{data:d})),d);
 await post({isFirebaseMessaging:true,messageType:'push-received',notification:{title:'Time to leave',body:'Leave now for 9 Bay St.'}});
 assert.match(await page.locator('#toast').innerText(),/Time to leave — Leave now for 9 Bay St/);
 await post({messageType:'push-received',notification:{title:'Fake'}});assert.doesNotMatch(await page.locator('#toast').innerText(),/Fake/);
 assert(await get(()=>document.documentElement.scrollWidth<=innerWidth),'fits');
 await get(()=>{accessOwner=false;render()});assert.equal(await box.count(),0,'owner only');
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);console.log('PASS '+name);await page.close();
}
(async()=>{const b=await chromium.launch();try{await Promise.all([run(b,'phone',390,844,'light'),run(b,'small',320,640,'dark'),run(b,'desktop',1440,900,'dark')]);}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
