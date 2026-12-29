// The eclipse colours, and going back to the original ones, with made-up data and no network.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'},shots=process.argv[2];
const original={light:['#f4f6fa','#fff','#182238','#4263eb','rgb(20, 32, 55)'],dark:['#101624','#1b2537','#eff4ff','#8398ff','rgb(20, 32, 55)']};
async function run(browser,name,width,mode){
 const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);return u.host==='dashboard.test'&&fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]}):r.abort()});
 const open=(colours)=>page.evaluate(([mode,colours])=>{googleOwner='fixture';cloudReady=true;accessOwner=true;window.saves=0;save=()=>{saves++};state.aiConsent=true;state.theme=mode;if(colours)state.colours=colours;document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');go('Settings')},[mode,colours]);
 const look=(frame)=>page.evaluate(frame=>{const d=frame?$('workspaceFrame').contentDocument:document,c=getComputedStyle(d.body);return [...['--bg','--panel','--text','--accent'].map(k=>c.getPropertyValue(k).trim()),...(frame?[]:[getComputedStyle($('dashboardSidebar')).backgroundColor])]},frame);
 await page.goto('https://dashboard.test/');await open();
 const eclipse=await look();assert.notDeepEqual(eclipse,original[mode],'eclipse by default');
 const icons=()=>page.evaluate(()=>['icon','apple-touch-icon'].map(r=>{const a=document.querySelectorAll('link[rel="'+r+'"]');return a.length+a[0].getAttribute('href')}));
 const mine=['1./mylife-favicon-eclipse.svg','1./mylife-apple-touch-icon-eclipse.png'];assert.deepEqual(await icons(),mine);for(const x of mine)assert.ok(fs.existsSync(path.join(root,x.slice(3))));
 assert.equal(await page.evaluate(()=>saves),0,'nothing saved just by opening');
 if(shots)await page.locator('.colour-choice').screenshot({path:path.join(shots,'choice-'+name+'.png')});
 const before=await page.evaluate(()=>JSON.stringify({...state,colours:0}));
 await page.getByRole('button',{name:/^Original/}).click();
 assert.deepEqual(await look(),original[mode],'exactly the original colours');
 assert.deepEqual(await icons(),['1./mylife-favicon.svg?v=4','1./mylife-apple-touch-icon-v2.png'],'original icons');
 assert.equal(await page.evaluate(()=>state.colours+saves),'original1');
 assert.equal(await page.evaluate(()=>JSON.stringify({...state,colours:0})),before,'nothing else changed');
 assert.equal(await page.getByRole('button',{name:/^Original/}).getAttribute('aria-pressed'),'true');
 await page.evaluate(()=>go('Workspace'));await page.waitForFunction(()=>$('workspaceFrame')?.contentDocument?.querySelector('.tab-button'));
 assert.deepEqual((await look(true)).slice(0,4),original[mode].slice(0,4),'Workspace too');
 await page.evaluate(()=>{state.theme=state.theme==='dark'?'light':'dark';MyLifeMotion.refreshTheme()});assert.deepEqual(await look(),original[mode==='dark'?'light':'dark'],'both modes');
 // Kept on the sign-in page after a reload.
 await page.reload();assert.equal(await page.evaluate(()=>document.body.classList.contains('eclipse-theme')),false);
 await open('original');await page.getByRole('button',{name:/^Eclipse/}).click();assert.deepEqual(await look(),eclipse,'and back again');assert.deepEqual(await icons(),mine);
 await page.evaluate(()=>go('Workspace'));await page.waitForFunction(()=>$('workspaceFrame')?.contentDocument?.querySelector('.tab-button'));assert.deepEqual((await look(true)).slice(0,4),eclipse.slice(0,4));
 assert.ok(await page.evaluate(()=>{go('Settings');return document.documentElement.scrollWidth<=innerWidth}));
 assert.deepEqual(errors,[]);await page.close();console.log('PASS '+name);
}
(async()=>{const browser=await chromium.launch();const all=await Promise.allSettled([run(browser,'phone',390,'light'),run(browser,'phone dark',390,'dark'),run(browser,'small',320,'light'),run(browser,'desktop',1280,'dark')]);
 await browser.close();for(const x of all)if(x.status==='rejected'){console.error(x.reason);process.exitCode=1}})();
