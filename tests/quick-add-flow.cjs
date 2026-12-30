// Synthetic data, offline only. Run: node tests/quick-add-flow.cjs [screenshot folder]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),out=process.argv[2];
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'};
const calendars=[{id:'read',summary:'Holidays',accessRole:'reader'},{id:'me',summary:'My calendar',accessRole:'owner',primary:true}];
async function run(browser,name,width,height){
 const page=await browser.newPage({viewport:{width,height},timezoneId:'America/Toronto'});page.setDefaultTimeout(5000);const errors=[],google=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{
  const q=r.request(),u=new URL(q.url());
  if(u.host==='www.googleapis.com'){if(q.method()==='POST')google.push({path:u.pathname,body:q.postDataJSON()});return r.fulfill({json:q.method()==='POST'?{id:'g1'}:{items:u.pathname.endsWith('calendarList')?calendars:[]},headers:{'access-control-allow-origin':'*'}});}
  const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
  return u.host==='dashboard.test'&&fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]||'text/plain'}):r.abort();
 });
 await page.clock.install({time:new Date('2026-06-15T16:00:00Z')});
 await page.goto('https://dashboard.test/');
 assert(!await page.locator('#quickAdd').isVisible(),'hidden before sign-in');
 await page.evaluate(()=>{
  googleOwner='fixture';cloudReady=true;accessOwner=true;state.departHidden=false;window.saves=0;window.cloudShape=v=>{if(v===undefined)throw Error('undefined value');if(Array.isArray(v)&&v.some(Array.isArray))throw Error('Nested arrays are not supported');if(v&&typeof v==='object')Object.values(v).forEach(cloudShape);};cloudSave=async d=>{if(window.failSave)throw Error('offline');cloudShape(d);saves++;window.saved=d};
  Object.assign(state,{aiConsent:true,monthlySpendingBudget:400,accountOpening:{cutoff:'2026-06-01',balances:{Chequing:100000,'Budget account':20000,Mastercard:0}},
   semesters:[{id:'s1',title:'Summer'}],courses:[{id:'c1',semesterId:'s1',title:'Statistics',finalWeight:40,finalGrade:null}],
   university:[{id:'a1',semesterId:'s1',courseId:'c1',course:'Statistics',title:'Quiz',weight:10,grade:null,date:'2026-06-20'}]});
  migrateUniversity();document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');render();
 });
 const D=page.locator('#quickAddDialog'),add=()=>page.locator('#quickAdd').click(),kind=k=>D.locator('[data-qa-kind="'+k+'"]').click();
 const fill=(n,v)=>D.locator('[name="'+n+'"]').fill(v),pick=(n,v)=>D.locator('[name="'+n+'"]').selectOption(v),submit=()=>D.locator('.qa-save').click();
 const err=()=>D.locator('.qa-error').innerText(),gone=()=>D.waitFor({state:'hidden',timeout:3000}).catch(async()=>{throw Error('Not saved: '+await err())}),get=f=>page.evaluate(f);
 const shot=n=>out&&page.screenshot({path:path.join(out,name+'-'+n+'.png')});
 // The button is reachable on every page and overlaps neither the AI button nor the To Do switcher.
 for(const p of ['Home','University','To Do','Calendar','Finances','Vehicle','Smart Depart','Workspace','Settings']){
  await page.evaluate(x=>go(x),p);await page.waitForTimeout(80);
  assert(await get(()=>{const b=$('quickAdd'),r=b.getBoundingClientRect(),a=$('mylifeAiOpen').getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
   return b.contains(t)&&(r.right<=a.left||r.bottom<=a.top)&&document.documentElement.scrollWidth<=innerWidth;}),p+' button');
  if(p==='To Do')await shot('todo');
 }
 await page.evaluate(()=>go('Home'));await shot('home');
 // Spending: errors first, then a save that moves the right balance.
 await add();await submit();assert.equal(await err(),'Enter an amount.');
 await fill('amount','12.50');await submit();assert.equal(await err(),'Choose what it was for.');
 await D.locator('[data-qa-category=Food]').click();await submit();assert.equal(await err(),'Choose how you paid.');
 await fill('amount','-5');await pick('account','Mastercard');await submit();assert.match(await err(),/above zero/);
 assert.equal(await get(()=>saves),0,'nothing saved on errors');
 await fill('amount','12.50');await shot('spending');await submit();await gone();
 assert.deepEqual(await get(()=>{const {id,addedAt,...t}=saved.transactions[0];return [saves,t,displayBalances(today()).balances.Mastercard,page]}),
  [1,{type:'Expense',title:'Food',amount:12.5,category:'Food',date:'2026-06-15',repeat:'Once',end:'',account:'Mastercard'},1250,'Home']);
 assert.match(await page.locator('#toast').innerText(),/\$12\.50 saved to Food/);await shot('saved');
 await add();assert.equal(await D.locator('[name=account]').inputValue(),'Mastercard','remembers account');
 // Full form hand-off.
 await D.locator('[data-qa-full]').click();assert(await page.locator('#bankEditor').isVisible());await page.keyboard.press('Escape');
 // Task: a failed save keeps the form and the typed text.
 await page.evaluate(()=>go('Home'));await add();await kind('Task');await submit();assert.equal(await err(),'Enter what needs doing.');
 await fill('title','Call the bank');await D.locator('[data-qa-day="1"]').click();
 await page.evaluate(()=>window.failSave=true);await submit();await D.locator('.qa-error').waitFor();
 assert.match(await err(),/could not be confirmed/);assert.equal(await D.locator('[name=title]').inputValue(),'Call the bank');
 assert.equal(await get(()=>state.work.length),0,'rolled back');await page.evaluate(()=>window.failSave=false);
 await shot('task');await submit();await gone();
 assert.deepEqual(await get(()=>[saved.work.length,saved.work[0].title,saved.work[0].date,saved.work[0].status,saved.work[0].category]),[1,'Call the bank','2026-06-16','To do','Personal']);
 assert(await page.locator('#content').getByText('Call the bank').isVisible(),'shown on Home');
 await page.evaluate(()=>go('To Do'));await page.waitForTimeout(80);await add();await fill('title','Second');await submit();await gone();
 assert(await page.locator('#content').getByText('Second').isVisible(),'shown on the board');
 // Local event.
 await page.evaluate(()=>go('Calendar'));await add();assert(await D.getByText('isn’t connected').isVisible());
 await fill('title','Picnic');await submit();await gone();
 assert.deepEqual(await get(()=>{const {id,...e}=saved.calendar[0];return e}),{title:'Picnic',date:'2026-06-15',time:'',notes:'',description:''});
 // Google events: timed with the default hour, bad end time, and all day.
 await page.evaluate(calendars=>{googleToken='t';googleExpiry=Date.now()+3e6;googlePersistent=false;googleCalendars=calendars;googleVisible=new Set(['me']);go('Home')},calendars);
 await add();await kind('Event');assert.deepEqual(await D.locator('[name=calendar] option').allInnerTexts(),['My calendar','MyLife only']);
 await fill('title','Dentist');await fill('time','23:30');await shot('event');await fill('end','22:00');await submit();assert.match(await err(),/after the start/);
 await fill('end','');await submit();await gone();
 await add();await kind('Event');await fill('title','Trip');await submit();await gone();
 assert.deepEqual(google.map(g=>[g.path,g.body.summary,Date.parse(g.body.start.dateTime)||g.body.start.date,Date.parse(g.body.end.dateTime)||g.body.end.date]),
  [['/calendar/v3/calendars/me/events','Dentist',Date.parse('2026-06-15T23:30-04:00'),Date.parse('2026-06-16T00:30-04:00')],['/calendar/v3/calendars/me/events','Trip','2026-06-15','2026-06-16']]);
 assert.equal(await get(()=>[state.calendar.length,googleBusy].join()),'1,false');
 // Grades: listed item, new item over 100%, new item, final exam.
 await page.evaluate(()=>go('University'));await add();await fill('grade','120');await submit();assert.match(await err(),/0 to 100/);
 await fill('grade','80');await shot('grade');await submit();await gone();assert.equal(await get(()=>saved.university[0].grade),80);
 await add();await pick('entry','new');await fill('title','Essay');await fill('weight','60');await fill('grade','70');await submit();assert.match(await err(),/over 100%/);
 await fill('weight','20');await submit();await gone();assert.deepEqual(await get(()=>[saved.university.length,saved.university[1].weight,saved.university[1].course]),[2,20,'Statistics']);
 // New work can be added with a due date before it has a grade.
 await add();await pick('entry','new');await fill('title','Report');await fill('weight','5');await fill('date','2026-07-01');await submit();await gone();assert.deepEqual(await get(()=>{const x=saved.university.pop();state.university.pop();return [x.title,x.weight,x.date,x.grade]}),['Report',5,'2026-07-01',null]);
 await add();await pick('entry','f:c1');await fill('grade','65');await submit();await gone();assert.equal(await get(()=>saved.courses[0].finalGrade),65);
 await page.evaluate(()=>{state.theme='dark';render()});await add();await kind('Spending');await shot('dark');
 // Text is escaped, Escape closes, and signing out closes the dialog.
 await page.keyboard.press('Escape');await page.evaluate(()=>{state.courses[0].title='<img src=x onerror=boom()>';state.courses[0].finalGrade=null});
 await add();await kind('Grade');assert.equal(await D.locator('img').count(),0);
 await page.evaluate(()=>{QuickAdd.close();cloudReady=false});assert(!await D.isVisible());
 await add();assert(!await D.isVisible(),'cannot open signed out');
 assert.deepEqual(errors,[]);console.log('PASS '+name);await page.close();
}
(async()=>{const browser=await chromium.launch();try{await Promise.all([run(browser,'phone',390,844),run(browser,'small',360,640),run(browser,'desktop',1440,900)]);}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
