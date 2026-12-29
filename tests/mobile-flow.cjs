// Phone layout: compact top, bottom menu, nothing floating over the page. Computers keep their layout.
// Usage: node tests/mobile-flow.cjs [folder holding an older copy to compare the computer layout with]
const {chromium}=require('playwright'),assert=require('assert/strict'),fs=require('fs'),path=require('path');
const here=path.join(__dirname,'..'),types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'};
async function open(browser,root,width,height,phone){
 const c=await browser.newContext({viewport:{width,height},hasTouch:phone,isMobile:phone,reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);return u.host==='dashboard.test'&&fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]}):r.abort()});
 await p.goto('https://dashboard.test/');
 await p.evaluate(()=>{googleOwner='fixture';cloudReady=true;accessOwner=true;state.departHidden=false;cloudSave=async()=>{};calendarBackend=async()=>({state:'off',trips:[]});
  Object.assign(state,{aiConsent:true,work:Array.from({length:14},(_,i)=>({id:'w'+i,title:'Task '+i,date:'',category:'Personal',status:'To do',notes:'',priority:'Normal'})),transactions:Array.from({length:12},(_,i)=>({id:'t'+i,title:'Lunch '+i,type:'Expense',category:'Food',amount:5+i,date:today(),repeat:'Once',end:''}))});
  document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');$('cloudStatus').textContent='Saved to cloud';render();});
 return {c,p,errors};
}
const pages=['Home','University','To Do','Calendar','Finances','Vehicle','Smart Depart','Workspace','Settings'];
async function phone(browser,width,height){
 const {c,p,errors}=await open(browser,here,width,height,true),get=(f,a)=>p.evaluate(f,a),shown=q=>p.locator(q).isVisible();
 for(const n of pages){
  await get(n=>{go(n);scrollTo(0,0)},n);await p.waitForTimeout(80);
  const r=await get(()=>{const b=q=>document.querySelector(q).getBoundingClientRect(),bar=b('#dashboardSidebar'),add=b('#quickAdd'),ai=b('#mylifeAiOpen'),h=b('#theme'),t=b('#heading');
   return {side:document.documentElement.scrollWidth-innerWidth,bottom:Math.round(innerHeight-bar.bottom),inBar:add.top>=bar.top&&add.bottom<=bar.bottom,centre:Math.abs((add.left+add.right)/2-innerWidth/2)<1,aiClear:ai.left>=h.right-2,nameClear:t.right<=h.left+30,start:$('content').getBoundingClientRect().top,tab:document.querySelector('#nav .active').textContent.trim(),bar:bar.top}});
  assert.equal(r.side,0,n+' sideways');assert.equal(r.bottom,0,n);assert(r.inBar&&r.centre,n+' add button');assert(r.aiClear&&r.nameClear,n+' top row overlaps '+JSON.stringify(r));
  assert(r.start<(n==='Settings'?200:width<375?120:95),n+' starts at '+r.start);assert.equal(r.tab,['Home','To Do','Finances'].includes(n)?n:'More');
  // Scrolled to the end, the last thing on the page is clear of the menu, and the AI button has scrolled away.
  await get(()=>scrollTo(0,1e6));const end=await get(()=>({last:$('content').getBoundingClientRect().bottom,bar:document.querySelector('#dashboardSidebar').getBoundingClientRect().top}));assert(end.last<=end.bar+1,n+' hidden behind the menu '+JSON.stringify(end));
  assert.equal(await shown('#cloudLogout'),n==='Settings',n+' sign out');assert.equal(await shown('#dashboardVersion'),n==='Settings');
 }
 // Every page can be reached by touch.
 for(const n of pages){
  if(['Home','To Do','Finances'].includes(n))await p.locator(`#nav [data-page="${n}"]`).tap();
  else{await p.locator('#moreTab').tap();await p.locator(`[data-more="${n}"]`).tap();assert.equal(await shown('#moreMenu'),false);}
  assert.equal(await get(()=>page),n);
 }
 await p.locator('#moreTab').tap();assert.equal(await p.locator('[data-more][aria-current]').innerText(),'Settings');await p.locator('#moreMenu header button').tap();assert.equal(await shown('#moreMenu'),false);
 // A problem saving still shows everywhere, and good news does not.
 await get(()=>{go('Home');$('cloudStatus').textContent='Save failed — export backup'});await p.waitForTimeout(50);assert((await get(()=>$('cloudBar').getBoundingClientRect().height))>10);
 await get(()=>{$('cloudStatus').textContent='Saved to cloud'});await p.waitForTimeout(50);assert((await get(()=>$('cloudBar').getBoundingClientRect().height))<2);
 // Messages and the AI chat sit above the menu.
 await get(()=>notify('Saved.'));const m=await get(()=>[$('toast').getBoundingClientRect().bottom,document.querySelector('#dashboardSidebar').getBoundingClientRect().top]);assert(m[0]<=m[1]);
 await get(()=>scrollTo(0,0));await p.locator('#mylifeAiOpen').tap();await get(()=>$('mylifeAiDialog').show());
 const ai=await get(()=>{const r=$('mylifeAiDialog').getBoundingClientRect();return [r.top,r.bottom,document.querySelector('#dashboardSidebar').getBoundingClientRect().top]});assert(ai[0]>=0&&ai[1]<=ai[2],'AI chat '+ai);if(process.env.OUT)await p.screenshot({path:path.join(process.env.OUT,'ai-'+width+'.png')});
 await get(()=>$('mylifeAiDialog').close());await p.locator('#quickAdd').tap();assert(await shown('#quickAddDialog'));
 assert.deepEqual(errors,[]);await c.close();console.log('PASS phone '+width);
}
// The computer layout is where it was.
async function desktop(browser,old){
 const read=async root=>{const {c,p,errors}=await open(browser,root,1280,900,false),out={};for(const n of pages){await p.evaluate(n=>go(n),n);await p.waitForTimeout(80);out[n]=await p.evaluate(()=>[...document.querySelectorAll('aside,aside *,main,main *,#quickAdd,#mylifeAiOpen')].filter(e=>e.getClientRects().length&&!e.closest('svg,#dashboardVersion,.top')).map(e=>{const r=e.getBoundingClientRect();return e.tagName+Math.round(r.x)+','+Math.round(r.y)+','+Math.round(r.width)+','+Math.round(r.height)}))}
  assert.equal(await p.locator('#moreTab').isVisible(),false);assert.deepEqual(errors,[]);await c.close();return out;};
 const now=await read(here);if(old)assert.deepEqual(now,await read(old));console.log('PASS desktop'+(old?' unchanged':''));
}
(async()=>{const browser=await chromium.launch();const all=await Promise.allSettled([phone(browser,390,760),phone(browser,320,568),phone(browser,430,932),desktop(browser,process.argv[2])]);await browser.close();for(const r of all)if(r.status==='rejected'){console.error(String(r.reason.stack).slice(0,900));process.exitCode=1}})();
