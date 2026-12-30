// Made-up data, offline. Run: node tests/finance-balances-flow.cjs [screenshot folder]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),out=process.argv[2];
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'};
async function run(browser,name,width,height,dark){
 const page=await browser.newPage({viewport:{width,height},timezoneId:'America/Toronto',deviceScaleFactor:out?2:1});page.setDefaultTimeout(5000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{errors.push('browser pop-up: '+d.message());void d.dismiss();});
 await page.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
  return u.host==='dashboard.test'&&fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]||'text/plain'}):r.abort();});
 await page.clock.install({time:new Date('2026-06-15T16:00:00Z')});
 await page.goto('https://dashboard.test/');
 await page.evaluate(dark=>{
  googleOwner='fixture';cloudReady=true;accessOwner=true;window.saves=0;
  window.cloudShape=v=>{if(v===undefined)throw Error('undefined value');if(Array.isArray(v)&&v.some(Array.isArray))throw Error('Nested arrays are not supported');if(v&&typeof v==='object')Object.values(v).forEach(cloudShape);};cloudSave=async d=>{if(window.failSave)throw Error('offline');cloudShape(d);saves++;window.saved=d;};
  Object.assign(state,{aiConsent:true,theme:dark?'dark':'light',accountOpening:{cutoff:'2026-06-01',balances:{Chequing:70000,'Budget account':20000,Mastercard:35000}},
   transactions:[{id:'rent',type:'Expense',category:'Other',title:'Rent',amount:300,date:'2026-06-16',repeat:'Monthly',end:'',account:'Chequing'}]});
  document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');render();go('Finances');
 },dark);
 const get=(f,a)=>page.evaluate(f,a),E=page.locator('#bankEditor'),C=page.locator('#correctionDialog'),Q=page.locator('#quickAddDialog');
 const shot=async n=>{if(out){await page.clock.runFor(600);await page.screenshot({path:path.join(out,name+'-'+n+'.png')});}};
 const fits=n=>get(()=>document.documentElement.scrollWidth<=innerWidth).then(x=>assert(x,n+' fits the screen'));
 const cash=()=>get(()=>{const b=displayBalances(today());return [b.balances.Chequing,b.balances['Budget account'],b.balances.Mastercard].map(x=>x/100)});
 const saveEditor=()=>E.locator('[data-save-form]').click(),shut=d=>d.waitFor({state:'hidden'});
 assert.match(await page.locator('.bank-yours').innerText(),/Actually yours[\s\S]*\$550\.00/);
 // A transfer in the full form. Choosing one account settles the other.
 await page.locator('.bank-add').click();
 await E.locator('[name=type]').selectOption('Account transfer');
 assert(!await E.locator('[name=category]').isVisible());
 await E.locator('[name=account]').selectOption('Chequing');assert.equal(await E.locator('[name=toAccount]').inputValue(),'Budget account');
 await E.locator('[name=toAccount]').selectOption('Chequing');assert.equal(await E.locator('[name=account]').inputValue(),'Budget account');
 await E.locator('[name=account]').selectOption('Chequing');await E.locator('[name=amount]').fill('50');await shot('transfer');
 // A failed save keeps the form and what was typed.
 await get(()=>{window.failSave=true});await saveEditor();await E.locator('.form-error:not([hidden])').waitFor();
 assert.match(await E.locator('.form-error').innerText(),/Not saved/);assert.equal(await E.locator('[name=amount]').inputValue(),'50');
 assert.equal(await get(()=>state.transactions.length),1);assert.doesNotMatch(await page.locator('#toast').innerText(),/Transaction saved/);await shot('failed');
 await get(()=>{window.failSave=false});await saveEditor();await shut(E);
 assert.deepEqual(await cash(),[650,250,350]);assert.match(await page.locator('#toast').innerText(),/Transaction saved/);
 assert.match(await page.locator('#txRecentRows').innerText(),/Savings → Budget account/);
 // "Saved" waits for the cloud.
 await get(()=>{const real=cloudSave;window.release=null;cloudSave=d=>new Promise(r=>{window.release=()=>{cloudSave=real;real(d).then(r)}});$('toast').textContent=''});
 await page.locator('.bank-add').click();await E.locator('[name=account]').selectOption('Mastercard');await E.locator('[name=amount]').fill('20');await saveEditor();
 await page.waitForFunction(()=>window.release);assert.equal(await get(()=>$('toast').textContent),'');
 assert.equal(await E.locator('[data-save-form]').innerText(),'Saving…');await page.keyboard.press('Escape');assert(await E.isVisible(),'stays open while saving');
 await get(()=>release());await shut(E);assert.match(await page.locator('#toast').innerText(),/Transaction saved/);
 // Duplicate warning in the form, including a scheduled entry; changing the amount clears it.
 await page.locator('.bank-add').click();await E.locator('[name=account]').selectOption('Chequing');await E.locator('[name=amount]').fill('300');await saveEditor();
 assert.match(await E.locator('.tx-duplicate').innerText(),/duplicate[\s\S]*Rent[\s\S]*monthly/);assert.equal(await E.locator('[data-save-form]').innerText(),'Save anyway');await fits('duplicate');await shot('duplicate');
 await E.locator('[name=amount]').fill('301');assert.equal(await E.locator('.tx-duplicate').count(),0);assert.equal(await E.locator('[data-save-form]').innerText(),'Add transaction');
 await E.locator('[name=amount]').fill('300');await saveEditor();await saveEditor();await shut(E);assert.equal(await get(()=>state.transactions.length),4);
 // The + button: same warning, same failure handling, plus card payments and transfers.
 const open=()=>page.locator('#quickAdd').click(),kind=k=>Q.locator('[data-qa-money="'+k+'"]').click(),amount=v=>Q.locator('[name=amount]').fill(v),qSave=()=>Q.locator('.qa-save').click();
 await open();await amount('300');await Q.locator('[data-qa-category=Other]').click();await Q.locator('[name=account]').selectOption('Chequing');await qSave();
 assert.match(await Q.locator('.tx-duplicate').innerText(),/duplicate/);assert.equal(await Q.locator('.qa-save').innerText(),'Save anyway');await shot('quick-duplicate');
 await get(()=>{window.failSave=true});await qSave();await Q.locator('.qa-error:not([hidden])').waitFor();assert.match(await Q.locator('.qa-error').innerText(),/Not saved/);
 assert.equal(await Q.locator('[name=amount]').inputValue(),'300');assert.equal(await get(()=>state.transactions.length),4);
 await get(()=>{window.failSave=false});await qSave();await shut(Q);assert.equal(await get(()=>state.transactions.length),5);
 await open();await amount('25');await kind('Account transfer');assert.equal(await Q.locator('[name=amount]').inputValue(),'25');
 await Q.locator('[name=account]').selectOption('Budget account');assert.equal(await Q.locator('[name=toAccount]').inputValue(),'Chequing');await fits('quick transfer');await shot('quick-transfer');await qSave();await shut(Q);
 await open();await kind('Card repayment');await amount('100');await Q.locator('[name=account]').selectOption('Chequing');await qSave();await shut(Q);
 assert.deepEqual(await cash(),[650-600+25-100,225,270]);
 // Match all three balances in one step.
 const before=await cash();
 await page.locator('[data-correct-balance]').last().click();
 for(const [k,v] of [['Chequing','500'],['Budget account','225'],['Mastercard','260']])await C.locator('[name="all_'+k+'"]').fill(v);
 assert.match(await C.locator('[data-preview]').innerText(),/matches/);await fits('correct all');await shot('correct-all');
 await C.locator('[type=submit]').click();await shut(C);assert.deepEqual(await cash(),[500,225,260]);
 // Added afterwards with an earlier date: not counted until answered. Same day: counted, still asked.
 await page.clock.runFor(5000);
 const add=async(value,date,account)=>{await page.locator('.bank-add').click();await E.locator('[name=account]').selectOption(account);await E.locator('[name=amount]').fill(value);await E.locator('[name=date]').fill(date);await saveEditor();await shut(E);};
 await add('11','2026-06-12','Chequing');assert.match(await page.locator('#toast').innerText(),/isn’t counted yet/);assert.deepEqual(await cash(),[500,225,260]);
 await add('7','2026-06-15','Mastercard');assert.deepEqual(await cash(),[500,225,267]);
 const L=page.locator('.bank-late');assert.equal(await L.locator('.bank-row').count(),2);await fits('late');await L.scrollIntoViewIfNeeded();await shot('late');
 await L.locator('[data-late="0:out"]').click();await page.waitForFunction(()=>document.querySelectorAll('.bank-late .bank-row').length===1);assert.deepEqual(await cash(),[489,225,267]);
 await L.locator('[data-late="0:in"]').click();await L.waitFor({state:'hidden'});assert.deepEqual(await cash(),[489,225,260]);
 // One undo takes back all three.
 await page.locator('[data-correct-balance=review]').click();assert.equal(await C.locator('[data-undo]').count(),1);
 await C.locator('[data-undo]').click();await C.locator('[type=submit]').click();await shut(C);
 assert.deepEqual(await cash(),[before[0]-11,before[1],before[2]+7]);
 // The CSV and history know about transfers.
 await page.locator('[data-open-tx-history]').first().click();const H=page.locator('#transactionHistoryDialog');
 await H.locator('[name=historyCategory]').selectOption('Transfer');assert.match(await H.innerText(),/Savings → Budget account/);
 await H.locator('[data-edit]').first().click();await H.locator('[name=amount]').fill('26');await H.locator('#txHistoryEditForm [type=submit]').click();
 await H.locator('#txHistoryEditForm').waitFor({state:'detached'});await H.locator('[data-history-close]').click();
 // Deleting an entry the bank balance already covered, then Undo: the matched balances never move.
 const kept=await get(()=>{const at='2099-01-01T00:00:00Z';state.balanceCorrections=[...(state.balanceCorrections||[]),...matchBalances({Chequing:'500','Budget account':'100',Mastercard:'20'},displayBalances(today()).balances).map((x,i)=>({...x,date:today(),at,id:'keep'+i,group:'keep'}))];state.accountOpening.cutoffIncludedIds??=[];go('Finances');return JSON.stringify(displayBalances(today()).balances)});
 const bal=()=>get(()=>JSON.stringify(displayBalances(today()).balances)),count=()=>get(()=>state.transactions.length),had=await count();
 const once=await get(()=>[...document.querySelectorAll('#txRecentRows [data-delete]')].map(b=>b.dataset.delete).find(k=>state.transactions.some(t=>'transactions:'+t.id===k&&t.repeat==='Once'&&t.account)));
 await get(k=>{[...document.querySelectorAll('#txRecentRows [data-delete]')].find(b=>b.dataset.delete===k).click()},once);await page.locator('.delete-overlay [data-yes]').click();await page.waitForFunction(n=>state.transactions.length===n-1,had);
 assert.equal(await count(),had-1);assert.equal(await bal(),kept);
 await page.locator('#toast button',{hasText:'Undo'}).click();await page.waitForFunction(n=>state.transactions.length===n,had);assert.equal(await bal(),kept);
 const csv=await get(async()=>{let body='';const real=download;download=(n,b)=>{body=b};go('Settings');$('csv').click();download=real;return body});
 assert.match(csv.split('\r\n')[0],/account,toAccount$/);assert.match(csv,/"Account transfer".*"Savings","Budget account"/);
 assert.deepEqual(errors,[]);console.log('PASS '+name);await page.close();
}
(async()=>{const browser=await chromium.launch();try{await Promise.all([run(browser,'phone',390,844),run(browser,'small',360,640,true),run(browser,'desktop',1440,900)]);}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
