// The Mastercard due date, with made-up data. Run: node --test tests/card-due.test.cjs
const test=require('node:test'),assert=require('node:assert/strict'),{load}=require('./finance-harness.cjs');
const app=(cardDue,day='2026-06-15',x={})=>load({accountOpening:{cutoff:'2026-01-01',balances:{Chequing:100000,'Budget account':0,Mastercard:25000}},transactions:[],...(cardDue?{cardDue}:{}),...x},{day,files:['card-due.js']});
const pay=(date,amount)=>({id:'p'+date,type:'Card repayment',title:'Mastercard payment',category:'Transfer',account:'Chequing',amount,date,repeat:'Once',end:''});
test('the due date repeats monthly, also at month ends and across years',()=>{
 const next=(date,day)=>app({date},day)('CardDue.next()');
 assert.equal(next('2026-06-20','2026-06-15'),'2026-06-20');assert.equal(next('2026-06-15','2026-06-15'),'2026-06-15');assert.equal(next('2026-06-14','2026-06-15'),'2026-07-14');
 assert.equal(next('2026-07-20','2026-06-15'),'2026-07-20');assert.equal(next('2026-12-14','2026-12-30'),'2027-01-14');
 assert.equal(next('2026-01-31','2026-02-10'),'2026-02-28');assert.equal(next('2026-01-31','2026-03-01'),'2026-03-31');assert.equal(next('2026-01-30','2028-02-29'),'2028-02-29');assert.equal(next('2026-01-31','2026-04-30'),'2026-04-30');
 assert.equal(app()('CardDue.next()'),'');
});
test('the reminder shows for the last week, only while something is owed',()=>{
 const said=(date,x)=>app({date},undefined,x)('CardDue.notice(true)');
 assert.equal(said('2026-06-23'),'');assert.match(said('2026-06-22'),/due in 7 days<\/strong> \(Mon.*Jun.*22\)\. Your total balance is \$250\.00\. Add your statement balance/);
 assert.match(said('2026-06-16'),/due tomorrow/);assert.match(said('2026-06-15'),/due today/);assert.equal(said('2026-06-14'),'');
 assert.equal(said('2026-06-20',{transactions:[pay('2026-06-10',250)]}),'');assert.equal(app()('CardDue.notice(true)'),'');
 const page=app({date:'2026-06-20'})('financeSummary()');assert.match(page,/Due .*Jun.*20 · in 5 days/);assert.match(page,/card-due-notice/);assert.match(app()('financeSummary()'),/Statement and due date/);
});
test('it never changes balances or the forecast, and damaged values are ignored or refused',()=>{
 const b=x=>app(x)('displayBalances(today())');assert.deepEqual(b({date:'2026-06-20'}),b());
 for(const bad of ['x',[],{date:'2026-02-30'},{date:'2026-06-20',event:{id:5}}]){assert.equal(app(bad)('CardDue.next()'),'');assert.throws(()=>app(bad)('validateFinanceBackup(state)'),/due date/);}
 app({date:'2026-06-20',event:{calendarId:'a',id:'b'}})('validateFinanceBackup(state);0');app()('validateFinanceBackup(state);0');
});
test('the calendar event repeats on the right day and alerts at 9 AM a week before',()=>{
 const e=date=>app()('CardDue.event("'+date+'")'),x=e('2026-06-20');
 assert.deepEqual([x.start,x.end,x.recurrence],[{date:'2026-06-20'},{date:'2026-06-21'},['RRULE:FREQ=MONTHLY;BYMONTHDAY=20']]);
 const alert=new Date(Date.UTC(2026,5,20)-x.reminders.overrides[0].minutes*6e4).toISOString();assert.equal(alert,'2026-06-13T09:00:00.000Z');assert.equal(x.reminders.useDefault,false);assert.equal(x.visibility,'private');
 assert.deepEqual(e('2026-08-31').recurrence,['RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1']);assert.deepEqual(e('2026-08-29').recurrence,['RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29;BYSETPOS=-1']);
});

const buy=(date,amount)=>({id:'b'+date+amount,type:'Expense',title:'Shop',category:'Other',account:'Mastercard',amount,date,repeat:'Once',end:''});
// Owed $250 on January 1. The statement closed May 28 at $400; due June 20.
const st=(x={},day)=>app({date:'2026-06-20'},day,{cardStatement:{cents:40000,date:'2026-05-28',min:1000},...x});
const three=[buy('2026-05-10',150),buy('2026-06-05',90)];
test('the statement balance, payments, new purchases and total always add up',()=>{
 const s=(x,day)=>{const v=st(x,day)('CardDue.statement()');assert.equal(v.left+v.fresh,v.total);return v;};
 let v=s({transactions:three});assert.deepEqual([v.amount,v.paid,v.left,v.fresh,v.total,v.due,v.days,v.guess],[40000,0,40000,9000,49000,'2026-06-20',5,false]);
 // Paying part, all, or more than the statement. Payments up to the closing day are already in it.
 v=s({transactions:[...three,pay('2026-06-10',150),pay('2026-05-28',50)]});assert.deepEqual([v.paid,v.left],[15000,25000]);
 v=s({transactions:[...three,pay('2026-06-10',400)]});assert.deepEqual([v.left,v.fresh,v.next],[0,9000,'2026-07-20']);
 v=s({transactions:[...three,pay('2026-06-10',450)]});assert.deepEqual([v.left,v.fresh],[0,4000]);
 v=s({transactions:[...three,pay('2026-06-10',500)]});assert.deepEqual([v.left,v.total],[0,-1000]);
});
test('the reminder is about the statement, not the total, and stops once the statement is paid',()=>{
 const said=(x,day)=>st({transactions:three,...x},day)('CardDue.notice()');
 assert.match(said(),/statement is due in 5 days<\/strong>.*Pay \$400\.00\./);assert.doesNotMatch(said(),/490/);
 assert.match(said({transactions:[...three,pay('2026-06-10',150)]}),/Pay \$250\.00\. You’ve paid \$150\.00 since it closed/);
 assert.equal(said({transactions:[...three,pay('2026-06-10',400)]}),'');assert.equal(said({},'2026-06-12'),'');
 assert.match(said({},'2026-06-22'),/was due 2 days ago.*still shows \$400\.00 unpaid/);
 const page=st({transactions:three})('financeSummary()');assert.match(page,/\$400\.00 due .*Jun.*20/);assert.match(page,/Total balance/);assert.match(page,/New since your statement[\s\S]*?\$90\.00/);
});
test('each due date goes with its own statement, and the next one is worked out until the real one is typed in',()=>{
 const at=(day,x={})=>st({transactions:[...three,pay('2026-06-10',400)],...x},day)('CardDue.statement()');
 assert.equal(at('2026-06-27').closed,'2026-05-28');assert.equal(at('2026-06-27').next,'2026-07-20');
 const v=at('2026-06-28');assert.deepEqual([v.closed,v.guess,v.amount,v.due,v.min],['2026-06-28',true,9000,'2026-07-20',undefined]);
 const due=(closed,date,day)=>app({date},day,{cardStatement:{cents:100,date:closed}})('CardDue.statement().due');
 assert.equal(due('2026-12-22','2027-01-12','2026-12-30'),'2027-01-12');assert.equal(due('2026-06-05','2026-06-26','2026-06-15'),'2026-06-26');
 assert.equal(due('2026-05-31','2026-06-30','2026-06-15'),'2026-06-30');assert.equal(due('2026-06-10','2026-06-15','2026-06-15'),'2026-07-15');
 assert.equal(app({date:'2026-06-20'},'2026-06-15')('CardDue.statement()'),null);assert.equal(app(null,'2026-06-15',{cardStatement:{cents:100,date:'2026-06-01'}})('CardDue.statement().due'),'');
});
test('the statement never changes balances, and damaged values are ignored or refused',()=>{
 assert.deepEqual(st()('displayBalances(today())'),app()('displayBalances(today())'));st()('validateFinanceBackup(state);0');
 for(const bad of [5,{date:'x',cents:1},{date:'2026-06-01',cents:-1},{date:'2026-06-01',cents:1.5},{date:'2026-06-01',cents:5,min:6}]){const r=app(null,undefined,{cardStatement:bad});assert.equal(r('CardDue.statement()'),null);assert.throws(()=>r('validateFinanceBackup(state)'),/statement/);}
});
