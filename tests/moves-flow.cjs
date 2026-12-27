// Tab, dialog, date, sorting, drag and undo movement. Offline, made-up data. Run: node tests/moves-flow.cjs [screenshot folder]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),out=process.argv[2],types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'};
async function run(browser,name,width,height,still){
 const page=await browser.newPage({viewport:{width,height},timezoneId:'America/Toronto',reducedMotion:still?'reduce':'no-preference',hasTouch:width<700});page.setDefaultTimeout(5000);
 const errors=[],net=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
  if(u.host==='dashboard.test'&&fs.existsSync(f))return r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]||'text/plain'});net.push(u.host);return r.abort();});
 await page.goto('https://dashboard.test/');
 await page.evaluate(()=>{googleOwner='fixture';cloudReady=true;accessOwner=true;window.saves=0;cloudSave=async()=>{saves++};
  Object.assign(state,{aiConsent:true,semesters:[{id:'s',title:'Fall'}],courses:[{id:'c',title:'Biology',semesterId:'s',finalWeight:0}],
   transactions:['Books','Lunch','Gas'].map((title,i)=>({id:'t'+i,title,type:'Expense',category:'Other',amount:10+i,date:today(),repeat:'Once',end:''})),
   work:['Cherry','Apple','Banana'].map((title,i)=>({id:'w'+i,title,date:'',category:'Personal',status:'To do',notes:'',priority:'Normal'}))});semesterId='s';
  calendarBackend=async()=>({state:'off',trips:[]});
  document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');render();
  // Reads what is moving on the frame right after a tap.
  window.tap=async(q,read)=>{(typeof q==='string'?document.querySelector(q):q).click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return eval('('+read+')()');};});
 const get=(f,a)=>page.evaluate(f,a),tap=(q,f)=>get(([q,f])=>tap(q,f),[q,String(f)]),settle=()=>page.waitForTimeout(420),moves=!still;
 const sliding=()=>{const a=document.getAnimations().filter(a=>a.id==='ml-slide');return a.length?Math.sign(parseFloat(a[0].effect.getKeyframes()[0].transform.slice(11))):0};
 const pill=()=>document.querySelectorAll('.ml-pill').length;
 // 2 + 9: the tab highlight slides, and content comes from the side you are heading to.
 assert.equal(await tap('#nav [data-page="Calendar"]',pill),moves?1:0);assert(await get(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scrolling');await settle();
 assert.equal(await get(pill),0,'highlight cleaned up');assert.equal(await get(()=>document.querySelector('#nav .active').getAttribute('style')||''),'');
 assert.equal(await tap('[data-cal="1"]',sliding),moves?1:0);await settle();assert.equal(await tap('[data-cal="-1"]',sliding),moves?-1:0);await settle();
 // 12: changing your mind mid-way starts from where the highlight is, not from the start.
 if(moves&&width>700){const jump=await get(async()=>{const at=()=>document.querySelector('.ml-pill').getBoundingClientRect().top,frame=()=>new Promise(r=>requestAnimationFrame(r));
   document.querySelector('#nav [data-page="Settings"]').click();for(let i=0;i<6;i++)await frame();const before=at();document.querySelector('#nav [data-page="Home"]').click();await frame();await frame();return Math.abs(at()-before);});assert(jump<130,'interrupted highlight jumped '+jump);await settle();}
 // 4 + 7: the add form grows from its button, and + turns into ×.
 await get(()=>go('Finances'));await settle();
 assert.equal(await tap('#quickAdd',()=>document.querySelector('#quickAddDialog').getAnimations().length>0),moves);if(out&&moves){await page.waitForTimeout(60);await page.screenshot({path:path.join(out,name+'-grow.png')});}await settle();
 assert.equal(await get(()=>getComputedStyle(document.querySelector('[data-qa-close] svg')).rotate),'45deg');assert.equal(await tap('[data-qa-kind="Event"]',pill),moves?1:0);await settle();
 await get(()=>document.querySelector('[data-qa-close]').click());
 // 3: totals roll, and end on the right number.
 await get(()=>go('Home'));await get(()=>{state.transactions.push({id:'n',title:'Pay',type:'Income',category:'Paycheck',amount:77,date:today(),repeat:'Once',end:''});render()});
 assert.equal(await get(()=>!!document.querySelector('#content .ml-wheel')),moves);await page.waitForTimeout(700);assert.equal(await get(()=>document.querySelectorAll('.ml-wheel').length),0);assert.match(await page.locator('#content .metric').nth(1).innerText(),/44\.00/);
 await get(()=>{state.transactions=state.transactions.filter(t=>t.id!=='n')});
 // 13: undo puts an entry back in the same place, once.
 const ids=()=>get(()=>state.transactions.map(t=>t.id).join());await get(()=>go('Finances'));const before=await ids();
 await get(()=>showDelete('transactions','t1'));await page.locator('[data-yes]').click();assert.equal(await ids(),'t0,t2');await page.locator('#toast button').waitFor();if(out)await page.screenshot({path:path.join(out,name+'-undo.png')});
 await page.locator('#toast button').click();assert.equal(await ids(),before);assert.match(await page.locator('#toast').innerText(),/^Restored\.$/);await settle();
 await get(()=>openTransactionHistory('all'));await page.locator('#transactionHistoryDialog [data-delete="transactions:t0"]').click();await page.locator('[data-history-confirm-delete]').click();assert.equal(await ids(),'t1,t2');
 await page.locator('.ml-undo button').click();assert.equal(await ids(),before);await get(()=>closeTransactionHistory());
 // Undo never writes into another account.
 await get(()=>showDelete('transactions','t2'));await page.locator('[data-yes]').click();await get(()=>{googleOwner='other'});await page.locator('#toast button').click();assert.equal(await ids(),'t0,t1');await get(()=>{googleOwner='fixture'});
 await get(()=>{localStorage.setItem('mylife.todo.1.fixture',JSON.stringify({view:'Board',simple:1}));go('To Do')});await settle();const order=()=>get(()=>[...document.querySelectorAll('.pile .face')].map(x=>x.dataset.card).join());const first=await order();
 await get(()=>showDelete('work','w1'));await page.locator('[data-yes]').click();await page.locator('#toast button').waitFor();assert(!/w1/.test(await order()));await page.locator('#toast button').click();await page.getByText('Restored.').waitFor();assert.equal(await order(),first);await settle();
 // 10 + 11 on a computer: cards travel when sorted, and a space opens while dragging.
 if(width>700){
  await page.locator('.lane',{has:page.locator('[data-card=w0]')}).locator('header button').last().click();await page.locator('dialog[open]').getByRole('button',{name:'Sort by title'}).first().click({timeout:2500}).catch(async()=>{throw Error('sort menu: '+await get(()=>document.querySelector('dialog[open]')?.innerText||'none'))});
    await page.waitForFunction(()=>[...document.querySelectorAll('.pile .face')].map(x=>x.dataset.card).join()==='w1,w2,w0');assert.equal(await get(()=>[...document.querySelectorAll('.pile .face')].some(x=>x.getAnimations().length>0)),moves);await get(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await settle();
  const gap=await get(async()=>{const src=document.querySelector('.face[data-card=w0]'),to=document.querySelector('.face[data-card=w2]'),t=to.getBoundingClientRect().top,dataTransfer=new DataTransfer(),drag=(n,k)=>n.dispatchEvent(new DragEvent(k,{bubbles:true,cancelable:true,dataTransfer}));
   drag(src,'dragstart');drag(to,'dragover');await new Promise(r=>setTimeout(r,300));const b=to.getBoundingClientRect(),hit=document.elementFromPoint(b.left+30,t+4)?.closest('.face')?.dataset.card;window.endDrag=()=>drag(src,'dragend');return {moved:b.top-t,hit};});
  if(out)await page.screenshot({path:path.join(out,name+'-drag.png')});await get(()=>endDrag());
  assert(gap.moved>30,'space opens '+gap.moved);assert.equal(gap.hit,'w2','the space belongs to the card, so it does not flicker');
  // 8: icon buttons show their name.
  await get(()=>go('Finances'));const e=page.locator('#txRecentRows [data-delete]').first(),w=(await e.boundingBox()).width;await e.hover();await settle();assert((await e.boundingBox()).width>w+25);if(out)await page.screenshot({path:path.join(out,name+'-label.png')});
 }
 // 1: buttons press in.
 await get(()=>go('Finances'));await settle();const q=await page.locator('#quickAdd').boundingBox();await page.mouse.move(q.x+20,q.y+20);await page.mouse.down();await page.waitForTimeout(150);assert.equal(await get(()=>getComputedStyle($('quickAdd')).scale),still?'none':'0.95');await page.mouse.up();
 assert(!net.some(h=>/route|maps|firestore/.test(h)));assert.deepEqual(errors,[]);console.log('PASS '+name);await page.close();
}
(async()=>{const b=await chromium.launch();try{const r=await Promise.allSettled([run(b,'phone',390,844),run(b,'desktop',1280,850),run(b,'still',1280,850,true)]);for(const x of r)if(x.reason){console.error(x.reason);process.exitCode=1;}}finally{await b.close();}})();
