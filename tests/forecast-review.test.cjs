// One test for each problem found while reviewing the forecast. Made-up data. Run: node --test tests/forecast-review.test.cjs
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {load,html}=require('./finance-harness.cjs'),E=require(path.join(__dirname,'../forecast-engine.js'));
const files=['forecast-engine.js','forecast.js'],D=(s,n)=>new Date(Date.parse(s+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const t=(id,type,amount,date,x={})=>({id,type,amount,date,repeat:'Once',end:'',title:'RBC purchase',category:type==='Income'?'Paycheck':type==='Card repayment'?'Transfer':'Other',account:'Chequing',...x});
const open=(cash,card=0,cutoff='2026-01-01')=>({accountOpening:{cutoff,balances:{Chequing:cash*100,'Budget account':0,Mastercard:card*100}}});
const app=(state,o={})=>load({...open(500),transactions:[],...state},{files,...o});
const nested=v=>Array.isArray(v)?v.some(x=>Array.isArray(x)||nested(x)):!!v&&typeof v==='object'&&Object.values(v).some(nested);

test('1. the daily summary has a shape the cloud accepts, and a failed one is not kept',async()=>{
 const r=app({transactions:[t('a','Expense',5,'2026-06-10')]});
 await r("cloudReady=true;googleOwner='u';cloudSave=async d=>{globalThis.sent=d};MyLifeForecast.record()");
 const sent=r('sent');assert.equal(sent.forecastLog.length,1);assert.equal(nested(sent),false);assert.equal(r('MyLifeForecast.log().length'),1);
 const f=app({transactions:[t('a','Expense',5,'2026-06-10')]});
 await f("cloudReady=true;googleOwner='u';cloudSave=async()=>{throw Error('refused')};MyLifeForecast.record()");
 assert.equal(f("'forecastLog' in state&&state.forecastLog?.length||0"),0);
});
test('2. another account never sees the last one’s forecast, even with identical entries',()=>{
 assert.match(html.split('function lock(')[1].slice(0,700),/MyLifeForecast\.reset\(\)/);
 const r=load({opening:1234,transactions:[]},{files});
 assert.equal(r("googleOwner='one';MyLifeForecast.current().rows[0].p50"),123400);
 assert.equal(r("googleOwner='two';state={...defaults(),opening:75};MyLifeForecast.current().rows[0].p50"),7500);
});
test('3. every method keeps a scheduled overdraft',()=>{
 const deposits=Array.from({length:106},(_,i)=>t('d'+i,'Income',1,D('2026-06-15',-i),{category:'Other Income'}));
 const r=app({...open(394,0,'2026-02-01'),transactions:[...deposits,t('rent','Expense',900,'2026-06-16',{title:'Rent'})]});
 const input=r('MyLifeForecast.input(today())');assert.equal(input.cash,50000);
 for(const method of ['new','old','simple']){const f=E.forecast(input,{method,old:0});assert.ok(f.rows[1].p90<0,method);assert.equal(f.chance30,1,method);assert.equal(f.likely,'2026-06-16',method);}
});
test('4. an unrelated plan does not replace the rent',()=>{
 const rent=Array.from({length:6},(_,i)=>t('r'+i,'Expense',900,'2026-0'+(i+1)+'-02',{title:'Rent'})),base={...open(6900,0,'2025-12-31'),transactions:rent};
 const plan={items:[{id:'p',kind:'expense',title:'Car repair',cents:75000,date:'2026-07-03',card:false,made:'2026-06-15'}]};
 const at=(state,date)=>app(state)("MyLifeForecast.current().rows.find(x=>x.date==='"+date+"').p50");
 assert.equal(at(base,'2026-07-03'),60000);assert.equal(at({...base,forecastPlan:plan},'2026-07-03'),-15000);
 assert.equal(at({...base,forecastPlan:{items:[{...plan.items[0],title:'Rent',cents:90000}]}},'2026-07-03'),60000);
});
test('5. scheduled pay is not also drawn as irregular pay',()=>{
 const pays=['2026-04-01','2026-04-20','2026-05-02','2026-06-10'].map((d,i)=>t('p'+i,'Income',1000,d,{title:'Acme'}));
 const r=app({...open(0),transactions:[...pays,t('s','Income',1000,'2026-07-15',{title:'Acme payroll',repeat:'Monthly'})]});
 const row=r("(({p10,p50,p90})=>[p10,p50,p90])(MyLifeForecast.current().rows.find(x=>x.date==='2026-07-30'))"),ledger=r("displayBalances('2026-07-30').cash");
 assert.deepEqual(row,[ledger,ledger,ledger]);
});
test('6. a $1 card payment does not complete a full-balance plan',()=>{
 const plan={items:[{id:'p',kind:'card',title:'Card',cents:null,date:'2026-06-17',made:'2026-06-15',at:'2026-06-15T13:00:00.000Z'}],card:{days:30,share:100}};
 const run=x=>app({...open(201,401),forecastPlan:plan,transactions:[t('x','Card repayment',x,'2026-06-15',{addedAt:'2026-06-15T15:00:00.000Z'})]})("(f=>[f.likely,f.rows[2].p50])(MyLifeForecast.current())");
 assert.deepEqual(run(1),['2026-06-17',-20000]);assert.equal(run(401)[1],-20000);
 // A payment entered before the plan was made is not that plan.
 const early=app({...open(900,400),forecastPlan:plan,transactions:[t('x','Card repayment',400,'2026-06-14',{addedAt:'2026-06-14T15:00:00.000Z'}),t('c','Expense',100,'2026-06-15',{account:'Mastercard'})]});
 assert.deepEqual(early("(f=>[f.debtLine[2],f.rows[2].p50<50000])(MyLifeForecast.current())"),[0,true]);
});
test('7. a scheduled card payment moves its full amount',()=>{
 const r=app({...open(150,100),transactions:[t('x','Card repayment',200,'2026-06-20')]});
 assert.deepEqual(r("(f=>[f.rows[5].p50,f.debtLine[5]])(MyLifeForecast.current())"),[-5000,-10000]);
});
test('8. answering one date of a repeating entry leaves its other dates alone',()=>{
 const r=app({...open(500,0,'2026-06-01'),balanceCorrections:[{id:'c',date:'2026-06-15',at:'2026-06-15T12:00:00.000Z',account:'Chequing',payment:false,cents:0,checked:true,note:''}],
  transactions:[t('w','Expense',30,'2026-06-08',{repeat:'Weekly',addedAt:'2026-06-15T18:00:00.000Z'})]});
 assert.deepEqual(r('[displayBalances(today()).cash,lateEntries(today()).filter(x=>!x.answered).map(x=>x.date)]'),[47000,['2026-06-08','2026-06-15']]);
 r("state.lateAnswers=withLateAnswers(state.lateAnswers,lateEntries(today()).filter(x=>x.date==='2026-06-08'),false);0");
 assert.deepEqual(r('[displayBalances(today()).cash,lateEntries(today()).filter(x=>!x.answered).map(x=>x.date)]'),[47000,['2026-06-15']]);
});
test('10. a replay starts from the balance known on that date',()=>{
 const r=app({...open(1000),transactions:[t('late','Expense',200,'2026-03-02',{addedAt:'2026-05-01T12:00:00.000Z'})]});
 assert.equal(r("MyLifeForecast.input('2026-04-01',true).cash"),100000);assert.equal(r("MyLifeForecast.input(today()).cash"),80000);assert.equal(r('state.transactions.length'),1);
});
test('11. changing the opening balance updates the forecast',()=>{
 const r=load({opening:500,transactions:[]},{files});
 assert.deepEqual(r('[MyLifeForecast.current().rows[0].p50,(state.opening=150,MyLifeForecast.current().rows[0].p50)]'),[50000,15000]);
});
test('12. what you can afford a day is never rounded up',()=>{
 // $10 a day, $157.60 left and $100 kept aside: 64 cents a day for 90 days.
 const r=app({...open(157.6+560),forecastPlan:{low:10000},transactions:Array.from({length:56},(_,i)=>t('d'+i,'Expense',10,D('2026-06-15',-1-i)))}),said=r("[MyLifeForecast.current().pace,MyLifeForecast.view()]");
 assert.deepEqual(said[0],{usual:1000,afford:64});assert.match(said[1],/Your average spending<\/span><strong class="red">\$10\.00 a day/);assert.match(said[1],/You can afford about \$0\.64 a day/);assert.doesNotMatch(said[1],/Safe to spend/);
});
// ---- Second review, and cases found while fixing it --------------------------------------------------------------
const rents=(n=6,title='Rent',amount=900,on='02')=>Array.from({length:n},(_,i)=>t(title+i,'Expense',amount,'2026-0'+(7-n+i)+'-'+on,{title}));
const june=state=>app({...open(0),...state},{day:'2026-06-30'}),line=(r,...dates)=>dates.map(d=>r("MyLifeForecast.current().rows.find(x=>x.date==='"+d+"').p50"));
const paid=rows=>rows.reduce((n,x)=>n+x.amount,0);
test('a schedule that starts later leaves the bills before it in place',()=>{
 for(const start of ['2026-10-02','2026-08-02','2026-07-05']){
  const r=june({...open(500+5400),transactions:[...rents(),t('s','Expense',900,start,{title:'Rent',repeat:'Monthly'})]});
  assert.deepEqual(line(r,'2026-07-10','2026-08-10','2026-09-10'),[-40000,-130000,-220000],start);
 }
 const pays=Array.from({length:6},(_,i)=>t('p'+i,'Income',1000,'2026-0'+(i+1)+'-15',{title:'Acme'}));
 const r=june({transactions:[...pays,t('s','Income',1000,'2026-10-15',{title:'Acme payroll',repeat:'Monthly'})]});
 assert.deepEqual(line(r,'2026-07-20','2026-08-20','2026-09-20'),[700000,800000,900000]);
 assert.equal(r("MyLifeForecast.current().monthly.in"),100000);
});
test('two different bills are never merged, and one schedule replaces one bill',()=>{
 const loan={category:'Car Payments'},honda=rents(6,'Honda',300).map(x=>({...x,...loan}));
 const later=(title,amount,date,x)=>t('s','Expense',amount,date,{title,repeat:'Monthly',...loan,...x});
 const at=(rows,...d)=>line(june({...open(500+1800),transactions:rows}),...d);
 assert.deepEqual(at([...honda,later('Toyota',280,'2026-07-10')],'2026-07-10','2026-08-10'),[-8000,-66000]);
 assert.deepEqual(at([...honda,later('Car payment',300,'2026-07-02')],'2026-07-10'),[20000]);
 assert.deepEqual(at([...honda,later('Honda insurance',300,'2026-07-02',{category:'Car Insurance'})],'2026-07-10'),[-10000]);
 const kia=rents(6,'Kia',290,'03').map(x=>({...x,...loan}));
 assert.deepEqual(line(june({...open(1000+1800+1740),transactions:[...honda,...kia,later('Car payment',300,'2026-07-02')]}),'2026-07-10'),[41000]);
});
test('a plan that is later scheduled counts once, and separate ones stay separate',()=>{
 const item=(kind,title,cents,date,x={})=>({id:'p'+title+date,kind,title,cents,date,card:false,made:'2026-06-29',at:'2026-06-29T12:00:00.000Z',...x});
 const late={addedAt:'2026-06-30T12:00:00.000Z'},run=(items,rows,cash=200)=>june({...open(cash),forecastPlan:{items},transactions:rows});
 const bonus=item('income','Acme bonus',100000,'2026-07-01'),fee=t('u','Expense',1500,'2026-07-02',{title:'Tuition'}),got=t('b','Income',1000,'2026-07-01',{title:'Acme bonus',category:'Other Income',...late});
 const r=run([bonus],[got,fee]);assert.deepEqual(line(r,'2026-07-02'),[-30000]);assert.equal(r('MyLifeForecast.current().chance30'),1);
 assert.deepEqual(line(run([bonus],[{...got,title:'Other deposit'},fee]),'2026-07-02'),[-30000]);
 assert.deepEqual(line(run([bonus,{...bonus,id:'q'}],[got,fee]),'2026-07-02'),[70000]);
 assert.deepEqual(line(run([item('expense','Tires',60000,'2026-07-03')],[t('x','Expense',600,'2026-07-02',{title:'Dentist',...late})],2000),'2026-07-04'),[80000]);
 assert.deepEqual(line(run([item('expense','Tires',60000,'2026-07-03')],[t('x','Expense',600,'2026-07-02',{title:'Tires',...late})],2000),'2026-07-04'),[140000]);
 const c=june({...open(500,400),forecastPlan:{items:[item('card','Card',20000,'2026-07-03')],card:{days:180,share:100}},transactions:[t('x','Card repayment',200,'2026-07-03',late)]});
 assert.deepEqual(line(c,'2026-07-04'),[30000]);
});
test('a purchase that won’t happen again is left out of every method',()=>{
 const base={...open(1400),forecastExpenseMode:'history',transactions:[t('l','Expense',900,'2026-05-20',{title:'Laptop'})]};
 const log=[{d:'2026-06-29',m:'old',r:[1,2,3].map(()=>({lo:1,mid:1,hi:1})),z:[0,0]}];
 const r=june({...base,forecastPlan:{once:['l']},forecastLog:log});
 assert.deepEqual(r("(f=>[f.method,f.rows[90].p10,f.rows[90].p50,f.chance90])(MyLifeForecast.current())"),['old',50000,50000,0]);
 assert.ok(june({...base,forecastLog:log})("MyLifeForecast.oldSpend(MyLifeForecast.input(today()))")>0);
 for(const method of ['new','simple'])assert.equal(E.forecast(r('MyLifeForecast.input(today())'),{method}).rows[90].p50,50000);
});
test('bills are not also counted as everyday spending, whichever method is used',()=>{
 const rows=[...rents(2),t('s','Expense',900,'2026-07-02',{title:'Rent',repeat:'Monthly'})],r=june({...open(4000+1800),transactions:rows}),i=r('MyLifeForecast.input(today())');
 for(const method of ['new','old','simple'])assert.equal(E.forecast(i,{method,old:r('MyLifeForecast.oldSpend(MyLifeForecast.input(today()))')}).rows[90].p50,400000-270000,method);
 const six=june({...open(4000+5400),transactions:rents()});assert.equal(six('MyLifeForecast.oldSpend(MyLifeForecast.input(today()))'),0);
});
test('irregular pay continues until a later schedule takes over',()=>{
 const pays=['2026-04-15','2026-05-04','2026-05-16','2026-06-24'].map((d,i)=>t('p'+i,'Income',1000,d,{title:'Acme'}));
 const at=start=>june({transactions:[...pays,t('s','Income',1000,start,{title:'Acme payroll',repeat:'Monthly'})]});
 assert.ok(line(at('2026-10-15'),'2026-08-20')[0]>=500000);assert.deepEqual(line(at('2026-07-15'),'2026-07-14','2026-07-20'),[400000,500000]);
});
// ---- Third review, and cases found while fixing it ---------------------------------------------------------------
test('one company billing for two things is two bills',()=>{
 const loan=rents(6,'Honda',300).map(x=>({...x,category:'Car Payments'})),cover=t('s','Expense',280,'2026-07-03',{title:'Honda',category:'Car Insurance',repeat:'Monthly'});
 const r=june({...open(500+1800),transactions:[...loan,cover]});
 assert.deepEqual(line(r,'2026-07-10'),[-8000]);assert.equal(r('MyLifeForecast.current().chance30'),1);assert.match(r("MyLifeForecast.current().notes.join(' ')"),/look alike but are both counted/);
 // Both already paid for months, under the same name.
 const past=rents(6,'Honda',280,'03').map(x=>({...x,id:'i'+x.id,category:'Car Insurance'}));
 assert.deepEqual(line(june({...open(500+1800+1680),transactions:[...loan,...past]}),'2026-07-10','2026-08-10'),[-8000,-66000]);
});
test('a deposit, fee or repair never replaces the bill it is named after',()=>{
 for(const title of ['Rent deposit','Rent late fee','Deposit for rent','Rent repair']){
  const item={id:'p',kind:'expense',title,cents:90000,date:'2026-07-02',card:false,made:'2026-06-30',at:'2026-06-30T10:00:00.000Z'};
  assert.deepEqual(line(june({...open(1500+5400),transactions:rents(),forecastPlan:{items:[item]}}),'2026-07-10'),[-30000],title+' planned');
  assert.deepEqual(line(june({...open(1500+5400),transactions:[...rents(),t('d','Expense',900,'2026-07-02',{title})]}),'2026-07-10'),[-30000],title+' scheduled');
  // Nor does the scheduled rent cross the plan off.
  assert.deepEqual(line(june({...open(1500),transactions:[t('r','Expense',900,'2026-07-02',{title:'Rent',repeat:'Monthly'})],forecastPlan:{items:[item]}}),'2026-07-10'),[-30000],title+' with rent scheduled');
 }
 for(const title of ['Rent','July rent','Rent payment','Monthly rent'])assert.deepEqual(line(june({...open(1500+5400),transactions:[...rents(),t('d','Expense',900,'2026-07-02',{title})]}),'2026-07-10'),[60000],title);
});
test('the long-range estimate follows schedules that end, start later or fall once',()=>{
 const f=(x,cash=5000)=>june({...open(cash),transactions:x})('(f=>[f.rows[90].p50,f.monthly.bills,f.later[0].cents,f.later[1].cents,f.far.length])(MyLifeForecast.current())');
 const about=(a,b)=>assert.ok(Math.abs(a-b)<=45000,a+' is not about '+b);
 const temp=f([...rents(),t('s','Expense',900,'2026-07-02',{title:'Rent',repeat:'Monthly',end:'2026-08-02'})],5000+5400);
 assert.deepEqual(temp.slice(0,2),[230000,90000]);about(temp[2],230000-270000);about(temp[3],230000-810000);
 // A schedule with an end past 90 days stops on that date, and one-offs further out still count.
 const ends=f([t('s','Expense',300,'2026-07-10',{title:'Loan',repeat:'Monthly',end:'2026-11-10'}),t('o','Expense',700,'2026-11-20',{title:'Tuition'})]);
 assert.deepEqual(ends.slice(2,4),[500000-150000-70000,500000-150000-70000]);
 const long=f([t('s','Expense',300,'2026-07-10',{title:'Loan',repeat:'Monthly',end:'2029-11-10'})]);assert.equal(long[1],30000);assert.equal(long[3],500000-360000);
 const pays=Array.from({length:6},(_,i)=>t('p'+i,'Income',1000,'2026-0'+(i+1)+'-15',{title:'Acme'}));
 assert.equal(f([...pays,t('s','Income',1000,'2026-07-15',{title:'Acme',repeat:'Monthly',end:'2026-08-15'})],0)[3],800000);
});
test('a card purchase and a separate cash plan both count',()=>{
 const r=june({...open(1000,0),forecastPlan:{card:{days:180,share:100},items:[{id:'p',kind:'expense',title:'Tires',cents:60000,date:'2026-07-03',card:false,made:'2026-06-29',at:'2026-06-29T12:00:00.000Z'}]},
  transactions:[t('c','Expense',600,'2026-07-03',{title:'Tires',account:'Mastercard',addedAt:'2026-06-30T12:00:00.000Z'})]});
 assert.deepEqual(r("(f=>[f.rows[4].p50,f.debtLine[4]])(MyLifeForecast.current())"),[40000,60000]);
});
// ---- Fourth review, and cases found while fixing it --------------------------------------------------------------
test('an edited or rejected bill stays that way when the same company adds another kind of bill',()=>{
 const loan=rents(6,'Honda',300).map(x=>({...x,category:'Car Payments'})),other=[t('i','Expense',50,'2026-06-30',{title:'Honda',category:'Car Insurance'})],cash=600+1800;
 const at=(rows,plan)=>line(june({...open(cash),transactions:rows,forecastPlan:plan}),'2026-07-02')[0];
 for(const x of [{},{category:'Car Payments'}]){
  const edit={edits:{'E|honda':{cents:70000,next:'2026-07-02',...x}}};assert.equal(at(loan,edit),-10000);assert.equal(at([...loan,...other],edit),-15000);
 }
 assert.equal(at([...loan,...other],{rejected:{'E|honda':1}})>=25000,true);
 // Edited while both exist, then the other one is deleted.
 const both=june({...open(cash),transactions:[...loan,...other]}),key=both("MyLifeForecast.current().streams[0].key"),later={edits:{[key]:{cents:70000,next:'2026-07-02',category:'Car Payments'}}};
 assert.equal(at([...loan,...other],later),-15000);assert.equal(at(loan,later),-10000);
 // The edit belongs to the loan even when the insurance has more entries, or a payment was left unfiled.
 const insurance=rents(6,'Honda',80,'03').map(x=>({...x,id:'z'+x.id,category:'Car Insurance'}));
 const r=june({...open(5000),transactions:[...loan.slice(1),...insurance],forecastPlan:{edits:{'E|honda':{cents:70000,next:'2026-07-02',category:'Car Payments'}}}});
 assert.deepEqual(r("MyLifeForecast.current().streams.map(s=>[s.filed,s.cents]).sort()"),[['Car Insurance',8000],['Car Payments',70000]]);
 const mixed=loan.map((x,i)=>i===4?{...x,category:'Other'}:x);assert.equal(line(june({...open(cash),transactions:[...mixed,...other]}),'2026-07-02')[0],25000);
});
test('Mastercard works the same way on both sides of day 90',()=>{
 const card={days:180,share:100},cash=(rows,o,...d)=>june({...open(500,o),transactions:rows,forecastPlan:{card}})('(f=>'+JSON.stringify(d)+'.map(d=>d<=90?f.rows[d].p50:f.far[d-90]))(MyLifeForecast.current())');
 for(const [date,d] of [['2026-09-26',88],['2026-09-28',90],['2026-09-29',91],['2026-10-08',100]]){
  assert.deepEqual(cash([t('x','Card repayment',700,date)],700,d-1,d,d+1),[50000,-20000,-20000],date);
  assert.deepEqual(cash([t('x','Expense',700,date,{account:'Mastercard'})],0,d-1,d,d+30),[50000,50000,50000],date);
 }
 // The purchase reaches cash when the card is paid, once.
 assert.deepEqual(cash([t('x','Expense',700,'2026-10-08',{account:'Mastercard'})],0,179,180,365),[50000,-20000,-20000]);
 const plan=june({...open(500,700),forecastPlan:{card,items:[{id:'p',kind:'card',title:'Card',cents:null,date:'2026-10-08',made:'2026-06-30'}]}});
 assert.deepEqual(plan('(f=>[f.far[9],f.far[10],f.farDebt[10],f.later[0].cents])(MyLifeForecast.current())'),[50000,-20000,0,-20000]);
});
test('with only scheduled money, the whole year matches the account balances',()=>{
 const r=june({...open(4000,900,'2026-06-01'),forecastPlan:{card:{days:180,share:100}},transactions:[t('pay','Income',812.34,'2026-07-03',{repeat:'Biweekly'}),t('rent','Expense',950.1,'2026-07-31',{title:'Rent',repeat:'Monthly'}),
  t('phone','Expense',61.07,'2026-07-02',{title:'Phone',repeat:'Monthly',account:'Mastercard',end:'2026-12-15'}),t('cp','Card repayment',200,'2026-07-15',{repeat:'Monthly'}),t('tax','Expense',420,'2027-04-30',{title:'Tax'})]});
 assert.deepEqual(r("(()=>{const f=MyLifeForecast.current();return f.far.map((v,i)=>{const b=displayBalances(shiftDay(today(),90+i));return [v-b.cash,f.farDebt[i]-b.balances.Mastercard];}).flat().filter(Boolean)})()"),[]);
});
test('a savings goal sees scheduled money after day 90',()=>{
 const ask=(rows,amount,o=0)=>june({...open(500,o),transactions:rows})("MyLifeForecast.answer('savings_goal',{amount:"+amount+"})");
 const big=t('d','Income',1500,'2026-10-08',{title:'Grant',category:'Other Income'});
 assert.match(ask([big],1000),/October 2026/);assert.match(ask([],1000),/don’t reach it/);assert.match(ask([{...big,date:'2026-08-08'}],1000),/Aug 8/);
 // Paying off the card doesn't make anyone richer.
 assert.match(ask([t('x','Card repayment',300,'2026-10-08')],450,300),/don’t reach it/);
});
test('a weekly bill is not replaced by a monthly one of the same name',()=>{
 const gym=Array.from({length:12},(_,i)=>t('g'+i,'Expense',20,D('2026-06-29',-7*i),{title:'Gym'})),r=june({...open(1000+240),transactions:[...gym,t('s','Expense',20,'2026-07-06',{title:'Gym',repeat:'Monthly'})]});
 assert.deepEqual(line(r,'2026-07-28'),[100000-8000-2000]);
});
// ---- Fifth review ------------------------------------------------------------------------------------------------
test('removing one bill never hands its saved amount or rejection to another',()=>{
 const loan=rents(6,'Honda',300).map(x=>({...x,category:'Car Payments'})),cover=rents(6,'Honda',50,'03').map(x=>({...x,id:'i'+x.id,category:'Car Insurance'})),mine={category:'Car Insurance',next:'2026-07-03',cents:5000};
 const at=(rows,plan)=>june({...open(250+1800),transactions:rows,forecastPlan:plan})("MyLifeForecast.current().rows[2].p50");
 for(const plan of [{edits:{'E|honda':mine}},{edits:{'E|honda|Car Insurance':mine}},{rejected:{'E|honda':'Car Insurance'}},{rejected:{'E|honda|Car Insurance':'Car Insurance'}}])assert.equal(at(loan,plan),-5000,JSON.stringify(plan));
 // With both there, each keeps its own.
 const r=june({...open(5000),transactions:[...loan,...cover],forecastPlan:{edits:{'E|honda':{...mine,cents:7500}}}});
 assert.deepEqual(r("MyLifeForecast.current().streams.map(s=>[s.filed,s.cents]).sort()"),[['Car Insurance',7500],['Car Payments',30000]]);
 // Filing entries that had no category keeps the edit.
 assert.equal(at(loan,{edits:{'E|honda':{cents:70000,next:'2026-07-02',category:'Other'}}}),25000-70000);
});
test('a full card payoff after day 90 leaves nothing owed',()=>{
 let s=5;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,rows=[];
 for(let i=1;i<150;i++)if(rnd()<.5)rows.push(t('c'+i,'Expense',5+Math.floor(rnd()*4000)/100,D('2026-06-30',-i),{account:'Mastercard'}));
 const r=june({...open(9000),transactions:rows,forecastPlan:{card:{days:180,share:100},items:[{id:'p',kind:'card',title:'Card',cents:null,date:'2026-10-20',made:'2026-06-30'}]}});
 const f=r('(f=>({debt:f.farDebt[112-90],before:f.farDebt[111-90],join:[f.far[0]-f.rows[90].p50,f.farDebt[0]-f.debtLine[90]]}))(MyLifeForecast.current())');
 assert.equal(f.debt,0);assert.ok(f.before>0);assert.deepEqual(f.join,[0,0]);
});
// ---- Sixth review ------------------------------------------------------------------------------------------------
test('can I afford it looks at the whole period asked about, past day 90 too',()=>{
 // $500 now, a $400 bill on day 100. Buying something for $200 ends at -$100.
 const r=june({...open(500),transactions:[t('b','Expense',400,D('2026-06-30',100),{title:'Tuition'})]});
 const ask=(amount,days)=>r("MyLifeForecast.answer('afford',{amount:"+amount+(days?",to:'"+D('2026-06-30',days)+"'":'')+"})");
 assert.match(ask(200,120),/Probably not/);assert.match(ask(200,120),/-\$100|−\$100/);assert.match(ask(200,120),/Chance of \$0 in 120 days \| 100%/);
 assert.match(ask(200,99),/looks okay/);assert.match(ask(200),/looks okay/);assert.match(ask(50,120),/looks okay/);assert.match(ask(200,365),/Probably not/);
 for(const d of [0,89,90,91,366])assert.match(ask(200,d),/Lowest cash after buying it/);
 // The plain forecast answer says so too when the date asked about is past the low point.
 const plain=june({...open(300),transactions:[t('b','Expense',400,D('2026-06-30',100),{title:'Tuition'})]});
 assert.match(plain("MyLifeForecast.answer('forecast',{to:'"+D('2026-06-30',120)+"'})"),/could reach \$0 around/);
});
test('after day 90 a card purchase never changes cash until the card is paid',()=>{
 for(let seed=1;seed<=6;seed++){
  let s=seed*31;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,rows=[];
  for(let i=1;i<150;i++)if(rnd()<.5)rows.push(t('c'+i,'Expense',5+Math.floor(rnd()*4000)/100,D('2026-06-30',-i),{account:'Mastercard'}));
  const base={...open(9000),transactions:rows,forecastPlan:{card:{days:180,share:100},items:[{id:'p',kind:'card',title:'Card',cents:null,date:D('2026-06-30',100),made:'2026-06-30'}]}};
  const get=state=>june(state)('(f=>({far:f.far,debt:f.farDebt}))(MyLifeForecast.current())');
  const a=get(base),b=get({...base,transactions:[...rows,t('z','Expense',700,D('2026-06-30',120),{account:'Mastercard'})]});
  // Nothing but card spending and one payment on day 100, so cash is flat on every other day until the next payment.
  for(let d=91;d<270;d++)if(d!==100)assert.equal(a.far[d-90],a.far[d-91],'seed '+seed+' day '+d);
  for(let d=90;d<270;d++)assert.equal(b.far[d-90],a.far[d-90],'purchase seed '+seed+' day '+d);
  assert.equal(b.debt[120-90]-a.debt[120-90],70000);assert.equal(a.debt[10],0);
 }
});
// ---- The daily comparison ----------------------------------------------------------------------------------------
test('average and affordable spending a day match cases worked out by hand',()=>{
 const day='2026-06-15',spend=(amount,account='Chequing',n=84)=>Array.from({length:n},(_,i)=>t('d'+i,'Expense',amount,D(day,-1-i),{account}));
 // cash is what's left today, once the history above is taken off.
 const pace=(cash,debt,rows,extra=[],x={})=>{const out=rows.reduce((n,r)=>n+(r.account==='Chequing'?r.amount:0),0),owe=rows.reduce((n,r)=>n+(r.account==='Mastercard'?r.amount:0),0);
  return app({...open(cash+out,debt-owe,'2026-03-01'),transactions:[...rows,...extra],forecastPlan:{low:10000},...x})('MyLifeForecast.current().pace');};
 const near=(p,usual,afford)=>{assert.equal(p.usual,usual*100);assert.ok(Math.abs(p.afford-afford*100)<=1,JSON.stringify([p,afford]));};
 near(pace(2700,0,spend(30)),30,2600/90);
 // The same money, whichever account pays, once the card has to be covered too.
 near(pace(2700,0,spend(30,'Mastercard')),30,2600/90);
 near(pace(2700,900,spend(30)),30,1700/90);
 // A bill on day 30 comes off; pay on day 60 only helps after it arrives.
 const bill=t('b','Expense',800,D(day,30),{title:'Course fee'}),pay=t('p','Income',9000,D(day,60));
 near(pace(2700,0,spend(30),[bill]),30,1800/90);
 near(pace(2700,0,spend(30),[bill,pay]),30,1800/59);
 near(pace(2700,0,spend(30),[t('p','Income',9000,D(day,10))]),30,Math.min(2600/9,11600/90));
 // Nothing to spare is $0, and no spending at all has nothing to compare.
 near(pace(2700,0,spend(30),[t('b','Expense',2650,D(day,30),{title:'Course fee'})]),30,0);
 assert.equal(pace(2700,0,[]),null);
 // $500 with $900 owed and $900 coming in: paying the card leaves $500, so $400 is spare.
 const soon=[t('p','Income',900,D(day,1))];near(pace(500,900,spend(30),soon),30,400/90);
 // With the card left unpaid for now, affordable means not falling further behind.
 near(pace(500,900,spend(30),soon,{forecastPlan:{low:10000,card:{days:180,share:100}}}),30,900/90);
 // Following the number really does keep average cash at the amount kept aside.
 const rows=spend(30),r=app({...open(2700+2520,0,'2026-03-01'),transactions:rows,forecastPlan:{low:10000}}),input=r('MyLifeForecast.input(today())'),m=E.model(input),p=E.pace(m,10000),s=E.simulate({...m,keep:p.afford/p.usual},{paths:200,days:90});
 let low=Infinity;for(let d=0;d<=90;d++){let c=0;for(let k=0;k<200;k++)c+=s.cash[d*200+k];low=Math.min(low,c/200);}assert.ok(low>=9900&&low<=10200,String(low));
});
