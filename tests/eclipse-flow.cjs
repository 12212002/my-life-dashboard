// The glass light and dark switch, with made-up data and no network.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'};
async function run(browser,name,width,options={}){
 const page=await browser.newPage({viewport:{width,height:800},reducedMotion:options.still?'reduce':'no-preference'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 if(options.plain)await page.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:get.call(this,t,...a)}});
 await page.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);return u.host==='dashboard.test'&&fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]}):r.abort()});
 await page.goto('https://dashboard.test/');
 await page.evaluate(()=>{googleOwner='fixture';cloudReady=true;accessOwner=true;window.saves=0;save=()=>{saves++};state.aiConsent=true;state.theme='light';document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');go('Home')});
 const look=()=>page.evaluate(()=>({dark:document.body.classList.contains('dark'),checked:$('theme').getAttribute('aria-checked'),shade:document.querySelectorAll('.eclipse-shade,.ml-wipe').length,glass:!!$('theme').querySelector('canvas'),saves}));
 const click=()=>page.evaluate(()=>$('theme').click()),until=dark=>page.waitForFunction(d=>document.body.classList.contains('dark')===d&&!document.querySelector('.eclipse-shade,.ml-wipe'),dark,{timeout:15000});
 assert.equal((await look()).glass,!options.plain,'glass or the plain switch');
 assert.equal(await page.getByRole('switch',{name:'Dark mode'}).count(),1);
 // Plain at rest; glass only under a finger, and holding or sliding off does not change the theme.
 if(!options.plain){
  const glass=()=>page.evaluate(()=>$('theme').classList.contains('eclipse-glass')),b=await page.locator('#theme').boundingBox();
  assert.equal(await glass(),false,'plain at rest');await page.mouse.move(b.x+30,b.y+20);assert.equal(await glass(),false,'hover alone does nothing');
  await page.mouse.down();await page.waitForTimeout(350);assert.equal(await glass(),!options.still,'glass while held');
  await page.mouse.move(b.x-120,b.y+200);await page.mouse.up();await page.waitForFunction(()=>!$('theme').classList.contains('eclipse-glass'));
  await page.waitForFunction(()=>!document.querySelector('.eclipse-shade'));assert.equal((await look()).dark,false);assert.equal((await look()).saves,0);
  if(!options.still){
   const y=b.y+22,settled=()=>page.waitForFunction(()=>!$('theme').matches('.eclipse-glass,.eclipse-moving')&&!document.querySelector('.eclipse-shade'),null,{timeout:15000});
   const slide=async(from,...stops)=>{await page.mouse.move(from,y);await page.mouse.down();for(const x of stops){await page.mouse.move(x,y,{steps:6});await page.waitForTimeout(260);}};
   // Held near the middle, it waits there; the other theme shows but is not saved.
   await slide(b.x+23,b.x+23+45);let x=await look();assert.equal(x.dark,true,'shows the other side');assert.equal(x.saves,0);assert.equal(x.checked,'false');
   await page.waitForTimeout(400);assert.equal((await look()).shade,1,'waits for the finger');
   // Dragged back again before letting go: nothing changes.
   await page.mouse.move(b.x+30,y,{steps:6});await page.waitForTimeout(260);assert.equal((await look()).dark,false);
   await page.mouse.up();await settled();x=await look();assert.deepEqual([x.dark,x.checked,x.saves],[false,'false',0]);
   // Let go past the middle: it finishes there and saves once.
   await slide(b.x+23,b.x+23+60);await page.mouse.up();await settled();x=await look();assert.deepEqual([x.dark,x.checked,x.saves],[true,'true',1]);
   // A quick flick back.
   await page.mouse.move(b.x+100,y);await page.mouse.down();await page.mouse.move(b.x+72,y,{steps:3});await page.mouse.up();await settled();x=await look();assert.deepEqual([x.dark,x.checked,x.saves],[false,'false',2]);
   // An interrupted drag goes back.
   await slide(b.x+23,b.x+23+70);await page.evaluate(()=>dispatchEvent(new Event('blur')));await settled();await page.mouse.up();x=await look();assert.deepEqual([x.dark,x.saves],[false,2]);
   await page.waitForTimeout(400);await page.evaluate(()=>{saves=0});
  }
 }
 await click();
 if(options.still)assert.equal((await look()).dark,true,'no motion: changes at once');
 else if(!options.plain){const x=await look();assert.equal(x.dark,false,'changes at totality, not on tap');assert.equal(x.shade,1);assert.equal(x.checked,'true','says so straight away');}
 await until(true);assert.deepEqual(await look(),{dark:true,checked:'true',shade:0,glass:!options.plain,saves:1});
 await page.evaluate(()=>render());assert.equal((await look()).dark,true,'redraw keeps it');
 if(!options.plain)await page.waitForFunction(()=>!$('theme').classList.contains('eclipse-glass'));
 // Tapping again partway turns it around.
 await click();await page.waitForTimeout(250);await click();await until(true);assert.equal((await look()).checked,'true');
 // From the keyboard, and back to light.
 await page.locator('#theme').focus();await page.keyboard.press('Space');await until(false);assert.equal((await look()).checked,'false');
 for(const p of ['Home','To Do','Calendar','Settings']){await page.evaluate(p=>go(p),p);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'fits '+p);}
 if(!options.plain){const hit=await page.evaluate(()=>{const c=$('theme').querySelector('canvas').getBoundingClientRect();return c.right<=innerWidth+22&&c.left>=0});assert.ok(hit,'glass on screen');}
 assert.deepEqual(errors,[]);await page.close();console.log('PASS '+name);
}
(async()=>{const browser=await chromium.launch();const all=await Promise.allSettled([run(browser,'phone',390),run(browser,'small',320),run(browser,'desktop',1280),run(browser,'still',390,{still:true}),run(browser,'without glass',390,{plain:true})]);
 await browser.close();for(const x of all)if(x.status==='rejected'){console.error(x.reason);process.exitCode=1}})();
