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
 assert.equal(said('2026-06-23'),'');assert.match(said('2026-06-22'),/due in 7 days<\/strong> \(Mon.*Jun.*22\)\. You owe \$250\.00\./);
 assert.match(said('2026-06-16'),/due tomorrow/);assert.match(said('2026-06-15'),/due today/);assert.equal(said('2026-06-14'),'');
 // A part payment is mentioned but doesn't hide it. A payment before the last due date isn't this month's.
 assert.match(said('2026-06-20',{transactions:[pay('2026-06-10',100),pay('2026-05-19',30)]}),/You owe \$120\.00\. You’ve paid \$100\.00 since/);
 assert.equal(said('2026-06-20',{transactions:[pay('2026-06-10',250)]}),'');assert.equal(app()('CardDue.notice(true)'),'');
 const page=app({date:'2026-06-20'})('financeSummary()');assert.match(page,/Due .*Jun.*20 · in 5 days/);assert.match(page,/card-due-notice/);assert.match(app()('financeSummary()'),/Add due date/);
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
