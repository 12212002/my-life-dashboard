// The Calendar page: panels, one event form, details beside the event. Offline, made-up data. Run: node tests/calendar-page-flow.cjs [screenshot dir]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),out=process.argv[2],types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'};
async function run(browser,name,width,height,dark){
 const p=await browser.newPage({viewport:{width,height},timezoneId:'America/Toronto',deviceScaleFactor:out?2:1});p.setDefaultTimeout(5000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);return u.host==='dashboard.test'&&fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]||'text/plain'}):r.abort()});
 await p.clock.install({time:new Date('2027-01-13T16:00:00Z')});await p.goto('https://dashboard.test/');
 const get=(f,a)=>p.evaluate(f,a),L=q=>p.locator('#content '+q),home=async()=>{await get(()=>go('Home'));await p.clock.runFor(900)},shot=async n=>{if(out){const h=await get(()=>document.documentElement.scrollHeight);await p.setViewportSize({width,height:Math.max(height,h)});await p.clock.runFor(700);await p.waitForTimeout(300);await p.screenshot({path:path.join(out,name+'-'+n+'.png'),fullPage:true});await p.setViewportSize({width,height})}};
 const at=()=>get(()=>page),fits=async()=>assert(await get(()=>document.documentElement.scrollWidth<=innerWidth),'fits');
 await get(dark=>{googleOwner='fixture';cloudReady=true;accessOwner=true;cloudSave=async d=>{window.saved=d};
  const t=(id,type,title,category,account,amount,date)=>({id,type,title,category,account,amount,date,repeat:'Once',end:''}),c=(id,title)=>({id,title,semesterId:'s',finalWeight:40,passingTarget:70,finalGrade:null}),g=(id,courseId,title,weight,grade,date)=>({id,courseId,semesterId:'s',course:'',title,weight,grade,date});
  Object.assign(state,{aiConsent:true,theme:dark?'dark':'light',accountOpening:{cutoff:'2027-01-01',balances:{Chequing:70000,'Budget account':20000,Mastercard:43135}},cardDue:{date:'2027-01-19'},cardStatement:{cents:35000,date:'2026-12-28'},
   transactions:[t('p','Income','Paycheck','Paycheck','Chequing',450,'2027-01-08'),t('u1','Expense','RBC purchase - needs label','Other','Chequing',20.24,'2027-01-09'),t('u2','Expense','RBC purchase - needs label','Other','Chequing',14.66,'2027-01-11')],
   semesters:[{id:'s',title:'Winter 2027'}],courses:[c('a','STAT 2000 Statistics'),c('b','BIOL 1010 Biology'),c('n','HIST 1200 History')],university:[g('1','a','Midterm',30,78,'2027-01-04'),g('2','a','Assignment 2',10,null,'2027-01-15'),g('3','b','Lab',20,84.5,'2027-01-05')],
   work:[['w1','Finish lab report','2027-01-13'],['w2','Email advisor','2027-01-10'],['w3','Buy groceries','2027-01-16'],['w4','Someday','']].map(([id,title,date])=>({id,title,date,status:'To do',priority:'Medium',category:'Personal'})),
   calendar:[{id:'e0',title:'Breakfast',date:'2027-01-13',time:'08:00',notes:''},{id:'e1',title:'Statistics lecture',date:'2027-01-13',time:'13:00',notes:''},{id:'e2',title:'Dentist',date:'2027-01-14',time:'16:30',notes:''}],
   vehicle:[{id:'v1',title:'Oil change',date:'2026-12-20',amount:60,mileage:84210,next:'',notes:''},{id:'v2',title:'Tires',date:'2026-10-01',amount:60,mileage:81000,next:'',notes:''},{id:'v3',title:'Wash',date:'2027-01-02',amount:10,mileage:null,next:'',notes:''}]});
  googleToken='t';googleExpiry=Date.now()+9e9;googlePersistent=false;googleMessage='Google Calendar connected';homeAgendaStatus='Next 7 days, including today.';homeAgendaDay=easternToday();calendarSyncedAt=Date.now();semesterId='s';document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');$('cloudStatus').textContent='Cloud connected';render();},dark);
 
await get(()=>{state.semesters=[];state.courses=[];state.university=[];const g=(id,title,date,time,endTime,color,notes='',endDate=date)=>({id,calendarId:'g',calendarName:'Main',kind:'event',color,title,date,time,endDate,endTime,calendar:'Main',notes,all:!time,link:'',raw:{start:time?{dateTime:date+'T'+time+':00-05:00'}:{date},end:time?{dateTime:endDate+'T'+endTime+':00-05:00'}:{date:shiftDay(endDate,1)}}});
googleCalendars=[{id:'g',summary:'Main',backgroundColor:'#4285f4',accessRole:'owner'}];googleVisible=new Set(['g']);window.fetch=()=>new Promise(()=>{});window.calendarCheck=()=>{};
const mint='#9fe1e7',red='#fc573b',green='#16a765',blue='#4986e7';
window.rows=[g('a','Sushi','2027-01-10','12:00','13:00',mint),g('b','Late','2027-01-10','21:00','22:00',mint),g('b2','8:41 PM: leave','2027-01-10','20:41','21:00',blue),g('c','Friends coming over','2027-01-11','17:00','18:00',mint),g('d','Winter fest','2027-01-12','20:00','21:00',mint),g('e','Work','2027-01-13','08:30','17:00',red),g('f','Call','2027-01-13','12:00','12:20',green),g('h','Add a feature','2027-01-13','16:30','17:30',green),g('i','Amount search project','2027-01-13','17:30','18:30',green),g('j','5:50 PM: leave','2027-01-13','17:50','18:10',blue),g('k','Birthday','2027-01-13','19:00','20:00',mint,'Restaurant, 12 Main St'),g('l','Work','2027-01-14','08:30','17:00',red),g('m','Going away party','2027-01-16','18:45','19:45',mint),g('p','PAY DAY','2027-01-13','','','#616161'),g('q','Help with room','2027-01-14','','','#e37400')];googleEvents=rows;googleRefresh=async()=>{};go('Calendar')});
await p.clock.runFor(900);
const D=p.locator('#calPanel'),F=D.locator('form'),det=p.locator('.google-details-panel'),settle=()=>p.clock.runFor(700),snap=async n=>{if(out){await settle();await p.waitForTimeout(150);await p.screenshot({path:path.join(out,name+'-'+n+'.png')});}};
const phone=width<=760,open=async n=>{if(phone){await L('[data-cal-panel=menu]').click();await D.locator('[data-cal-panel='+n+']').click();}else await L('.cal-tools [data-cal-panel='+n+']').click();await D.waitFor();};
const tidy=async()=>assert.deepEqual(await get(()=>{const e=document.getElementById('calPanel'),r=e.getBoundingClientRect();return [e.scrollWidth-e.clientWidth>1,r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1,document.documentElement.scrollWidth>innerWidth]}),[false,false,false]);
await get(()=>{googleCalendars=[{id:'g',summary:'Main',backgroundColor:'#4285f4',accessRole:'owner',primary:true},{id:'h',summary:'Family',backgroundColor:'#16a765',accessRole:'writer'},{id:'r',summary:'Holidays',backgroundColor:'#fc573b',accessRole:'reader'}];
 googleEvents.forEach(a=>{a.editable=true;Object.assign(a.raw,{summary:a.title,location:a.notes})});googleEvents.find(a=>a.id==='k').raw.htmlLink='https://www.google.com/calendar/event?eid=abc';window.writes=[];window.failing=false;googleSeriesWrite=async(...a)=>{if(failing)throw Error('Google said no.');writes.push(a.map(x=>x===undefined?null:x));};window.refreshes=0;googleRefresh=async()=>{refreshes++};googleSearch=undefined;render();});
// Only the calendar is on the page.
assert.equal(await L('.card').count(),0);assert.equal(await L('.week-day').count(),phone?5:7);assert.equal(await L('form').count(),0);
assert.equal(await L('.cal-title').innerText(),phone?'Jan 11 – 15':'January 10 – 16');await snap('week');
const titles=[];for(const by of [1,1,-1,-1,-1]){await L('[data-cal="'+by+'"]').click();titles.push(await L('.cal-title').innerText()+' '+await L('.week-day').count());}
assert.deepEqual(titles,phone?['Jan 16 – 17 2','Jan 18 – 22 5','Jan 16 – 17 2','Jan 11 – 15 5','Jan 9 – 10 2']:['January 17 – 23 7','January 24 – 30 7','January 17 – 23 7','January 10 – 16 7','January 3 – 9 7']);
// Any day opens the group that holds it, and everything shown has been loaded.
for(const [d,first,count] of [['2027-01-16','2027-01-16',2],['2027-01-17','2027-01-16',2],['2027-01-18','2027-01-18',5]])assert.deepEqual(await get(d=>{calAnchor=d;const w=calWeekDays(),r=calendarRange();return [calPhone()?w[0]:'',calPhone()?w.length:0,w[0]>=r.start&&w.at(-1)<r.end]},d),[phone?first:'',phone?count:0,true]);
await L('[data-cal=today]').click();assert.equal(await L('.cal-title').innerText(),phone?'Jan 11 – 15':'January 10 – 16');
// Details open beside the event.
const ev=L('.cal-event').filter({hasText:'Birthday'}).first();await ev.scrollIntoViewIfNeeded();await ev.click();assert.match(await det.innerText(),/Birthday[\s\S]*Restaurant, 12 Main St[\s\S]*Main/);
assert.equal(await det.getByText('Open in Google').getAttribute('rel'),'noopener noreferrer');
const box=await det.boundingBox();assert(box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height,'details on screen');
if(!phone){const e=await ev.boundingBox();assert(box.x>=e.x+e.width||box.x+box.width<=e.x,'beside, not over');}
await snap('details');await p.keyboard.press('Escape');assert.equal(await det.count(),0);assert.equal(await L('.is-open').count(),0);
// Add to Google.
await open('form');await tidy();assert.equal(await F.locator('[name=summary]').evaluate(e=>e===document.activeElement),true);
assert.deepEqual(await F.locator('[name=calendarId] option').allInnerTexts(),['Main','Family','MyLife only']);await snap('add');
const save=()=>F.locator('[type=submit]').click();await save();assert.match(await D.locator('[data-panel-note]').innerText(),/event name/);
await F.locator('[name=summary]').fill('Study <group>');await F.locator('[name=date]').fill('2027-01-15');await F.locator('[name=time]').fill('14:00');await F.locator('[name=time]').dispatchEvent('change');
assert.equal(await F.locator('[name=endTime]').inputValue(),'15:00','moving the start keeps the length');
// A page redraw in the background keeps what was typed.
await get(()=>render());assert.equal(await F.locator('[name=summary]').inputValue(),'Study <group>');assert.equal(await D.count(),1);assert.equal(await get(()=>document.getElementById('calPanel').matches(':modal')),true);
await F.locator('[name=endTime]').fill('13:00');await save();assert.match(await D.locator('[data-panel-note]').innerText(),/end must be after/);await F.locator('[name=endTime]').fill('16:30');
await F.locator('summary').click();await F.locator('.google-repeat-editor select').first().selectOption('weekly');await F.locator('[name=description]').fill('Bring notes\nRoom 2');await tidy();await snap('more');
await get(()=>{failing=true});await save();await settle();assert.match(await D.locator('[data-panel-note]').innerText(),/Google said no/);assert.equal(await F.locator('[name=summary]').inputValue(),'Study <group>','kept after a failure');assert.equal(await F.evaluate(f=>f.inert),false);
await get(()=>{failing=false});await save();await settle();assert.equal(await D.count(),0);
let w=await get(()=>writes.splice(0));assert.equal(w.length,1);assert.equal(w[0][0],'g');assert.equal(w[0][4].summary,'Study <group>');assert.match(w[0][4].start.dateTime,/^2027-01-15T(14:00|19:00)/);assert.match(w[0][4].end.dateTime,/^2027-01-15T(16:30|21:30)/);assert.match(w[0][4].recurrence.join(),/WEEKLY/);assert.equal(w[0][4].description,'Bring notes<br>Room 2');
// All day, over several days.
await open('form');await F.locator('[name=summary]').fill('Trip');await F.locator('[name=allDay]').check();assert.equal(await F.locator('[name=time]').isVisible(),false);await F.locator('[data-cal-last-show]').click();await F.locator('[name=date]').fill('2027-01-14');await F.locator('[name=endDate]').fill('2027-01-16');await save();await settle();
w=await get(()=>writes.splice(0));assert.deepEqual([w[0][4].start.date,w[0][4].end.date],['2027-01-14','2027-01-17']);assert.equal(w[0][4].start.dateTime??null,null);
// Overnight.
await open('form');await F.locator('[name=summary]').fill('Party');await F.locator('[name=date]').fill('2027-01-15');await F.locator('[name=time]').fill('22:00');await F.locator('[data-cal-last-show]').click();await F.locator('[name=endDate]').fill('2027-01-16');await F.locator('[name=endTime]').fill('01:00');await save();await settle();
w=await get(()=>writes.splice(0));assert.match(w[0][4].end.dateTime,/^2027-01-16T0[16]:00/);
// Edit a Google event: same calendar, nothing else changed.
await get(()=>{calAnchor='2027-01-13';render()});await ev.scrollIntoViewIfNeeded();await ev.click();await det.getByRole('button',{name:'Edit',exact:true}).click();await D.waitFor();
assert.equal(await D.locator('h2').innerText(),'Edit event');assert.equal(await F.locator('[name=calendarId]').isDisabled(),true);assert.deepEqual(await F.evaluate(f=>['summary','date','time','endTime','location'].map(n=>f.elements[n].value)),['Birthday','2027-01-13','19:00','20:00','Restaurant, 12 Main St']);
await F.locator('[name=summary]').fill('Birthday dinner');await save();await settle();w=await get(()=>writes.splice(0));assert.equal(w[0][0],'g');assert.equal(w[0][1].start.dateTime,'2027-01-13T19:00:00-05:00');assert.equal(w[0][4].summary,'Birthday dinner');assert(!('description' in w[0][4]));
// MyLife only: saved here, nothing sent to Google.
await open('form');await F.locator('[name=calendarId]').selectOption('');assert.equal(await F.locator('[name=endTime]').isVisible(),false);await F.locator('[name=summary]').fill('Laundry');await F.locator('[name=date]').fill('2027-01-14');await F.locator('[name=time]').fill('10:00');await F.locator('[name=location]').fill('Home');await save();await settle();
let mine=await get(()=>state.calendar.find(a=>a.title==='Laundry'));assert.deepEqual([mine.date,mine.time,mine.notes,mine.description],['2027-01-14','10:00','Home','']);assert.equal(await get(()=>writes.length),0);assert.equal(await get(()=>saved.calendar.length),4);
const lau=L('[data-local-event]').filter({hasText:'Laundry'}).first();await lau.scrollIntoViewIfNeeded();await lau.click();assert.equal(await det.getByText('Open in Google').count(),0);await det.getByRole('button',{name:'Edit',exact:true}).click();await F.locator('[name=allDay]').check();await save();await settle();
assert.deepEqual(await get(()=>{const a=state.calendar.find(a=>a.title==='Laundry');return [a.id,a.time,state.calendar.length]}),[mine.id,'',4]);
// Cancel leaves everything alone, and a new form starts empty.
await L('[data-local-event]').filter({hasText:'Laundry'}).first().click();await det.getByRole('button',{name:'Edit',exact:true}).click();await F.locator('[name=summary]').fill('Nope');await F.locator('.actions [data-cal-close]').click();assert.equal(await D.count(),0);assert.equal(await get(()=>state.calendar.some(a=>a.title==='Nope')||!!edit||!!googleEdit),false);
await open('form');assert.equal(await F.locator('[name=summary]').inputValue(),'');await p.keyboard.press('Escape');assert.equal(await D.count(),0);
// Search, and open a result over it.
await open('search');await F.locator('[name=eventQuery]').fill('dentist');await get(()=>{googleToken=''});await save();await settle();await tidy();const hit=D.locator('[data-search-event]').filter({hasText:'Dentist'});assert.equal(await hit.count(),1);await snap('search');
await hit.click();assert.match(await det.innerText(),/Dentist/);const top=await det.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))});assert(top,'details above the panel');
await p.keyboard.press('Escape');assert.equal(await det.count(),0);assert.equal(await D.count(),1,'search still open');
await hit.click();await det.getByRole('button',{name:'Edit',exact:true}).click();assert.equal(await F.locator('[name=summary]').inputValue(),'Dentist');await p.keyboard.press('Escape');
// Not connected: one line, and MyLife only still works.
await get(()=>{rememberCalendar(false);googleMessage='';calendarSyncedAt=0;render()});assert.match(await L('.cal-notice').innerText(),/Connect/);await snap('off');await open('form');assert.deepEqual(await F.locator('[name=calendarId] option').allInnerTexts(),['MyLife only']);await p.keyboard.press('Escape');
await open('form');await F.locator('[name=summary]').fill('Early bird');await get(()=>{googleToken='t';googleMessage='Google Calendar connected';render()});assert.deepEqual(await F.evaluate(f=>[f.elements.summary.value,f.elements.calendarId.value,f.elements.endTime.closest('label').hidden]),['Early bird','g',false]);await p.keyboard.press('Escape');
// Calendars.
await get(()=>{calAnchor='2027-01-13';render()});
await open('calendars');await tidy();assert.deepEqual(await D.locator('.cal-list label').allInnerTexts(),['Main','Family','Holidays']);await snap('calendars');await D.locator('[value=g]').uncheck();assert.equal(await L('.cal-event').filter({hasText:'Birthday'}).count(),0);await D.locator('[value=g]').check();assert.equal(await L('.cal-event').filter({hasText:'Birthday'}).count(),1);
for(const t of ['Refresh','Reconnect','Disconnect'])assert.equal(await D.getByRole('button',{name:t,exact:true}).count(),1,t);
await D.locator('[data-cal-close]').click();
await get(()=>{calView='Month';render()});await settle();await p.waitForTimeout(500);assert.equal(await L('.cal-title').innerText(),'January 2027');assert.deepEqual(await get(()=>{const s=document.querySelector('.cal-scroll');return [s.scrollWidth-s.clientWidth,Math.round(s.querySelector('.month-grid').getBoundingClientRect().width-s.clientWidth),[...s.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>s.getBoundingClientRect().right+1&&!e.closest('.month-week *')).map(e=>e.className).slice(0,3)]}),[0,0,[]]);await snap('month');
// Leaving the page closes everything.
await open('form');await get(()=>go('Home'));await settle();assert.deepEqual(await get(()=>[calPanel,document.querySelectorAll('dialog[open]').length]),['',0]);
// The + form hands over to the full form.
await get(()=>go('Calendar'));await get(()=>QuickAdd.open());const Q=p.locator('#quickAddDialog,dialog[open]').first();await Q.locator('[name=title]').fill('Course');await Q.locator('[name=date]').fill('2027-01-20');await Q.locator('[name=time]').fill('18:00');await Q.locator('[data-qa-event]').click();
assert.deepEqual(await F.evaluate(f=>['summary','date','time','endTime'].map(n=>f.elements[n].value)),['Course','2027-01-20','18:00','19:00']);await p.keyboard.press('Escape');
assert.deepEqual(errors,[]);console.log('PASS',name);await p.close();}
(async()=>{const b=await chromium.launch();let bad=0;await Promise.all([['pc',1463,790,false],['dark',1100,760,true],['phone',390,844,false],['small',320,640,true]].map(a=>run(b,...a).catch(e=>{bad=1;console.log('FAIL',a[0],e.stack.slice(0,900))})));await b.close();process.exit(bad)})();
