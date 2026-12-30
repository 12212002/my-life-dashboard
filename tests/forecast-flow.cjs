// The Forecast tab with made-up data, offline. Run: node tests/forecast-flow.cjs [screenshot folder]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),out=process.argv[2];
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'};
// About six months of the kind of entries the browser agent makes: generic names, mostly "Other".
function sample(cash){
 let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647,day=n=>new Date(Date.UTC(2026,5,15)-n*864e5).toISOString().slice(0,10),t=[];let id=0,debt=350;
 const add=(date,type,amount,account,x={})=>t.push({id:'s'+id++,date,type,amount:Math.round(amount*100)/100,account,category:'Other',title:'RBC purchase',repeat:'Once',end:'',...x});
 for(let i=175;i>=0;i--){
  if(r()<.45){const a=6+r()*32;add(day(i),'Expense',a,'Mastercard');debt+=a;}
  if(r()<.25)add(day(i),'Expense',5+r()*30,'Chequing');
  if(i%14===3)add(day(i),'Income',520+r()*90,'Chequing',{category:'Paycheck',title:'Payroll deposit'});
  if(i===58)debt+=640;
  if([170,141,109,80,50,20].includes(i)){const p=Math.round(debt*.9);add(day(i),'Card repayment',p,'Chequing',{category:'Transfer',title:'Mastercard payment'});debt-=p;}
 }
 for(const m of [1,2,3,4,5,6])add('2026-0'+m+'-04','Expense',412.5,'Chequing',{title:'Car loan',category:'Car Payments'});
 add('2026-04-18','Expense',640,'Mastercard',{title:'Laptop repair'});
 add('2026-07-10','Expense',300,'Chequing',{title:'Course fee'});
 const net=t.filter(x=>x.date<='2026-06-15').reduce((n,x)=>n+(x.type==='Income'?x.amount:x.type==='Card repayment'||x.account!=='Mastercard'?-x.amount:0),0);
 return {transactions:t,accountOpening:{cutoff:'2025-12-20',balances:{Chequing:Math.round((cash-net)*100)-20000,'Budget account':20000,Mastercard:35000}}};
}
async function run(browser,name,width,height,dark,cash=1150){
 const page=await browser.newPage({viewport:{width,height},timezoneId:'America/Toronto',deviceScaleFactor:out?2:1});page.setDefaultTimeout(8000);
 const errors=[],asked=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/Forecast/.test(m.text()))errors.push(m.text())});page.on('dialog',d=>{errors.push('pop-up');void d.dismiss();});
 await page.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);asked.push(u.href);
  return u.host==='dashboard.test'&&fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]||'text/plain'}):r.abort();});
 await page.clock.setFixedTime(new Date('2026-06-15T16:00:00Z'));
 await page.goto('https://dashboard.test/');
 await page.evaluate(({dark,data})=>{
  googleOwner='fixture';cloudReady=true;accessOwner=true;window.saves=0;window.cloudShape=v=>{if(v===undefined)throw Error('undefined value');if(Array.isArray(v)&&v.some(Array.isArray))throw Error('Nested arrays are not supported');if(v&&typeof v==='object')Object.values(v).forEach(cloudShape);};cloudSave=async d=>{if(window.failSave)throw Error('offline');cloudShape(d);saves++;window.saved=d;};
  Object.assign(state,{aiConsent:true,theme:dark?'dark':'light',...data});
  document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');render();go('Finances');
 },{dark,data:sample(cash)});
 const V=page.locator('#forecastView'),get=(f,a)=>page.evaluate(f,a),text=()=>V.innerText();
 const shot=async(n,l)=>{if(out)await (l||page).screenshot({path:path.join(out,name+'-'+n+'.png'),...(l?{}:{fullPage:true})});};
 const fits=n=>get(()=>document.documentElement.scrollWidth<=innerWidth).then(x=>assert(x,n+' fits the screen'));
 const part=id=>V.locator('[data-fc="'+id+'"]'),openPart=async id=>{if(!await part(id).evaluate(d=>d.open))await part(id).locator('summary').first().click();};
 const toast=()=>page.locator('#toast').innerText();
 asked.length=0;const before=JSON.stringify(await get(()=>state.transactions));
 await page.locator('[data-bank-view=forecast]').click();await V.waitFor();
 // Exact cash, card and "yours" match Tracking, to the cent.
 const b=await get(()=>{const b=displayBalances(today());return [b.cash,b.balances.Mastercard,b.cash-b.balances.Mastercard].map(v=>money(v/100))});
 assert.deepEqual(await V.locator('.fc-now strong').allInnerTexts(),b);
 const f=()=>get(()=>{const f=MyLifeForecast.current();return {likely:f.likely,c30:f.chance30,c90:f.chance90,cash:f.rows[0].p50,p50:f.rows[90].p50,method:f.method,streams:f.streams.map(s=>[s.title,s.kind,s.rejected]),weekly:f.history.weekly,low:f.low}});
 let now=await f();assert.equal(now.cash,await get(()=>displayBalances(today()).cash));
 assert(now.streams.some(s=>s[0]==='Car loan'));assert(now.streams.some(s=>s[1]==='pay'));assert(!now.streams.some(s=>s[0]==='RBC purchase'));
 // Accuracy check finishes, picks a method and saves one small summary.
 await page.waitForFunction(()=>MyLifeForecast.proof);await page.waitForFunction(()=>state.forecastLog?.length===1);
 now=await f();assert.match(await part('proof').innerText(),/in use/);assert.equal(now.method,await get(()=>MyLifeForecast.proof.best));
 assert.match(await text(),now.likely?/Cash likely reaches \$0 on/:/Not expected within 90 days/);assert.match(await text(),/Chance of \$0 in 90 days/);
 assert.equal(await get(()=>saves),1);await get(()=>{render();render()});assert.equal(await get(()=>saves),1,'one summary a day');
 assert(await get(()=>JSON.stringify(state.forecastLog[0]).length)<200);
 await fits('forecast');await get(()=>{document.activeElement.blur()});await shot('top');
 // Chart: a read-out by pointer and keyboard, and the $0 marker on the exact day.
 const C=page.locator('#fcChart');await C.scrollIntoViewIfNeeded();const box=await C.boundingBox();await page.mouse.move(box.x+box.width*.5,box.y+80);
 assert.match(await C.locator('.fc-tip').innerText(),/Middle[\s\S]*Range[\s\S]*Chance/);await shot('chart',page.locator('.fc-chart-card'));
 await C.focus();await page.keyboard.press('PageDown');assert(await C.locator('.fc-tip').isVisible());
 if(now.likely)assert.match(await C.locator('svg').innerHTML(),/fc-hit-dot/);
 assert(await C.locator('.fc-mark-pay').count()>=1);assert(await C.locator('.fc-mark-guess').count()>=1);
 // What if: nothing saved, and typed values stay.
 const W=page.locator('#fcWhatForm');await W.locator('[type=submit]').click();assert.match(await W.locator('[role=alert]').innerText(),/Enter a purchase/);
 await W.locator('[name=buy]').fill('250');await W.locator('[name=cut]').selectOption('20');await W.locator('[type=submit]').click();
 await V.locator('.fc-what .fc-compare').waitFor();assert.equal(await W.locator('[name=buy]').inputValue(),'250');assert.equal(await get(()=>saves),1);await fits('what if');await shot('whatif',page.locator('.fc-what'));
 await W.locator('[data-fc-do=clear]').click();assert.equal(await V.locator('.fc-what .fc-compare').count(),0);
 // Reject and restore a bill, edit pay, plan a card payment and a one-off.
 await openPart('known');const row=t=>part('known').locator('.fc-line',{hasText:t}).first();
 await row('Car loan').getByText('Not a bill').click();await page.waitForFunction(()=>MyLifeForecast.current().streams.find(s=>s.title==='Car loan').rejected);assert.match(await toast(),/Left out/);
 await row('Car loan').getByText('Use it again').click();await page.waitForFunction(()=>!MyLifeForecast.current().streams.find(s=>s.title==='Car loan').rejected);
 await row('Payroll').getByText('Edit').click();const S=part('known').locator('[data-fc-stream]');await S.locator('[name=amount]').fill('600');await S.locator('[type=submit]').click();await S.waitFor({state:'detached'});
 assert.equal(await get(()=>MyLifeForecast.current().streams.find(s=>s.kind==='pay').cents),60000);
 const P=page.locator('#fcPlanForm');await P.locator('[name=date]').fill('2026-06-25');await P.locator('[type=submit]').click();await row('Mastercard payment').waitFor();assert.match(await row('Mastercard payment').innerText(),/Full balance/);
 await P.locator('[name=kind]').selectOption('expense');await P.locator('[name=amount]').fill('75');await P.locator('[name=title]').fill('Concert');await P.locator('[name=date]').fill('2026-06-27');await fits('plan form');await P.locator('[type=submit]').click();await row('Concert').waitFor();await shot('known',part('known'));
 assert.deepEqual(await get(()=>MyLifeForecast.current().events.filter(e=>e.source==='plan').map(e=>[e.date,e.kind,e.cents])),[['2026-06-25','card',null],['2026-06-27','bill',7500]]);
 // A failed save changes nothing.
 await get(()=>{window.failSave=true});await row('Concert').getByText('Remove').click();await page.waitForFunction(()=>/Not saved/.test($('toast').textContent));assert.equal(await get(()=>state.forecastPlan.items.length),2);await get(()=>{window.failSave=false});
 await row('Concert').getByText('Remove').click();await page.waitForFunction(()=>state.forecastPlan.items.length===1);
 // Settings: warning amount, card habit, one-time purchase.
 await openPart('assume');await page.locator('#fcLowForm [name=low]').fill('200');await page.locator('#fcLowForm [type=submit]').click();await page.waitForFunction(()=>MyLifeForecast.current().low===20000);
 await page.locator('#fcCardForm [name=days]').fill('14');await page.locator('#fcCardForm [name=share]').fill('100');await page.locator('#fcCardForm [type=submit]').click();await page.waitForFunction(()=>MyLifeForecast.current().card.source==='yours');
 const big=()=>part('assume').locator('.fc-line',{hasText:'Laptop repair'});await big().getByText('Won’t happen again').click();await page.waitForFunction(()=>state.forecastPlan.once.length===1);await big().getByText('Count it again').waitFor();await fits('settings');await shot('assume',part('assume'));
 await openPart('later');await openPart('proof');await openPart('weeks');await fits('all open');await shot('proof',part('proof'));await shot('later',part('later'));
 // The assistant uses the same numbers.
 const answers=await get(()=>[MyLifeForecast.answer('afford',{amount:100}),MyLifeForecast.answer('savings_goal',{amount:9000}),MyLifeForecast.answer('payment_scenario',{amount:50,months:4}),MyLifeForecast.answer('forecast',{to:'2026-07-31'})]);
 assert.match(answers[0],/Lowest cash after buying it[\s\S]*Actually yours after buying it/);assert.match(answers[1],/Actually yours now/);assert.match(answers[2],/rough/);assert.match(answers[3],/Chance of \$0 in 90 days/);
 // Nothing touched the transactions or the network, and a backup with the new parts passes the checks.
 assert.equal(JSON.stringify(await get(()=>state.transactions)),before);assert.deepEqual(asked.filter(u=>!/\.svg|\.png/.test(u)),[]);
 await get(()=>validateFinanceBackup(JSON.parse(JSON.stringify(state))));
 // The low-cash warning also shows on Tracking.
 await page.locator('[data-bank-view=tracking]').click();if(await get(()=>!!MyLifeForecast.current().lowDate))await page.locator('#lowCash .notice').waitFor();await fits('tracking');
 for(const t of await get(()=>{financeView='forecast';render();return [...document.querySelectorAll('.fc-scroll')].map(b=>b.scrollWidth-b.clientWidth)}))assert(t<=1,'tables fit without scrolling: '+t);
 // Left open past midnight, the page moves to the new day by itself, but waits while something is being typed.
 await page.locator('#fcWhatForm [name=buy]').fill('12');await page.clock.setFixedTime(new Date('2026-06-16T16:00:00Z'));
 const first=()=>get(()=>{refreshTransactionRegisterDate();return $('forecastView').querySelector('.fc-compare tbody th').textContent});
 assert.match(await first(),/15/);await get(()=>document.activeElement.blur());assert.match(await first(),/16/);assert.equal(await page.locator('#fcWhatForm [name=buy]').inputValue(),'12');
 await get(()=>{financeView='tracking';render()});await page.clock.setFixedTime(new Date('2026-06-15T16:00:00Z'));await get(()=>{refreshTransactionRegisterDate();financeView='forecast';render()});
 // Too little history, and none at all.
 await get(()=>{state.transactions=state.transactions.filter(t=>t.date>'2026-05-20'&&t.date<='2026-06-15');state.forecastPlan=undefined;financeView='forecast';render()});
 await page.waitForFunction(()=>MyLifeForecast.proof&&!MyLifeForecast.proof.enough);assert.match(await text(),/Rough estimate/i);assert.match(await part('proof').innerText(),/isn’t enough history/);
 await get(()=>{state.transactions=[];delete state.accountOpening;render()});assert.match(await text(),/Add your starting balances/);await fits('empty');
 // Signing out clears everything, and the next account starts with nothing of the last one's.
 await page.locator('#fcWhatForm [name=buy]').fill('91.25');
 const next=await page.evaluate(()=>{MyLifeForecast.reset();const gone=$('forecastView').textContent;googleOwner='second';state={...defaults(),opening:75};render();return [gone,$('fcWhatForm').elements.namedItem('buy').value,MyLifeForecast.current().rows[0].p50];});
 assert.deepEqual(next,['','',7500],name+' second account '+JSON.stringify(next));
 assert.deepEqual(errors,[]);console.log('PASS '+name);await page.close();
}
(async()=>{const browser=await chromium.launch();try{await Promise.all([run(browser,'phone',390,844),run(browser,'small',360,640,true,400),run(browser,'desktop',1440,900,false,6000)]);}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
