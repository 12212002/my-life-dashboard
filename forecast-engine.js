/* Cash forecast calculations. Pure functions: no page access, no saving, no network, no clock, no Math.random.
   The same input always gives the same answer. Money is in whole cents and dates are YYYY-MM-DD.

   input = {
     day, cash, debt,            today and today's balances (cash = both cash accounts, debt = Mastercard owed)
     cutoff,                     starting-balance date; '' when accounts were never set up
     entries,                    everything dated up to today
     scheduled,                  everything dated after today, one row per occurrence
     plan                        the user's own choices: rejected, edits, once, card, items, low
   } */
const ForecastEngine=(()=>{
 'use strict';
 const HORIZON=90,YEAR=365,FAR_PATHS=400,PATHS=5000,SEED=20260615;
 const CASH=['Chequing','Budget account'],CARD='Mastercard';
 const dn=s=>Math.round(Date.parse(s+'T00:00:00Z')/864e5),iso=n=>new Date(n*864e5).toISOString().slice(0,10);
 const sum=a=>a.reduce((x,y)=>x+y,0),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const quantile=(sorted,q)=>{if(!sorted.length)return 0;const i=(sorted.length-1)*q,j=Math.floor(i);return Math.round(sorted[j]+(sorted[Math.min(j+1,sorted.length-1)]-sorted[j])*(i-j));};
 const median=a=>quantile([...a].sort((x,y)=>x-y),.5);
 function rng(seed){let a=seed>>>0;return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
 const parts=s=>{const [y,m,d]=s.split('-').map(Number);return {y,m,d};};
 const monthDays=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();
 const onDay=(y,m,d)=>{const o=(m-1)%12+1,yy=y+Math.floor((m-1)/12);return dn(yy+'-'+String(o).padStart(2,'0')+'-'+String(Math.min(d,monthDays(yy,o))).padStart(2,'0'));};

 const known=e=>e.type==='Card refund'||CASH.includes(e.account)||e.account===CARD;
 // What an entry does to cash and to the card debt. An unknown account is treated as cash, the cautious choice.
 function effect(e){
  if(e.type==='Income')return [e.cents,0];
  if(e.type==='Card refund')return [0,-e.cents];
  if(e.type==='Card repayment')return [-e.cents,-e.cents];
  if(e.type==='Account transfer')return [0,0];
  return e.account===CARD?[0,e.cents]:[-e.cents,0];
 }
 const spending=e=>e.type==='Expense'||e.type==='Card refund';

 // ---- Paychecks and bills -------------------------------------------------------------------------------------
 // Words that say nothing about who was paid. A name made only of these never identifies a bill.
 const GENERIC=new Set('rbc royal bank purchase purchases expense expenses income other transaction transactions payment payments card credit debit mastercard visa interac deposit deposits withdrawal online pos contactless tap paycheck paycheque pay food gas shopping entertainment subscription subscriptions sample entry unknown misc etransfer transfer the and from for with payroll salary wages direct one off cost money in'.split(' '));
 function identity(e){
  const words=String(e.title||'').toLowerCase().replace(/[^a-z\s]/g,' ').split(/\s+/).filter(w=>w.length>1&&!GENERIC.has(w));
  // "Rent deposit" is not the rent.
  if(words.length)return [...words.slice(0,4),...(e.type!=='Income'&&e.kind!=='income'&&/\bdeposit\b/i.test(e.title)?['deposit']:[])].join(' ');
  return FIXED.includes(e.category)?e.category.toLowerCase():'';
 }
 const FIXED=['Car Payments','Car Insurance'];
 // Two names belong together when one holds every word of the other: "Acme" and "Acme Ltd", but not "Rent" and "Car repair".
 const sameName=(a,b)=>{const x=a.split(' '),y=b.split(' ');return x.every(w=>y.includes(w))||y.every(w=>x.includes(w));};
 // The name, unless all we know is the category.
 const who=e=>{const name=identity(e);return FIXED.includes(e.category)&&name.split(' ').every(w=>['car','auto','vehicle','loan','lease','insurance','payments','bill','monthly'].includes(w))?'':name;};
 // Words that can differ between two names for the same bill. Any other difference ("deposit", "insurance", "repair",
 // "late fee") means a different purpose, so both are kept.
 const FILLER=new Set('rbc royal bank purchase purchases expense payment payments transaction visa mastercard debit credit card online pos contactless tap interac pay paid autopay auto preauthorized recurring bill bills invoice monthly weekly biweekly ltd limited inc llc corp co company canada www com ca the and for from of to my jan january feb february mar march apr april may jun june jul july aug august sep sept september oct october nov november dec december'.split(' '));
 const extra=x=>/\b(bonus|severance|gift|refund|commission)\b/i.test(x.title||'');
 const purpose=x=>[...new Set(String(x.title||'').toLowerCase().replace(/[^a-z\s]/g,' ').split(/\s+/).filter(w=>w.length>1&&!FILLER.has(w)))].sort().join(' ');
 const filed=c=>c&&c!=='Other';
 const near=(a,b,ratio)=>Math.max(a,b)<=Math.min(a,b)*ratio;
 const CADENCES=[['Weekly',7,1,4],['Biweekly',14,2,3],['Semimonthly',15.2,3,5],['Monthly',30.44,4.5,3]];
 // The longest run of evenly spaced entries with similar amounts, ending recently enough to still be active.
 // Income the user filed as Paycheck needs one entry fewer to count.
 function findRun(rows,ratio,day,paycheck){
  let best=null;
  for(const [name,days,tol,usual] of CADENCES){
   const min=usual-(paycheck&&name!=='Semimonthly'?1:0);
   const len=rows.map(()=>1),prev=rows.map(()=>-1);
   rows.forEach((b,i)=>{for(let j=i-1;j>=0;j--){const a=rows[j],gap=b.n-a.n;if(gap>days+tol)break;
    if(Math.abs(gap-days)<=tol&&Math.max(a.cents,b.cents)<=Math.min(a.cents,b.cents)*ratio&&len[j]+1>len[i]){len[i]=len[j]+1;prev[i]=j;}}});
   rows.forEach((last,i)=>{
    if(len[i]<min||day-last.n>days*1.5+5)return;
    const run=[];for(let k=i;k>=0;k=prev[k])run.unshift(rows[k]);
    const span=run.at(-1).n-run[0].n,drift=Math.abs(span-days*(run.length-1));
    if(name!=='Monthly'&&drift>(name==='Semimonthly'?5:tol+1))return;
    if(name==='Monthly'){const at=run.map(r=>{const p=parts(r.date);return p.d>=monthDays(p.y,p.m)-2?31:p.d;}),mid=median(at);if(at.some(d=>Math.min(Math.abs(d-mid),31-Math.abs(d-mid))>5))return;}
    const purity=run.length/rows.filter(r=>r.n>=run[0].n).length,score=purity*run.length+last.n/1e6;
    if(!best||score>best.score)best={name,days,run,purity,score};
   });
  }
  return best;
 }
 // Every date after `from` that follows the pattern, through `to`.
 function pattern(cadence,run,from,to){
  const out=[],last=run.at(-1);
  if(cadence==='Weekly'||cadence==='Biweekly'){
   const step=cadence==='Weekly'?7:14,first=run[0].n,grid=n=>first+step*Math.round((n-first)/step),shift=median(run.map(r=>r.n-grid(r.n)));
   for(let n=grid(last.n)+step+shift;n<=to;n+=step)if(n>from)out.push(n);
   return out;
  }
  const anchor=rows=>{const p=rows.map(r=>parts(r.date));return p.every(x=>x.d>=monthDays(x.y,x.m)-2)?31:median(p.map(x=>x.d));};
  const recent=run.slice(-8),anchors=cadence==='Monthly'?[anchor(recent)]:[anchor(recent.filter((_,i)=>i%2===0)),anchor(recent.filter((_,i)=>i%2===1))];
  const p=parts(last.date),gap=cadence==='Monthly'?15:7;
  for(let k=0;k<16;k++)for(const d of anchors){const n=onDay(p.y,p.m+k,d);if(n>from&&n-last.n>=gap&&n<=to)out.push(n);}
  return out.sort((a,b)=>a-b);
 }
 function detect(input){
  const day=dn(input.day),plan=input.plan||{},groups=new Map(),streams=[],taken=new Set();
  const rows=input.entries.filter(e=>e.repeat==='Once'&&e.cents>0&&(e.type==='Income'||e.type==='Expense')&&!(plan.once||[]).includes(e.id)).map(e=>({...e,n:dn(e.date)})).sort((a,b)=>a.n-b.n);
  // The same company with two filed categories is two bills. An unfiled entry goes with the one it costs about the same as.
  const filings=new Map();
  for(const e of rows)if(e.type==='Expense'&&filed(e.category)&&identity(e)){const k=identity(e);if(!filings.has(k))filings.set(k,new Map());const m=filings.get(k);if(!m.has(e.category))m.set(e.category,[]);m.get(e.category).push(e.cents);}
  const bill=(name,e)=>{
   const m=filings.get(name),part=(k,c)=>({key:'E|'+k+'|'+c,base:'E|'+k,category:c});
   if(!name)return {key:'E|$'+e.cents};
   if(!m||m.size<2)return {...part(name,m?[...m.keys()][0]:'Other'),key:'E|'+name,alone:true};
   if(filed(e.category))return part(name,e.category);
   const off=c=>Math.max(e.cents,median(m.get(c)))/Math.min(e.cents,median(m.get(c))),best=[...m.keys()].sort((a,b)=>off(a)-off(b))[0];
   return part(name,off(best)<=1.35?best:'Other');
  };
  for(const e of rows){
   const name=identity(e),income=e.type==='Income',b=income?{key:'I|'+(name||(e.category==='Paycheck'?'paycheck':'deposit'))}:bill(name,e),key=b.key;
   // Nameless purchases can only match on the exact same amount.
   if(!groups.has(key))groups.set(key,{...b,name,income,rows:[]});
   groups.get(key).rows.push(e);
  }
  // An edit or rejection is saved under the bill's key. It stays with that bill when a second category appears for the
  // same company, and when it goes away again.
  const saved=k=>!!(plan.edits?.[k]||plan.rejected?.[k]),filedAs=k=>plan.edits?.[k]?.category||(typeof plan.rejected?.[k]==='string'?plan.rejected[k]:'');
  for(const g of groups.values())if(g.base){
   const own=g.base+'|'+g.category;
   if(saved(own)){g.key=own;continue;}
   if(!saved(g.base))continue;
   // A choice made for one filed category never moves to another, even once its own bill is gone.
   const all=[...groups.values()].filter(x=>x.base===g.base),was=filedAs(g.base);
   const owner=all.find(x=>x.category===was)||(filed(was)?all.find(x=>x.category==='Other'):all.reduce((a,x)=>x.rows.length>a.rows.length?x:a));
   g.key=g===owner?g.base:own;
  }
  for(const g of groups.values()){
   const run=findRun(g.rows,g.income?2:g.name?1.35:1,day,g.income&&g.rows.every(r=>r.category==='Paycheck'));
   if(!run||run.purity<(g.income?.6:.7)||(!g.name&&!g.income&&run.name==='Biweekly'&&run.run.length<4))continue;
   const edit=plan.edits?.[g.key]||{},accounts=run.run.filter(known),amounts=run.run.slice(-8).map(r=>r.cents);
   const varies=Math.max(...amounts)>Math.min(...amounts)*1.02,to=day+YEAR;
   // Up to five days late still counts as on its way: it lands tomorrow.
   let dates=pattern(run.name,run.run,day-6,to);
   const misses=pattern(run.name,run.run,run.run.at(-1).n,day-6).length;
   if(misses>1)continue;
   if(edit.next&&dn(edit.next)>day){const first=dn(edit.next);dates=[first,...dates.filter(n=>n>first+run.days*.6)];}
   dates=[...new Set(dates.map(n=>Math.max(n,day+1)))];
   const title=run.run.at(-1).title||(g.income?'Paycheck':'Bill');
   streams.push({key:g.key,kind:g.income?'pay':'bill',title,name:who(run.run.at(-1)),category:run.run.at(-1).category,account:accounts.at(-1)?.account,generic:!g.name,cadence:run.name,days:run.days,count:run.run.length,
    card:!g.income&&accounts.at(-1)?.account===CARD,amounts:edit.cents?[edit.cents]:varies?amounts:[amounts.at(-1)],cents:edit.cents||median(amounts),varies:varies&&!edit.cents,edited:!!(edit.cents||edit.next),
    dates,filed:g.category||'',rejected:!!plan.rejected?.[g.key],ids:run.run.map(r=>r.id)});
  }
  for(const s of streams)if(!s.rejected)for(const id of s.ids)taken.add(id);
  // Paychecks with no steady rhythm: draw both the wait and the amount from the past.
  const loose=rows.filter(e=>e.type==='Income'&&e.category==='Paycheck'&&!streams.some(s=>s.ids.includes(e.id))&&e.n>day-150);
  if(loose.length>=4&&!streams.some(s=>s.kind==='pay')&&day-loose.at(-1).n<=45){
   const byDay=[...loose.reduce((m,e)=>m.set(e.n,(m.get(e.n)||0)+e.cents),new Map())];
   if(byDay.length>=4){const gaps=byDay.slice(1).map((x,i)=>x[0]-byDay[i][0]);
    streams.push({key:'I|irregular',kind:'pay',title:'Irregular pay',names:[...new Set(loose.map(who))],category:'Paycheck',cadence:'Irregular',days:median(gaps),count:byDay.length,irregular:true,gaps,last:byDay.at(-1)[0],amounts:byDay.map(x=>x[1]),cents:median(byDay.map(x=>x[1])),varies:true,
     dates:[],rejected:!!plan.rejected?.['I|irregular'],ids:loose.map(e=>e.id)});}
  }
  // A scheduled entry or a plan for the same thing wins over the detected one. A repeating schedule counts as one item.
  const booked=[],series=new Map();
  for(const e of input.scheduled){
   if(e.type!=='Income'&&e.type!=='Expense')continue;
   const n=dn(e.date);
   if(e.repeat!=='Once'&&series.has(e.id)){series.get(e.id).ns.push(n);continue;}
   const b={ns:[n],type:e.type,cents:e.cents,title:e.title,name:who(e),category:e.category,account:e.account,card:e.account===CARD,recurring:e.repeat!=='Once',repeat:e.repeat};
   if(b.recurring){b.active=input.entries.some(x=>x.id===e.id);b.ends=!!e.end&&dn(e.end)<day+365;series.set(e.id,b);}
   booked.push(b);
  }
  for(const p of planItems(input))if(p.kind!=='card')booked.push({ns:[p.n],type:p.kind==='income'?'Income':'Expense',cents:p.cents,title:p.title,name:who(p),card:!!p.card,plan:true});
  const apart=(s,b)=>Math.min(99,...b.ns.flatMap(n=>s.dates.map(d=>Math.abs(d-n))));
  // How sure we are that they are the same thing: 3 same name, 2 one name inside the other, 1 no name but everything
  // else fits, 0 different. Two known names that differ are always two things, however alike the amounts.
  const match=(s,b)=>{
   if(b.type!==(s.kind==='pay'?'Income':'Expense'))return 0;
   const names=(s.names||[s.name]).filter(Boolean),named=!!b.name&&names.length>0,equal=names.includes(b.name),part=names.some(n=>b.name&&sameName(n,b.name));
   if(s.kind==='pay'){
    if(extra(b)!==extra(s))return 0;
    if(named)return equal?3:part?2:0;
    return b.plan?(near(b.cents,s.cents,1.15)&&(s.irregular||apart(s,b)<=5)?1:0):b.category==='Paycheck'&&s.category==='Paycheck'?1:0;
   }
   if(b.card!==s.card||b.recurring&&s.cadence&&b.repeat!==s.cadence)return 0;
   if(named){
    // The same company can bill for two things: different categories or purposes are never merged.
    if(!equal&&!part||filed(b.category)&&filed(s.category)&&b.category!==s.category||purpose(b)!==purpose(s))return 0;
    return near(b.cents,s.cents,equal?1.35:1.1)?equal?3:2:0;
   }
   if(b.plan||apart(s,b)>5)return 0;
   if(FIXED.includes(b.category)&&b.category===s.category)return near(b.cents,s.cents,b.name||names.length?1.1:1.35)?1:0;
   return b.account===s.account&&near(b.cents,s.cents,1.01)?1:0;
  };
  // Best pairs first, and nothing booked stands in for more than one detected item.
  const pairs=streams.filter(s=>!s.rejected).flatMap(s=>booked.map(b=>({s,b,sure:match(s,b),gap:apart(s,b),off:Math.abs(b.cents-s.cents)}))).filter(x=>x.sure)
   .sort((x,y)=>y.sure-x.sure||x.gap-y.gap||x.off-y.off),used=new Set();
  for(const {s,b} of pairs){
   if(used.has(b))continue;
   const first=b.ns[0],last=b.ns.at(-1);
   if(s.irregular){ // No pay is drawn close to pay that is already booked, nor once a schedule has taken over.
    const wait=Math.max(...s.gaps),from=b.active?day:first-wait;used.add(b);
    if(b.recurring){s.until=Math.min(s.until??Infinity,from);s.over=true;}else(s.blocked??=[]).push([from,first+Math.min(...s.gaps)]);
    continue;
   }
   if(b.recurring){ // Takes over from its own start, not before. A bill carries on after a schedule that ends; pay doesn't.
    const slack=s.kind==='pay'?Math.floor(s.days*.45):Math.min(5,Math.floor(s.days*.4)),from=b.active?day:first-slack;
    const resumes=s.kind==='bill'&&b.ends,to=resumes?last+slack:Infinity;
    used.add(b);if(!resumes)s.over=true;s.dates=s.dates.filter(n=>n<from||n>to);continue;
   }
   if(s.kind==='pay'&&!near(b.cents,s.cents,1.6))continue;
   const reach=s.kind==='pay'?Math.max(3,Math.floor(s.days*.45)):Math.min(5,Math.floor(s.days*.4)),hit=s.dates.filter(n=>Math.abs(n-first)<=reach).sort((x,y)=>Math.abs(x-first)-Math.abs(y-first))[0];
   if(hit!==undefined){used.add(b);s.dates=s.dates.filter(n=>n!==hit);}
  }
  // Look-alikes that were both kept: said out loud, so the user can remove one.
  const unsure=[];
  for(const s of streams)if(!s.rejected&&s.kind==='bill'&&s.name)for(const b of booked)if(!used.has(b)&&b.type==='Expense'&&b.name&&sameName(s.name,b.name.replace(/ deposit$/,''))&&apart(s,b)<=5)unsure.push([s.title,b.title]);
  // Past entries for something now on a schedule aren't everyday spending as well.
  for(const e of rows)if(e.type==='Expense'&&!taken.has(e.id)&&who(e)){
   const s={kind:'bill',title:e.title,name:who(e),cents:e.cents,card:e.account===CARD,category:e.category,dates:[]};
   if(booked.some(b=>b.recurring&&(b.active||b.ns[0]<=day+35)&&match(s,b)>1))taken.add(e.id);
  }
  const missed=rows.filter(e=>e.type==='Income'&&!taken.has(e.id)&&e.n>day-60);
  return {streams,taken,unsure,otherIncome:{count:missed.length,cents:sum(missed.map(e=>e.cents))}};
 }
 // Forecast-only plans still ahead. A plan is dropped once a real entry has clearly taken its place: one that already
 // happened, or one now in the transactions with a later date. Each entry can stand in for one plan only.
 function planItems(input){
  const day=dn(input.day),type={card:'Card repayment',income:'Income',expense:'Expense'},used=new Set();
  const later=(p,e)=>p.at&&e.addedAt?e.addedAt>p.at:!p.made||e.date>=p.made;
  // "Full balance" is only done when the payment left next to nothing owing.
  const settled=e=>input.debt-sum(input.entries.filter(x=>x.date>e.date).map(x=>effect(x)[1]))<=e.cents*.05;
  const fits=(p,e)=>e.type===type[p.kind]&&Math.abs(dn(e.date)-dn(p.date))<=3&&(p.cents==null||Math.abs(e.cents-p.cents)<=p.cents*.02)&&(p.kind!=='expense'||(e.account===CARD)===!!p.card);
  const names=(p,e)=>p.kind==='card'||!who(p)||!who(e)||sameName(who(p),who(e))&&(p.kind==='expense'?purpose(p)===purpose(e):extra(p)===extra(e));
  const done=p=>{
   const e=input.entries.find(e=>!used.has(e)&&fits(p,e)&&names(p,e)&&later(p,e)&&(p.cents!=null||settled(e)))
    ||p.cents!=null&&input.scheduled.find(e=>!used.has(e)&&fits(p,e)&&names(p,e)&&(e.date===p.date||later(p,e)&&(p.kind!=='expense'||who(p)&&who(e))));
   if(e)used.add(e);return !!e;
  };
  return (input.plan?.items||[]).filter(p=>dn(p.date)>day&&!done(p)).map(p=>({...p,n:dn(p.date)}));
 }

 // ---- Everyday spending as whole past weeks ----------------------------------------------------------------------
 function history(input,taken){
  const day=dn(input.day),end=day-1,start=input.cutoff?dn(input.cutoff)+1:0,once=new Set(input.plan?.once||[]);
  const all=input.entries.map(e=>({...e,n:dn(e.date)})),usable=e=>spending(e)&&e.repeat==='Once'&&!taken.has(e.id)&&!once.has(e.id);
  const tracked=all.filter(e=>known(e)&&e.n>=start&&e.n<=day),first=tracked.length?Math.min(...tracked.map(e=>e.n)):day+1;
  const recent=tracked.filter(usable),weeks=[];
  const blank=(n,older)=>({from:iso(n),older:!!older,cash:new Float64Array(7),debt:new Float64Array(7),total:0,big:[]});
  const count=clamp(Math.floor((end-first+1)/7),0,78);
  for(let i=0;i<count;i++)weeks.push(blank(end-7*i-6));
  const put=(w,e,cash,debt)=>{const d=(e.n%7+7)%7;w.cash[d]+=cash;w.debt[d]+=debt;w.total+=debt-cash;};
  for(const e of recent){const i=Math.floor((end-e.n)/7);if(e.n<=end&&i<count)(weeks[i].rows??=[]).push(e);}
  // Under eight weeks, older or unassigned entries may say how much was spent, but not from which account.
  let older=[];
  if(count<8){
   older=all.filter(e=>usable(e)&&e.n<first&&(e.n<start||!known(e)));
   if(older.length){
    const from=Math.min(...older.map(e=>e.n)),extra=Math.min(26-count,Math.floor((first-from)/7));
    for(let i=0;i<extra;i++)weeks.push(blank(first-7*(i+1),true));
    for(const e of older){const i=Math.floor((first-1-e.n)/7);if(i>=0&&i<extra)(weeks[count+i].rows??=[]).push(e);}
   }
  }
  const totals=weeks.map(w=>Math.max(0,sum((w.rows||[]).map(e=>{const [c,d]=effect(e);return d-c;}))));
  const threshold=Math.max(10000,3*median(totals)),big=[];
  const mix=recent.reduce((m,e)=>{const [c,d]=effect(e);m.cash-=c;m.debt+=Math.max(0,d);return m;},{cash:0,debt:0}),cardShare=mix.cash+mix.debt>0?mix.debt/(mix.cash+mix.debt):0;
  for(const w of weeks){for(const e of w.rows||[]){
   let [c,d]=effect(e);
   if(w.older){const t=d-c;d=Math.round(t*cardShare);c=d-t;}
   if(e.type==='Expense'&&e.cents>=threshold){w.big.push({d:(e.n%7+7)%7,cash:c,debt:d});big.push({id:e.id,title:e.title,date:e.date,cents:e.cents});}
   else put(w,e,c,d);
  }delete w.rows;}
  let partial=false;
  if(!weeks.length&&recent.length){ // Under a week of records: spread what is there evenly.
   const w=blank(first),days=day-first+1,[c,d]=recent.reduce((m,e)=>{const x=effect(e);return [m[0]+x[0],m[1]+x[1]];},[0,0]);
   for(let i=0;i<7;i++){w.cash[i]=Math.round(c/days);w.debt[i]=Math.round(d/days);}w.total=Math.round((d-c)/days*7);weeks.push(w);partial=true;
  }
  const weight=weeks.map((_,i)=>.5**(i/12)),W=sum(weight),eff=weeks.length?W*W/sum(weight.map(x=>x*x)):0;
  const cdf=[];weight.reduce((t,x,i)=>cdf[i]=t+x/W,0);
  const marked=all.filter(e=>once.has(e.id)).map(e=>({id:e.id,title:e.title,date:e.date,cents:e.cents,once:true}));
  const each=weeks.map(w=>w.total+sum(w.big.map(b=>b.debt-b.cash))),mean=each.length?sum(each)/each.length:0,sd=each.length>1?Math.sqrt(sum(each.map(x=>(x-mean)**2))/(each.length-1)):0;
  return {weeks,cdf,cardShare,mean,sd,pool:Math.max(1,Math.round(eff)),partial,big:[...big,...marked].sort((a,b)=>b.date.localeCompare(a.date)),
   trackedDays:Math.max(0,day-first+1),trackedWeeks:count,olderWeeks:weeks.length-(partial?1:count),first:tracked.length?iso(first):'',
   weekly:Math.round(sum(weeks.map((w,i)=>w.total*weight[i]/(W||1)))),bigWeekly:weeks.length?Math.round(sum(weeks.flatMap(w=>w.big.map(b=>b.debt-b.cash)))/weeks.length):0};
 }

 // ---- Mastercard payments -----------------------------------------------------------------------------------------
 function cardHabit(input){
  const day=dn(input.day),start=input.cutoff?dn(input.cutoff)+1:0,set=input.plan?.card;
  const rows=input.entries.filter(e=>known(e)&&dn(e.date)>=start).map(e=>({n:dn(e.date),pay:e.type==='Card repayment'?e.cents:0,debt:effect(e)[1]}));
  const paid=[...rows.reduce((m,e)=>e.pay?m.set(e.n,(m.get(e.n)||0)+e.pay):m,new Map())].sort((a,b)=>a[0]-b[0]);
  const last=paid.at(-1)?.[0]??null;
  if(set?.days)return {source:'yours',gaps:[set.days],shares:[set.share/100],count:paid.length,last};
  if(paid.length<4)return {source:'assumed',gaps:[30],shares:[1],count:paid.length,last};
  const pairs=paid.slice(1).map(([n,cents],i)=>{const owed=input.debt-sum(rows.filter(r=>r.n>n).map(r=>r.debt))+cents;return [n-paid[i][0],owed>0?clamp(cents/owed,0,1):1];});
  return {source:'history',gaps:pairs.map(p=>p[0]),shares:pairs.map(p=>p[1]),count:paid.length,last};
 }

 const irregularOpen=(s,n)=>n<(s.until??Infinity)&&!(s.blocked||[]).some(([a,b])=>n>a&&n<b);

 // ---- The model: everything the paths need, worked out once ----------------------------------------------------------
 function model(input,{horizon=HORIZON,whatIf=null,method='new',old=null}={}){
  const day=dn(input.day),found=detect(input),past=history(input,found.taken),card=cardHabit(input);
  const cash=new Float64Array(horizon+1),debt=new Float64Array(horizon+1),draws=[],payments=[],events=[],at=n=>n-day;
  const put=(d,c,x)=>{cash[d]+=c;debt[d]+=x;};
  for(const e of input.scheduled){
   const d=at(dn(e.date));if(d<1||d>horizon)continue;
   if(e.type==='Card repayment')payments.push({d,cents:e.cents,fixed:true});
   else{const [c,x]=effect(e);put(d,c,x);}
   if(e.type!=='Account transfer')events.push({d,kind:e.type==='Income'?'pay':e.type==='Card repayment'?'card':'bill',title:e.title,cents:e.cents,card:e.account===CARD,source:'scheduled',group:'s:'+e.id,paycheck:e.type==='Income'&&e.category==='Paycheck'});
  }
  for(const p of planItems(input)){
   const d=at(p.n);if(d>horizon)continue;
   if(p.kind==='card')payments.push({d,cents:p.cents});
   else if(p.kind==='income')put(d,p.cents,0);
   else if(p.card)put(d,0,p.cents);
   else put(d,-p.cents,0);
   events.push({d,kind:p.kind==='income'?'pay':p.kind==='card'?'card':'bill',title:p.title,cents:p.cents,card:!!p.card,source:'plan',group:'p:'+p.id,paycheck:false});
  }
  const streams=found.streams.filter(s=>!s.rejected);
  streams.forEach((s,k)=>{for(const n of s.dates){
   const d=at(n);if(d>horizon)continue;
   if(s.varies)draws.push({d,k,s});
   else if(s.kind==='pay')put(d,s.cents,0);
   else if(s.card)put(d,0,s.cents);
   else put(d,-s.cents,0);
   events.push({d,kind:s.kind,title:s.title,cents:s.cents,card:s.card,source:'detected',group:'d:'+s.key,paycheck:s.kind==='pay'});
  }});
  if(whatIf){
   if(whatIf.cents>0){const d=clamp(at(dn(whatIf.date||iso(day))),0,horizon);if(whatIf.card)put(d,0,whatIf.cents);else put(d,-whatIf.cents,0);}
   if(whatIf.pay>0)payments.push({d:clamp(at(dn(whatIf.payDate||iso(day))),0,horizon),cents:whatIf.pay});
  }
  payments.sort((a,b)=>a.d-b.d);events.sort((a,b)=>a.d-b.d);
  // The simpler methods replace only the everyday spending. Pay, bills, plans and card payments stay the same for all.
  // `old` is the earlier method's estimate of everyday spending over 90 days, worked out from the same entries.
  const flat=method==='simple'?{perDay:past.mean/7,sd:past.sd}:method==='old'&&old!=null?{perDay:Math.max(0,old)/HORIZON,sd:past.sd}:null;
  const irregular=streams.find(s=>s.irregular),pays=events.filter(e=>e.paycheck||e.kind==='pay'&&e.source==='plan').map(e=>e.d).filter(d=>d<=HORIZON);
  const typical=irregular?Math.max(1,at(irregular.last+irregular.days)):null,guess=typical!=null&&irregularOpen(irregular,day+typical)&&!(Math.min(...pays)<=typical);
  const payday=guess?typical:pays.length?Math.min(...pays):null;
  return {input,day,horizon,found,past,card,cash,debt,draws,payments,events,streams,irregular,payday,guess,flat,keep:1-clamp(whatIf?.cut||0,0,100)/100};
 }

 function simulate(m,{paths=PATHS,seed=SEED,days=m.horizon}={}){
  const H=days,N=paths,out=new Int32Array((H+1)*N),debtSum=new Float64Array(H+1),payMean=new Float64Array(H+1);
  const weeks=m.past.weeks,W=weeks.length,pool=m.past.pool,cdf=m.past.cdf,anyBig=weeks.some(w=>w.big.length),pick=new Int32Array(pool),bigPick=new Int32Array(W);
  const startDay=m.day,byDay=Array.from({length:m.horizon+1},()=>[]),payAt=Array.from({length:m.horizon+1},()=>[]);
  for(const x of m.draws)byDay[x.d].push(x);for(const p of m.payments)payAt[p.d].push(p);
  const nextPlan=new Int32Array(m.horizon+2).fill(1e6);for(let d=m.horizon;d>=0;d--)nextPlan[d]=payAt[d].length?d:nextPlan[d+1];
  const {gaps,shares}=m.card,since=m.card.last==null?0:m.day-m.card.last,longer=gaps.map((g,i)=>g>since?i:-1).filter(i=>i>=0);
  const tally={cash:0,card:0,big:0,paid:0,irregular:0,draws:new Map()},T=Math.min(30,H);
  const flat=m.flat,noise=flat?flat.sd/Math.sqrt(7):0,onCard=m.past.cardShare;
  const wdOf=d=>((startDay+d)%7+7)%7,ir=m.irregular;
  for(let p=0;p<N;p++){
   const a=rng(seed+p*7919),b=rng(seed+p*7919+104729),c=rng(seed+p*7919+1299709),e=rng(seed+p*7919+15485863);
   // Resample the history first, so doubt about the average itself is part of the spread.
   for(let i=0;i<pool&&W;i++){const u=a();let lo=0,hi=W-1;while(lo<hi){const mid=(lo+hi)>>1;if(cdf[mid]<u)lo=mid+1;else hi=mid;}pick[i]=lo;}
   if(anyBig)for(let i=0;i<W;i++)bigPick[i]=Math.floor(e()*W);
   const payPool=new Map();for(const s of m.streams)if(s.varies)payPool.set(s.key,s.amounts.map(()=>s.amounts[Math.floor(b()*s.amounts.length)]));
   const habit=gaps.map(()=>Math.floor(c()*gaps.length));
   const firstGap=longer.length?gaps[longer[Math.floor(c()*longer.length)]]-since:1+Math.floor(c()*7);
   let next=Math.max(1,Math.round(firstGap)),cash=m.input.cash,debt=m.input.debt,week=null,bigs=null,nextIrregular=1e6;
   if(ir){ // The wait so far rules out shorter gaps; if it has outlasted them all, pay is due within a week.
    const waited=m.day-ir.last,left=ir.gaps.filter(g=>g>waited);nextIrregular=left.length?left[Math.floor(b()*left.length)]-waited:1+Math.floor(b()*7);
   }
   for(let d=0;d<=H;d++){
    cash+=m.cash[d];debt+=m.debt[d];
    if(d){
     if(flat){
      const v=flat.perDay*m.keep+noise*Math.sqrt(-2*Math.log(1-a()))*Math.cos(2*Math.PI*a()),y=Math.round(v*onCard),x=y-Math.round(v);
      cash+=x;debt+=y;if(d<=T){tally.cash+=x;tally.card+=y;}
     }else if((d-1)%7===0&&W){week=weeks[pick[Math.floor(a()*pool)]];if(anyBig)bigs=weeks[bigPick[Math.floor(e()*W)]].big;}
     if(week){const w=wdOf(d),x=Math.round(week.cash[w]*m.keep),y=Math.round(week.debt[w]*m.keep);cash+=x;debt+=y;if(d<=T){tally.cash+=x;tally.card+=y;}
      if(bigs)for(const z of bigs)if(z.d===w){cash+=z.cash;debt+=z.debt;if(d<=T)tally.big+=z.cash;}}
     for(const x of byDay[d]){const from=payPool.get(x.s.key),v=from[Math.floor(b()*from.length)];if(x.s.kind==='pay')cash+=v;else if(x.s.card)debt+=v;else cash-=v;
      if(d<=T)tally.draws.set(x.s.key,(tally.draws.get(x.s.key)||0)+(x.s.kind==='pay'?v:x.s.card?0:-v));}
     if(d===nextIrregular){if(irregularOpen(ir,m.day+d)){const from=payPool.get(ir.key),v=from[Math.floor(b()*from.length)];cash+=v;if(d<=T)tally.irregular+=v;}nextIrregular=d+Math.max(1,ir.gaps[Math.floor(b()*ir.gaps.length)]);}
    }
    // Planned card payments come first and restart the clock. Plans and estimates never pay more than is owed; a
    // scheduled transaction is a real entry, so it moves its full amount and can leave a card credit.
    let paid=0;
    if(payAt[d].length){for(const x of payAt[d]){paid+=x.fixed?x.cents:Math.min(x.cents??Infinity,Math.max(0,debt-paid));}next=d+Math.max(1,gaps[habit[Math.floor(c()*habit.length)]]);}
    else if(d&&d>=next){
     const k=habit[Math.floor(c()*habit.length)];
     if(nextPlan[d]-d<=Math.max(7,gaps[k]/2))next=nextPlan[d]+1;
     else{paid=Math.min(Math.max(0,debt),Math.round(Math.max(0,debt)*shares[k]));next=d+Math.max(1,gaps[k]);}
    }
    if(paid){cash-=paid;debt-=paid;payMean[d]+=paid;if(d<=T)tally.paid-=paid;}
    out[d*N+p]=cash;debtSum[d]+=debt;
   }
  }
  for(let d=0;d<=H;d++){debtSum[d]/=N;payMean[d]/=N;}
  return {cash:out,paths:N,horizon:H,debt:debtSum,cardPaid:payMean,tally};
 }

 // Turns the paths into daily lines. Chance of $0 by a day = share of paths whose lowest cash so far is $0 or less.
 function summarise(sim,day,payday){
  const {paths:N,horizon:H}=sim,start=dn(day),low=new Float64Array(N).fill(Infinity),rows=[],buffer=new Int32Array(N);let before=null,hit=0,likely=null;
  for(let d=0;d<=H;d++){
   for(let p=0;p<N;p++){const v=sim.cash[d*N+p];buffer[p]=v;if(low[p]>0&&v<=0)hit++;if(v<low[p])low[p]=v;}
   buffer.sort();
   rows.push({date:iso(start+d),p10:quantile(buffer,.1),p50:quantile(buffer,.5),p90:quantile(buffer,.9),chance:hit/N});
   if(likely===null&&hit/N>=.5)likely=rows[d].date;
   if(d===Math.min(H,(payday??14)-1)){const s=Float64Array.from(low).sort();before={p10:quantile(s,.1),p50:quantile(s,.5)};}
  }
  return {rows,likely,before:before||{p10:rows[0].p10,p50:rows[0].p50}};
 }
 const chanceBy=(rows,d)=>rows[Math.min(d,rows.length-1)].chance;

 // What a usual day costs next to what a day can cost: the most everyday spending a day that keeps average cash above
 // the amount kept aside on every one of the next 90 days and leaves enough to cover the card. Bills are already counted.
 function pace(m,low){
  const usual=m.past.weekly/7;if(!(usual>0))return null;
  const run=keep=>{const s=simulate({...m,flat:null,keep},{paths:600,days:HORIZON}),cash=Array.from({length:HORIZON+1},(_,d)=>{let t=0;for(let p=0;p<s.paths;p++)t+=s.cash[d*s.paths+p];return t/s.paths;});return {cash,yours:cash[HORIZON]-s.debt[HORIZON]};};
  // Cash falls in step with spending, so a run without any and a run at the usual pace give every pace in between.
  const none=run(0),full=run(1),room=(left,cost)=>cost>=1?left/cost:left<0?0:Infinity;
  let share=room(none.yours-Math.min(low,m.input.cash-m.input.debt),none.yours-full.yours);
  for(let d=1;d<=HORIZON;d++)share=Math.min(share,room(none.cash[d]-low,none.cash[d]-full.cash[d]));
  return Number.isFinite(share)?{usual:Math.round(usual*m.keep),afford:Math.max(0,Math.floor(usual*share+1e-6))}:null;
 }
 // Average effect on cash over the next 30 days, largest first.
 function movers(m,sim){
  const T=Math.min(30,m.horizon),N=sim.paths,list=new Map(),add=(k,title,cents)=>{const x=list.get(k)||{title,cents:0};x.cents+=cents;list.set(k,x);};
  for(const e of m.events)if(e.d<=T&&e.kind!=='card'&&!e.card){const s=e.source==='detected'&&m.streams.find(s=>'d:'+s.key===e.group);if(!s?.varies)add(e.group,e.title,e.kind==='pay'?e.cents:-e.cents);}
  for(const [k,v] of sim.tally.draws)add('d:'+k,m.streams.find(s=>s.key===k).title,Math.round(v/N));
  add('irregular','Irregular pay',Math.round(sim.tally.irregular/N));
  add('cash','Everyday spending from cash',Math.round(sim.tally.cash/N));add('paid','Mastercard payments',Math.round(sim.tally.paid/N));add('big','Occasional big purchases',Math.round(sim.tally.big/N));
  return [...list.values()].filter(x=>Math.abs(x.cents)>=100).sort((a,b)=>Math.abs(b.cents)-Math.abs(a.cents));
 }
 // Regular money in and out per month, for the rough view past 90 days. Card purchases count when they are made.
 function monthly(m){
  const per={Weekly:52/12,Biweekly:26/12,Semimonthly:2,Monthly:1,Yearly:1/12},seen=new Set();let into=0,out=0;
  for(const s of m.streams){if(s.over||!s.irregular&&!s.dates.length)continue;const v=s.cents*(s.irregular?365.25/12/Math.max(1,s.days):per[s.cadence]);if(s.kind==='pay')into+=v;else out+=v;}
  for(const e of m.input.scheduled){if(e.repeat==='Once'||e.end&&dn(e.end)<m.day+365||seen.has(e.id)||['Card repayment','Account transfer'].includes(e.type))continue;seen.add(e.id);
   const v=e.cents*per[e.repeat];if(e.type==='Income')into+=v;else out+=e.type==='Card refund'?-v:v;}
  const spend=(m.flat?m.flat.perDay*7:m.past.weekly+m.past.bigWeekly)*52/12;
  return {in:Math.round(into),bills:Math.round(out),spending:Math.round(spend),net:Math.round(into-out-spend)};
 }

 // ---- Proof: replay past dates ---------------------------------------------------------------------------------------------
 const HORIZONS=[14,30,60],Q=[.1,.5,.9];
 const pinball=(actual,line,q)=>actual>=line?q*(actual-line):(1-q)*(line-actual);
 // One past date: input holds only what was known then, old is the earlier method's estimate, actual(d) is what happened.
 function replay(input,old,actual,{paths=600}={}){
  const due=HORIZONS.filter(h=>actual(h)!=null);if(!due.length)return [];
  const run=method=>{const s=simulate(model(input,{horizon:Math.max(...due),method,old}),{paths});return h=>{const x=s.cash.slice(h*paths,(h+1)*paths).sort();return Q.map(q=>quantile(x,q));};};
  const lines={new:run('new'),...(old!=null?{old:run('old')}:{}),simple:run('simple')};
  return due.map(h=>({day:input.day,h,real:actual(h),lines:Object.fromEntries(Object.entries(lines).map(([k,f])=>[k,f(h)]))}));
 }
 // Enough proof = at least six replays at 14 days and three at 30. Otherwise the new method stays in charge, unproven.
 function judge(results){
  const methods=['new','old','simple'],table=[],losses={new:[],old:[],simple:[]},count=h=>results.filter(r=>r.h===h).length,enough=count(14)>=6&&count(30)>=3;
  for(const h of HORIZONS){
   const rows=results.filter(r=>r.h===h&&methods.every(m=>r.lines[m]));if(!rows.length)continue;
   const row={h,count:rows.length};
   for(const m of methods)row[m]={error:Math.round(sum(rows.map(r=>Math.abs(r.real-r.lines[m][1])))/rows.length),inside:rows.filter(r=>r.real>=r.lines[m][0]&&r.real<=r.lines[m][2]).length/rows.length,
    loss:sum(rows.map(r=>sum(Q.map((q,i)=>pinball(r.real,r.lines[m][i],q)))/Q.length))/rows.length};
   table.push(row);
   if(rows.length>=3){const base=Math.max(1,row.simple.loss);for(const m of methods)losses[m].push(row[m].loss/base);}
  }
  const score=Object.fromEntries(methods.map(m=>[m,losses[m].length?sum(losses[m])/losses[m].length:Infinity]));
  const best=enough?methods.reduce((a,b)=>score[b]<score[a]-1e-9?b:a):'new';
  return {table,score,enough,best};
 }

 // ---- Everything the page needs ----------------------------------------------------------------------------------------------
 function forecast(input,{method='new',old=null,whatIf=null,paths=PATHS,seed=SEED}={}){
  const used=method==='old'&&old==null?'new':method,m=model(input,{horizon:YEAR,whatIf,method:used,old}),sim=simulate(m,{paths,seed,days:HORIZON});
  const s=summarise(sim,input.day,m.payday),low=input.plan?.low??10000,month=monthly(m),h=m.past;
  const notes=[];
  if(!h.weeks.length)notes.push('No everyday spending recorded yet, so the forecast can’t include any.');
  else if(h.partial)notes.push('Less than a week of records, so spending is a rough average.');
  if(h.olderWeeks>0)notes.push('Only '+h.trackedWeeks+' full '+(h.trackedWeeks===1?'week':'weeks')+' since your starting balances, so older entries help estimate how much you spend.');
  const unknown=input.entries.filter(e=>input.cutoff&&e.date>input.cutoff&&!known(e)).length;
  if(unknown)notes.push(unknown+(unknown===1?' entry has':' entries have')+' no account, so '+(unknown===1?'it isn’t':'they aren’t')+' in your balances or spending pattern. Choose an account in history to fix that.');
  if(m.card.source==='assumed')notes.push('Too few Mastercard payments to learn from, so this assumes you pay the full balance every 30 days. You can change that below.');
  if(!m.streams.some(x=>x.kind==='pay')&&!m.events.some(e=>e.kind==='pay'&&e.d<=HORIZON))notes.push('No upcoming pay found, so no future income is counted.');
  if(m.found.otherIncome.count)notes.push(m.found.otherIncome.count+' recent '+(m.found.otherIncome.count===1?'deposit doesn’t':'deposits don’t')+' follow a pattern, so nothing like '+(m.found.otherIncome.count===1?'it':'them')+' is expected again.');
  for(const [a,b] of m.found.unsure.slice(0,3))notes.push('“'+a+'” and “'+b+'” look alike but are both counted. If they’re the same payment, remove one under Pay, bills and plans.');
  // Past 90 days: the same simulation carried on with fewer paths, lined up with the full one on day 90.
  const long=simulate(m,{paths:Math.min(paths,FAR_PATHS),seed}),later=summarise(long,input.day,m.payday).rows,shift=s.rows[HORIZON].p50-later[HORIZON].p50,owed=sim.debt[HORIZON]-long.debt[HORIZON];
  // The small difference in card debt goes with the payments: only paying the card moves it into cash.
  const far=[],farDebt=[],farRows=[];let left=owed;
  for(let d=HORIZON;d<=YEAR;d++){
   const paid=long.cardPaid[d],due=long.debt[d]+paid;if(d>HORIZON&&paid>0&&due>0)left*=1-Math.min(1,paid/due);
   const move=shift-owed+left,p50=Math.round(later[d].p50+move),p10=Math.min(p50,Math.round(later[d].p10+move));
   far.push(p50);farDebt.push(Math.round(long.debt[d]+left));
   farRows.push({date:later[d].date,p10,p50,chance:Math.max(d>HORIZON?farRows.at(-1).chance:0,s.rows[HORIZON].chance,later[d].chance,p50<=0?.5:0)});
  }
  const lowDay=s.rows.find(r=>r.p50<=low);
  return {day:input.day,cash:input.cash,debt:input.debt,yours:input.cash-input.debt,rows:s.rows,likely:s.likely,chance30:chanceBy(s.rows,30),chance90:chanceBy(s.rows,90),
   payday:m.payday==null?null:iso(m.day+m.payday),paydayTypical:m.guess,before:s.before,pace:pace(m,low),low,lowDate:lowDay?.date||null,
   movers:movers(m,sim),events:m.events.filter(e=>e.d<=HORIZON).map(e=>({...e,date:iso(m.day+e.d)})),streams:m.found.streams.map(x=>({...x,next:x.dates.length?iso(x.dates[0]):null})),plans:planItems(input).map(p=>p.id),
   card:{...m.card,last:m.card.last==null?null:iso(m.card.last)},big:h.big,history:{days:h.trackedDays,weeks:h.trackedWeeks,older:h.olderWeeks,weekly:h.weekly},rough:h.trackedDays<90,
   monthly:month,far,farDebt,farRows,later:[180,365].map(d=>({date:iso(m.day+d),cents:far[d-HORIZON]})),notes,method:used,debtLine:Array.from(sim.debt,Math.round)};
 }
 return {forecast,model,simulate,summarise,detect,history,cardHabit,planItems,replay,judge,pinball,effect,pace,HORIZON,PATHS,HORIZONS};
})();
if(typeof module!=='undefined')module.exports=ForecastEngine;
