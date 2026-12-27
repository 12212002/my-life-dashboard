// Every page has the movements that suit it. Offline, made-up data. Run: node tests/moves-areas-flow.cjs [screenshot folder]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),out=process.argv[2],types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'};
async function run(browser,name,width,height,still){
 const phone=width<700,moves=!still,page=await browser.newPage({viewport:{width,height},timezoneId:'America/Toronto',reducedMotion:still?'reduce':'no-preference',hasTouch:phone});page.setDefaultTimeout(5000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
  return u.host==='dashboard.test'&&fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]||'text/plain'}):r.abort();});
 await page.goto('https://dashboard.test/');
 await page.evaluate(()=>{googleOwner='fixture';cloudReady=true;accessOwner=true;cloudSave=async()=>{};calendarBackend=async()=>({state:'off',trips:[]});const day=easternToday();
  Object.assign(state,{aiConsent:true,semesters:[{id:'s',title:'Fall'}],courses:[{id:'c',title:'Biology',semesterId:'s',finalWeight:0}],university:[{id:'g',title:'Quiz',courseId:'c',semesterId:'s',weight:20,grade:80,date:''}],
   calendar:[{id:'e',title:'Haircut',date:day,time:'',notes:''}],accountOpening:{cutoff:'2026-06-01',balances:{Chequing:100000,'Budget account':20000,Mastercard:0}},links:[{id:'l1',title:'Mail',url:'https://a.example',category:'General'}],
   transactions:['Food','Gas','Food'].map((category,i)=>({id:'t'+i,title:category+i,type:'Expense',category,amount:10+i,date:day,repeat:'Once',end:''})),
   work:['Cherry','Apple'].map((title,i)=>({id:'w'+i,title,date:day,category:i?'Work':'Personal',status:'To do',notes:'',priority:'Normal'})),
   workspace:{'workspaceFinalTest.pages':JSON.stringify(['One','Two'].map((name,i)=>({id:'p'+i,name,heading:name,description:'',elements:[]})))}});semesterId='s';
  Object.assign(state,TodoModel.open(state,'fixture').project());
  document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');render();
  window.after=async(act,read)=>{act();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return read()};window.has=id=>document.getAnimations().some(a=>a.id===id);});
 const get=(f,a)=>page.evaluate(f,a),settle=()=>page.waitForTimeout(450);
 // Home: finishing a task offers undo.
 await get(()=>go('Home'));await page.locator('[data-home-task-done="w0"]').click();await page.getByText('Task completed.').waitFor();assert.equal(await get(()=>state.work.find(x=>x.id==='w0').status),'Done');
 await page.locator('#toast button').click();await page.getByText('Task reopened.').waitFor();assert.equal(await get(()=>state.work.find(x=>x.id==='w0').status),'To do');
 // Finances: filtering moves the rows that stay.
 await get(()=>go('Finances'));await settle();const rows=()=>get(()=>$('txRecentRows').scrollIntoView({block:'center',behavior:'instant'}));await rows();
 assert.equal(await get(()=>after(()=>document.querySelector('[data-tx-filter="Food"]').click(),()=>has('ml-row'))),moves,'filter');await settle();await rows();
 assert.equal(await get(()=>after(()=>document.querySelector('[data-clear-tx]').click(),()=>has('ml-row'))),moves,'clear filter');await settle();
 // Correct balance: the highlight slides.
 if(await get(()=>!!document.querySelector('[data-correct-balance],[data-bank-correct]'))){await get(()=>document.querySelector('[data-correct-balance],[data-bank-correct]').click());await settle();
  assert.equal(await get(()=>after(()=>document.querySelector('#correctionDialog [data-mode=payment]').click(),()=>!!document.querySelector('#correctionDialog .ml-pill'))),moves,'correction');await settle();await get(()=>document.querySelector('[data-correction-close]').click());}else errors.push('no correction button');
 // University: averages roll when a grade changes.
 await get(()=>go('University'));await settle();assert.equal(await get(()=>after(()=>{state.university[0].grade=95;render()},()=>!!document.querySelector('#content td .ml-wheel'))),moves,'average');await page.waitForTimeout(700);assert.match(await page.locator('#content tr',{has:page.locator('[data-edit="courses:c"]')}).innerText(),/95\.00%/);
 // Calendar: Today slides back the way you came, and event icons show their names under a mouse.
 await get(()=>go('Calendar'));await settle();await get(()=>document.querySelector('[data-cal="1"]').click());await settle();
 assert.equal(await get(()=>after(()=>document.querySelector('[data-cal="today"]').click(),()=>{const a=document.getAnimations().find(a=>a.id==='ml-slide');return a?a.effect.getKeyframes()[0].transform:''})),moves?'translateX(-36px)':'');await settle();
 for(const v of ['Month','Week']){assert.equal(await get(v=>after(()=>document.querySelector('[data-cal-view='+v+']').click(),()=>!!document.querySelector('[data-cal-view='+v+']>.ml-pill')),v),moves,v);await settle();}
 await page.locator('#content').getByText('Haircut').first().click();const edit=page.locator('.google-details-toolbar button').first();await edit.waitFor();const narrow=(await edit.boundingBox()).width;
 if(!phone){await edit.hover();await settle();assert((await edit.boundingBox()).width>narrow+40,'icon name');if(out&&moves)await page.screenshot({path:path.join(out,'event-icons.png')});}await page.keyboard.press('Escape');
 // To Do: counts roll, and a space opens in the column under a dragged task.
 await get(()=>go('To Do'));await settle();
 if(!phone){assert.equal(await get(async()=>{document.querySelector('[data-card=w0] .sb-check').click();for(let i=0;i<20;i++){await new Promise(r=>requestAnimationFrame(r));if(document.querySelector('#td .ml-wheel'))return true}return false}),moves,'count');await page.waitForTimeout(700);assert.equal(await page.locator('[data-count="To do"]').innerText(),'1');
  const space=await get(()=>{const dt=new DataTransfer(),a=document.querySelector('.sb-card'),b=document.querySelector('[data-simple="In progress"]');for(const [el,t] of [[a,'dragstart'],[b,'dragover']])el.dispatchEvent(new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer:dt}));return [getComputedStyle(b,'::before').content,a.offsetHeight+'px',document.querySelector('#td').style.getPropertyValue('--gap')]});
  assert.equal(space[0],'""');assert.equal(space[1],space[2]);await settle();if(out&&moves)await page.screenshot({path:path.join(out,'drag-space.png')});await get(()=>document.querySelector('.sb-card').dispatchEvent(new DragEvent('dragend',{bubbles:true})));assert.equal(await get(()=>!!document.querySelector('.sb-lane.drop')),false);}
 // The full board's calendar arrows slide.
 await get(()=>{localStorage.setItem('mylife.todo.1.fixture',JSON.stringify({view:'Calendar',simple:1}));Todo.clear();go('Home');go('To Do')});await settle();
 assert.equal(await get(()=>after(()=>document.querySelector('#td [title=Next]').click(),()=>has('ml-slide'))),moves,'planner arrows');await settle();
 // Workspace: tabs and their tools slide, and nothing is left behind.
 await get(()=>go('Workspace'));const frame=page.frameLocator('#workspaceFrame');await frame.locator('.tab-button[data-tab=p1]').waitFor();const f=page.frames().find(x=>x.url().includes('workspace.html'));await settle();
 assert.equal(await f.evaluate(async()=>{document.querySelector('[data-tab=p1]').click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return !!document.querySelector('.tab-pill')&&document.getAnimations().length>1}),moves,'workspace');await settle();
 assert.deepEqual(await f.evaluate(()=>[document.querySelectorAll('.tab-pill').length,document.querySelector('.tab-button.active').textContent]),[0,'Two']);
 assert.deepEqual(errors,[]);console.log('PASS',name);await page.close();
}
(async()=>{const b=await chromium.launch();try{await Promise.all([run(b,'desktop',1280,900),run(b,'phone',390,844),run(b,'still',1280,900,true)])}catch(e){console.error(String(e.stack).slice(0,1300));process.exitCode=1}finally{await b.close()}})();
