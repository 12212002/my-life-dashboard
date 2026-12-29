// Smart Depart hidden: gone from every page, Stop still reachable, and one tap brings it back. Offline, made-up data.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),out=process.argv[2],types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'};
async function run(b,name,width){
 const page=await b.newPage({viewport:{width,height:844},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(5000);
 await page.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);return u.host==='dashboard.test'&&fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]||'text/plain'}):r.abort()});
 await page.goto('https://dashboard.test/#smart-depart');
 await page.evaluate(()=>{googleOwner='fixture';cloudReady=true;accessOwner=true;window.saves=0;cloudSave=async()=>{saves++};state.aiConsent=true;state.smartDeparture={favourites:[{id:'g',name:'Gym',address:'5 Sample Rd'}]};window.calls=[];window.on=true;
  calendarBackend=async(a,x)=>{calls.push(a+(x&&'enabled' in x?':'+x.enabled:''));if(a==='setSmartDepartMaster')on=x.enabled;return {requested:on,enabled:on,smartDepart:on?'watching':'stopped',connected:true,ready:true,version:'v',protocol:'owner-switch-v1',pending:[],alerts:'no-device'}};
  document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');render()});
 const at=()=>page.evaluate(()=>window.eval('page')),content=()=>page.evaluate(()=>$('content').innerText);
 assert.equal(await at(),'Settings','an old alert opens Settings');
 assert.equal(await page.locator('#nav [data-page="Smart Depart"]').count(),0);
 for(const p of ['Home','Calendar','To Do','University','Finances','Vehicle']){await page.evaluate(p=>go(p),p);assert.doesNotMatch(await content(),/Smart Depart/,p);}
 if(width<761){await page.locator('#moreTab').click();assert.equal(await page.locator('#moreMenu [data-more="Smart Depart"]').count(),0);assert(await page.locator('#moreMenu [data-more="Vehicle"]').count());await page.keyboard.press('Escape');}
 await page.evaluate(()=>go('Smart Depart'));assert.equal(await at(),'Settings');
 assert.deepEqual(await page.evaluate(()=>calls),[],'no requests while hidden');assert.equal(await page.evaluate(()=>saves),0);
 // Stop still works from Settings, and it cannot be started while hidden.
 await page.locator('[data-master-check]').click();await page.getByText('On',{exact:true}).waitFor();
 await page.locator('[data-depart-stop]').click();await page.getByText('It makes no requests').waitFor();
 assert.deepEqual(await page.evaluate(()=>calls),['getSmartDepartMaster','setSmartDepartMaster:false']);assert.equal(await page.locator('[data-depart-start]').count(),0);
 assert.match(await content(),/Gym/);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(out){fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,name+'.png'),fullPage:true});}
 await page.locator('[data-fav-edit]').click();await page.locator('[data-fav-form] [name=name]').fill('My gym');await page.locator('[data-fav-form] [type=submit]').click();assert.match(await content(),/My gym/);
 // Show, then hide again. Nothing it had saved is lost.
 await page.locator('[data-depart-hide]').click();assert.equal(await page.evaluate(()=>state.departHidden),false);await page.evaluate(()=>go('Smart Depart'));assert.equal(await at(),'Smart Depart');
 await page.evaluate(()=>go('Settings'));await page.locator('[data-depart-hide]').click();assert.equal(await page.evaluate(()=>shownSections().length),8);
 assert.equal(await page.evaluate(()=>state.smartDeparture.favourites[0].name),'My gym');
 // The AI says it is hidden, and other questions are not caught by that answer.
 const ask=q=>page.evaluate(q=>JSON.stringify(aiQuickAnswer(q,'')||null),q);
 assert.match(await ask('smart depart'),/is hidden/);assert.equal(await ask('explain photosynthesis'),'null');
 assert.deepEqual(errors,[]);await page.close();console.log('PASS',name);
}
(async()=>{const b=await chromium.launch();try{await Promise.all([run(b,'phone',390),run(b,'small',320),run(b,'desktop',1280)])}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
