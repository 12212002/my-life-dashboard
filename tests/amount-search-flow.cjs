// Searching transactions by amount, in the filter and in the full history. Offline, made-up data.
const {chromium}=require('playwright'),assert=require('assert/strict'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'},OUT=process.env.OUT;
const amounts=[332.1,32.12,0.32,5.32,132,3.2,45,1320.5,1032.32,...Array.from({length:12},(_,i)=>3200+i)];
async function run(b,name,width){
 const p=await b.newPage({viewport:{width,height:860},reducedMotion:'reduce',timezoneId:'America/Toronto'}),errors=[];p.setDefaultTimeout(5000);p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);return u.host==='dashboard.test'&&fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]}):r.abort();});
 await p.goto('https://dashboard.test/');
 await p.evaluate(amounts=>{googleOwner='fixture';cloudReady=true;accessOwner=true;window.saves=0;cloudSave=async()=>{saves++};state.aiConsent=true;const d=easternToday();
  state.transactions=amounts.map((amount,i)=>({id:'t'+i,title:'Item '+i,type:i%2?'Income':'Expense',category:i%2?'Paycheck':'Food',amount,date:shiftDay(d,-1),repeat:'Once',end:''})).concat({id:'f',title:'Later',type:'Expense',category:'Food',amount:32,date:shiftDay(d,5),repeat:'Once',end:''});
  document.body.classList.add('authenticated');$('authGate').hidden=true;render();go('Finances');},amounts);
 const shown=()=>p.locator('#txRecentRows .bank-amount').allInnerTexts().then(x=>x.map(t=>Number(t.replace(/[^\d.]/g,''))).sort((a,b)=>a-b)),sorted=a=>[...a].sort((x,y)=>x-y);
 const long=amounts.slice(9),box=p.locator('[name=txAmount]');
 assert.equal((await shown()).length,10);await p.locator('[data-bank-filter]').click();
 const cases={'32':[332.1,32.12,132,1320.5,1032.32,...long].filter(x=>Math.floor(x).toString().includes('32')),'0.32':[0.32,5.32,1032.32],'.32':[0.32,5.32,1032.32],'32.1':[332.1,32.12],'$1,032':[1032.32],'332.10':[332.1],'5.32':[5.32],'abc':[],'999':[]};
 for(const [q,want] of Object.entries(cases)){await box.fill(q);assert.deepEqual(await shown(),sorted(want),q);}
 assert.match(await p.locator('#txRecentRows').innerText(),/No matches/);
 // Typing key by key keeps the box, and more than ten matches are all listed.
 await box.fill('');await box.click();await p.keyboard.type('32');assert.equal(await box.inputValue(),'32');assert.equal(await p.evaluate(()=>document.activeElement.name),'txAmount');
 assert((await shown()).length>10);assert.match(await p.locator('[data-bank-filter]').innerText(),/Filtered/);
 if(OUT)await p.locator('.bank-activity').screenshot({path:path.join(OUT,'amount-'+name+'.png')});
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // It works together with the category, and carries into the full history, which also has upcoming entries.
 await p.evaluate(()=>{txCategory='Food';render()});assert.equal(await box.inputValue(),'32');assert((await shown()).every(x=>amounts.indexOf(x)%2===0));await p.evaluate(()=>{txCategory='All';render()});
 await p.locator('[data-open-tx-history=history]').click();const h=p.locator('[name=historyAmount]'),rows=()=>p.locator('#transactionHistoryDialog tbody tr').count();assert.equal(await h.inputValue(),'32');const past=await rows();assert.equal(past,cases['32'].length);
 await p.locator('[data-history-tab=all]').click();assert.equal(await rows(),past+1);await h.fill('');await h.click();await p.keyboard.type('0.32');assert.equal(await p.evaluate(()=>document.activeElement.name),'historyAmount');assert.equal(await rows(),3);assert.match(await p.locator('#transactionHistoryDialog .filter-summary').innerText(),/^3 matching/);assert.match(await p.locator('.tx-history-footer').innerText(),/^All 3/);
 await p.locator('[data-history-clear]').click();assert.equal(await rows(),amounts.length+1);await p.locator('[data-history-close]').click();
 await p.locator('[data-clear-tx]').click();assert.equal((await shown()).length,10);assert.equal(await box.inputValue(),'');
 assert.equal(await p.evaluate(()=>saves),0,'searching saves nothing');assert.deepEqual(errors,[]);await p.close();console.log('PASS amount search '+name);
}
(async()=>{const b=await chromium.launch(),rs=await Promise.allSettled([run(b,'phone',390),run(b,'small',320),run(b,'desktop',1280)]);await b.close();const bad=rs.filter(r=>r.status==='rejected');bad.forEach(r=>console.error(String(r.reason.stack).slice(0,1200)));process.exit(bad.length?1:0)})();
