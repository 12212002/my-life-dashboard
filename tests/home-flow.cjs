// The Home page in the browser, with made-up data. Run: node tests/home-flow.cjs [folder]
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
 await home();await shot('home');await fits();assert.equal(await p.locator('[data-sync-card]:not([hidden])').count(),0);
 // Next up skips what is over. Money, classes and the car show the same numbers as their pages.
 assert.match(await L('.home-next').innerText(),/in 2 hours[\s\S]*Statistics lecture/i);
 const money=await L('.home-money').innerText();assert.match(money,/Total cash[\s\S]*\$1,315\.10[\s\S]*net[\s\S]*\+\$415\.10[\s\S]*Chance of (reaching )?\$0/);
 // On a phone, the money and your next event are both there without scrolling.
 if(name==='phone')assert(await get(()=>{scrollTo(0,0);return document.querySelector('.home-next').getBoundingClientRect().bottom<=$('dashboardSidebar').getBoundingClientRect().top}),'next event in view');
 // The whole dashboard is on one phone screen, side by side like a computer. Long boxes scroll inside and keep their place.
 if(name==='phone'){assert(await get(()=>document.documentElement.scrollHeight<=innerHeight+1),'one screen');
  assert(await get(()=>{const r=q=>document.querySelector(q).getBoundingClientRect();return r('.home-week').left>r('.home-tasks').right&&Math.abs(r('.home-week').top-r('.home-tasks').top)<1&&r('.home-classes').bottom<=$('dashboardSidebar').getBoundingClientRect().top}),'side by side');
  assert(await get(()=>{const b=document.querySelector('.home-tasks');b.scrollTop=40;render();return document.querySelector('.home-tasks').scrollTop===40}),'keeps its place');await get(()=>document.querySelector('.home-tasks').scrollTop=0);
  assert.equal(await L('.home-need-count').innerText(),'2');await L('.home-need-count').click();assert(await get(()=>{const r=q=>document.querySelector(q).getBoundingClientRect();return r('[data-home-need=card]').bottom<r('.home-tasks').bottom}),'jumps to what needs you');await get(()=>document.querySelector('.home-tasks').scrollTop=0);}
// On a phone every line is one line, and class names never break inside a word.
 if(width<=760){await get(()=>{window.names=state.courses.map(c=>c.title);['Operations Management','Occupational Health and Safety','Negotiation in Business'].forEach((n,i)=>state.courses[i].title=n);state.courses.push({...state.courses[0],id:'x1',title:'Finance'},{...state.courses[0],id:'x2',title:'Labour Relations'});render()});
  assert(await get(()=>[...document.querySelectorAll('.home-name')].every(e=>e.scrollWidth<=e.clientWidth&&e.getBoundingClientRect().height<34)),'whole words');
  assert(await get(()=>[...document.querySelectorAll('.home-page :is(.home-line strong,.home-agenda-title,.home-next strong,.home-head h2)')].every(e=>e.getBoundingClientRect().height<26)),'one line each');
  await get(()=>{state.courses.length=3;names.forEach((n,i)=>state.courses[i].title=n);render()});await L('.home-tasks .home-line strong').first().click();assert.equal(await at(),'To Do');await home();}
 if(width<=760)assert.equal(await L('.home-classes .home-open span').evaluate(e=>e.textContent),'Open University');
 // The graph is the same forecast as the Finances page.
 const chart=()=>get(()=>({line:document.querySelector('#homeForecast .fc-line-mid')?.getAttribute('d').split('L').length,chance:document.querySelector('#homeChance strong').textContent,label:document.querySelector('#homeForecast').getAttribute('aria-label')}));
 const cast=await chart();assert.equal(cast.line,91);assert.match(cast.label,/90 days\. .+/);const tab=await get(()=>{const f=MyLifeForecast.current();return [f.cash,MyLifeForecast.view()]});assert.equal(tab[0],131510);assert(tab[1].includes('<strong class="'+(tab[1].match(/Chance of \$0 in 90 days<\/span><strong class="([^"]*)"/)[1])+'">'+cast.chance+'</strong>'),'same chance');
 await home();await L('#homeForecast').click();assert.equal(await at(),'Finances');await p.locator('#forecastView').waitFor();await home();
 // Home makes the same accuracy check as Finances, so both use the same method.
 await get(()=>{window.kept=state.transactions;const more=[];for(let i=0;i<106;i++)more.push({id:'d'+i,type:'Income',title:'Tip',category:'Other Income',account:'Chequing',amount:1,date:shiftDay('2027-01-12',-i),repeat:'Once',end:''});state.transactions=[...kept,...more];});
 await home();for(let i=0;i<80&&!(await get(()=>!!MyLifeForecast.proof));i++){await p.clock.runFor(200);await p.waitForTimeout(15);}
 const both=()=>get(()=>[MyLifeForecast.current().method,MyLifeForecast.proof?.best,document.querySelector('#homeForecast .fc-line-mid').getAttribute('d')]);await p.clock.runFor(300);const seen=await both();assert(seen[1]);assert.equal(seen[0],seen[1]);await home();assert.equal((await both())[2],seen[2],'graph already matched');
 await get(()=>{state.transactions=kept});await home();
 const classes=await L('.home-classes').innerText();assert.match(classes,/78%\s+STAT 2000 Statistics\s+84\.5%\s+BIOL 1010 Biology\s+–\s+HIST 1200 History\s+No grades yet/);
 assert.match(await L('.home-vehicle').innerText(),/84,210 km[\s\S]*(Last updated\s+December|Updated Dec) 20, 2026/);assert.equal(await L('.tile').count(),0);
 // Tasks: past due and today here, later ones in the week, and never twice.
 const tasks=await L('.home-tasks').innerText();assert.match(tasks,/See all 4 tasks[\s\S]*Past due[\s\S]*Email advisor[\s\S]*(Was d|D)ue Jan 10[\s\S]*Today[\s\S]*Finish lab report[\s\S]*Due today[\s\S]*Needs you/);assert.doesNotMatch(tasks,/groceries|Someday/);
 const week=await L('.home-week').innerText();assert.match(week,/groceries/);assert.match(week,/Assignment 2/);assert.doesNotMatch(week,/lab report|No events/);assert.equal(week.split('Statistics lecture').length,2,'next event shown once');
 await L('[data-home-task-done="w2"]').click();await p.getByText('Task completed.').waitFor();assert.equal(await get(()=>state.work.find(x=>x.id==='w2').status),'Done');assert.doesNotMatch(await L('.home-tasks').innerText(),/Past due/);
 // Where each box goes.
 for(const [q,to] of [['.home-money .metric >> nth=0','Finances'],['.home-money .metric >> nth=1','Finances'],['.home-vehicle','Vehicle'],['.home-tasks [data-go]','To Do'],['.home-classes [data-go]','University'],['.home-class >> nth=1','University'],['.home-week .home-agenda-date >> nth=0','Calendar'],['.home-week .home-head [data-go]','Calendar'],['.home-next','Calendar']]){await home();await L(q).click();assert.equal(await at(),to,q);}
 await home();await L('.home-week [data-home-task-done="w3"]').click();assert.equal(await at(),'Home');
 // What needs you.
 assert.match(await L('.home-needs').innerText(),/Needs you[\s\S]*(Pay your Mastercard statement|Pay Mastercard)[\s\S]*\$350\.00 · (due in )?6 days[\s\S]*(2 purchases need a label|Label 2 purchases)[\s\S]*\$14\.66/);
 await L('[data-home-need="card"]').click();await p.locator('#cardDialog').waitFor();assert.equal(await at(),'Finances');await p.locator('[data-card-close]').click();
 await home();await L('[data-home-need="label"]').click();await p.clock.runFor(700);await p.locator('#bankEditor').waitFor();assert.equal(await p.locator('#bankEditor [name=amount]').inputValue(),'14.66');await p.locator('#bankEditor [data-bank-close]').first().click();
 await get(()=>{state.transactions.push({id:'m',type:'Expense',title:'Snack',category:'Food',amount:3,date:'2027-01-12',repeat:'Once',end:''});state.balanceCorrections=[{id:'k',account:'Chequing',action:'set',amount:800,set:80000,cents:-31510,date:'2027-01-12',at:'2027-01-12T15:00:00.000Z',note:''}];});await home();
 await L('[data-home-need="account"]').click();await p.locator('#transactionHistoryDialog').waitFor();assert.match(await p.locator('#transactionHistoryDialog').innerText(),/Snack/);await get(()=>{$('transactionHistoryDialog').close();txAccount='All'});
 // Left open: the countdown moves, finished events go, a trip gives way, long links wrap and "All" is not a label.
 await get(()=>{const g=(id,title,date,time,endTime,notes='',endDate=date)=>({id,calendarId:'g',calendarName:'Main',kind:'event',color:'#4285f4',title,date,time,endDate,endTime,calendar:'Main',notes,all:!time,link:''});window.fetch=()=>new Promise(()=>{});window.calendarCheck=()=>{};
  googleCalendars=[{id:'g',summary:'Main',backgroundColor:'#4285f4',accessRole:'owner'}];googleVisible=new Set(['g']);const link='https://meet.example/j/'+'abcdefghij'.repeat(9);
  homeAgendaRows=[g('t','Trip','2027-01-12','09:00','18:00','','2027-01-16'),g('o','Finished','2027-01-13','08:00','09:00'),g('n','Lecture','2027-01-13','11:30','12:00',link),g('m','Gym','2027-01-13','13:30','14:00',link),g('x','Morrow','2027-01-14','09:00','10:00',link)];
  state.calendar=[];state.work.push({id:'z',title:'No label',date:'2027-01-15',status:'To do',category:'All'});});
 const up=()=>L('.home-next').innerText(),later=()=>L('.home-week').innerText(),start=await get(()=>Date.now()),wait=async m=>{await p.clock.setSystemTime(new Date(start+m*6e4));await p.clock.runFor(16000)};
 await home();assert.match(await up(),/in (29|30) min[\s\S]*Lecture/i);assert.match(await later(),/Trip/);assert.doesNotMatch(await later(),/Finished|To Do · All/);await fits();
 await get(()=>{window.held=document.querySelector('.home-next')});await wait(10);assert.match(await up(),/in (19|20) min/i,'counts down');assert.equal(await get(()=>held.isConnected),true,'only the countdown changes');await L('.home-next').focus();await wait(75);assert.match(await up(),/Gym/);assert.doesNotMatch(await later(),/Lecture/);assert.equal(await get(()=>!!document.activeElement.closest('.home-week')),true,'keeps your place');
 await p.clock.setSystemTime(new Date('2027-01-14T05:10:00Z'));await p.clock.runFor(16000);assert.match(await up(),width<=760?/Morrow/:/Morrow[\s\S]*Today/);assert.match(await L('.home-tasks').innerText(),/Past due/);assert.match(await L('.agenda-today').first().innerText(),/14/);
 await p.clock.setSystemTime(new Date(start));
 // Only a trip left: it shows with both dates.
 await get(()=>{homeAgendaRows=homeAgendaRows.slice(0,1);state.courses.forEach(c=>delete c.finalExamDateTime)});await home();assert.match(await up(),/On now[\s\S]*Jan 12, 9:00 AM – Jan 16, 6:00 PM/);
 // Google still connecting, failed, or disconnected is never reported as an empty week.
 for(const [what,set,want] of [['connecting',()=>{googleToken='';googleRestoring=true},/Connecting to Google Calendar/],['failed',()=>{googleRestoring=false;googleToken='t';homeAgendaStatus='Unable to load Google Calendar events.'},/Unable to load/],['lost',()=>{googleToken='';calendarPreference=()=>({enabled:true})},/isn’t connected right now/]]){await get(()=>{resetHomeAgenda();state.work=[];state.university=[]});await get(set);await home();const w=await later();assert.match(w,want,what);assert.doesNotMatch(w,/No calendar events|Connect Google/,what);}
 await get(()=>{calendarPreference=()=>null;googleToken='t';homeAgendaStatus='Next 7 days, including today.'});
 // With nothing to do and nothing saved, it stays calm.
 await get(()=>{Object.assign(state,{transactions:[],balanceCorrections:[],cardDue:undefined,work:[],calendar:[],university:[],courses:[],vehicle:[]})});await home();assert.equal(await L('.home-needs').count()+await L('.home-next').count(),0);assert.match(await L('.home-page').innerText(),/Add transactions in Finances[\s\S]*No calendar events[\s\S]*Nothing due today[\s\S]*Add a class[\s\S]*Not added yet/);await fits();await shot('empty');
 assert.deepEqual(errors,[]);await p.close();console.log('PASS '+name);
}
(async()=>{const b=await chromium.launch();await Promise.all([['phone',390,844,false],['small',320,640,true],['computer',1440,900,false],['tablet',1100,800,true]].map(a=>run(b,...a).catch(e=>{console.error('FAIL '+a[0]+': '+e.message.slice(0,700));process.exitCode=1;})));await b.close()})();
