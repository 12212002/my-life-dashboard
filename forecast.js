/* The Forecast tab. Reads the dashboard's own data, runs forecast-engine.js on this device and draws the result.
   It makes no network requests. Choices are saved with the rest of MyLife through commitFinance(). */
const MyLifeForecast=(()=>{
 const E=ForecastEngine,REPLAYS=26,SHORT={Weekly:'every week',Biweekly:'every 2 weeks',Semimonthly:'twice a month',Monthly:'every month',Irregular:'no fixed day'};
 const el=id=>document.getElementById(id),isDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v));
 const cents=v=>Number.isSafeInteger(v)&&v>=0,plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const whole=c=>money(Math.round(c/100)).replace(/\.00$/,''),pct=v=>v>0&&v<.01?'under 1%':v<1&&v>.99?'over 99%':Math.round(v*100)+'%';
 // Rounded down, so following it never goes past the amount kept aside.
 const limit=c=>c<2000?money(c/100):whole(Math.floor(c/100)*100);
 const dl=(d,year)=>dateObj(d).toLocaleDateString('en-CA',{weekday:year?undefined:'short',month:'short',day:'numeric',...(year?{year:'numeric'}:{})});
 let cache=null,proof=null,proofRun=null,tryout=null,what={},open=new Set(),editing='',focus=null,shown='',shownDay='',owner='',homeMethod='';

 // Anything unexpected in a saved plan is ignored, never fixed up in place.
 function plan(){
  const p=plain(state.forecastPlan)?state.forecastPlan:{};
  return {rejected:plain(p.rejected)?p.rejected:{},once:Array.isArray(p.once)?p.once:[],low:cents(p.low)?p.low:10000,
   edits:Object.fromEntries(Object.entries(plain(p.edits)?p.edits:{}).filter(([,e])=>plain(e)).map(([k,e])=>[k,{...(cents(e.cents)&&e.cents?{cents:e.cents}:{}),...(isDate(e.next)?{next:e.next}:{}),...(typeof e.category==='string'?{category:e.category}:{})}])),
   card:plain(p.card)&&p.card.days>=1&&p.card.days<=180&&p.card.share>=1&&p.card.share<=100?p.card:null,
   items:(Array.isArray(p.items)?p.items:[]).filter(i=>plain(i)&&i.id&&isDate(i.date)&&['card','income','expense'].includes(i.kind)&&(cents(i.cents)&&i.cents||i.kind==='card'&&i.cents==null))};
 }
 // Everything here belongs to one account. It is cleared on sign-out, and again if another account appears.
 function reset(){
  cache=proof=proofRun=tryout=null;what={};open=new Set();editing='';focus=null;shown='';
  for(const id of ['forecastView','lowCash','homeForecast','homeChance'])el(id)?.replaceChildren();
 }
 function own(){if(owner!==googleOwner){reset();owner=googleOwner;}}
 const signature=()=>JSON.stringify([googleOwner,today(),state.opening,state.transactions,state.accountOpening,state.balanceCorrections,state.lateAnswers,state.forecastPlan,state.budget,state.monthlySpendingBudget,state.forecastExpenseMode,state.forecastPayday,state.forecastSeasonal]);
 // Runs existing finance code against a temporary copy of the records. Always put back, and never saved.
 function using(patch,run){const real=state;state={...state,...patch};try{return run();}finally{state=real;}}
 const shape=t=>({id:t.id,date:t.date,type:t.type,cents:Math.round(Number(t.amount)*100),account:t.account,title:t.title,category:t.category,repeat:t.repeat,end:t.end,...(t.addedAt?{addedAt:t.addedAt}:{})});
 const cashOn=day=>{const b=displayBalances(day);return b?b.cash:state.accountOpening?null:Math.round(balance(day)*100);};
 // `known` limits everything, the starting balance included, to what MyLife held at the end of that day.
 function input(day,known){
  const by=at=>localDate(new Date(at))<=day,transactions=known?state.transactions.filter(t=>t.addedAt?by(t.addedAt):t.date<=day):state.transactions;
  const patch=known?{transactions,balanceCorrections:(state.balanceCorrections||[]).filter(c=>c.at?by(c.at):c.date<=day),
   lateAnswers:Object.fromEntries(Object.entries(state.lateAnswers||{}).map(([k,row])=>[k,Object.fromEntries(Object.entries(row).filter(([,a])=>!a.at||by(a.at)))]))}:{};
  return using(patch,()=>{
   const b=displayBalances(day),rows=registerOccurrences(shiftDay(day,known?70:366)).map(shape);
   return {day,cash:b?b.cash:Math.round(balance(day)*100),debt:b?b.balances.Mastercard:0,cutoff:b?state.accountOpening.cutoff:'',
    entries:rows.filter(t=>t.date<=day),scheduled:rows.filter(t=>t.date>day),plan:known?{}:plan(),transactions};
  });
 }
 // The earlier method's estimate of everyday spending over the next 90 days, from the same entries the new one uses.
 // Bills, scheduled entries and purchases marked "won't happen again" become $0-spending rows, which keeps the dates.
 function oldSpend(data){
  const {day,plan}=data,taken=E.detect(data).taken,once=new Set(plan.once||[]);
  const transactions=data.transactions.filter(t=>t.date<=day).map(t=>t.type==='Expense'&&(t.repeat!=='Once'||taken.has(t.id)||once.has(t.id))||t.type==='Income'?{...t,type:'Income',category:'Other Income',repeat:'Once',end:''}:t);
  try{return using({transactions,projection:6,forecastExpenseMode:'history'},()=>{
   const p=buildCashForecast(day),end=shiftDay(day,E.HORIZON);let total=0;
   for(const row of p.rows){
    const last=monthEnd(row.m),first=row.m===day.slice(0,7)?shiftDay(day,1):row.m+'-01',days=fcGap(first,last)+1,inside=Math.min(days,fcGap(first,end)+1);
    if(days<1||inside<1)continue;
    for(const t of row.Average.details)if(t.type==='Expense'&&t.source!=='Scheduled')total+=t.date?(t.date>day&&t.date<=end?t.amount:0):t.amount*inside/days;
   }
   return Math.round(total*100);
  });}catch{return null;}
 }
 const lastMethod=()=>{const l=log().at(-1);return l&&['new','old','simple'].includes(l.m)?l.m:'new';};
 function current(){
  own();
  const sig=signature();
  if(cache?.sig!==sig){const data=input(today());cache={sig,data,made:new Map()};tryout=null;}
  const method=proof?.sig===sig?proof.best:lastMethod();
  if(!cache.made.has(method))cache.made.set(method,E.forecast(cache.data,{method,old:method==='old'?oldSpend(cache.data):null}));
  return cache.made.get(method);
 }
 function test(whatIf){const f=current();return E.forecast(cache.data,{method:f.method,whatIf,old:f.method==='old'?oldSpend(cache.data):null});}

 // ---- Proof: one past date at a time, so the page stays responsive --------------------------------------------------
 function prove(done){
  const sig=signature();
  if(proof?.sig===sig||proofRun===sig)return;
  proofRun=sig;current();
  const first=E.history(cache.data,new Set()).first,day=today(),days=[],results=[];
  for(let i=0;first&&i<REPLAYS;i++){const d=shiftDay(day,-14-7*i);if(d<shiftDay(first,28))break;days.push(d);}
  const step=()=>{
   if(proofRun!==sig)return;
   if(signature()!==sig){proofRun=null;return;}
   const d=days.pop();
   if(d){
    try{const data=input(d,true);results.push(...E.replay(data,oldSpend(data),h=>shiftDay(d,h)<=day?cashOn(shiftDay(d,h)):null));}catch(err){console.error('Forecast replay',err);}
    setTimeout(step,0);return;
   }
   proofRun=null;proof={sig,...E.judge(results),replays:results.filter(r=>r.h===14).length};done();
  };
  setTimeout(step,30);
 }
 // ---- One small summary a day, kept for a year --------------------------------------------------------------------------
 // Ranges are stored as small records: the cloud refuses a list inside a list.
 function log(){return (Array.isArray(state.forecastLog)?state.forecastLog:[]).filter(l=>plain(l)&&isDate(l.d)&&Array.isArray(l.r)&&l.r.length===E.HORIZONS.length&&l.r.every(x=>plain(x)&&[x.lo,x.mid,x.hi].every(Number.isFinite)));}
 let recording=false;
 async function record(){
  const day=today(),f=current();
  if(recording||!cloudReady||!cloudSave||financeSaving||!state.transactions.length||log().some(l=>l.d===day))return;
  const target=state,before=state.forecastLog,dollars=c=>Math.round(c/100),next=[...log().filter(l=>l.d>=shiftDay(day,-365)&&l.d<day),
   {d:day,m:f.method,r:E.HORIZONS.map(h=>({lo:dollars(f.rows[h].p10),mid:dollars(f.rows[h].p50),hi:dollars(f.rows[h].p90)})),z:[f.chance30,f.chance90].map(v=>Math.round(v*100))}];
  recording=true;state.forecastLog=next;
  try{await cloudSave(JSON.parse(JSON.stringify(state)),true);}
  catch{if(state===target&&state.forecastLog===next){if(before===undefined)delete state.forecastLog;else state.forecastLog=before;}}
  finally{recording=false;}
 }
 function checked(){
  const day=today(),rows=log().flatMap(l=>E.HORIZONS.map((h,i)=>({date:shiftDay(l.d,h),r:l.r[i]}))).filter(x=>x.date<=day).map(x=>({...x,real:cashOn(x.date)})).filter(x=>x.real!=null);
  if(!rows.length)return null;
  return {count:rows.length,error:Math.round(sum(rows.map(x=>Math.abs(x.real/100-x.r.mid)))/rows.length)*100,inside:rows.filter(x=>x.real/100>=x.r.lo&&x.real/100<=x.r.hi).length/rows.length};
 }

 // ---- Page ----------------------------------------------------------------------------------------------------------------
 const section=(id,title,body,note='')=>`<details class="card fc-more" data-fc="${id}" ${open.has(id)?'open':''}><summary><span>${title}</span>${note?`<small>${note}</small>`:''}</summary>${body}</details>`;
 const line=(title,sub,value,buttons='')=>`<div class="bank-row fc-line"><span><strong>${esc(title)}</strong><small>${sub}</small></span><b>${value}</b>${buttons?`<div class="fc-actions">${buttons}</div>`:''}</div>`;
 const button=(label,attr)=>`<button type="button" class="bank-link" ${attr}>${label}</button>`;
 const method={new:'New forecast',old:'Earlier spending estimate',simple:'Simple average'};
 function headline(f){
  if(f.cash<=0)return ['Your cash is at $0 or below','Add your next pay or check your balances.'];
  if(f.likely)return ['Cash likely reaches $0 on '+dl(f.likely),pct(f.chance90)+' chance within 90 days'];
  return ['Not expected within 90 days',f.chance90?'There’s still a '+pct(f.chance90)+' chance of reaching $0':'0% chance: none of the 5,000 simulated futures got there'];
 }
 const tile=(label,value,note,bad)=>`<div class="fc-tile"><span>${label}</span><strong class="${bad?'red':''}">${value}</strong><small>${note}</small></div>`;
 // Everyday spending against what the next 90 days can carry.
 const paceTile=f=>!f.pace?tile('Your average spending','Not yet','Shows once you have some everyday spending'):
  tile('Your average spending',limit(f.pace.usual)+' a day',f.pace.afford?'You can afford about '+limit(f.pace.afford)+' a day':'You can afford $0 a day: bills and card payments already use it up',f.pace.usual>f.pace.afford);
 function top(f){
  const [title,note]=headline(f),pay=f.payday?(f.paydayTypical?'about ':'')+dl(f.payday):'';
  return `<section class="card fc-top"><div class="fc-head"><span>When will my cash reach $0?${f.rough?' <em>Rough estimate</em>':''}</span><h2 class="${f.likely?'red':''}">${title}</h2><p>${note}</p></div>
   <div class="fc-now"><div><span>Cash now</span><strong>${money(f.cash/100)}</strong></div><div><span>${f.debt<0?'Card credit':'Card owed'}</span><strong>${money(Math.abs(f.debt)/100)}</strong></div><div><span>Actually yours</span><strong class="${f.yours<0?'red':''}">${money(f.yours/100)}</strong></div></div>
   <div class="fc-tiles">${tile('Chance of $0 in 30 days',pct(f.chance30),'by '+dl(f.rows[30].date),f.chance30>=.5)}${tile('Chance of $0 in 90 days',pct(f.chance90),'by '+dl(f.rows[90].date),f.chance90>=.5)}
    ${tile(pay?'Lowest before next pay':'Lowest in 2 weeks',whole(f.before.p50),'could be as low as '+whole(f.before.p10),f.before.p50<=0)}
    ${paceTile(f)}</div></section>`;
 }
 function warning(f){
  if(!f.lowDate||f.cash<=0)return '';
  return `<p class="notice" role="status">${f.cash<=f.low?'Your cash is under your '+whole(f.low)+' warning amount.':'Your cash may drop to '+whole(f.low)+' or less around '+dl(f.lowDate)+'.'}</p>`;
 }
 function whatIfBox(f){
  const v=(k,d='')=>esc(what[k]??d),t=tryout;
  const rows=t?[['Likely $0 date',f.likely?dl(f.likely):'Not within 90 days',t.likely?dl(t.likely):'Not within 90 days'],['Chance of $0 in 30 days',pct(f.chance30),pct(t.chance30)],['Chance of $0 in 90 days',pct(f.chance90),pct(t.chance90)],
   ['Lowest before next pay',whole(f.before.p50),whole(t.before.p50)],...(f.pace&&t.pace?[['You can afford a day',limit(f.pace.afford),limit(t.pace.afford)]]:[]),['Cash in 90 days',whole(f.rows[90].p50),whole(t.rows[90].p50)],['Actually yours, after buying',whole(f.yours),whole(f.yours-(t.spent||0))]]:[];
  return `<section class="card fc-what"><h2>What if?</h2><p class="muted">Try something out. Nothing is saved.</p><form id="fcWhatForm" novalidate>
   <div class="fc-fields"><label>Buy something (CAD)<input name="buy" inputmode="decimal" placeholder="0.00" autocomplete="off" value="${v('buy')}"></label><label>On<input type="date" name="buyDate" min="${f.day}" max="${f.rows[90].date}" value="${v('buyDate',f.day)}"></label>
   <label>Paid with<select name="with"><option value="cash">Cash account</option><option value="card" ${what.with==='card'?'selected':''}>Mastercard</option></select></label></div>
   <div class="fc-fields"><label>Pay the card (CAD)<input name="pay" inputmode="decimal" placeholder="0.00" autocomplete="off" value="${v('pay')}"></label><label>On<input type="date" name="payDate" min="${f.day}" max="${f.rows[90].date}" value="${v('payDate',f.day)}"></label>
   <label>Spend less by<select name="cut">${[0,10,20,30,50].map(n=>`<option value="${n}" ${Number(what.cut||0)===n?'selected':''}>${n?n+'%':'No change'}</option>`).join('')}</select></label></div>
   <div class="red" role="alert" hidden></div><div class="fc-actions"><button type="submit">Test it</button>${t?'<button type="button" class="secondary" data-fc-do="clear">Clear</button>':''}</div></form>
   ${t?`<div class="fc-scroll" role="status"><table class="fc-compare"><thead><tr><th scope="col"></th><th scope="col">Now</th><th scope="col">What if</th></tr></thead><tbody>${rows.map(r=>`<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td><strong>${r[2]}</strong></td></tr>`).join('')}</tbody></table></div>`:''}</section>`;
 }
 function moversBox(f){
  const list=f.movers.slice(0,5);
  return `<section class="card"><h2>What’s moving your cash most</h2><p class="muted">Expected over the next 30 days.</p>${list.length?list.map(m=>`<div class="bank-row fc-line"><span><strong>${esc(m.title)}</strong></span><b class="${m.cents>0?'green':''}">${m.cents>0?'+':'−'}${whole(Math.abs(m.cents))}</b></div>`).join(''):'<p>Nothing yet. Add transactions to see this.</p>'}</section>`;
 }
 function streamRow(s){
  const how=(s.kind==='pay'?'Pay':s.card?'Bill on Mastercard':'Bill')+' · '+SHORT[s.cadence]+' · seen '+s.count+' times'+(s.edited?' · edited':'');
  if(editing==='s:'+s.key)return `<form class="fc-edit" data-fc-stream="${esc(s.key)}" novalidate><strong>${esc(s.title)}</strong><div class="fc-fields"><label>Amount (CAD)<input name="amount" inputmode="decimal" value="${(s.cents/100).toFixed(2)}"></label><label>Next date<input type="date" name="next" min="${shiftDay(today(),1)}" value="${s.next||''}"></label></div><div class="red" role="alert" hidden></div>
   <div class="fc-actions"><button type="submit">Save</button><button type="button" class="secondary" data-fc-do="cancel">Cancel</button>${s.edited?button('Use what was found',`data-fc-do="reset" data-key="${esc(s.key)}"`):''}</div></form>`;
  return `<div class="${s.rejected?'fc-off':''}">${line(s.title,how+(s.rejected?' · not used':s.irregular?'':s.next?' · next '+dl(s.next):' · already scheduled'),(s.varies?'about ':'')+money(s.cents/100),
   s.rejected?button('Use it again',`data-fc-do="restore" data-key="${esc(s.key)}"`):(s.irregular?'':button('Edit',`data-fc-do="edit" data-key="s:${esc(s.key)}"`))+button(s.kind==='pay'?'Not my pay':'Not a bill',`data-fc-do="reject" data-key="${esc(s.key)}"`))}</div>`;
 }
 function knownBox(f){
  const p=plan(),live=new Set(f.plans),kinds={card:'Card payment',income:'Money in',expense:'Money out'};
  const items=p.items.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(i=>line(i.title||kinds[i.kind],kinds[i.kind]+(i.kind==='expense'&&i.card?' on Mastercard':'')+' · '+dl(i.date)+(live.has(i.id)?'':' · done or past'),i.cents==null?'Full balance':money(i.cents/100),button('Remove',`data-fc-do="unplan" data-key="${esc(i.id)}"`))).join('');
  const scheduled=f.events.filter(e=>e.source==='scheduled').slice(0,8).map(e=>line(e.title,'Scheduled transaction · '+dl(e.date),(e.kind==='pay'?'+':'−')+money(e.cents/100))).join('');
  const streams=[...f.streams].sort((a,b)=>a.rejected-b.rejected||(a.kind==='pay'?0:1)-(b.kind==='pay'?0:1)).map(streamRow).join('');
  return section('known','Pay, bills and plans',`<h3>Found automatically</h3><p class="muted">Regular pay and bills spotted in your history. Reject anything that’s wrong.</p>${streams||'<p>None found yet. It takes a few regular ones.</p>'}
   <h3>Your plans</h3><p class="muted">Only used by this forecast. They’re never added to your transactions.</p>${items}
   <form id="fcPlanForm" class="fc-edit" novalidate><div class="fc-fields"><label>Add a plan<select name="kind"><option value="card">Card payment</option><option value="expense">One-off cost</option><option value="income">One-off money in</option></select></label><label>Amount (CAD)<input name="amount" inputmode="decimal" placeholder="Full balance" autocomplete="off"></label>
   <label>Date<input type="date" name="date" min="${shiftDay(f.day,1)}"></label><label data-fc-for="expense" hidden>Paid with<select name="with"><option value="cash">Cash account</option><option value="card">Mastercard</option></select></label><label data-fc-for="name" hidden>Name (optional)<input name="title" maxlength="80" autocomplete="off"></label></div><div class="red" role="alert" hidden></div><div class="fc-actions"><button type="submit">Add plan</button></div></form>
   ${scheduled?'<h3>Scheduled transactions</h3>'+scheduled:''}`,f.streams.filter(s=>!s.rejected).length+' found · '+f.plans.length+' planned');
 }
 function assumptions(f){
  const c=f.card,gap=c.gaps.length?Math.round(sum(c.gaps)/c.gaps.length):30,share=Math.round(sum(c.shares)/c.shares.length*100),big=f.big.slice(0,8);
  return section('assume','Settings and assumptions',`<form id="fcLowForm" class="fc-edit" novalidate><div class="fc-fields"><label>Warn me when cash may drop to (CAD)<input name="low" inputmode="decimal" value="${(f.low/100).toFixed(2)}"></label></div><p class="muted">“You can afford” also keeps this much aside.</p><div class="red" role="alert" hidden></div><div class="fc-actions"><button type="submit">Save amount</button></div></form>
   <h3>Mastercard payments</h3><p class="muted">${c.source==='history'?'Learned from your '+c.count+' past payments: about every '+gap+' days, paying about '+share+'% of what you owe.':c.source==='yours'?'You set this: every '+gap+' days, paying '+share+'% of what you owe.':'Not enough past payments to learn from yet, so this assumes the full balance every 30 days.'}</p>
   <form id="fcCardForm" class="fc-edit" novalidate><div class="fc-fields"><label>Days between payments<input name="days" inputmode="numeric" value="${gap}"></label><label>Share of what you owe (%)<input name="share" inputmode="numeric" value="${share}"></label></div><div class="red" role="alert" hidden></div><div class="fc-actions"><button type="submit">Use this</button>${c.source==='yours'?button('Go back to automatic','data-fc-do="autocard"'):''}</div></form>
   <h3>Big purchases</h3><p class="muted">These could happen again, about as often as they have so far. Mark any that won’t.</p>${big.length?big.map(b=>`<div class="${b.once?'fc-off':''}">${line(b.title,dl(b.date,true)+(b.once?' · won’t happen again':''),money(b.cents/100),b.once?button('Count it again',`data-fc-do="again" data-key="${esc(b.id)}"`):button('Won’t happen again',`data-fc-do="once" data-key="${esc(b.id)}"`))}</div>`).join(''):'<p>None found.</p>'}`);
 }
 function proofBox(f){
  const p=proof?.sig===cache.sig?proof:null,past=checked(),saved=past?`<p>Since MyLife started saving daily forecasts, ${past.count} have come due. They missed by ${whole(past.error)} on average, and ${pct(past.inside)} landed in the shaded range.</p>`:'<p class="muted">MyLife also saves one small forecast summary a day, so this can be checked against what really happens.</p>';
  if(!p)return section('proof','How accurate is it?','<p role="status">Checking against your past…</p>'+saved,'checking');
  const cells=(r,m)=>`<td>${whole(r[m].error)}</td><td>${pct(r[m].inside)}</td><td>${whole(r[m].loss)}</td>`;
  return section('proof','How accurate is it?',`<p>${p.enough?'MyLife went back to '+p.replays+' past dates and forecast from only what it knew then. <strong>'+method[p.best]+'</strong> scored best, so that’s the one in use.':'<strong>There isn’t enough history to judge yet</strong> ('+p.replays+' of the 6 past dates needed). The new forecast is in use as a rough estimate.'}</p><p class="muted">All three start from the same cash, pay, bills and card payments. They differ in how they estimate everyday spending.</p>
   ${p.table.map(r=>`<h3>${r.h} days ahead <small>${r.count} ${r.count===1?'check':'checks'}</small></h3><div class="fc-scroll"><table class="fc-compare"><thead><tr><th scope="col">Method</th><th scope="col">Average miss</th><th scope="col">In range</th><th scope="col">Score</th></tr></thead><tbody>${['new','old','simple'].map(m=>`<tr class="${p.enough&&m===p.best?'fc-best':''}"><th scope="row">${method[m]}</th>${cells(r,m)}</tr>`).join('')}</tbody></table></div>`).join('')}
   ${p.table.length?'<p class="muted">“In range” should be close to 80%. A lower score is better; it checks the low, middle and high lines together.</p>':''}${saved}`,p.enough?method[p.best]+' in use':'not enough history');
 }
 function laterBox(f){
  const m=f.monthly;
  return section('later','Beyond 90 days',`<p><em class="fc-tag">Less reliable</em> This carries your scheduled entries and regular amounts forward.</p>${f.later.map((l,i)=>line(i?'In 12 months':'In 6 months',dl(l.date,true),'about '+whole(l.cents))).join('')}
   <p class="muted">Each month: about ${whole(m.in)} in, ${whole(m.bills)} in bills and ${whole(m.spending)} in everyday spending, so ${m.net<0?whole(-m.net)+' less':whole(m.net)+' more'} a month.</p>`,'less reliable');
 }
 function chartBox(f){
  const weeks=f.rows.filter((_,i)=>i%7===0||i===90);
  return `<section class="card fc-chart-card"><h2>Next 90 days</h2><div id="fcChart" class="fc-chart" tabindex="0" role="group" aria-label="Cash forecast chart. Use the arrow keys to read each day."></div>
   <div class="fc-legend"><span><i class="fc-k-line"></i>Middle estimate</span><span><i class="fc-k-band"></i>8 in 10 chance range</span><span>${mark('pay')}Payday</span><span>${mark('card')}Card payment</span><span>${mark('guess')}Expected card payment</span>${tryout?'<span><i class="fc-k-if"></i>What if</span>':''}</div>
   <details data-fc="weeks" ${open.has('weeks')?'open':''}><summary>See the numbers by week</summary><div class="fc-scroll"><table class="fc-compare"><thead><tr><th scope="col">Date</th><th scope="col">Middle</th><th scope="col">Low</th><th scope="col">High</th><th scope="col">Chance of $0 by then</th></tr></thead><tbody>${weeks.map(r=>`<tr><th scope="row">${dl(r.date)}</th><td>${whole(r.p50)}</td><td>${whole(r.p10)}</td><td>${whole(r.p90)}</td><td>${pct(r.chance)}</td></tr>`).join('')}</tbody></table></div></details></section>`;
 }
 const paths={pay:'M0-6L6 5H-6Z',card:'M-5-5H5V5H-5Z',guess:'M-4.5-4.5H4.5V4.5H-4.5Z'};
 const mark=k=>`<svg class="fc-mark fc-mark-${k}" viewBox="-8 -8 16 16" width="16" height="16" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
 function body(){
  own();
  const f=current();shown=f.method;shownDay=today();
  // A What if answer always uses the same method as the page around it.
  if(tryout&&tryout.method!==f.method)try{const w=whatIf(what);tryout={...test(w),spent:w.cents||0};}catch{tryout=null;}
  const missing=displayBalances(today())?.missing||0;
  return `${state.accountOpening?'':'<p class="notice" role="status">Add your starting balances under Tracking so this can follow your cash and Mastercard separately.</p>'}${warning(f)}${top(f)}${chartBox(f)}<div class="fc-pair">${whatIfBox(f)}${moversBox(f)}</div>${knownBox(f)}${assumptions(f)}${laterBox(f)}${proofBox(f)}
   <section class="card fc-notes"><h2>Good to know</h2><ul>${[...f.notes,...(missing&&!f.notes.some(n=>n.includes('no account'))?[missing+' older entries have no account.']:[]),...(f.pace?['“Your average spending” is everyday spending like food and gas, not bills or rare big purchases. “You can afford” is the most you could average for the next 90 days and still keep '+whole(f.low)+' and cover your card.']:[]),'“Reaches $0” means both cash accounts together. Mastercard debt only lowers cash when you pay the card.',f.rough?'This is a rough estimate until you have 90 days of history. You have '+f.history.days+'.':'Based on '+f.history.weeks+' weeks of your history. It’s an estimate, not a promise.'].map(n=>'<li>'+esc(n)+'</li>').join('')}</ul></section>`;
 }
 const view=()=>`<div id="forecastView">${body()}</div>`;

 // ---- Chart -----------------------------------------------------------------------------------------------------------------
 // Where unplanned card payments would usually fall, for the hollow markers only.
 function cardDays(f){
  const planned=f.events.filter(e=>e.kind==='card').map(e=>e.d),out=[],gap=Math.max(1,Math.round([...f.card.gaps].sort((a,b)=>a-b)[f.card.gaps.length>>1])),since=f.card.last?Math.round((Date.parse(f.day)-Date.parse(f.card.last))/864e5):0;
  if(f.debt<=0&&!f.debtLine.some(v=>v>0))return out;
  let d=gap-since;if(d<1)d=4;
  while(d<=90){const near=planned.find(p=>p>=d-Math.max(7,gap/2)&&p<=d+Math.max(7,gap/2));if(near!=null)d=Math.max(d,near);else out.push(d);d+=gap;}
  return out;
 }
 // `home` is the smaller copy on the Home page: no What if line, paydays only, and a tap opens this tab instead.
 function draw(home=false){
  const box=el(home?'homeForecast':'fcChart');if(!box||!box.clientWidth)return;
  const f=current(),rows=f.rows,tried=home?null:tryout,W=Math.round(box.clientWidth),H=home?(matchMedia('(max-width:760px)').matches?150:240):W<560?250:300,L=W<560?46:58,R=12,T=14,B=28,n=rows.length-1;
  const all=rows.flatMap(r=>[r.p10,r.p90]).concat(tried?tried.rows.map(r=>r.p50):[],0),lo=Math.min(...all),hi=Math.max(...all),raw=Math.max(100,(hi-lo)/4),mag=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].map(k=>k*mag).find(k=>k>=raw);
  const min=Math.floor(lo/step)*step,max=Math.max(min+step,Math.ceil(hi/step)*step),X=i=>L+(W-L-R)*i/n,Y=v=>T+(H-T-B)*(max-v)/(max-min),P=(a,k)=>a.map((r,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(r[k]).toFixed(1)).join('');
  const short=c=>{const d=c/100,a=Math.abs(d);return (d<0?'−':'')+'$'+(a>=1e6?+(a/1e6).toFixed(1)+'M':a>=1e4?+(a/1e3).toFixed(1)+'k':a.toLocaleString('en-CA',{maximumFractionDigits:0}));};
  let svg='';for(let v=min;v<=max+1;v+=step)if(Math.abs(v)>1)svg+=`<line class="fc-grid" x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="fc-tick" x="${L-7}" y="${Y(v)+4}" text-anchor="end">${short(v)}</text>`;
  const every=home&&W<190?90:home&&W<330?45:W<560?30:15;for(let i=0;i<=n;i+=every)svg+=`<text class="fc-tick" x="${X(i)}" y="${H-8}" text-anchor="${i===0?'start':i===n?'end':'middle'}">${i?dateObj(rows[i].date).toLocaleDateString('en-CA',{month:'short',day:'numeric'}):'Today'}</text>`;
  svg+=`<path class="fc-band" d="${P(rows,'p90')}${rows.map((r,i)=>[X(i),Y(r.p10)]).reverse().map(p=>'L'+p[0].toFixed(1)+' '+p[1].toFixed(1)).join('')}Z"/><line class="fc-zero" x1="${L}" x2="${W-R}" y1="${Y(0)}" y2="${Y(0)}"/><text class="fc-tick fc-zero-label" x="${L-7}" y="${Y(0)+4}" text-anchor="end">$0</text>`;
  if(tried)svg+=`<path class="fc-if" d="${P(tried.rows,'p50')}"/>`;
  svg+=`<path class="fc-line-mid" d="${P(rows,'p50')}"/>`;
  const seen=new Set(),put=(k,d)=>{if(d<1||d>n||seen.has(k+d))return;seen.add(k+d);svg+=`<g transform="translate(${X(d)} ${Y(rows[d].p50)})" class="fc-mark fc-mark-${k}">${home?'<circle r="4.5"/>':`<path d="${paths[k]}"/>`}</g>`;};
  if(!home)for(const d of cardDays(f))put('guess',d);
  for(const e of f.events)if(e.kind==='card'){if(!home)put('card',e.d);}else if(e.paycheck)put('pay',e.d);
  const z=rows.findIndex(r=>r.date===f.likely);
  if(z>0){const x=X(z),end=x>W*.62;svg+=`<line class="fc-hit" x1="${x}" x2="${x}" y1="${T}" y2="${Y(0)}"/><circle class="fc-hit-dot" cx="${x}" cy="${Y(0)}" r="5"/><text class="fc-hit-label" x="${x+(end?-7:7)}" y="${T+10}" text-anchor="${end?'end':'start'}">$0 · ${dateObj(f.likely).toLocaleDateString('en-CA',{month:'short',day:'numeric'})}</text>`;}
  svg+='<g class="fc-cross" hidden><line y1="'+T+'" y2="'+(H-B)+'"/><circle r="5"/></g>';
  box.innerHTML=`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${svg}</svg><div class="fc-tip" role="status" hidden></div>`;
  const cross=box.querySelector('.fc-cross'),tip=box.querySelector('.fc-tip');
  const show=i=>{
   focus=i=Math.min(n,Math.max(0,i));const r=rows[i],here=f.events.filter(e=>e.d===i).slice(0,3);
   cross.removeAttribute('hidden');cross.firstChild.setAttribute('x1',X(i));cross.firstChild.setAttribute('x2',X(i));cross.lastChild.setAttribute('cx',X(i));cross.lastChild.setAttribute('cy',Y(r.p50));
   tip.hidden=false;tip.innerHTML=`<strong>${i?dl(r.date):'Today'}</strong><span>Middle <b>${whole(r.p50)}</b></span><span>Range <b>${whole(r.p10)} to ${whole(r.p90)}</b></span><span>Chance of $0 by then <b>${pct(r.chance)}</b></span>${tried?`<span>What if <b>${whole(tried.rows[i].p50)}</b></span>`:''}${here.map(e=>`<small>${esc(e.title)} ${e.cents==null?'':money(e.cents/100)}</small>`).join('')}`;
   tip.style.left=Math.min(W-tip.offsetWidth-4,Math.max(4,X(i)+(X(i)>W/2?-tip.offsetWidth-12:12)))+'px';
  };
  const hide=()=>{focus=null;cross.setAttribute('hidden','');tip.hidden=true;};
  const at=e=>show(Math.round((e.clientX-box.getBoundingClientRect().left-L)/(W-L-R)*n));
  if(home){box.onpointermove=e=>{if(e.pointerType==='mouse')at(e);};box.onpointerleave=hide;return;}
  box.onpointermove=box.onpointerdown=at;box.onpointerleave=e=>{if(e.pointerType==='mouse')hide();};box.onblur=hide;
  box.onkeydown=e=>{const move={ArrowLeft:-1,ArrowRight:1,PageUp:-7,PageDown:7}[e.key];if(move){e.preventDefault();show((focus??0)+move);}else if(e.key==='Escape')hide();};
 }

 // The same forecast on the Home page, worked out after the page has appeared.
 function homeCast(){
  const slot=el('homeForecast'),chance=el('homeChance');if(!slot||!chance)return;
  own();
  const who=googleOwner,fill=()=>{
   if(!slot.isConnected||!cloudReady||who!==googleOwner)return;
   try{
    const f=current(),[title,note]=headline(f);
    chance.innerHTML=f.cash<=0?`<small>${title}</small>`:`<small>${homeBoth('Chance of reaching $0 in 90 days','Chance of $0')}</small><strong>${pct(f.chance90)}</strong>${f.likely?`<small class="home-long">Likely around ${dl(f.likely)}</small>`:''}${f.rough?'<small>Rough estimate</small>':''}`;
    slot.setAttribute('aria-label','Cash forecast for the next 90 days. '+title+'. '+note);draw(true);homeMethod=f.method;
    // The same check the Forecast tab makes, so both pages use the method that fits best.
    if(proof?.sig!==cache.sig)prove(proved);
   }catch(err){console.error('Home forecast',err);slot.textContent='Your forecast isn’t available right now.';chance.replaceChildren();}
  };
  if(cache?.sig===signature())fill();else setTimeout(fill,60);
 }
 // ---- Actions ------------------------------------------------------------------------------------------------------------------
 function refresh(){const v=el('forecastView');if(!v)return;const y=scrollY;v.innerHTML=body();bind();scrollTo(0,y);}
 async function change(edit,done){
  if(financeSaving){notify('Still saving your last change.');return false;}
  const p=plan();edit(p);if(!p.card)delete p.card;
  const v=el('forecastView');if(v)v.inert=true;
  try{await commitFinance(()=>{state.forecastPlan=p;});editing='';refresh();if(done)notify(done);return true;}
  catch(err){notify(err.message.startsWith('Cloud not')?err.message:'Not saved: the cloud didn’t confirm it. Try again.');return false;}
  finally{const now=el('forecastView');if(now)now.inert=false;}
 }
 const amount=(v,label='Amount')=>{let n;try{n=parseAmount(v);}catch{n=NaN;}const c=Math.round(n*100);if(!Number.isSafeInteger(c)||c<0)throw Error(label+' must be a number like 45.50.');return c;};
 const filled=v=>String(v??'').trim()!=='';
 function whatIf(v){
  const day=today(),end=shiftDay(day,90),out={cut:Number(v.cut)||0},on=(d,name)=>{if(!isDate(d)||d<day||d>end)throw Error('Choose a '+name+' date within the next 90 days.');return d;};
  if(filled(v.buy)){out.cents=amount(v.buy,'The purchase');out.date=on(v.buyDate,'purchase');out.card=v.with==='card';}
  if(filled(v.pay)){out.pay=amount(v.pay,'The card payment');out.payDate=on(v.payDate,'payment');}
  if(!out.cents&&!out.pay&&!out.cut)throw Error('Enter a purchase, a card payment or a spending cut.');
  return out;
 }
 const forms={
  fcWhatForm(v){const w=whatIf(v);tryout={...test(w),spent:w.cents||0};refresh();},
  fcLowForm(v){const low=amount(v.low,'The warning amount');return change(p=>{p.low=low;},'Warning amount saved.');},
  fcCardForm(v){const days=Number(v.days),share=Number(v.share);if(!Number.isInteger(days)||days<1||days>180)throw Error('Days must be a whole number from 1 to 180.');if(!Number.isInteger(share)||share<1||share>100)throw Error('Share must be a whole number from 1 to 100.');return change(p=>{p.card={days,share};},'Card payments updated.');},
  fcPlanForm(v){
   if(!isDate(v.date)||v.date<=today())throw Error('Choose a date after today.');
   const full=v.kind==='card'&&!filled(v.amount),c=full?null:amount(v.amount);if(!full&&!c)throw Error('Enter an amount.');
   const item={id:uid(),kind:v.kind,date:v.date,cents:c,made:today(),at:stamp(),title:v.kind==='card'?'Mastercard payment':String(v.title||'').trim().slice(0,80)||(v.kind==='income'?'Money in':'One-off cost'),...(v.kind==='expense'&&v.with==='card'?{card:true}:{})};
   return change(p=>{p.items=[...p.items,item];},'Plan added to the forecast.');
  }
 };
 const filedAs=key=>current().streams.find(s=>s.key===key)?.filed||'';
 const actions={
  clear(){tryout=null;what={};refresh();},cancel(){editing='';refresh();},edit(k){editing=k;refresh();el('forecastView').querySelector('[data-fc-stream] input')?.focus();},
  reject:k=>{const category=filedAs(k);return change(p=>{p.rejected={...p.rejected,[k]:category||1};},'Left out of the forecast.');},
  restore:k=>change(p=>{p.rejected={...p.rejected};delete p.rejected[k];},'Back in the forecast.'),
  reset:k=>change(p=>{delete p.edits[k];},'Using what was found.'),
  unplan:k=>change(p=>{p.items=p.items.filter(i=>i.id!==k);},'Plan removed.'),
  once:k=>change(p=>{p.once=[...new Set([...p.once,k])];},'It won’t be expected again.'),
  again:k=>change(p=>{p.once=p.once.filter(x=>x!==k);},'It can be expected again.'),
  autocard:()=>change(p=>{p.card=null;},'Back to automatic.')
 };
 function bind(){
  const v=el('forecastView');
  if(!v){lowCash();homeCast();return;}
  draw();
  v.onclick=e=>{const b=e.target.closest('[data-fc-do]');if(b)void actions[b.dataset.fcDo](b.dataset.key);};
  v.querySelectorAll('details[data-fc]').forEach(d=>d.ontoggle=()=>{if(d.isConnected)open[d.open?'add':'delete'](d.dataset.fc);});
  v.oninput=e=>{const f=e.target.form;if(!f)return;const a=f.querySelector('[role=alert]');if(a)a.hidden=true;if(f.id==='fcWhatForm')what=Object.fromEntries(new FormData(f));if(f.id==='fcPlanForm')planFields(f);};
  v.onsubmit=async e=>{
   e.preventDefault();const f=e.target,values=Object.fromEntries(new FormData(f)),alert=f.querySelector('[role=alert]');
   try{
    if(f.dataset.fcStream){const c=amount(values.amount);if(!c)throw Error('Enter an amount.');if(!isDate(values.next)||values.next<=today())throw Error('Choose a date after today.');const key=f.dataset.fcStream,category=filedAs(key);await change(p=>{p.edits[key]={cents:c,next:values.next,...(category?{category}:{})};},'Updated.');}
    else await forms[f.id](values);
   }catch(err){alert.textContent=err.message;alert.hidden=false;}
  };
  const pf=el('fcPlanForm');if(pf)planFields(pf);
  if(proof?.sig===cache?.sig)record();
  else prove(proved);
 }
 // The page is only redrawn if the check picked another method, and never while someone is typing.
 function proved(){
  if(el('homeForecast')&&proof.best!==homeMethod)homeCast();
  const v=el('forecastView');if(!v)return;
  const typing=()=>v.contains(document.activeElement)&&document.activeElement.matches('input,select');
  if(proof.best===shown){
   const box=v.querySelector('[data-fc=proof]');box.outerHTML=proofBox(current());
   const now=v.querySelector('[data-fc=proof]');now.ontoggle=()=>{if(now.isConnected)open[now.open?'add':'delete']('proof');};
  }else if(typing())document.activeElement.addEventListener('blur',()=>setTimeout(()=>{if(v.isConnected&&proof.best!==shown)typing()?proved():refresh();},200),{once:true});
  else refresh();
  record();
 }
 function planFields(f){const k=f.elements.kind.value;f.querySelector('[data-fc-for=expense]').hidden=k!=='expense';f.querySelector('[data-fc-for=name]').hidden=k==='card';f.elements.amount.placeholder=k==='card'?'Full balance':'0.00';}
 // Left open past midnight: start again from the new day, but never while something is being typed or edited.
 function newDay(){
  const v=el('forecastView');
  if(v){if(shownDay!==today()&&!editing&&!v.inert&&!(v.contains(document.activeElement)&&document.activeElement.matches('input,select')))refresh();}
  else if(shownDay&&shownDay!==today())lowCash();
 }
 // The same warning on the Tracking tab, worked out after the page has appeared.
 function lowCash(){
  const slot=el('lowCash');if(!slot||!state.accountOpening||!state.transactions.length)return;
  shownDay=today();
  const who=googleOwner,fill=()=>{if(slot.isConnected&&cloudReady&&who===googleOwner)slot.innerHTML=warning(current());};
  if(cache?.sig===signature())fill();else setTimeout(fill,60);
 }
 if(typeof addEventListener==='function'&&typeof document.body!=='undefined'){let t=0;addEventListener('resize',()=>{clearTimeout(t);t=setTimeout(()=>{draw();draw(true);},120);});}

 // ---- Answers for the assistant ----------------------------------------------------------------------------------------------------
 const md=(title,...parts)=>['### '+title,...parts.filter(Boolean)].join('\n\n'),table=(head,rows)=>['| '+head.join(' | ')+' |','|'+head.map((_,i)=>i?' ---: ':' --- ').join('|')+'|',...rows.map(r=>'| '+r.join(' | ')+' |')].join('\n');
 const at=(f,date)=>{const d=Math.round((Date.parse(date)-Date.parse(f.day))/864e5);return d<0?null:d<=90?{d,cash:f.rows[d].p50,row:f.rows[d]}:{d,cash:d<=365?f.far[d-90]:Math.round(f.far.at(-1)+f.monthly.net*(d-365)/(365.25/12)),rough:true};};
 const tail=f=>f.rough?'_Rough estimate: MyLife has '+f.history.days+' days of history so far._':'_An estimate from your history, not a promise._';
 function answer(kind,p={}){
  const f=current(),c=Math.round(Number(p.amount||0)*100);
  if(kind==='afford'){
   const span=p.to?Math.round((Date.parse(p.to)-Date.parse(f.day))/864e5):30;
   if(!(span>=0&&span<=366))throw Error('Choose a date within the next year.');
   const end=Math.min(365,span),t=test({cents:c}),days=[...t.rows,...t.farRows.slice(1)].slice(0,end+1),low=k=>days.reduce((a,r)=>r[k]<a[k]?r:a),mid=low('p50'),bad=low('p10'),yours=f.yours-c;
   const verdict=mid.p50<=0?'**Probably not right now.** Your cash would likely reach $0.':bad.p10<=0?'**It would be tight.** You’d probably be okay, but a costly stretch could take your cash to $0.':yours<0?'**You have the cash, but it isn’t all yours.** You’d owe more on your Mastercard than you have left.':'**Yes, it looks okay.** Your cash stays above $0, even in a costly stretch.';
   return md('Can you afford '+money(c/100)+'?',verdict,table(['','Amount'],[['Cash now',money(f.cash/100)],['Lowest cash after buying it ('+dl(mid.date,mid.date>t.rows[90].date)+')',whole(mid.p50)],['If spending runs high',whole(bad.p10)],['Actually yours after buying it',money(yours/100)],['Chance of $0 in '+end+' days',pct(days[end].chance)]]),'_Counts expected pay, bills, card payments and everyday spending through '+dl(days[end].date,end>90)+'.'+(end>90?' Anything past 90 days is much less reliable.':'')+'_ '+tail(f));
  }
  if(kind==='savings_goal'){
   if(f.yours>=c)return md('Savings goal · '+money(c/100),'You’re already there: **'+money(f.yours/100)+'** is actually yours, after what you owe on Mastercard.');
   // Cash minus card debt day by day for a year, then the usual monthly pace.
   const yours=[...f.rows.map((r,d)=>r.p50-f.debtLine[d]),...f.far.slice(1).map((v,d)=>v-f.farDebt[d+1])],i=yours.findIndex(v=>v>=c),months=f.monthly.net>0?(c-yours.at(-1))/f.monthly.net:Infinity;
   const guess=d=>'It’s past the 90-day forecast. A rough guess is **'+dateObj(shiftDay(f.day,d)).toLocaleDateString('en-CA',{month:'long',year:'numeric'})+'**.';
   const when=i>90?guess(i):i>=0?'On track to reach it around **'+dl(f.rows[i].date)+'**.':months<=36?guess(yours.length-1+Math.round(months*30.44)):'You don’t reach it at your current pace.';
   return md('Savings goal · '+money(c/100),when,'- Actually yours now: **'+money(f.yours/100)+'**\n- Still to go: **'+money((c-f.yours)/100)+'**','_“Actually yours” is cash minus Mastercard debt._ '+tail(f));
  }
  if(kind==='payment_scenario'){
   const months=Number(p.months??6);if(!Number.isInteger(months)||months<1||months>120)throw Error('Use a whole number of months.');
   const rows=Array.from({length:months},(_,i)=>{const x=at(f,addMonths(f.day,i+1));return [dl(addMonths(f.day,i+1),true)+(x.rough?' (rough)':''),whole(x.cash-c*(i+1))];});
   return md('Adding '+money(c/100)+' a month',table(['Date','Cash'],rows),'_The first payment is within a month. Your forecast isn’t changed. Anything past 90 days is much less reliable._');
  }
  const date=p.to&&p.to>f.day?p.to:f.rows[30].date,x=at(f,date),later=!f.likely&&x.d>90&&f.farRows.find(r=>r.date<=date&&r.p50<=0);
  return md('Cash forecast',f.cash<=0?'Your cash is at $0 or below now.':f.likely?'Your cash will likely reach $0 on **'+dl(f.likely)+'**.':'Reaching $0 is **not expected within 90 days**.'+(later?' After that it’s a rougher guess, but it could reach $0 around **'+dl(later.date,true)+'**.':''),
   table(['','Amount'],[['Cash now',money(f.cash/100)],['Card owed',money(f.debt/100)],['Actually yours',money(f.yours/100)],['Cash on '+dl(date,true)+(x.rough?' (rough)':''),'about '+whole(x.cash)],...(x.row?[['Likely range that day',whole(x.row.p10)+' to '+whole(x.row.p90)]]:[]),['Chance of $0 in 30 days',pct(f.chance30)],['Chance of $0 in 90 days',pct(f.chance90)],...(f.pace?[['You average a day',limit(f.pace.usual)],['You can afford a day',limit(f.pace.afford)]]:[])]),tail(f));
 }
 return {view,bind,answer,current,prove,input,oldSpend,log,record,reset,newDay,get proof(){return proof;}};
})();
