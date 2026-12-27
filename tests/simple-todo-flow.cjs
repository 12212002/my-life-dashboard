// The simple To Do board. Offline, made-up data. Run: node tests/simple-todo-flow.cjs [screenshot folder]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),out=process.argv[2],types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'};
async function run(browser,name,width,height,dark){
 const phone=width<760,page=await browser.newPage({viewport:{width,height},timezoneId:'America/Toronto',hasTouch:phone,deviceScaleFactor:out?2:1});page.setDefaultTimeout(5000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.clock.install({time:new Date('2027-01-16T15:00:00Z')});
 await page.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
  return u.host==='dashboard.test'&&fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]||'text/plain'}):r.abort();});
 await page.goto('https://dashboard.test/');
 await page.evaluate(dark=>{googleOwner='fixture';cloudReady=true;accessOwner=true;window.saves=0;cloudSave=async()=>{saves++};
  // Someone who last used the old board, with tasks on two boards and in the Inbox.
  localStorage.setItem('mylife.todo.1.fixture',JSON.stringify({view:'Table',panels:['Planner']}));
  const t=(id,title,date,category,status='To do',x={})=>({id,title,date,category,status,notes:'',priority:'Normal',...x});
  Object.assign(state,{aiConsent:true,theme:dark?'dark':'light',work:[t('a','Return library books','2027-01-15','Personal'),t('b','Study for the stats quiz','2027-01-18','Work','To do',{notes:'Chapters 4 to 6',priority:'High'}),t('c','Submit timesheet','2027-01-19','Work'),t('e','Renew passport','2027-03-01','Personal'),
   t('f','Finish lab report','2027-01-16','Work','In progress'),t('g','Book study room','','All','Waiting'),...Array.from({length:12},(_,i)=>t('z'+i,'Finished '+i,'','Personal','Done'))]});
  const u=TodoModel.open(state,'fixture'),b=TodoModel.board('Car',u.t.groups[0].id,'car');u.t.boards.push(b);u.t.lists.push({id:'soon',name:'Soon',board:'car'});
  const oil=u.add('Oil change','soon',undefined,{date:'2027-01-22'});Object.assign(u.meta(oil),{repeat:'Monthly',anchor:'2027-01-22',time:'09:30',checks:[{id:'k',name:'Steps',items:[{id:'i',name:'Book it',done:true},{id:'j',name:'Drive there',done:false}]}]});
  u.add('Call the dentist','inbox',undefined,{date:'2027-01-16'});const old=u.add('Old idea','lane-0');u.meta(old).archived=true;Object.assign(state,u.project());
  document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');window.before=JSON.stringify([state.work,state.todo]);go('To Do');},!!dark);
 const get=(f,a)=>page.evaluate(f,a),snap=async n=>{if(out)await page.screenshot({path:path.join(out,name+'-'+n+'.png')})},btn=n=>page.locator('#td').getByRole('button',{name:n});
 const task=t=>get(t=>{const a=[...state.work,...state.todo.parked].find(x=>x.title===t);return a&&{...a,meta:state.todo.meta[a.id]}},t);
 const col=s=>get(s=>[...document.querySelectorAll('[data-simple="'+s+'"] .sb-title')].map(x=>x.textContent),s),tab=async n=>{if(phone)await btn(new RegExp('^'+n+' \\d+$')).click()};
 const pills=q=>get(q=>new Promise(r=>{document.querySelector(q).click();requestAnimationFrame(()=>requestAnimationFrame(()=>{const x=document.querySelector('.ml-pill');r(x?x.parentElement.textContent+(new DOMMatrix(getComputedStyle(x).transform).e<0?' from the left':' from the right'):'none')}))}),q);
 // Opening it shows every task and changes nothing.
 assert.deepEqual(await get(()=>[...document.querySelectorAll('[data-simple="To do"] :is(.sb-group,.sb-title)')].map(x=>x.textContent)),['Overdue','Return library books','Today','Call the dentist','This week','Study for the stats quiz','Submit timesheet','Oil change','Later','Renew passport']);
 assert.deepEqual(await col('In progress'),['Finish lab report','Book study room']);assert.equal(await get(()=>JSON.stringify([state.work,state.todo])===before&&saves),0);
 assert.equal(await get(()=>document.documentElement.scrollWidth<=innerWidth),true,'no sideways scrolling');await snap('board');
 // Ten finished tasks, then the rest.
 await btn(phone?/^Done 12$/:/^Show 12 finished tasks$/).click();assert.equal((await col('Done')).length,10);await snap('done');await btn('Show 2 more').click();assert.equal((await col('Done')).length,12);if(!phone)await btn('Hide finished tasks').click();
 await tab('To do');
 // Editing keeps everything the short form doesn't show.
 const oil=await task('Oil change');await btn('Edit Oil change').click();await snap('form');await page.locator('dialog [name=notes]').fill('Ask about tires');await page.getByRole('button',{name:'Save',exact:true}).click();await page.locator('dialog.td').waitFor({state:'detached'});
 const oil2=await task('Oil change');assert.equal(oil2.notes,'Ask about tires');for(const k of ['repeat','anchor','time','checks','list'])assert.deepEqual(oil2.meta[k],oil.meta[k],k);
 // Saving without a change writes nothing.
 let n=await get(()=>saves);await btn('Edit Oil change').click();await page.getByRole('button',{name:'Save',exact:true}).click();await page.locator('dialog.td').waitFor({state:'detached'});assert.equal(await get(()=>saves),n);
 // A repeating task moves to its next date.
 await btn('Complete Oil change').click();await page.getByText('Next one is Feb 22').waitFor();assert.equal((await task('Oil change')).status,'To do');
 // Finishing can be undone, including for an Inbox task.
 await btn('Complete Call the dentist').click();await page.getByText('Task completed.').waitFor();assert.equal((await task('Call the dentist')).status,'Done');await page.locator('#toast button').click();await page.waitForFunction(()=>state.todo.parked.find(x=>x.title==='Call the dentist').status==='To do');
 // Moving with the form, and by dragging on a computer.
 await btn('Edit Submit timesheet').click();await page.waitForTimeout(400);assert.equal(await pills('dialog input[value="In progress"]'),'Doing from the left');await page.getByRole('button',{name:'Save',exact:true}).click();await page.waitForFunction(()=>state.work.find(x=>x.id==='c').status==='In progress');assert((await col('In progress')).includes('Submit timesheet'));
 if(!phone){const drag=(id,s)=>get(async([id,s])=>{const dt=new DataTransfer(),a=document.querySelector('.sb-card[data-card="'+id+'"]'),b=document.querySelector('[data-simple="'+s+'"]');for(const [el,t] of [[a,'dragstart'],[b,'dragover'],[b,'drop']])el.dispatchEvent(new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer:dt}));},[id,s]);
  await drag('c','To do');await page.waitForFunction(()=>state.work.find(x=>x.id==='c').status==='To do');await drag('a','Done');await page.waitForFunction(()=>state.work.find(x=>x.id==='a').status==='Done');await page.locator('#toast button').click();await page.waitForFunction(()=>state.work.find(x=>x.id==='a').status==='To do');}
 // Adding, with the School category, then filtering.
 await tab('To do');await page.getByText('Moved back to To do.').waitFor();await get(()=>{$('toast').style.pointerEvents='none'});await btn('Add a task to To do').click();assert.equal(await get(()=>document.activeElement.name),'title');await page.keyboard.type('Read chapter 9');await page.getByRole('radio',{name:'School'}).click();await page.keyboard.press('Enter');await page.waitForFunction(()=>state.work.some(x=>x.title==='Read chapter 9'));assert.equal((await task('Read chapter 9')).category,'School');
 // The highlight slides to the new choice, and turns into the plain button afterwards.
 await page.waitForTimeout(400);assert.equal(await pills('.sb-cats button:nth-child(3)'),'Work from the left');await page.waitForTimeout(400);assert.equal(await get(()=>document.querySelectorAll('.ml-pill').length),0);
 if(phone){assert.equal(await pills('.sb-tabs button:nth-child(2)'),'Doing 3 from the left');
  assert.equal(await get(()=>document.getAnimations().some(a=>a.effect.target.matches?.('.sb-card')&&a.effect.getKeyframes()[0].translate)),false,'cards must not fly in from the corner');await page.waitForTimeout(400);await tab('To do');await page.waitForTimeout(400);}
 await btn('School').click();assert.deepEqual(await col('To do'),['Read chapter 9']);assert.deepEqual(await col('In progress'),[]);await btn(/^All$/).click();
 // A failed save keeps what was typed.
 await btn('Add a task to To do').click();await page.locator('dialog [name=title]').fill('Keep me');await get(()=>{window.good=cloudSave;cloudSave=async()=>{throw Error('offline')}});await page.getByRole('button',{name:'Add task',exact:true}).click();await page.locator('dialog [data-message]').getByText('Save could not be confirmed').waitFor();assert.equal(await page.locator('dialog [name=title]').inputValue(),'Keep me');assert.equal(await task('Keep me'),undefined);await get(()=>{cloudSave=good});await page.getByRole('button',{name:'Close',exact:true}).click();
 // Delete, then undo.
 await btn('Edit Renew passport').click();await page.locator('dialog').getByRole('button',{name:'Delete',exact:true}).click();await page.waitForFunction(()=>!state.work.some(x=>x.id==='e')).catch(async()=>{throw Error('delete: '+await get(()=>[...document.querySelectorAll('dialog[open]')].map(d=>d.className+'|'+d.innerText.slice(-160)).join(' ## ')))});await get(()=>document.querySelector('#toast button').click());await page.waitForFunction(()=>state.work.some(x=>x.id==='e'));
 // Everything else is behind •••, and there is a way back.
 await btn('More tools').click();await snap('more');await page.getByRole('button',{name:'Full board with lists and labels'}).click();await page.locator('.face').first().waitFor();await page.getByRole('button',{name:'Back to the simple board'}).click();await page.locator('.sb-grid').waitFor();
 // Editing a task from another page opens the short form here.
 await get(()=>{go('Home');page='To Do';beginDashboardEdit('work','b')});assert.equal(await page.locator('dialog.sb-form [name=title]').inputValue(),'Study for the stats quiz');await page.getByRole('button',{name:'Close',exact:true}).click();
 assert.equal((await task('Old idea')).meta.archived,true);assert.equal(await get(()=>TodoModel.validate(state,'fixture')),true);assert.deepEqual(errors,[]);console.log('PASS',name);await page.close();
}
(async()=>{const b=await chromium.launch();try{await Promise.all([run(b,'desktop',1280,900),run(b,'dark',1280,900,true),run(b,'small',375,667),run(b,'phone',390,844)])}catch(e){console.error(String(e.stack).slice(0,1500));process.exitCode=1}finally{await b.close()}})();
