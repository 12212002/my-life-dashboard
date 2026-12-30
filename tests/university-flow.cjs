// University: every class at once, one class, autosave with Undo, what-if grades, class links, school dates on Home and Calendar.
const {chromium}=require('playwright'),assert=require('assert/strict'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'},OUT=process.env.OUT;
const seed=()=>{
 const a=(id,courseId,title,weight,grade,date='')=>({id,courseId,course:state.courses.find(c=>c.id===courseId).title,semesterId:'s',title,weight,grade,date});
 const c=(id,title,finalWeight,o={})=>({id,semesterId:'s',title,finalWeight,passingTarget:70,finalGrade:null,...o});
 state.semesters=[{id:'old',title:'Fall 2026'},{id:'s',title:'Winter 2027'}];
 state.courses=[c('fin','FIN 3000 Finance',40,{link:'https://school.test/fin',finalExamDateTime:'2027-03-20T09:00',custom:'keep'}),c('mkt','MKT 2100 Marketing',30,{link:'https://school.test/mkt',finalExamDateTime:'2027-03-24T14:00'}),c('bio','BIO 1010 Biology',35),c('eng','ENGL 1100 Writing',0,{link:'javascript:alert(1)'}),c('his','HIST 1200 <b>History</b>',50,{passingTarget:90,finalExamDateTime:'2027-03-02T09:00'})];
 state.university=[a('f1','fin','Quiz 1',10,82,'2027-01-20'),a('f2','fin','Midterm',30,74.5,'2027-02-10'),a('f3','fin','Case study',20,null,'2027-03-05'),a('m1','mkt','Proposal',25,88,'2027-02-01'),a('m2','mkt','Group project',45,null,'2027-03-12'),a('b1','bio','Lab report',20,64,'2027-02-02'),a('b2','bio','Lab test',20,null,'2027-02-26'),a('e1','eng','Essay 1',50,79,'2027-02-08'),a('e2','eng','Essay 2',50,null,'2027-03-01'),a('h1','his','Paper',50,60,'2027-02-03')];
 state.aiConsent=true;state.transactions=[];state.work=[];state.calendar=[];semesterId='s';courseFilter='';
};
async function run(browser,width,height,phone,look){
 const x=await browser.newContext({viewport:{width,height},hasTouch:phone,isMobile:phone,deviceScaleFactor:OUT?2:1,reducedMotion:'reduce',timezoneId:'America/Toronto'}),p=await x.newPage(),errors=[];p.setDefaultTimeout(5000);p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);return u.host==='dashboard.test'&&fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]}):r.abort()});
 await p.clock.install({time:new Date('2027-02-28T15:00:00Z')});await p.goto('https://dashboard.test/');
 await p.evaluate(()=>{googleOwner='fixture';cloudReady=true;accessOwner=true;window.saves=0;cloudSave=async()=>{window.saves++};calendarBackend=async()=>({state:'off',trips:[]});});
 await p.evaluate(seed);await p.evaluate(l=>{Object.assign(state,l);document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');page='University';render()},look);
 const get=(f,a)=>p.evaluate(f,a),L=(q,o)=>p.locator(q,o),shot=n=>OUT&&p.screenshot({path:path.join(OUT,`uni-${n}-${width}${look.theme==='dark'?'d':''}.png`),fullPage:true}),press=async q=>{await L(q).first().evaluate(e=>e.scrollIntoView({block:'center'}));await L(q).first().click();await p.clock.runFor(200)};
 const fit=async n=>{const r=await get(()=>({side:document.documentElement.scrollWidth-innerWidth,squashed:[...document.querySelectorAll('.uni-name')].filter(e=>e.offsetParent&&e.offsetWidth<100).length,wide:[...document.querySelectorAll('.uni-grade input')].filter(e=>e.offsetWidth>90).length,small:[...document.querySelectorAll('.uni button,.uni a,.uni input,.uni select,.uni summary,#uniDialog[open] :is(button,input,select)')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<43.5).map(e=>e.outerHTML.slice(0,90)),clip:[...document.querySelectorAll('.uni button,.uni a')].filter(e=>e.offsetParent&&!e.closest('.uni-strip')&&e.scrollWidth>e.clientWidth+1).map(e=>e.outerHTML.slice(0,90))}));assert.deepEqual(r,{side:0,squashed:0,wide:0,small:[],clip:[]},n)};
 const A=n=>get(n=>state.university.find(a=>a.id===n),n),C=n=>get(n=>state.courses.find(a=>a.id===n),n);

 // Every class at once, soonest exam first, with nothing saved by looking.
 assert.equal(await L('.uni-tile').count(),5);assert.match(await L('.uni-tile').first().innerText(),/<b>History<\/b>/);assert.equal(await L('.uni b b').count(),0);
 assert.match(await L('.uni-tile',{hasText:'Finance'}).innerText(),/76\.38%[\s\S]*on the final gets you 70%/);
 assert.match(await L('.uni-tile',{hasText:'History'}).innerText(),/90% is out of reach/);assert.match(await L('.uni-tile',{hasText:'Writing'}).innerText(),/No final exam/);
 assert.match(await L('.uni-overall').innerText(),/73\.4[78]%/);
 assert.equal(await L('.uni-quick:visible').count(),phone?0:2,'links only where there is a safe link');
 if(phone)assert((await L('.uni-tiles').boundingBox()).height<460,'classes fit one screen');
 assert.match(await L('.uni-pair').innerText(),/Due next[\s\S]*Essay 2[\s\S]*Tomorrow[\s\S]*Final exam[\s\S]*Did you get this back\?[\s\S]*Lab test/);
 assert.equal(await get(()=>saves),0);await fit('overview');await shot('all');

 // A grade saves when you leave the box, even if you leave by pressing something. Undo removes it.
 const lab='[data-uni-grade="a:b2"]';
 await L(lab).fill('150');await L(lab).press('Enter');await p.clock.runFor(200);assert.match(await L('.uni-problem').innerText(),/0 to 100/);assert.equal(await L(lab).inputValue(),'150');assert.equal((await A('b2')).grade,null);
 await get(()=>render());assert.equal(await L(lab).inputValue(),'150','typed text survives a refresh');
 await L(lab).fill('70.5');await L('.uni-tile',{hasText:'Biology'}).locator('button').click();await p.clock.runFor(200);
 assert.equal((await A('b2')).grade,70.5);assert.match(await L('.uni-course h2').innerText(),/Biology/,'the press still counted');
 await L('.ml-undo button, #mlUndo button, button:has-text("Undo")').first().click();await p.clock.runFor(200);assert.equal((await A('b2')).grade,null);

 // One class, with the rest still in view.
 await press('.uni-strip [data-id="fin"]');assert.equal(await L('.uni-strip button').count(),5);assert(await L('.uni-strip').evaluate(e=>e.scrollWidth<=innerWidth+1),'five classes fit in the row');
 const link=L('.uni-course .uni-link');assert.equal(await link.getAttribute('href'),'https://school.test/fin');assert.equal(await link.getAttribute('target'),'_blank');assert.match(await link.getAttribute('rel'),/noopener/);
 // 8.2+22.35 earned of 40; 20 left at 76.375 => 15.275; (70-45.825)/40
 assert.match(await L('.uni-target.chosen').innerText(),/70%, your target\s*60\.44%/);assert.match(await L('.uni-side').innerText(),/30\.55% earned/);assert.match(await L('.uni-side').innerText(),/20 days/i);
 assert.equal(await L('.uni-target:visible').count(),1);await p.locator('.uni-panel summary').click();assert.equal(await L('.uni-target:visible').count(),4);assert.match(await L('.uni-panel').innerText(),/60%\s*35\.44%[\s\S]*80%\s*85\.44%/);
 await get(()=>render());assert.equal(await L('.uni-target:visible').count(),4,'stays open');await fit('class');await shot('class');

 // What if: numbers move, nothing is saved.
 const before=await get(()=>JSON.stringify([state.university,state.courses,saves]));
 await press('[data-uni=try]');await L('[data-uni-grade="a:f3"]').fill('100');assert.match(await L('.uni-figure').innerText(),/84\.25%/);assert(await get(()=>document.activeElement.dataset.uniGrade==='a:f3'));
 await L('[data-uni-grade="f:fin"]').fill('90');assert.match(await L('.uni-panel').innerText(),/Final grade[\s\S]*86\.55%/);await fit('what if');await shot('try');
 await press('[data-uni=try]');assert.equal(await get(()=>JSON.stringify([state.university,state.courses,saves])),before);assert.match(await L('.uni-figure').innerText(),/76\.38%/);

 // Edit the class: the link comes and goes, and everything else is kept.
 await press('[data-uni=course]');await fit('dialog');await shot('edit');
 await L('#uniDialog [name=link]').fill('not a link');await press('#uniDialog [type=submit]');assert.match(await L('#uniDialog .uni-problem').innerText(),/web address/);
 await L('#uniDialog [name=link]').fill('javascript:alert(1)');await press('#uniDialog [type=submit]');assert(await L('#uniDialog .uni-problem').isVisible());
 await L('#uniDialog [name=link]').fill('');await L('#uniDialog [name=title]').fill('FIN 3000');await press('#uniDialog [type=submit]');
 assert.equal(await L('.uni-course .uni-link').count(),0);assert.equal((await A('f1')).course,'FIN 3000');let c=await C('fin');assert.deepEqual([c.custom,c.finalExamDateTime,c.finalWeight,c.passingTarget,c.finalGrade],['keep','2027-03-20T09:00',40,70,null]);
 await press('[data-uni=course]');await L('#uniDialog [name=link]').fill('school.test/new');await L('#uniDialog [name=finalWeight]').fill('60');await press('#uniDialog [type=submit]');assert.match(await L('#uniDialog .uni-problem').innerText(),/over 100%/);
 await L('#uniDialog [name=finalWeight]').fill('40');await press('#uniDialog [type=submit]');assert.equal(await L('.uni-course .uni-link').getAttribute('href'),'https://school.test/new');

 // Add, edit and delete work; finish the class.
 await press('[data-uni=add-grade]');await L('#uniDialog [name=title]').fill('Bonus');await L('#uniDialog [name=weight]').fill('5');await press('#uniDialog [type=submit]');assert.match(await L('#uniDialog .uni-problem').innerText(),/over 100%/);await press('#uniDialog .uni-close');
 await press('.uni-dots[data-id="a:f3"]');assert.equal(await L('#uniDialog [name=date]').inputValue(),'2027-03-05');await L('#uniDialog [name=weight]').fill('15');await press('#uniDialog [type=submit]');assert.equal((await A('f3')).weight,15);
 await press('[data-uni=add-grade]');await L('#uniDialog [name=title]').fill('Bonus');await L('#uniDialog [name=weight]').fill('5');await L('#uniDialog [name=grade]').fill('0');await press('#uniDialog [type=submit]');
 let b=await get(()=>state.university.at(-1));assert.deepEqual([b.title,b.weight,b.grade,b.courseId,b.semesterId,b.course],['Bonus',5,0,'fin','s','FIN 3000']);
 await L('.uni-row',{hasText:'Bonus'}).locator('.uni-dots').click();await press('#uniDialog [data-uni=delete]');await L('.delete-overlay button:has-text("Delete"), .ml-confirm button:has-text("Delete")').last().click();await p.clock.runFor(800);assert.equal(await get(()=>state.university.some(a=>a.title==='Bonus')),false);
 await L('button:has-text("Undo")').first().click();await p.clock.runFor(400);assert.equal(await get(()=>state.university.some(a=>a.title==='Bonus')),true);
 await L('[data-uni-grade="a:f3"]').fill('80');await L('[data-uni-grade="a:f3"]').press('Enter');await p.clock.runFor(200);
 await L('[data-uni-grade="f:fin"]').fill('78');await L('[data-uni-grade="f:fin"]').press('Enter');await p.clock.runFor(200);
 // 8.2+22.35+12+0+31.2
 assert.match(await L('.uni-panel').innerText(),/Final grade[\s\S]*reached your 70% target\s*73\.75%/);assert.equal(await L('.uni-course .ml-done').count(),1);
 await press('.uni-dots[data-id="f:fin"]');await shot('exam');await L('#uniDialog [name=date]').fill('2027-03-21T10:30');await press('#uniDialog [type=submit]');assert.deepEqual([(await C('fin')).finalExamDateTime,(await C('fin')).finalGrade],['2027-03-21T10:30',78]);
 await press('.uni-dots[data-id="f:fin"]');await press('#uniDialog [data-uni=clear]');assert.equal((await C('fin')).finalGrade,null);assert.equal((await C('fin')).finalExamDateTime,'2027-03-21T10:30');
 await press('.uni-strip [data-id="his"]');assert.match(await L('.uni-target.chosen').innerText(),/Out of reach/);assert.match(await L('.uni-panel').innerText(),/need 120% on the final/);

 // All grades, semesters and + Add.
 await press('.uni-actions [data-uni=close]');assert.equal(await L('.uni-tile').count(),5);await press('[data-uni=list]');assert.equal(await L('.uni-row').count(),15);await press('.uni-chips [data-id=mkt]');assert.equal(await L('.uni-row').count(),3);await fit('all grades');await press('.uni-chips [data-id=""]');await shot('grades');
 await L('[data-uni-semester]').selectOption('+manage');await p.clock.runFor(100);assert.equal(await get(()=>semesterId),'s');await fit('semesters');await press('#uniDialog [data-uni=add-semester]');await L('#uniDialog [name=title]').fill('winter 2027');await press('#uniDialog [type=submit]');assert.match(await L('#uniDialog .uni-problem').innerText(),/already exists/);await L('#uniDialog [name=title]').fill('Summer');await press('#uniDialog [type=submit]');
 assert.match(await L('.uni-start').innerText(),/first class/);await press('.uni-start button');await L('#uniDialog [name=title]').fill('ART 1');await L('#uniDialog [name=credits]').fill('3');await press('#uniDialog [type=submit]');c=await get(()=>state.courses.at(-1));assert.deepEqual([c.title,c.finalWeight,c.passingTarget,c.credits,c.link],['ART 1',0,50,3,'']);
 await L('[data-uni-semester]').selectOption('s');await p.clock.runFor(100);assert.equal(await L('.uni-tile').count(),5);
 await press('.uni-top [data-uni=add]');assert.equal(await L('#uniDialog .uni-chips button').count(),3);await shot('add');await press('#uniDialog .uni-chips [data-id=class]');assert(await L('#uniDialog [name=link]').isVisible());await p.keyboard.press('Escape');assert.equal(await L('#uniDialog[open]').count(),0);
 // Credits weigh the semester average only once every class has them.
 const avg=await get(()=>{const l=state.courses.filter(c=>c.semesterId==='s'),one=Uni.semesterAverage(l).credits;l.forEach(c=>c.credits=c.id==='his'?6:3);const all=Uni.semesterAverage(l);l.forEach(c=>delete c.credits);return [one,all.credits,all.average,(all.rows.reduce((s,r)=>s+r.average*(r.c.id==='his'?6:3),0))/18]});assert.equal(avg[0],false);assert.equal(avg[1],true);assert(Math.abs(avg[2]-avg[3])<1e-9);

 // Home and Calendar show ungraded work and exams, and open the class.
 await get(()=>{courseFilter='';go('Home')});await p.clock.runFor(200);assert.equal(await L('.home-agenda-school').count(),2);assert.match(await L('.home-agenda-school').last().innerText(),/Final exam[\s\S]*History[\s\S]*9:00/);assert.equal(await get(()=>homeUpcoming().filter(a=>!a.homeTask).length),0);await shot('home');
 await L('.home-agenda-school').first().click();await p.clock.runFor(200);assert.equal(await get(()=>page),'University');assert.match(await L('.uni-course h2').innerText(),/Writing/);assert.equal(await L('.uni-course .uni-link').count(),0,'unsafe link ignored');
 await get(()=>{go('Calendar');calView='Month';calAnchor='2027-03-01';render()});await p.clock.runFor(200);assert((await L('#content button[data-open-course]').count())>=4);await shot('calendar');await L('#content button[data-open-course=mkt]').first().click();await p.clock.runFor(200);assert.match(await L('.uni-course h2').innerText(),/Marketing/);
 // Too much weight from older data is explained, and signing out clears everything typed.
 await get(()=>{state.courses.find(c=>c.id==='mkt').finalWeight=60;render()});assert.match(await L('.uni-panel').innerText(),/more than 100%/);
 await L('[data-uni-grade="a:m2"]').fill('12');await get(()=>{Uni.reset();render()});assert.equal(await L('[data-uni-grade="a:m2"]').inputValue(),'');
 assert.deepEqual(errors,[]);await x.close();console.log('PASS University '+width+' '+(look.theme||'light')+' '+(look.colours||'eclipse'));
}
(async()=>{const b=await chromium.launch(),rs=await Promise.allSettled([run(b,390,844,true,{theme:'light'}),run(b,360,740,true,{theme:'dark'}),run(b,1280,800,false,{theme:'light'}),run(b,1100,800,false,{theme:'dark'})]);await b.close();const bad=rs.filter(r=>r.status==='rejected');bad.forEach(r=>console.error(String(r.reason.stack).slice(0,900)));process.exit(bad.length?1:0)})();
