// Synthetic data, offline only. Run via tests/todo-webkit.py WIDTH THEME OUT --bank
(async()=>{
 "use strict";
 const wait=(ms=50)=>new Promise(r=>setTimeout(r,ms));
 const q=s=>document.querySelector(s);
 let checks=0;
 function ok(v,label){if(!v)throw Error(label);checks++;}
 const click=s=>{const e=q(s);ok(e,"Missing "+s);e.click();};
 const set=(s,v)=>{const e=q(s);e.value=v;ok(e.value===String(v),s+" = "+v);e.dispatchEvent(new Event("change",{bubbles:true}));};
 const step=s=>document.title="Checking "+s;
 const shot=name=>new Promise(resolve=>{window.advance=resolve;document.title="shot "+name;});
 const fit=()=>ok(document.documentElement.scrollWidth<=innerWidth+1,"Page overflow "+document.documentElement.scrollWidth);
 const layout=d=>ok($(d).scrollWidth<=$(d).clientWidth+1,"Dialog overflow "+d);
 const save=async data=>{saves++;window.saved=data;};
 googleOwner="fixture";cloudReady=true;accessOwner=true;cloudSave=save;
 const tx=[
   ["Paycheque",1200,"Paycheck","Income","Chequing",8],
   ["Bookstore return",8,"Shopping","Card refund","Mastercard",12],
   ["Fuel",45.12,"Gas","Expense","Budget account",14],
   ["Card payment",100,"Transfer","Card repayment","Chequing",15],
   ["Groceries",72.48,"Food","Expense","Mastercard",16],
   ["Phone bill",40,"Other","Expense","Budget account",21],
   ["Music plan",12,"Subscriptions","Expense","Mastercard",23]
 ];
 Object.assign(state,{theme:mode,aiConsent:true,forecastExpenseMode:"scheduled",monthlySpendingBudget:400,
   accountOpening:{cutoff:"2026-12-01",balances:{Chequing:200000,"Budget account":40000,Mastercard:12345}},
   transactions:tx.map(([title,amount,category,type,account,date],i)=>({id:"t"+i,title,amount,category,type,account,date:"2026-12-"+String(date).padStart(2,"0"),repeat:"Once",end:""}))});
 month="2026-12";
 document.body.classList.add("authenticated");$("authGate").hidden=true;$("authGate").classList.remove("restoring-session");$("cloudStatus").textContent="Offline preview";
 await wait(100);go("Finances");await wait(500);
 const check=(c,b,m,spent)=>{
   const t=trackedBalances(today()),a=t.balances;
   ok(a.Chequing===c&&a["Budget account"]===b&&a.Mastercard===m,JSON.stringify(a));
   ok(t.cash===c+b&&t.net===c+b-m,"cash and net");
   ok(Math.round(totals("2026-12",today()).expense*100)===spent,"spending");
   ok(q(".bank-cash .bank-total").textContent===money(t.cash/100),"display cash "+q(".bank-cash .bank-total").textContent);
   ok(q(".bank-credit .bank-total").textContent===money(Math.abs(m)/100),"card amount");
 };
 check(310000,35488,8793,10960);fit();
 ok(q(".bank-split").innerText.includes("Savings")&&q(".bank-split").innerText.includes("Budget account"),"defaults");
 await shot("tracking");
 step("Checking corrections and both sides of a payment");
 const ledger=()=>JSON.stringify([state.transactions,state.accountOpening,totals(month,today()),buildCashForecast(),upcomingPayments(month)]);
 const original=ledger(),startSaves=saves;
 const openCorrectionForm=()=>click('[data-correct-balance=""]');
 const value=(k,v)=>set('#correctionForm [name="'+k+'"]',v);
 const applyCorrection=async()=>{
   const prev=saves;
   click("#correctionForm [type=submit]");await wait(450);
   ok(!$("correctionDialog").open&&saves===prev+1,"correction save "+q("#correctionForm [role=alert]").textContent);
   ok(ledger()===original,"ledger, reports and forecast unchanged");
 };
 const currentBalances=(s,b,m)=>{
   const t=displayBalances(today());
   ok(t.cash===s+b&&t.balances.Chequing===s&&t.balances['Budget account']===b&&t.balances.Mastercard===m,"display correction math "+JSON.stringify(t));
   ok(q(".bank-cash .bank-total").textContent===money((s+b)/100)&&q(".bank-credit .bank-total").textContent===money(Math.abs(m)/100),"balance display");
 };
 openCorrectionForm();value("account","Budget account");value("amount","354.88");
 click("#correctionForm [type=submit]");
 ok(saves===startSaves&&!q("#correctionForm [role=alert]").hidden,"no change cannot save");
 value("amount","365.10");value("note","Match bank balance");layout("correctionDialog");
 await shot("match");
 click('[data-mode="payment"]');value("account","Chequing");value("amount","50");
 ok(q("[data-preview]").innerText.includes("$37.93 owed")&&q("[data-preview]").innerText.includes("$3,050.00"),"50 lowers both balances");
 layout("correctionDialog");await shot("correct-payment");
 await applyCorrection();currentBalances(305000,35488,3793);
 state=JSON.parse(JSON.stringify(saved));render();await wait(450);currentBalances(305000,35488,3793);
 ok(JSON.stringify(aiQuickAnswer("show my balances")).includes("$3,404.88"),"assistant reads corrected cash");
 openCorrectionForm();click('[data-mode="payment"]');value("account","Chequing");value("action","reverse");value("amount","50");
 await applyCorrection();currentBalances(310000,35488,8793);
 openCorrectionForm();click("[data-undo]");ok(q("[data-preview]").innerText.includes("$37.93 owed"),"undo preview");
 click("[data-back]");click("[data-undo]");await applyCorrection();currentBalances(305000,35488,3793);
 openCorrectionForm();click("[data-undo]");await applyCorrection();currentBalances(310000,35488,8793);
 cloudSave=async()=>{throw Error("offline");};openCorrectionForm();value("account","Mastercard");value("amount","-12");
 click("#correctionForm [type=submit]");await wait();
 ok($("correctionDialog").open&&!q("#correctionForm [role=alert]").hidden&&state.balanceCorrections.length===0,"correction rollback");
 click("[data-correction-close]");cloudSave=save;
 openCorrectionForm();value("account","Budget account");value("amount","365.10");value("note","Bank balance");
 await applyCorrection();currentBalances(310000,36510,8793);
 click('[data-correct-balance="review"]');ok(q("[data-correction-list]").innerText.includes("Bank balance"),"correction log");
 click("[data-undo]");layout("correctionDialog");await shot("correction-undo");
 await applyCorrection();currentBalances(310000,35488,8793);
 ok(saves===startSaves+6&&net===0,"one save per correction/undo, no external calls");
 const beforeHorizons=saves;

 step("Forecast and navigation");
 const baseline=JSON.stringify(buildCashForecast());
 click('[data-bank-view="forecast"]');await wait(400);
 ok(buildCashForecast().now===3366.95,"forecast net "+buildCashForecast().now);
 ok(document.querySelectorAll('[data-forecast-horizon]').length===6,"forecast horizons");
 await shot("forecast");
 click('[data-forecast-horizon="6"]');
 ok(state.projection===6&&buildCashForecast().rows.length===7,"six month projection");
 click('[data-forecast-horizon="12"]');ok(state.projection===12&&saves===beforeHorizons+2,"horizon restored");
 const initialSaves=saves;
 click('[data-bank-view="tracking"]');await wait(80);
 click('[data-bank-rename]');await wait(150);layout("bankNames");await shot("rename");
 const history=()=>JSON.stringify([state.accountOpening,state.transactions]),before=history();
 const name=(k,v)=>set('#bankNames [name="'+k+'"]',v);
 const submit=()=>click("#bankNames button[type=submit]");
 name("Chequing"," BUDGET   account ");submit();await wait();
 ok(!q("#bankNames [role=alert]").hidden&&saves===initialSaves,"duplicate blocked");
 click("[data-bank-reset]");submit();await wait();
 ok(!$("bankNames").open&&saves===initialSaves,"unchanged skips save");
 cloudSave=async()=>{throw Error("offline");};click("[data-bank-rename]");name("Chequing","Reserve");submit();await wait();
 ok($("bankNames").open&&!q("#bankNames [role=alert]").hidden&&!state.financeAccountNames,"failed save rollback");
 click("#bankNames [data-bank-close]");cloudSave=save;
 step("Rename and reload both accounts");
 click("[data-bank-rename]");name("Chequing","  Rainy   day  ");name("Budget account","Everyday");submit();await wait(150);
 ok(saves===initialSaves+1&&saved.financeAccountNames.Chequing==="Rainy day","rename saved once");
 state=JSON.parse(JSON.stringify(saved));render();await wait();
 ok(history()===before&&JSON.stringify(buildCashForecast())===baseline,"history and forecast unchanged");
 ok(q(".bank-split").innerText.includes("Rainy day")&&q(".bank-split").innerText.includes("Everyday"),"persisted labels");
 ok(JSON.stringify(aiQuickAnswer("show my rainy day balance")).includes("Rainy day has $3,100.00"),"renamed local balance answer");
 click("[data-bank-filter]");set("[name=txAccount]","Mastercard");
 ok(q("#txRecentRows").innerText.includes("Rainy day")&&!q("#txRecentRows").innerText.includes("Fuel"),"payment in card filter");
 click('[data-open-tx-history="history"]');
 ok(q("[name=historyAccount]").value==="Mastercard"&&$("transactionHistoryDialog").innerText.includes("Rainy day"),"history labels");
 click("[data-history-close]");click("[data-clear-tx]");
 click("[data-bank-rename]");click("[data-bank-reset]");submit();await wait(150);
 ok(history()===before&&saves===initialSaves+2&&financeLabel("Chequing")==="Savings","restore defaults");
 const input=(k,v)=>set('#bankEditor [name="'+k+'"]',v);
 const add=async(type,account,amount,preview=false)=>{
   const prev=saves;
   click(type==="Card repayment"?'[data-add-tx="Card repayment"]':'[data-add-tx="Expense"]');
   if(type!=="Card repayment")input("type",type);
   ok($("bankEditor").open,"editor");
   if(type==="Card refund")ok(q("#bankEditor [name=account]").value==="Mastercard","refund account");
   else ok(!q("#bankEditor [name=account]").value,"explicit funding choice");
   input("account",account);input("amount",amount);
   if(preview){await wait(3600);layout("bankEditor");await shot("payment");}
   click("#bankEditor [data-save-form]");await wait(480);
   ok(!$("bankEditor").open&&saves===prev+1,"save "+type+" "+q("#bankEditor .form-error").textContent);
 };
 step("Purchases, transfers from both accounts, refunds and overpayment");
 await add("Expense","Mastercard",20);check(310000,35488,10793,12960);
 await add("Card repayment","Budget account",30,true);check(310000,32488,7793,12960);
 await add("Card repayment","Chequing",50);check(305000,32488,2793,12960);
 await add("Card refund","Mastercard",8);check(305000,32488,1993,12160);
 await add("Card repayment","Chequing",25);check(302500,32488,-507,12160);
 ok(q(".bank-card-label").innerText.includes("credit"),"card credit");
 click('#txRecentRows [data-edit="transactions:t4"]');input("amount","75.48");click("#bankEditor [data-save-form]");await wait(500);
 check(302500,32488,-207,12460);
 click("[data-bank-upcoming]");ok($("bankReports").open&&$("bankReports").innerText.includes("Phone bill"),"monthly details");
 go("Home");ok(document.body.innerText.includes("Total cash"),"home cash");
 go("Finances");await wait(450);fit();
 step("Manual setup and older history");
 delete state.accountOpening;
 state.transactions=[{id:"old",title:"Older purchase",date:"2026-12-01",amount:25,category:"Other",type:"Expense",repeat:"Once",end:""}];
 const old=JSON.stringify(state.transactions);
 render();ok(q(".bank-start")&&q(".bank-start").innerText.includes("Balance as of today"),"legacy view");
 click(".bank-setup summary");fit();
 for(const [k,v] of Object.entries({cutoff:"2026-12-01",Chequing:"100","Budget account":"40",Mastercard:"20"}))set('.bank-setup [name="'+k+'"]',v);
 click(".bank-setup [data-save-form]");await wait(480);
 check(10000,4000,2000,2500);ok(old===JSON.stringify(state.transactions),"setup kept history");
 click('[data-add-tx="Expense"]');input("amount","7");click("#bankEditor [data-save-form]");
 ok(!$("bankEditor").querySelector(".form-error").hidden&&old===JSON.stringify(state.transactions),"require account");
 input("account","Chequing");input("date","2026-12-18");input("repeat","Weekly");
 ok(!q("#bankEditor [name=end]").closest("label").hidden,"recurring end date");
 click("#bankEditor [data-save-form]");await wait(480);
 check(10000,4000,2000,2500);ok(buildCashForecast().rows[0].Average.balance===106,"two future dates");
 await add("Expense","Unassigned",2);check(10000,4000,2000,2700);
 click("[data-find-unassigned]");ok($("transactionHistoryDialog").open&&q("[name=historyAccount]").value==="Unassigned","unassigned review");
 click("[data-history-close]");
 ok(net===0&&!errors.length,"network or runtime error "+errors.join(" "));
 document.title="PASS "+checks+" checks · "+saves+" mock saves · 0 external calls";
})().catch(e=>document.title="FAIL "+e.message+" "+e.stack);
