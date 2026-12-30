// The forecast calculations on made-up data. Run: node --test tests/forecast-engine.test.cjs
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const file=path.join(__dirname,'../forecast-engine.js'),E=require(file);
const D=(s,n)=>new Date(Date.parse(s+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
let id=0;
const row=(date,type,amount,account,x={})=>({id:'e'+id++,date,type,cents:Math.round(amount*100),account,title:'RBC purchase',category:'Other',repeat:'Once',...x});
const day='2026-06-30',input=(entries=[],x={})=>({day,cash:100000,debt:0,cutoff:'2026-01-01',entries,scheduled:[],plan:{},...x});
// Repeatable made-up history: a few purchases a week on both accounts.
function habit(days,x={}){
 let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647,rows=[];
 for(let i=days;i>=1;i--){const date=D(day,-i);if(r()<.4)rows.push(row(date,'Expense',5+Math.floor(r()*3000)/100,'Chequing',x));if(r()<.4)rows.push(row(date,'Expense',5+Math.floor(r()*4000)/100,'Mastercard',x));}
 return rows;
}

test('example e: a $900 bill before a $1,500 pay reaches $0 on the bill’s day',()=>{
 const f=E.forecast({day:'2026-07-01',cash:50000,debt:0,cutoff:'2026-06-01',entries:[],plan:{},scheduled:[row('2026-07-05','Expense',900,'Chequing',{title:'Rent'}),row('2026-07-15','Income',1500,'Chequing',{category:'Paycheck'})]});
 assert.equal(f.likely,'2026-07-05');assert.equal(f.chance30,1);
 assert.deepEqual(f.rows.filter(r=>['2026-07-04','2026-07-05','2026-07-15'].includes(r.date)).map(r=>r.p50),[50000,-40000,110000]);
 assert.equal(f.payday,'2026-07-15');assert.equal(f.before.p50,-40000);assert.equal(f.safe.cents,0);
});
test('example f: the same data gives identical results',()=>{
 const a=input(habit(150)),one=E.forecast(a);
 assert.deepEqual(one,E.forecast(structuredClone(a)));
 assert.equal(one.rows.length,91);assert.equal(E.PATHS,5000);
});
test('the forecast starts from today’s cash, and card purchases touch cash only when the card is paid',()=>{
 const f=E.forecast(input([],{cash:77000,debt:30000,plan:{card:{days:30,share:100}},scheduled:[row('2026-07-03','Expense',50,'Mastercard')],entries:[row('2026-06-20','Card repayment',10,'Chequing')]}));
 assert.equal(f.rows[0].p50,77000);
 assert.equal(f.rows[19].p50,77000);
 assert.equal(f.rows[20].p50,77000-35000);assert.equal(f.debtLine[20],0);
});
test('transfers and refunds never move cash; an unknown account counts as cash',()=>{
 assert.deepEqual(['Account transfer','Card refund','Card repayment'].map(t=>E.effect(row(day,t,5,'Chequing'))).flat().map(v=>v+0),[0,0,0,-500,-500,-500]);
 assert.deepEqual(E.effect(row(day,'Expense',5,undefined)),[-500,0]);
});
test('planned card payments come first and never exceed what is owed',()=>{
 const f=E.forecast(input([],{debt:20000,plan:{items:[{id:'p',kind:'card',title:'Payment',date:'2026-07-04',cents:90000}]}}));
 assert.equal(f.rows[4].p50,80000);assert.equal(f.rows[90].p10,80000);assert.equal(f.card.source,'assumed');assert.match(f.notes.join(' '),/every 30 days/);
 const m=E.model(input(habit(120),{debt:20000})),s=E.simulate(m,{paths:400});
 assert.ok(s.debt.every(v=>v>-1));
});
test('card payments are drawn from the gaps and shares in the history',()=>{
 const rows=[];for(const n of [100,80,60,40,20])rows.push(row(D(day,-n-1),'Expense',100,'Mastercard'),row(D(day,-n),'Card repayment',100,'Chequing'));
 const f=E.forecast(input(rows));
 assert.equal(f.card.source,'history');assert.deepEqual([...new Set(f.card.gaps)],[20]);assert.deepEqual([...new Set(f.card.shares)],[1]);
 assert.equal(E.forecast(input(rows,{plan:{card:{days:10,share:50}}})).card.source,'yours');
});
test('steady named bills and paychecks are found; the bill leaves everyday spending',()=>{
 const rows=[...habit(150)];
 for(const n of [0,1,2,3,4])rows.push(row('2026-0'+(n+2)+'-12','Expense',15.99,'Mastercard',{title:'Netflix'}));
 for(let i=1;i<9;i++)rows.push(row(D(day,-14*i+3),'Income',800+i*5,'Chequing',{title:'Payroll deposit',category:'Paycheck'}));
 const f=E.forecast(input(rows)),bill=f.streams.find(s=>s.kind==='bill'),pay=f.streams.find(s=>s.kind==='pay');
 assert.deepEqual([f.streams.length,bill.title,bill.cadence,bill.card,bill.next,bill.count],[2,'Netflix','Monthly',true,'2026-07-12',5]);
 assert.deepEqual([pay.cadence,pay.varies,pay.next,f.payday],['Biweekly',true,'2026-07-03','2026-07-03']);
 const no=E.forecast(input(rows,{plan:{rejected:{[bill.key]:1,[pay.key]:1}}}));
 assert.ok(no.history.weekly>f.history.weekly);assert.equal(no.payday,null);
 const edit=E.forecast(input(rows,{plan:{edits:{[pay.key]:{cents:100000,next:'2026-07-08'}}}}));
 assert.equal(edit.payday,'2026-07-08');assert.equal(edit.streams.find(s=>s.kind==='pay').cents,100000);
});
test('two regular entries filed as Paycheck are enough; two of anything else are not',()=>{
 const two=x=>E.forecast(input([row('2026-06-05','Income',700,'Chequing',x),row('2026-06-19','Income',710,'Chequing',x)]));
 assert.deepEqual([two({category:'Paycheck'}).payday,two({category:'Other Income'}).payday],['2026-07-03',null]);
});
test('a shared generic name is never a bill and never removes everyday spending',()=>{
 const rows=habit(150),f=E.forecast(input(rows));
 assert.equal(f.streams.length,0);assert.ok(f.history.weekly>3000);
 // The same amount on a strict monthly rhythm can be one, and takes only its own entries with it.
 const same=[...rows,...[2,3,4,5,6].map(m=>row('2026-0'+m+'-09','Expense',45.67,'Chequing'))],g=E.forecast(input(same));
 assert.equal(g.streams.length,1);assert.equal(g.streams[0].generic,true);
 assert.ok(Math.abs(g.history.weekly-f.history.weekly)<400);
});
test('a scheduled entry is not counted twice when the same bill is also detected',()=>{
 const rows=[1,2,3,4,5,6].map(m=>row('2026-0'+m+'-05','Expense',900,'Chequing',{title:'Rent'}));
 const scheduled=[7,8,9].map(m=>row('2026-0'+m+'-05','Expense',900,'Chequing',{id:'rent',title:'Rent',repeat:'Monthly'}));
 const one=E.forecast(input(rows,{cash:500000})),both=E.forecast(input(rows,{cash:500000,scheduled}));
 assert.equal(one.rows[90].p50,230000);assert.equal(both.rows[90].p50,230000);
 assert.equal(both.monthly.bills,90000);assert.equal(one.monthly.bills,90000);
});
test('big purchases keep their real frequency until marked “won’t happen again”',()=>{
 const rows=habit(180),big=row('2026-04-15','Expense',900,'Chequing',{title:'Laptop'});
 const f=E.forecast(input([...rows,big])),g=E.forecast(input([...rows,big],{plan:{once:[big.id]}}));
 assert.deepEqual(f.big.map(b=>b.title),['Laptop']);
 const cost=f.movers.find(m=>m.title==='Occasional big purchases').cents;
 // Five Wednesdays fall inside the 30 days.
 assert.ok(Math.abs(cost+90000/f.history.weeks*5)<2500,'about once per '+f.history.weeks+' weeks: '+cost);
 assert.ok(!g.movers.some(m=>m.title==='Occasional big purchases'));assert.equal(g.big[0].once,true);
});
test('everyday spending matches the history on average',()=>{
 const f=E.forecast(input(habit(180),{cash:1000000,plan:{card:{days:7,share:100}}})),m=E.simulate(E.model(input(habit(180),{cash:1000000,plan:{card:{days:7,share:100}}})),{paths:2000});
 let mean=0;for(let p=0;p<2000;p++)mean+=m.cash[84*2000+p]/2000;
 const used=1000000-mean+m.debt[84];
 assert.ok(Math.abs(used/(f.history.weekly*12)-1)<.03,'used '+used+' of '+f.history.weekly*12);
});
test('chance of $0 only rises, and the likely date is the first day at 50%',()=>{
 const f=E.forecast(input(habit(180),{cash:45000}));
 assert.ok(f.rows.every((r,i)=>!i||r.chance>=f.rows[i-1].chance));assert.ok(f.rows.every(r=>r.p10<=r.p50&&r.p50<=r.p90));
 assert.equal(f.likely,f.rows.find(r=>r.chance>=.5).date);
 const rich=E.forecast(input(habit(180),{cash:9000000}));assert.equal(rich.likely,null);assert.equal(rich.chance90,0);
});
test('short histories: rough label, older entries for totals only, no crash when empty',()=>{
 const rows=habit(120).map(e=>e.date<'2026-06-01'?{...e,account:undefined}:e),f=E.forecast(input(rows,{cutoff:'2026-05-31'}));
 assert.equal(f.rough,true);assert.ok(f.history.weeks<8&&f.history.older>0);assert.match(f.notes.join(' '),/older entries/);
 assert.equal(E.forecast(input(habit(150))).rough,false);
 const none=E.forecast(input([]));assert.equal(none.rows[90].p50,100000);assert.match(none.notes.join(' '),/No everyday spending/);
 assert.equal(E.forecast(input([row(D(day,-2),'Expense',10,'Chequing')])).history.weeks,0);
 // Before accounts are set up everything is cash.
 assert.ok(E.forecast(input(habit(90).map(e=>({...e,account:undefined})),{cutoff:''})).rows[30].p50<100000);
});
test('“what if” changes only what it should and saves nothing',()=>{
 const a=input(habit(150),{debt:40000}),copy=JSON.stringify(a),f=E.forecast(a);
 const buy=E.forecast(a,{whatIf:{cents:20000}}),card=E.forecast(a,{whatIf:{cents:20000,card:true}}),pay=E.forecast(a,{whatIf:{pay:30000}}),cut=E.forecast(a,{whatIf:{cut:50}});
 assert.equal(buy.rows[0].p50,80000);assert.equal(buy.rows[60].p50,f.rows[60].p50-20000);
 assert.equal(card.rows[0].p50,100000);assert.ok(card.rows[60].p50<f.rows[60].p50);
 assert.equal(pay.rows[0].p50,70000);assert.ok(cut.rows[60].p50>f.rows[60].p50);
 assert.equal(JSON.stringify(a),copy);
});
test('replay scores every method and picks the best only with enough proof',()=>{
 assert.equal(E.pinball(10,0,.9),9);assert.ok(Math.abs(E.pinball(0,10,.9)-1)<1e-9);
 const rows=habit(180),results=[];
 for(let back=70;back>=14;back-=7){
  const d=D(day,-back),past=rows.filter(e=>e.date<=d),cash=n=>200000+rows.filter(e=>e.date<=D(d,n)).reduce((t,e)=>t+E.effect(e)[0],0);
  results.push(...E.replay({day:d,cash:cash(0),debt:0,cutoff:'2026-01-01',entries:past,scheduled:[],plan:{}},Array.from({length:91},(_,i)=>-9000*i),h=>h<=back?cash(h):null,{paths:200}));
 }
 const j=E.judge(results);assert.equal(j.enough,true);assert.ok(j.score.old>j.score.new);assert.notEqual(j.best,'old');assert.deepEqual(j.table.map(r=>r.h),[14,30,60]);
 const few=E.judge(results.slice(0,4));assert.equal(few.enough,false);assert.equal(few.best,'new');
});
test('all three methods can drive the page',()=>{
 const a=input(habit(150));
 for(const method of ['new','old','simple']){const f=E.forecast(a,{method,oldLine:Array.from({length:91},(_,i)=>-500*i)});assert.equal(f.method,method);assert.equal(f.rows[0].p50,100000);assert.equal(f.rows.length,91);}
});
test('the forecast makes no network request and reads no clock or random numbers',()=>{
 const code=fs.readFileSync(file,'utf8'),used=[],trap=name=>new Proxy(function(){},{apply(){used.push(name);throw Error(name)},construct(){used.push(name);throw Error(name)},get(){used.push(name);throw Error(name)}});
 const names=['fetch','XMLHttpRequest','WebSocket','EventSource','navigator','document','window','localStorage','sessionStorage','indexedDB','Worker','Image','setTimeout','setInterval'];
 const context=vm.createContext(Object.fromEntries(names.map(n=>[n,trap(n)])));
 vm.runInContext("Math.random=()=>{throw Error('random')};const Real=Date;Date=class extends Real{constructor(...a){if(!a.length)throw Error('clock');super(...a)}static now(){throw Error('clock')}}",context);
 vm.runInContext(code,context);context.input=input(habit(150));
 assert.equal(vm.runInContext('ForecastEngine.forecast(input).rows.length',context),91);assert.deepEqual(used,[]);
 assert.doesNotMatch(code,/import\s*\(|https?:|\bfetch\b/);
});
test('with only scheduled money, the forecast agrees with the account balances on every future day',()=>{
 const {load}=require('./finance-harness.cjs');
 const t=(id,type,amount,date,repeat,x={})=>({id,type,amount,date,repeat,end:'',title:id,category:'Other',account:'Chequing',...x});
 const r=load({accountOpening:{cutoff:'2026-06-01',balances:{Chequing:400000,'Budget account':50000,Mastercard:90000}},forecastPlan:{card:{days:180,share:100}},
  balanceCorrections:[{id:'c',date:'2026-06-10',account:'Chequing',payment:false,cents:-1234,note:''}],
  transactions:[t('pay','Income',812.34,'2026-06-19','Biweekly',{category:'Paycheck'}),t('rent','Expense',950.1,'2026-06-30','Monthly'),t('phone','Expense',61.07,'2026-07-02','Monthly',{account:'Mastercard'}),
   t('move','Account transfer',75,'2026-06-20','Weekly',{toAccount:'Budget account',category:'Transfer'}),t('refund','Card refund',20,'2026-07-09','Once',{account:'Mastercard'}),t('cardpay','Card repayment',200,'2026-07-15','Monthly',{category:'Transfer'}),
   t('gym','Expense',33.33,'2026-06-22','Weekly',{end:'2026-08-01',account:'Budget account'})]},{files:['forecast-engine.js','forecast.js']});
 const gaps=r(`(()=>{const f=MyLifeForecast.current();return f.rows.map((x,i)=>{const b=displayBalances(shiftDay(today(),i));return [x.p10-b.cash,x.p90-b.cash,f.debtLine[i]-b.balances.Mastercard];}).flat().filter(v=>v!==0)})()`);
 assert.deepEqual(gaps,[]);
});
test('replays use only what MyLife held on that date',()=>{
 const {load}=require('./finance-harness.cjs'),e=(id,date,x={})=>({id,type:'Expense',amount:10,date,repeat:'Once',end:'',title:id,category:'Other',account:'Chequing',...x});
 const r=load({accountOpening:{cutoff:'2026-01-01',balances:{Chequing:100000,'Budget account':0,Mastercard:0}},forecastPlan:{once:['a'],low:5},
  transactions:[e('a','2026-03-01'),e('late','2026-03-02',{addedAt:'2026-05-01T12:00:00Z'}),e('after','2026-04-10'),e('booked','2026-04-12',{addedAt:'2026-03-05T12:00:00Z'}),e('rent','2026-02-05',{repeat:'Monthly'})]},{files:['forecast-engine.js','forecast.js']});
 const i=r("(({entries,scheduled,plan})=>[entries.map(x=>x.id),scheduled.map(x=>x.id+x.date),plan])(MyLifeForecast.input('2026-04-01',true))");
 assert.deepEqual(i[0].sort(),['a','rent','rent']);assert.deepEqual(i[1].sort(),['booked2026-04-12','rent2026-04-05','rent2026-05-05','rent2026-06-05']);assert.deepEqual(i[2],{});
});
