// Run from the repo root with node --test tests/finance_accounts.test.cjs
// Execute the dashboard's actual code offline, omitting Firebase and external scripts.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const source = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map(m => m[1]).find(s => s.includes('function buildCashForecast('));
const script = new vm.Script(source);
const opening = {cutoff:'2026-06-01', balances:{Chequing:100000, 'Budget account':20000, Mastercard:10000}};
const entry = (type, account, amount, extra = {}) => ({
  id:'test', type, amount, ...(account ? {account} : {}),
  date:'2026-06-10', title:'Sample', repeat:'Once', end:'',
  category:type==='Card repayment'?'Transfer':type==='Income'?'Other Income':'Shopping', ...extra
});
const buy = (amount,extra) => entry('Expense','Mastercard',amount,extra);
const pay = (amount,extra) => entry('Card repayment','Chequing',amount,extra);
const refund = (amount,extra) => entry('Card refund','Mastercard',amount,extra);
function load(transactions=[], overrides={}) {
  const dom={addEventListener(){},getElementById(){return {}},querySelectorAll(){return []}};
  const context=vm.createContext({
    window:dom, document:dom, setInterval(){}, setTimeout(){}, clearTimeout(){},
    fetch(){throw Error('No network in finance tests')},
    input:structuredClone({forecastExpenseMode:'scheduled',accountOpening:opening,transactions,...overrides})
  });
  const run=code=>vm.runInContext(code,context);
  run("const Clock=Date; Date=class extends Clock {constructor(...a){super(...(a.length?a:['2026-06-15T12:00:00']))}}");
  script.runInContext(context);
  run('state={...defaults(),...input}');
  return code=>{const r=run(code);return r?.then?r.then(v=>structuredClone(v)):structuredClone(r)};
}
const snapshot=run=>run('trackedBalances(today())');
const totals=run=>run("totals('2026-06',today())");
const forecast=run=>run('buildCashForecast().rows[0].Average');
const budget=run=>run("spendingBudgetValues(200,today(),'Month',occurrences(today()))");

test('legacy history, opening balance and projections are unchanged before setup',()=>{
  const old=[entry('Income',null,125),entry('Expense',null,25,{id:'two',note:'keep'})];
  const run=load(old,{accountOpening:undefined,opening:500});
  assert.equal(snapshot(run),null);
  assert.equal(run('balance(today())'),600);
  assert.equal(forecast(run).balance,600);
  assert.doesNotMatch(run('transactionFields({})'),/Mastercard/);
  run('validateFinanceBackup(state)');
  assert.deepEqual(run('state.transactions'),old);
});
test('closing date is inclusive, previous history is still available and never charged twice',()=>{
  const old=[entry('Expense',null,4,{date:'2026-05-31'}),buy(8,{id:'two',date:'2026-06-01'})];
  const run=load(old,{opening:50});
  assert.equal(run("balance('2026-05-31')"),46);
  assert.equal(run("balance('2026-06-01')"),1100);
  assert.equal(snapshot(run).missing,0);
  assert.equal(totals(run).expense,8);
  assert.deepEqual(run('state.transactions'),old);
});
test('chequing deposit and purchase affect cash only, preserving cents',()=>{
  const run=load([entry('Income','Chequing',260.21),entry('Expense','Chequing',10.99)]);
  assert.deepEqual(snapshot(run),{balances:{...opening.balances,Chequing:124922},cash:144922,net:134922,missing:0});
  assert.equal(totals(run).income,260.21);
  assert.equal(totals(run).expense,10.99);
});
test('a Mastercard purchase increases debt and spending once without moving cash',()=>{
  const run=load([buy(75)]);
  assert.deepEqual(snapshot(run),{balances:{...opening.balances,Mastercard:17500},cash:120000,net:102500,missing:0});
  assert.equal(budget(run).spent,75);
  assert.equal(totals(run).expense,75);
});
test('payment is one transfer, with no new income, expense, budget or net change',()=>{
  const run=load([buy(75),pay(50)]);
  assert.deepEqual(snapshot(run),{balances:{Chequing:95000,'Budget account':20000,Mastercard:12500},cash:115000,net:102500,missing:0});
  assert.equal(totals(run).income,0);
  assert.equal(totals(run).expense,75);
  assert.equal(budget(run).spent,75);
  assert.equal(forecast(run).balance,1025);
  assert.equal(run("registerRows(state.transactions,'all','','','Transfer',today()).length"),1);
  assert.equal(run("normalizeFinanceCategories(state)"),false);
});
test('refund reduces card debt and category spending, never income',()=>{
  const run=load([buy(75),pay(50),refund(15)]);
  assert.deepEqual(snapshot(run),{balances:{Chequing:95000,'Budget account':20000,Mastercard:11000},cash:115000,net:104000,missing:0});
  assert.equal(totals(run).income,0);
  assert.equal(totals(run).expense,60);
  assert.equal(budget(run).spent,60);
  assert.equal(budget(run).remaining,140);
  assert.equal(run("registerRows(state.transactions,'all','','','Variable Expenses',today()).length"),2);
});
test('payment from Budget account, card credit and fixed cost refund',()=>{
  const run=load([entry('Card repayment','Budget account',100),refund(12.13,{category:'Subscriptions'})]);
  assert.deepEqual(snapshot(run),{balances:{Chequing:100000,'Budget account':10000,Mastercard:-1213},cash:110000,net:111213,missing:0});
  assert.equal(budget(run).spent,0);
  assert.equal(totals(run).expense,-12.13);
  assert.match(run('accountPanel(trackedBalances(today()))'),/Mastercard credit/);
  assert.match(run('monthlyBreakdownHTML()'),/Subscriptions<\/span><strong>-\$12\.13/);
});
test('unassigned entries stay in totals with a warning and can be assigned without losing metadata',()=>{
  const old=entry('Expense',null,25,{note:'keep',source:{id:'sample'}});
  const run=load([old]);
  assert.equal(snapshot(run).missing,1);
  assert.equal(totals(run).expense,25);
  assert.equal(snapshot(run).net,110000);
  assert.match(run('financeSummary(buildCashForecast())'),/incomplete/);
  run("state.transactions[0]=transactionRecord({account:'Mastercard'},state.transactions[0])");
  assert.equal(snapshot(run).missing,0);
  assert.equal(snapshot(run).net,107500);
  assert.deepEqual(run('state.transactions[0]'),{...old,account:'Mastercard'});
  assert.deepEqual(run("transactionRecord({account:'Unassigned'},state.transactions[0])"),old);
});
test('weekly series spans opening, includes its end date, and stays one register row',()=>{
  const run=load([buy(4,{date:'2026-05-25',repeat:'Weekly',end:'2026-06-22'})]);
  assert.equal(snapshot(run).balances.Mastercard,10800);
  assert.equal(totals(run).expense,12);
  assert.equal(forecast(run).balance,1088);
  assert.equal(run("trackedBalances('2026-07-31').balances.Mastercard"),11200);
  assert.equal(run('state.transactions.length'),1);
});
test('future transfers are visible separately, leave forecasts flat, and apply on the due date',()=>{
  const run=load([pay(25,{date:'2026-06-17',repeat:'Weekly',end:'2026-06-24'}),refund(10,{date:'2026-07-01'})]);
  assert.equal(snapshot(run).balances.Chequing,100000);
  assert.equal(forecast(run).balance,1100);
  assert.equal(run("trackedBalances('2026-06-24').balances.Chequing"),95000);
  assert.equal(run("trackedBalances('2026-06-24').balances.Mastercard"),5000);
  assert.equal(run("upcomingPayments('2026-06').length"),2);
  assert.equal(run("upcomingPayments('2026-07').length"),0);
  assert.equal(run("totals('2026-07').expense"),-10);
  assert.equal(run('buildCashForecast().rows[1].Average.balance'),1110);
});
for(const mode of ['scheduled','history','budget']){
  test(mode+' forecast counts a refund once and never invents replacement spending',()=>{
    const run=load([refund(20,{date:'2026-06-18'})],{forecastExpenseMode:mode});
    const row=forecast(run);
    assert.equal(row.balance,1120);
    assert.equal(row.income,0);
    assert.equal(row.extra,0);
    assert.equal(run("fcDaily(buildCashForecast()).find(d=>d.date==='2026-06-17').Average"),1100);
    assert.equal(run("fcDaily(buildCashForecast()).find(d=>d.date==='2026-06-18').Average"),1120);
    const past=load([refund(20)],{forecastExpenseMode:mode});
    assert.equal(forecast(past).balance,1120);
  });
}
test('refund does not inflate estimated spending even with a configured budget',()=>{
  const run=load([buy(60),refund(20)],{monthlySpendingBudget:100,forecastExpenseMode:'budget'});
  assert.equal(forecast(run).extra,40);
  assert.equal(forecast(run).balance,1020);
  assert.equal(budget(run).spent,40);
});
test('invalid transfers, refund destinations and nonpositive amounts cannot be saved',()=>{
  for(const bad of [pay(12,{account:'Unassigned'}),pay(12,{account:'Mastercard'}),refund(5,{account:'Chequing'}),entry('Income','Mastercard',1),buy(0),buy(-1),buy(0.001)]){
    const run=load([bad]);
    assert.throws(()=>run('transactionRecord(state.transactions[0])'));
  }
});
test('opening balances accept credits and decimal commas but reject future or invalid cutoffs',()=>{
  const run=load();
  assert.equal(run("parseOpening({cutoff:today(),Chequing:'0','Budget account':'20,12',Mastercard:'-1.20'}).balances.Mastercard"),-120);
  for(const date of ['2026-06-16','2026-02-31','']){
    assert.throws(()=>run("checkOpening({...state.accountOpening,cutoff:'"+date+"'})"));
  }
});
test('JSON backup round trip, including a transfer and a refund, preserves original records',()=>{
  const records=[buy(90),pay(75,{id:'p'}),refund(32,{id:'r'})];
  const run=load(records);
  run('state=JSON.parse(JSON.stringify(state));validateFinanceBackup(state);normalizeFinanceCategories(state)');
  assert.deepEqual(run('state.transactions'),records);
  assert.equal(snapshot(run).net,104200);
  assert.equal(snapshot(run).balances.Mastercard,8300);
  assert.throws(()=>run('delete state.accountOpening;validateFinanceBackup(state)'));
  assert.throws(()=>load([pay(1,{account:'Mastercard'})])('validateFinanceBackup(state)'));
  assert.throws(()=>load([refund(5,{account:'Chequing'})])('validateFinanceBackup(state)'));
  assert.throws(()=>load([buy(1.001)])('validateFinanceBackup(state)'));
});
test('rendering, balance checks and forecasting never trigger a save, fetch or route',()=>{
  const run=load([buy(1),refund(.2),pay(.8)]);
  run("cloudReady=true;cloudSave=()=>{throw Error('Unexpected write')};finance();finance();balance(today());buildCashForecast()");
  assert.equal(run('sdAllowed()'),false);
  assert.equal(run('sdActive()'),false);
  assert.match(run('manualSyncCard()'),/Automatic refresh is off/);
});

test('refund in the next month reduces that month only, even for fractional dollars',()=>{
  const run=load([buy(.1),buy(.2),refund(.3,{date:'2026-07-01'})]);
  assert.equal(totals(run).expense,.3);
  assert.equal(budget(run).spent,.3);
  assert.equal(run("totals('2026-07').expense"),-.3);
  assert.equal(run("trackedBalances('2026-07-01').balances.Mastercard"),10000);
  assert.equal(run("balance('2026-07-01')"),1100);
});
test('edited or deleted transfers reverse both account movements without touching purchases',()=>{
  const run=load([buy(80),pay(60,{id:'p'})]);
  run("state.transactions[1]=transactionRecord({amount:35,account:'Budget account'},state.transactions[1])");
  assert.deepEqual(snapshot(run).balances,{Chequing:100000,'Budget account':16500,Mastercard:14500});
  run("state.transactions=state.transactions.filter(t=>t.id!=='p')");
  assert.deepEqual(snapshot(run).balances,{...opening.balances,Mastercard:18000});
  assert.equal(totals(run).expense,80);
  assert.equal(run("balance(today())"),1020);
});
test('mixed ledger of 1,000 entries reconciles to the cent with no record changes',()=>{
  let chequing=100000, budgetAccount=20000, card=10000, income=0, expenses=0;
  const records=[];
  for(let i=1;i<=1000;i++){
    const cents=1+(i*739)%12671, value=cents/100;
    let row;
    switch(i%7){
      case 0: row=buy(value);card+=cents;expenses+=cents;break;
      case 1: row=entry('Income','Chequing',value);chequing+=cents;income+=cents;break;
      case 2: row=entry('Expense','Chequing',value);chequing-=cents;expenses+=cents;break;
      case 3: row=pay(value);card-=cents;chequing-=cents;break;
      case 4: row=refund(value);card-=cents;expenses-=cents;break;
      case 5: row=entry('Card repayment','Budget account',value);budgetAccount-=cents;card-=cents;break;
      case 6: row=entry('Income','Budget account',value);budgetAccount+=cents;income+=cents;break;
    }
    records.push({...row,id:String(i)});
  }
  const run=load(records);
  const b=snapshot(run), report=totals(run);
  assert.deepEqual(b.balances,{Chequing:chequing,'Budget account':budgetAccount,Mastercard:card});
  assert.equal(b.net,110000+income-expenses);
  assert.equal(report.expense,expenses/100);
  assert.equal(report.income,income/100);
  assert.deepEqual(run('state.transactions'),records);
});
test('the local assistant reads cash separately from the card and rejects incompatible account edits',async()=>{
  const run=load([buy(75,{title:'Shop'}),pay(50,{title:'Pay'}),refund(15,{title:'Return'})]);
  run(html.slice(html.indexOf('function aiIsFinalExam('),html.indexOf('function aiContextValidate(')));
  run("cloudReady=true;accessOwner=true;state.aiConsent=true");
  const result=await run("aiReadDashboard([{domain:'finance',metric:'balance'}])");
  assert.match(result,/Savings \| \$950\.00/);
  assert.match(result,/Mastercard owed \| \$110\.00/);
  assert.match(result,/Total cash\*\* \| \*\*\$1,150\.00/);
  assert.throws(()=>run("aiValidate({kind:'edit',section:'transactions',target:{title:'Shop'},changes:{type:'Income',category:'Paycheck'}})"),/valid payment/);
});

test('same-day repayment added after snapshot updates both balances once, without spending',()=>{
  const old=buy(10,{id:'before',date:'2026-06-15'});
  const run=load([old]);
  run("state.accountOpening=parseOpening({cutoff:today(),Chequing:'1250.00','Budget account':'200.00',Mastercard:'450.00'})");
  assert.deepEqual(run('state.accountOpening.cutoffIncludedIds'),['before']);
  assert.equal(snapshot(run).balances.Chequing,125000);
  const before=totals(run).expense;
  run("state.transactions.push({id:'after',date:today(),type:'Card repayment',account:'Chequing',title:'Repayment',amount:150.25,repeat:'Once',category:'Transfer',end:''})");
  for(const day of ['2026-06-15','2026-06-16']){
    const b=run("trackedBalances('"+day+"')");
    assert.equal(b.balances.Chequing,109975);
    assert.equal(b.balances.Mastercard,29975);
    assert.equal(b.net,100000);
  }
  assert.equal(totals(run).expense,before);
  assert.equal(run("registerRows(state.transactions,'all','','','Transfer',today()).length"),1);
});
test('resaving today’s balances includes entries already present, and past dates remain end-of-day',()=>{
  const run=load([pay(50,{date:'2026-06-15'})]);
  run("state.accountOpening=parseOpening({cutoff:today(),Chequing:'950','Budget account':'200',Mastercard:'50'})");
  assert.equal(snapshot(run).balances.Chequing,95000);
  assert.equal(snapshot(run).balances.Mastercard,5000);
  assert.equal(run("Object.hasOwn(parseOpening({cutoff:'2026-06-14',Chequing:'950','Budget account':'200',Mastercard:'50'}),'cutoffIncludedIds')"),false);
});

test('renaming chequing accounts preserves ledger keys, backups, forecasts and cash',()=>{
  const run=load([buy(19.01),pay(10),refund(3.25)]);
  const before=run('[state.accountOpening,state.transactions,trackedBalances(today()),buildCashForecast()]');
  assert.deepEqual(run('cashAccounts.map(financeLabel)'),['Savings','Budget account']);
  run("state.financeAccountNames=bankNames({Chequing:'  Travel   fund ', 'Budget account':'Bills'})");
  run('state=JSON.parse(JSON.stringify(state));validateFinanceBackup(state)');
  assert.deepEqual(run('cashAccounts.map(financeLabel)'),['Travel fund','Bills']);
  assert.deepEqual(run('[state.accountOpening,state.transactions,trackedBalances(today()),buildCashForecast()]'),before);
  assert.match(run('accountChoices("Card repayment","Chequing")'),/value="Chequing" selected>Travel fund/);
  assert.match(run('financeSummary()'),/\$1,190\.00/);
  assert.doesNotMatch(run('financeSummary()'),/Cash after Mastercard/);
});

test('invalid aliases are rejected and labels are plain text throughout tracking',()=>{
  const run=load([pay(50)]);
  for(const name of ['  ','X'.repeat(37),'masterCard','unassigned',' BuDget  account ','All']){
    assert.throws(()=>run('bankNames({Chequing:'+JSON.stringify(name)+',"Budget account":"Budget account"})'));
  }
  run('state.financeAccountNames={Chequing:"<img src=x>", "Budget account":"R&D"}');
  for(const expr of ['financeSummary()','transactionRows()','transactionTable(state.transactions)','accountChoices("Expense","")']){
    assert.match(run(expr),/&lt;img src=x&gt;/);
    assert.doesNotMatch(run(expr),/<img src=x>/);
  }
  run('state.financeAccountNames={Chequing:"Mastercard"}');
  assert.deepEqual(run('cashAccounts.map(financeLabel)'),['Savings','Budget account']);
  assert.throws(()=>run('validateFinanceBackup(state)'));
});

test('card filters include payments from either source without counting them twice',()=>{
  const run=load([buy(25),pay(10),pay(20,{account:'Budget account'}),refund(5),entry('Expense',null,3)]);
  assert.deepEqual(run("['All','Mastercard','Budget account','Chequing','Unassigned'].map(k=>bankRows(state.transactions,k).length)"),[5,4,1,1,1]);
  assert.equal(snapshot(run).cash,117000);
  assert.equal(snapshot(run).balances.Mastercard,9000);
  assert.equal(totals(run).expense,23);
});

const correction=(account,cents,payment=false,extra={})=>({
  id:'fix',account,cents,payment,date:'2026-06-15',note:'Reconcile',...extra
});
const display=run=>run('displayBalances(today())');
test('a $50 posted Mastercard payment and a payment correction both lower cash and debt by $50',()=>{
  for(const k of ['Chequing','Budget account']){
    const original=load([buy(75)]),posted=load([buy(75),pay(50,{account:k})]);
    const fixed=load([buy(75)],{balanceCorrections:[correction(k,-5000,true)]});
    assert.equal(display(original).balances.Mastercard,17500);
    for(const run of [posted,fixed]){
      assert.equal(display(run).balances.Mastercard,12500);
      assert.equal(display(run).balances[k],opening.balances[k]-5000);
      assert.equal(display(run).cash,115000);
      assert.deepEqual(totals(run),totals(original));
      assert.deepEqual(budget(run),budget(original));
    }
    assert.deepEqual(fixed('buildCashForecast()'),original('buildCashForecast()'));
    assert.deepEqual(snapshot(fixed),snapshot(original));
    assert.equal(fixed('state.transactions.length'),1);
    fixed("state.balanceCorrections=[]");
    assert.deepEqual(display(fixed),display(original));
  }
});

test('reverse a payment without changing the underlying entry, budget or forecast',()=>{
  const run=load([pay(25),refund(5)]),base=display(run);
  const fingerprint=()=>run('[state.accountOpening,state.transactions,buildCashForecast(),occurrences(today()),monthlyBreakdownHTML()]');
  const original=fingerprint();
  run("state.balanceCorrections=[{...correctionEntry('Chequing','reverse','25','',displayBalances(today()).balances),date:today(),id:'fix'}]");
  assert.equal(display(run).balances.Mastercard,base.balances.Mastercard+2500);
  assert.equal(display(run).cash,base.cash+2500);
  assert.deepEqual(fingerprint(),original);
});

test('match a balance or apply signed changes to one account, including card credit and zero',()=>{
  const run=load();
  for(const [account,action,amount,expected] of [
    ['Chequing','set','0',-100000],['Chequing','add','7.03',703],['Budget account','subtract','2,09',-209],
    ['Mastercard','set','-8.16',-10816],['Mastercard','add','12',1200],['Mastercard','subtract','1',-100]
  ]){
    const row=run('correctionEntry(...'+JSON.stringify([account,action,amount,'Note'])+',displayBalances(today()).balances)');
    assert.equal(row.cents,expected);
    assert.equal(row.payment,false);
    assert.deepEqual(run('changeBalances(displayBalances(today()).balances,'+JSON.stringify(row)+').balances'),{...opening.balances,[account]:opening.balances[account]+expected});
  }
  const credit=load([],{balanceCorrections:[correction('Mastercard',-10816)]});
  assert.equal(display(credit).cash,120000);
  assert.match(credit('financeSummary()'),/Mastercard credit/);
});

test('a correction survives backup, account rename and new purchases and is excluded before its date',()=>{
  const run=load([buy(10)],{balanceCorrections:[correction('Chequing',-1010,true)]});
  run("state=JSON.parse(JSON.stringify(state));validateFinanceBackup(state);state.financeAccountNames={Chequing:'Daily','Budget account':'Bills'}");
  assert.equal(run("displayBalances('2026-06-14').balances.Mastercard"),11000);
  assert.equal(display(run).balances.Mastercard,9990);
  run("state.transactions.push({...state.transactions[0],id:'next',amount:15})");
  assert.equal(display(run).balances.Mastercard,11490);
  assert.equal(display(run).balances.Chequing,98990);
  run('state.balanceCorrections[0].included=true');
  assert.equal(display(run).balances.Mastercard,12500);
  assert.equal(display(run).balances.Chequing,100000);
});

test('reject invalid amounts, ambiguous corrections and malformed backups',()=>{
  const run=load();
  for(const args of [['Chequing','set','1000'],['Mastercard','pay','5'],['Unassigned','add','3'],['Chequing','add','-3'],['Chequing','reverse','0'],['Chequing','subtract','0.001'],['Chequing','other','2']])
    assert.throws(()=>run('correctionEntry(...'+JSON.stringify(args)+',"",displayBalances(today()).balances)'));
  for(const invalid of [{account:'Unknown'},{payment:true,account:'Mastercard'},{date:'no'},{cents:1.1},{cents:0},{cents:Number.MAX_SAFE_INTEGER},{note:'a'.repeat(81)}])
    assert.throws(()=>run('validateFinanceBackup({...state,balanceCorrections:['+JSON.stringify({...correction('Chequing',303),...invalid})+']})'));
  assert.throws(()=>run('validateCorrections(['+JSON.stringify(correction('Chequing',10))+'].concat('+JSON.stringify(correction('Chequing',20))+'),state.accountOpening)'));
});
