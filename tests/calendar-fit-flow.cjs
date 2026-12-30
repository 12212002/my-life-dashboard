// The Calendar page fits the screen on a computer. Offline, made-up data. Run: node tests/calendar-fit-flow.cjs [folder]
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
const phone=width<761,show=async v=>{await get(v=>{calView=v;render()},v);await p.clock.runFor(400)};
const fit=()=>get(()=>{const r=document.querySelector('.cal-scroll').getBoundingClientRect(),t=document.querySelector('.week-time-scroll'),c=t?.getBoundingClientRect();return {gap:innerHeight-r.bottom,wide:document.documentElement.scrollWidth-innerWidth,cut:t?[...t.querySelectorAll('.week-event')].filter(e=>{const b=e.getBoundingClientRect();return b.top<c.top-1||b.bottom>c.bottom+1}).length:0,hour:t?document.querySelector('.week-day').offsetHeight/24:0}});
const good=async what=>{const f=await fit();assert(f.gap>=0&&f.gap<=45,name+' '+what+' fills the screen '+JSON.stringify(f));assert.equal(f.cut,0,name+' '+what+' shows every event');assert.equal(f.wide,0);return f};
await show('Week');
if(phone){const f=await fit();assert.equal(f.hour,32,'phones keep their size');assert.equal(await L('.week-time-scroll').evaluate(e=>e.clientHeight),400);await show('Month');assert.equal(await L('.month-more').count(),0);}
else{
 await good('week');await p.screenshot(out?{path:path.join(out,name+'-week.png')}:{});
 // Lines, events and the time marker use the same scale.
 const line=await get(()=>{const d=document.querySelector('.week-day.is-today'),h=d.offsetHeight/24,w=[...d.querySelectorAll('.week-event')].find(e=>/^Work/.test(e.innerText));return [w.offsetTop/h,w.offsetHeight/h,document.querySelector('.now-line').offsetTop/h]});assert(Math.abs(line[0]-8.5)<.06&&Math.abs(line[1]-8.5)<.06&&Math.abs(line[2]-11)<.06,JSON.stringify(line));
 // The buttons never cover the calendar.
 assert(await get(()=>{const c=document.querySelector('.cal-scroll').getBoundingClientRect();return ['quickAdd','mylifeAiOpen'].map($).filter(e=>e&&!e.hidden).every(e=>{const b=e.getBoundingClientRect();return b.right<=c.left||b.top>=c.bottom})}),'buttons clear');
 // Something early or late widens the hours shown. The night is still a scroll away.
 await L('.week-time-scroll').evaluate(e=>e.scrollTop=0);assert.equal(await L('.week-time-scroll').evaluate(e=>e.scrollTop),0);await get(()=>render());assert.equal(await L('.week-time-scroll').evaluate(e=>e.scrollTop),0,'stays where you scrolled');
 await get(()=>{const e=rows[0];googleEvents=[...rows,{...e,id:'early',title:'Airport',date:'2027-01-15',endDate:'2027-01-15',time:'05:30',endTime:'06:30'},{...e,id:'night',title:'Movie',date:'2027-01-15',endDate:'2027-01-15',time:'22:30',endTime:'23:45'}];render()});await good('long day');await get(()=>{googleEvents=rows;render()});
 // Resizing the window refits it.
 for(const h of [height+120,height]){await p.setViewportSize({width,height:h});await p.waitForTimeout(150);await p.clock.runFor(400);await good('resized '+h);}
 // Hiding a calendar refits as well.
 await get(()=>{const box=document.createElement('input');document.querySelector('#content').append(box);googleVisible=new Set();refreshCalendarVisibility(box);box.remove();googleVisible=new Set(['g']);render()});await good('after hiding');
 // Month: a busy day folds into a link that opens its week, and nothing is lost.
 await show('Month');await good('month');await p.screenshot(out?{path:path.join(out,name+'-month.png')}:{});
 const wed=await get(()=>{const l=document.querySelector('.month-week-timed[data-day="2027-01-13"]'),w=l.closest('.month-week').getBoundingClientRect(),v=[...l.children].filter(e=>e.offsetHeight);return {all:l.querySelectorAll('.cal-event').length,seen:v.filter(e=>e.matches('.cal-event')).length,more:l.querySelector('.month-more')?.textContent||'',inside:v.every(e=>e.getBoundingClientRect().bottom<=w.bottom)}});
 assert(wed.inside,'nothing cut off');assert.equal(wed.more,wed.seen<wed.all?'+'+(wed.all-wed.seen)+' more':'',JSON.stringify(wed));if(height<700)assert(wed.more);
 if(wed.more){await L('.month-week-timed[data-day="2027-01-13"] .month-more').click();assert.deepEqual(await get(()=>[calView,weekStart(calAnchor)]),['Week','2027-01-10']);}
}
assert.deepEqual(errors,[]);await p.close();console.log('PASS '+name);}
(async()=>{const b=await chromium.launch();await Promise.all([['computer',1463,790,false],['big',1920,950,true],['phone',390,844,false],['laptop',1280,620,false],['narrow',900,700,true]].map(a=>run(b,...a).catch(e=>{console.error('FAIL '+a[0]+': '+e.message.slice(0,600));process.exitCode=1;})));await b.close()})();
