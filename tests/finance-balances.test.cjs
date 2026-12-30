// Balances, transfers, corrections, late entries and duplicates. Made-up data, offline.
const test=require('node:test'),assert=require('node:assert/strict');
const {load}=require('./finance-harness.cjs');
const opening={cutoff:'2026-06-01',balances:{Chequing:70000,'Budget account':20000,Mastercard:35000}};
const base={date:'2026-06-10',title:'RBC purchase',repeat:'Once',end:'',category:'Other'};
const card=(amount,x)=>({...base,id:'c',type:'Expense',account:'Mastercard',amount,...x});
const debit=(amount,x)=>({...base,id:'d',type:'Expense',account:'Chequing',amount,...x});
const repay=(amount,x)=>({...base,id:'r',type:'Card repayment',category:'Transfer',account:'Chequing',amount,...x});
const move=(amount,x)=>({...base,id:'t',type:'Account transfer',category:'Transfer',account:'Chequing',toAccount:'Budget account',amount,...x});
const run=(transactions,x={})=>load({accountOpening:opening,transactions,...x});
const now=r=>r('(()=>{const b=displayBalances(today());return [b.cash,b.balances.Mastercard,b.cash-b.balances.Mastercard].map(v=>v/100)})()');
const fix=(account,cents,x)=>({id:'f'+account,date:'2026-06-14',account,payment:false,cents,note:'',at:'2026-06-14T16:00:00.000Z',...x});
const after='2026-06-15T10:00:00.000Z',earlier='2026-06-13T10:00:00.000Z';

test('examples a to d: card purchase, repayment, transfer, debit purchase',()=>{
 const rows=[];
 for(const [row,want] of [[null,[900,350,550]],[card(50),[900,400,500]],[repay(100),[800,300,500]],[move(50),[800,300,500]],[debit(30),[770,300,470]]]){
  if(row)rows.push(row);
  assert.deepEqual(now(run(rows)),want);
 }
 const r=run(rows);
 assert.deepEqual(r('displayBalances(today()).balances'),{Chequing:52000,'Budget account':25000,Mastercard:30000});
 assert.match(r('financeSummary()'),/Actually yours[\s\S]*?\$470\.00/);
});
test('a card refund lowers debt only',()=>assert.deepEqual(now(run([{...card(20),type:'Card refund'}])),[900,330,570]));
test('transfers are never income or spending, and show under both accounts',()=>{
 const r=run([move(50)]);
 assert.deepEqual(r("(({income,expense,list})=>[income,expense,list.length])(totals('2026-06',today()))"),[0,0,0]);
 assert.equal(r("spendingBudgetValues(200,today(),'Month',occurrences(today())).spent"),0);
 assert.deepEqual(r("['All','Chequing','Budget account','Mastercard'].map(k=>bankRows(state.transactions,k).length)"),[1,1,1,0]);
 assert.equal(r("registerRows(state.transactions,'all','','','Transfer',today()).length"),1);
 assert.match(r('transactionRows()'),/Savings → Budget account/);
 assert.match(r('transactionTable(state.transactions)'),/Savings → Budget account/);
 r('state=JSON.parse(JSON.stringify(state));validateFinanceBackup(state)');
 assert.equal(r('normalizeFinanceCategories(state)'),false);
 // An older copy of MyLife open elsewhere may relabel it; the next load puts it right.
 r("state.transactions[0].category='Other'");assert.equal(r('normalizeFinanceCategories(state)'),true);assert.equal(r('state.transactions[0].category'),'Transfer');
});
test('invalid transfers are refused',()=>{
 for(const x of [{toAccount:'Chequing'},{toAccount:''},{toAccount:undefined},{account:'Mastercard'},{account:'Unassigned'},{toAccount:'Mastercard'}])
  assert.throws(()=>run([move(5,x)])('transactionRecord(state.transactions[0])'));
 assert.throws(()=>run([move(5,{toAccount:'Nope'})])('validateFinanceBackup(state)'));
 assert.throws(()=>run([debit(5,{addedAt:'yesterday'})])('validateFinanceBackup(state)'));
 assert.equal(run([])("transactionRecord({type:'Expense',title:'',amount:'5',category:'Food',date:'2026-06-10',repeat:'Once',end:'',account:'Chequing',toAccount:'Budget account'}).toAccount"),undefined);
});
test('an entry added late waits when dated before the correction, counts on the same day, and is asked about both times',()=>{
 for(const [date,counted] of [['2026-06-13',false],['2026-06-14',true]]){
  const r=run([debit(30,{date,addedAt:after})],{balanceCorrections:[fix('Chequing',-1000)]});
  assert.equal(now(r)[0],counted?860:890);
  assert.deepEqual(r('displayBalances(today()).late.map(x=>[x.id,x.account,x.counted])'),[['d','Chequing',counted]]);
  for(const [answer,cash] of [[true,860],[false,890]]){
   r('state.lateAnswers=withLateAnswers({},displayBalances(today()).late,'+answer+')');
   assert.equal(now(r)[0],cash);assert.equal(r('displayBalances(today()).late.length'),0);
   r('validateFinanceBackup(state);delete state.lateAnswers');
  }
 }
});
test('entries added before the correction, dated after it, or from before this feature count without a question',()=>{
 for(const x of [{date:'2026-06-13',addedAt:earlier},{date:'2026-06-15',addedAt:after},{date:'2026-06-13'}]){
  const r=run([debit(30,x)],{balanceCorrections:[fix('Chequing',-1000)]});
  assert.equal(now(r)[0],860);assert.equal(r('displayBalances(today()).late.length'),0);
 }
 // A correction saved by an older version has no time; anything stamped since then came later.
 const r=run([debit(30,{date:'2026-06-13',addedAt:after})],{balanceCorrections:[fix('Chequing',-1000,{at:undefined})]});
 assert.equal(now(r)[0],890);
});
test('repayments and transfers are judged separately for each account',()=>{
 const r=run([repay(100,{date:'2026-06-12',addedAt:after}),move(40,{date:'2026-06-12',addedAt:after})],{balanceCorrections:[fix('Mastercard',-500)]});
 assert.deepEqual(r('displayBalances(today()).balances'),{Chequing:56000,'Budget account':24000,Mastercard:34500});
 assert.deepEqual(r('displayBalances(today()).late.map(x=>x.account)'),['Mastercard']);
 const both=run([repay(100,{date:'2026-06-12',addedAt:after})],{balanceCorrections:[fix('Mastercard',-500),fix('Chequing',1000)]});
 assert.deepEqual(both('displayBalances(today()).balances'),{Chequing:71000,'Budget account':20000,Mastercard:34500});
 both("state.lateAnswers=withLateAnswers({},displayBalances(today()).late.filter(x=>x.account==='Chequing'),true)");
 assert.deepEqual(both('[displayBalances(today()).balances,displayBalances(today()).late.length]'),[{Chequing:61000,'Budget account':20000,Mastercard:34500},1]);
});
test('matching all three balances is one group, records checks, and lands on the typed amounts',()=>{
 const r=run([debit(30)]);
 const rows=r("matchBalances({Chequing:'650','Budget account':'200',Mastercard:'-5.25'},displayBalances(today()).balances)");
 assert.deepEqual(rows.map(x=>[x.account,x.cents,x.checked]),[['Chequing',-2000,undefined],['Budget account',0,true],['Mastercard',-35525,undefined]]);
 r('state.balanceCorrections='+JSON.stringify(rows.map((x,i)=>({...x,id:'g'+i,group:'g',date:'2026-06-15',at:after})))+';validateFinanceBackup(state)');
 assert.deepEqual(r('[displayBalances(today()).balances,displayBalances(today()).correctionCount]'),[{Chequing:65000,'Budget account':20000,Mastercard:-525},1]);
 assert.throws(()=>r("matchBalances({Chequing:' '},{})"),/at least one/);
});
test('likely duplicates: same amount, account and type within two days, including scheduled entries',()=>{
 const r=run([debit(900,{id:'rent',title:'Rent',date:'2026-01-20',repeat:'Monthly'}),debit(12)]);
 const hit=x=>r('likelyDuplicate('+JSON.stringify(debit(900,{date:'2026-06-22',...x}))+')?.id');
 assert.equal(hit({}),'rent');assert.equal(hit({date:'2026-06-23'}),undefined);
 assert.equal(hit({account:'Budget account'}),undefined);assert.equal(hit({type:'Income'}),undefined);assert.equal(hit({amount:900.01}),undefined);
 assert.equal(r('likelyDuplicate(state.transactions[1],"d")'),null);
});
test('a failed cloud save puts everything back; a good one stamps the entry',async()=>{
 const r=run([debit(30)]);
 r("cloudReady=true;cloudSave=async()=>{throw Error('offline')};0");
 await assert.rejects(r('saveTransaction('+JSON.stringify(card(5,{id:undefined}))+')'),/Not saved/);
 assert.equal(r('state.transactions.length'),1);assert.equal(r('financeSaving'),false);
 r('cloudSave=async(d,strict)=>{globalThis.sent=[d.transactions.length,strict]};0');
 const saved=await r('saveTransaction('+JSON.stringify(card(5,{id:undefined}))+')');
 assert.match(saved.addedAt,/^2026-06-15T/);assert.deepEqual(r('sent'),[2,true]);
 // Changing the account counts as adding it to that account now.
 const moved=await r("saveTransaction({...state.transactions[0],account:'Budget account'},state.transactions[0])");
 assert.deepEqual(Object.keys(moved.movedAt),['Budget account']);assert.equal(moved.id,'d');
});
test('the assistant can draft a transfer between the cash accounts',()=>{
 const {html}=require('./finance-harness.cjs'),r=run([]);
 r(html.slice(html.indexOf('function aiIsFinalExam('),html.indexOf('function aiJournalRecord(')));
 const v=r("aiContextValidate({kind:'transfer',amount:25,from:'savings',to:'Budget account'})");
 assert.deepEqual([v.key,v.record.type,v.record.account,v.record.toAccount,v.record.category],['transactions','Account transfer','Chequing','Budget account','Transfer']);
 assert.throws(()=>r("aiContextValidate({kind:'transfer',amount:25,from:'savings',to:'mastercard'})"),/two different/);
});

test('a balance matched to the bank stays put when older entries are fixed, moved, deleted or restored',async()=>{
 const start=()=>{const r=run([debit(50,{addedAt:'2026-06-10T12:00:00Z',date:'2026-06-10'})]);
  r("cloudReady=true;cloudSave=async()=>{};state.balanceCorrections=matchBalances({Chequing:'500','Budget account':'100',Mastercard:'20'},displayBalances(today()).balances).map((x,i)=>({...x,date:today(),at:'2026-06-15T10:00:00Z',id:'m'+i,group:'g'}));0");return r;};
 const now=r=>r('displayBalances(today()).balances'),want={Chequing:50000,'Budget account':10000,Mastercard:2000};
 const fix=(r,change)=>r('(()=>{const o=state.transactions[0];return saveTransaction(transactionRecord('+JSON.stringify(change)+',o),o)})()');
 for(const change of [{amount:'80'},{date:'2026-06-02'},{type:'Income',category:'Paycheck'},{account:'Unassigned'},{amount:'5',repeat:'Weekly'}]){const r=start();await fix(r,change);assert.deepEqual(now(r),want,JSON.stringify(change));assert.deepEqual(r('displayBalances(today()).late'),[]);r('validateFinanceBackup(state);0');}
 // Moved to another account: the old one stays, and only the new one asks.
 let r=start();await fix(r,{account:'Budget account'});assert.deepEqual(now(r),want);assert.deepEqual(r('displayBalances(today()).late.map(x=>x.account)'),['Budget account']);
 // Deleted, then restored, changes nothing and leaves the corrections as they were.
 r=start();const before=r('state.balanceCorrections');
 r("globalThis.gone=state.transactions[0];replaceEntry(gone,null,()=>{state.transactions=[]});0");assert.deepEqual(now(r),want);
 r("replaceEntry(null,gone,()=>{state.transactions=[gone]});0");assert.deepEqual(now(r),want);assert.deepEqual(r('state.balanceCorrections'),before);
 // An entry added after the match still counts, and so does fixing it.
 r=start();await r("saveTransaction(transactionRecord({type:'Expense',title:'New',amount:'10',category:'Food',date:today(),repeat:'Once',end:'',account:'Chequing'}))");assert.equal(now(r).Chequing,49000);
 await r("(()=>{const o=state.transactions[1];return saveTransaction(transactionRecord({amount:'30'},o),o)})()");assert.equal(now(r).Chequing,47000);
 // A failed save puts the correction back too.
 r=start();const c=r('state.balanceCorrections');r("cloudSave=async()=>{throw Error('offline')};0");await assert.rejects(fix(r,{amount:'80'}),/Not saved/);assert.deepEqual(r('state.balanceCorrections'),c);assert.deepEqual(now(r),want);
});
test('a newer match settles an older question for good',async()=>{
 const r=run([debit(10,{repeat:'Weekly',date:'2026-06-02',addedAt:'2026-06-15T11:00:00Z'})]);
 r("cloudReady=true;cloudSave=async()=>{};globalThis.match=(at,id)=>{state.balanceCorrections=[...(state.balanceCorrections||[]),...matchBalances({Chequing:'500'},displayBalances(today()).balances).map(x=>({...x,date:today(),at,id}))]};match('2026-06-15T10:00:00Z','a');0");
 assert.equal(r('displayBalances(today()).late.length'),2);
 r("match('2026-06-15T12:00:00Z','b');0");assert.deepEqual(r('displayBalances(today()).late'),[]);
 await r("(()=>{const o=state.transactions[0];return saveTransaction(transactionRecord({date:'2026-06-04'},o),o)})()");
 assert.equal(r('displayBalances(today()).balances.Chequing'),50000);assert.deepEqual(r('displayBalances(today()).late'),[]);
});
