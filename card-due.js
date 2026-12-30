/* The Mastercard, split the way a bank splits it: the statement balance is what the due date is for, and the total also
   has purchases since the statement closed, which go on the next one. When the payment is due. The date repeats every month. MyLife shows a reminder from a week before, and can
   keep one private monthly event in Google Calendar, whose own alert reaches the phone. No server of ours is involved. */
const CardDue=(()=>{
 const EARLY=7,TITLE='Mastercard payment due',ALERT=EARLY*1440-540; // 9 AM, a week before an all-day event.
 const gone=e=>/\((404|410)\)/.test(e.message),taken=e=>/\(409\)/.test(e.message);
 const valid=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&financeDateValid(v.date)&&(v.event===undefined||!!v.event&&typeof v.event==='object'&&typeof v.event.calendarId==='string'&&typeof v.event.id==='string');
 const saved=()=>valid(state.cardDue)?state.cardDue:null;
 const inMonth=(month,n)=>{const last=Number(monthEnd(month).slice(8));return month+'-'+String(Math.min(n,last)).padStart(2,'0');};
 const step=(month,n)=>addMonths(month+'-01',n).slice(0,7);
 const daysTo=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
 // The next due date on or after a day. A 31st falls on the last day of shorter months.
 function next(day=today(),due=saved()){
  if(!due)return '';
  if(due.date>=day)return due.date;
  const n=Number(due.date.slice(8)),month=day.slice(0,7),here=inMonth(month,n);
  return here>=day?here:inMonth(step(month,1),n);
 }
 function info(day=today()){
  const due=saved();if(!due)return null;
  const date=next(day),before=inMonth(step(date.slice(0,7),-1),Number(due.date.slice(8)));
  const paid=registerOccurrences(day).filter(t=>t.type==='Card repayment'&&t.date>before&&t.date<=day).reduce((c,t)=>c+Math.round(t.amount*100),0);
  return {date,days:daysTo(day,date),before,paid};
 }
 const when=d=>d===0?'today':d===1?'tomorrow':d<0?(d===-1?'yesterday':-d+' days ago'):'in '+d+' days';
 const long=d=>dateObj(d).toLocaleDateString('en-CA',{weekday:'short',month:'short',day:'numeric'});

 // ---- Statement -----------------------------------------------------------------------------------------------------
 const cents=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e10;
 const validStatement=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&financeDateValid(v.date)&&cents(v.cents)&&(v.min===undefined||cents(v.min)&&v.min<=v.cents);
 const entered=()=>validStatement(state.cardStatement)?state.cardStatement:null;
 const total=()=>displayBalances(today())?.balances.Mastercard??0;
 // A statement is due at least two weeks after it closes: the first due day from then on.
 function dueAfter(closed){
  const due=saved();if(!due)return '';
  const from=shiftDay(closed,14),n=Number(due.date.slice(8)),here=inMonth(from.slice(0,7),n);
  return here>=from?here:inMonth(step(from.slice(0,7),1),n);
 }
 // The latest statement closed by a day. Until the real figure is typed in, later months are worked out from the entries.
 function statement(day=today()){
  const base=entered();if(!base||base.date>day)return null;
  let closed=base.date;
  for(let k=1;;k++){const d=inMonth(step(base.date.slice(0,7),k),Number(base.date.slice(8)));if(d>day)break;closed=d;}
  const guess=closed!==base.date,was=guess?displayBalances(closed)?.balances.Mastercard:base.cents;
  if(was===undefined)return null;
  const amount=Math.max(0,was),paid=registerOccurrences(day).filter(t=>t.type==='Card repayment'&&t.date>closed&&t.date<=day).reduce((c,t)=>c+Math.round(t.amount*100),0);
  const owed=total(),left=owed<=0?0:Math.max(0,amount-paid),due=dueAfter(closed);
  return {closed,guess,amount,paid,left,due,days:due?daysTo(day,due):null,min:guess?undefined:base.min,total:owed,fresh:owed-left,next:!due||due<day?next(day):inMonth(step(due.slice(0,7),1),Number(saved().date.slice(8)))};
 }
 function line(){
  const i=info(),s=statement();
  const button=(text)=>`<button type="button" class="bank-due" data-card-open>${text}</button>`;
  if(!s)return button(i?'Due '+long(i.date)+' · '+when(i.days):'Statement and due date');
  if(!s.left)return button(s.amount?'Statement paid'+(i?' · next due '+bankDate(s.next):''):'Nothing due on your statement');
  return button((s.guess?'About ':'')+money(s.left/100)+' due'+(s.due?' '+long(s.due)+' · '+when(s.days):' on your statement'));
 }
 // Shown on Tracking for the last week, and after it, while the statement isn't paid.
 function notice(){
  const s=statement(),i=info(),owed=total();
  if(owed<=0||!i)return '';
  if(s&&s.due){
   if(!s.left||s.days>EARLY)return '';
   const amount=(s.guess?'about ':'')+money(s.left/100);
   return `<p class="notice card-due-notice" role="status"><strong>${s.days<0?'Your Mastercard statement was due '+when(s.days):'Your Mastercard statement is due '+when(s.days)}</strong>${s.days>1||s.days<-1?' ('+long(s.due)+')':''}. ${s.days<0?'MyLife still shows '+amount+' unpaid.':'Pay '+amount+'.'}${s.paid?' You’ve paid '+money(s.paid/100)+' since it closed.':''}</p>`;
  }
  if(i.days>EARLY)return '';
  return `<p class="notice card-due-notice" role="status"><strong>Your Mastercard payment is due ${when(i.days)}</strong>${i.days>1?' ('+long(i.date)+')':''}. Your total balance is ${money(owed/100)}. Add your statement balance to see how much of it is due.</p>`;
 }

 // The same reminder as one short line, for the list on Home.
 function need(){
  const s=statement(),i=info(),owed=total();if(owed<=0||!i)return null;
  if(s&&s.due)return !s.left||s.days>EARLY?null:{late:s.days<=1,title:s.days<0?'Your Mastercard statement was due '+when(s.days):'Pay your Mastercard statement',text:(s.guess?'About ':'')+money(s.left/100)+' · '+(s.days<0?'was due '+long(s.due):'due '+when(s.days)+', '+long(s.due))};
  return i.days>EARLY?null:{late:i.days<=1,title:'Your Mastercard payment is due '+when(i.days),text:'Add your statement balance to see how much'};
 }

 // ---- Card details --------------------------------------------------------------------------------------------------
 const row=(name,value,small='',cls='')=>`<div class="card-row${cls}"><span>${name}${small?'<small>'+small+'</small>':''}</span><strong>${value}</strong></div>`;
 function details(){
  const s=statement(),i=info(),owed=total(),old=entered(),about=s?.guess?'About ':'';
  const top=s?`<div class="card-pay"><span>${s.left?'Left to pay on your statement':s.amount?'Statement paid':'Nothing due on your statement'}</span><strong class="metric">${about}${money(s.left/100)}</strong>
    <p>${!s.left?(i?'Your next statement is due '+long(s.next)+'.':'You’re all caught up.'):s.due?(s.days<0?'This was due '+long(s.due)+'. If you’ve paid it, record the payment.':'Pay this by <b>'+long(s.due)+'</b> ('+when(s.days)+') to avoid interest.'):'Add a due date to get a reminder.'}</p></div>`
   :`<p class="card-due-hint">Your due date is for your <b>statement balance</b>, not your total. Add it from your bank app or latest statement to see how much is due.</p>`;
  const rows=s?row('Statement balance',about+money(s.amount/100),'Closed '+bankDate(s.closed,true))+(s.paid?row('Paid since then','−'+money(s.paid/100)):'')+(s.min!==undefined?row('Minimum payment',money(s.min/100),s.paid>=s.min?'Covered':'Avoids a late fee, but interest still applies'):'')+
    (s.fresh>=0?row('New since your statement',money(s.fresh/100),'Goes on your next statement'):''):'';
  const check=s&&s.fresh<0?`<p class="card-due-hint">Your total is lower than what’s left on this statement. A refund can cause that, or a missing purchase. Check your bank app.</p>`:'';
  const guess=s?.guess?`<p class="card-due-hint">MyLife worked out this statement from your entries. Add the real balance when your bank posts it.</p>`:'';
  return `<dialog id="cardDialog" class="card-due-dialog card-skin" aria-labelledby="cardTitle"><div class="bank-row"><h2 id="cardTitle">Mastercard<span class="bank-mark" aria-hidden="true"></span></h2><button type="button" aria-label="Close" class="secondary" data-card-close>${bankIcon('close')}</button></div>
   <div data-card-view>${top}<div class="card-rows">${rows}${row(owed<0?'Total credit':'Total balance',money(Math.abs(owed)/100),'Everything on the card today',' card-total')}</div>${check}${guess}
   <div class="card-actions"><button type="button" data-card-edit>${old?'Update statement':'Add statement balance'}</button><button type="button" class="secondary" data-add-tx="Card repayment">Record payment</button><button type="button" class="secondary" data-card-due>${i?'Due date':'Add due date'}</button></div></div>
   <form id="cardStatementForm" novalidate hidden><label>Statement balance (CAD)<input name="amount" inputmode="decimal" autocomplete="off" placeholder="0.00"></label><p class="card-due-hint">Your bank may call it “New balance”. Don’t use your current or total balance.</p>
   <label>Statement closing date<input name="date" type="date" required></label><p class="card-due-hint">The last day the statement covers. It’s not the due date.</p>
   <label>Minimum payment (optional)<input name="min" inputmode="decimal" autocomplete="off" placeholder="0.00"></label><p class="red" role="alert" hidden></p>
   <div class="bank-row"><button type="button" class="bank-link" data-card-back>Back</button><button type="submit">Save statement</button></div>${old?'<button type="button" class="bank-link" data-card-clear>Remove statement</button>':''}</form></dialog>`;
 }
 function openCard(){
  const d=$('cardDialog'),q=s=>d.querySelector(s),f=$('cardStatementForm'),view=q('[data-card-view]'),error=f.querySelector('[role=alert]'),{amount,date,min}=f.elements,owner=googleOwner,old=entered(),s=statement();
  let pending=false;
  const edit=on=>{view.hidden=on;f.hidden=!on;error.hidden=true;if(!on)return;const same=old&&!s?.guess;f.reset();amount.value=same?(old.cents/100).toFixed(2):'';min.value=same&&old.min!==undefined?(old.min/100).toFixed(2):'';date.value=s?.closed||old?.date||'';date.max=today();amount.focus();};
  const shut=()=>{if(!pending)d.close();};
  async function save(value,said){
   if(pending||!cloudReady||owner!==googleOwner||!d.isConnected)return;
   error.hidden=true;pending=f.inert=true;
   try{
    if(JSON.stringify(entered())!==JSON.stringify(old))throw Error('The statement changed on another device. Close this and open it again.');
    await commitFinance(()=>{if(value)state.cardStatement=value;else delete state.cardStatement;}).catch(()=>{throw Error('Not saved: the cloud didn’t confirm it. Try again.');});
    if(owner!==googleOwner||!cloudReady)return;
    d.close();render();notify(said);if(page==='Finances'&&$('cardDialog'))openCard();
   }catch(e){if(owner===googleOwner&&d.isConnected){error.textContent=e.message;error.hidden=false;}}
   finally{pending=f.inert=false;}
  }
  edit(false);
  q('[data-card-close]').onclick=shut;d.oncancel=e=>{if(pending)e.preventDefault();};
  q('[data-card-edit]').onclick=()=>edit(true);q('[data-card-back]').onclick=()=>edit(false);
  for(const b of view.querySelectorAll('[data-add-tx],[data-card-due]'))b.addEventListener('click',shut,{once:true,capture:true});
  if(old)q('[data-card-clear]').onclick=()=>void save(null,'Statement removed.');
  f.onsubmit=e=>{
   e.preventDefault();
   const fail=m=>{error.textContent=m;error.hidden=false;},read=(el,what)=>{const n=Math.round(parseAmount(el.value.replace(/[$\s]|,(?=\d{3})/g,''))*100);if(!cents(n))throw Error('Enter '+what+' as 0 or more.');return n;};
   try{
    if(!amount.value.trim())throw Error('Enter your statement balance.');
    const value={cents:read(amount,'your statement balance'),date:date.value};
    if(!financeDateValid(value.date)||value.date>today())throw Error('Choose the day your latest statement closed. It can’t be in the future.');
    if(daysTo(value.date,today())>45)throw Error('Use your latest statement. It should have closed in the last month or so.');
    if(min.value.trim()){value.min=read(min,'the minimum payment');if(value.min>value.cents)throw Error('The minimum payment can’t be more than the statement balance.');}
    void save(value,'Statement saved.');
   }catch(err){fail(err.message);}
  };
  if(!d.open)d.showModal();
 }

 // ---- Google Calendar -----------------------------------------------------------------------------------------------
 const calendar=()=>{const mine=googleToken?googleCalendars.filter(c=>['owner','writer'].includes(c.accessRole)):[];return mine.find(c=>c.primary)||mine.find(c=>c.accessRole==='owner')||mine[0]||null;};
 function event(date){
  const n=Number(date.slice(8)),days=n>28?Array.from({length:n-27},(_,i)=>28+i).join(',')+';BYSETPOS=-1':n;
  return {summary:TITLE,description:'Added by MyLife. Change or remove it from the Mastercard card in Finances.',start:{date},end:{date:shiftDay(date,1)},
   recurrence:['RRULE:FREQ=MONTHLY;BYMONTHDAY='+days],reminders:{useDefault:false,overrides:[{method:'popup',minutes:ALERT}]},visibility:'private',transparency:'transparent',status:'confirmed'};
 }
 const at=(ref,id=true)=>'calendars/'+encodeURIComponent(ref.calendarId)+'/events'+(id?'/'+encodeURIComponent(ref.id):'');
 const send=(ref,date,method)=>googleRequest(at(ref,method==='PATCH'),{method,body:JSON.stringify(method==='POST'?{...event(date),id:ref.id}:event(date))});
 const remove=async ref=>{try{await googleRequest(at(ref),{method:'DELETE'});}catch(e){if(!gone(e))throw e;}};
 // Google accepts an id we choose, so trying again after a lost reply can never add a second event.
 async function add(ref,date){try{await send(ref,date,'POST');}catch(e){if(!taken(e))throw e;await send(ref,date,'PATCH');}}

 // ---- The form ------------------------------------------------------------------------------------------------------
 function dialog(){
  return `<dialog id="cardDueDialog" class="card-due-dialog card-skin" aria-labelledby="cardDueTitle"><div class="bank-row"><h2 id="cardDueTitle">Due date<span class="bank-mark" aria-hidden="true"></span></h2><button type="button" aria-label="Close" class="secondary" data-due-close>${bankIcon('close')}</button></div>
   <form id="cardDueForm" novalidate><label>Next due date<input name="date" type="date" required></label><p class="card-due-hint">It repeats on this day every month. If a statement shows a different date, change it here.</p>
   <label class="card-due-check"><input name="phone" type="checkbox"><span>Phone alert 1 week before<small data-due-phone></small></span></label>
   <p class="card-due-hint" data-due-when></p><p class="red" role="alert" hidden></p>
   <div class="bank-row"><button type="button" class="bank-link" data-due-remove>Remove due date</button><button type="submit">Save due date</button></div></form></dialog>`;
 }
 function open(){
  const d=$('cardDueDialog'),f=$('cardDueForm'),q=s=>d.querySelector(s),{date,phone}=f.elements,error=q('[role=alert]'),submit=q('[type=submit]'),close=q('[data-due-close]'),drop=q('[data-due-remove]');
  const owner=googleOwner,old=saved(),cal=calendar(),freshId='carddue'+Date.now().toString(32)+Math.floor(Math.random()*2**40).toString(32);
  let pending=false;
  f.reset();error.hidden=true;drop.hidden=!old;
  date.value=next();date.min=today();
  phone.disabled=!cal;phone.checked=old?!!old.event:!!cal;
  q('[data-due-phone]').textContent=cal?'Adds a private monthly event to Google Calendar ('+cal.summary+'). Its alert comes at 9 AM.':'Connect Google Calendar on the Calendar page to use this.';
  const update=()=>{
   error.hidden=true;const v=date.value,first=financeDateValid(v)?shiftDay(v,-EARLY):'';
   q('[data-due-when]').textContent=!first?'':first>=today()?'MyLife reminds you on Home and here from '+long(first)+'.':'It’s less than a week away, so MyLife reminds you on Home and here now.'+(phone.checked?' The phone alert starts next month.':'');
  };
  update();f.oninput=f.onchange=update;close.onclick=()=>d.close();d.oncancel=e=>{if(pending)e.preventDefault();};
  const busy=on=>{pending=on;f.inert=submit.disabled=close.disabled=on;};
  const same=()=>owner===googleOwner&&cloudReady;
  async function run(job){
   if(pending||!same()||!d.isConnected)return;
   error.hidden=true;busy(true);
   try{const said=await job();if(!same())return;d.close();render();notify(said);}
   catch(e){if(same()){error.textContent=e.message;error.hidden=false;}}
   finally{busy(false);}
  }
  const store=value=>commitFinance(()=>{if(value)state.cardDue=value;else delete state.cardDue;}).catch(()=>{throw Error('Not saved: the cloud didn’t confirm it. Try again.');});
  const reconnect='Reconnect Google Calendar on the Calendar page first, so your phone alert changes too.';
  const google=run=>run().catch(()=>{throw Error('Google Calendar didn’t confirm the phone alert, so nothing was saved. Try again, or untick the phone alert.');});
  f.onsubmit=e=>{e.preventDefault();void run(async()=>{
   const v=date.value,ref=old?.event;
   if(!financeDateValid(v)||v<today())throw Error('Choose today or a later date.');
   if(daysTo(today(),v)>62)throw Error('Choose your next due date, within the next 2 months.');
   if(JSON.stringify(saved())!==JSON.stringify(old))throw Error('The due date changed on another device. Close this and open it again.');
   if(ref&&!cal&&v!==next())throw Error(reconnect);
   if(!phone.checked||phone.disabled&&!ref){
    await store({date:v});
    if(ref)try{await remove(ref);}catch{return 'Due date saved. Delete “'+TITLE+'” in Google Calendar yourself; it couldn’t be removed.';}
    return 'Due date saved.';
   }
   if(ref&&!cal){await store({date:v,event:ref});return 'Due date saved.';}
   let used=ref,made=false;
   await google(async()=>{
    if(ref)try{await send(ref,v,'PATCH');return;}catch(e){if(!gone(e))throw e;}
    used={calendarId:cal.id,id:freshId};await add(used,v);made=true;
   });
   if(!same())return '';
   try{await store({date:v,event:used});}
   catch(e){try{if(made)await remove(used);else await send(ref,old.date,'PATCH');}catch{}throw e;}
   return 'Due date saved, with a phone alert 1 week before.';
  });};
  drop.onclick=()=>void run(async()=>{
   await store(null);
   if(old.event)try{if(!cal)throw Error();await remove(old.event);}catch{return 'Due date removed. Delete “'+TITLE+'” in Google Calendar yourself; it couldn’t be removed.';}
   return 'Due date removed.';
  });
  d.showModal();
 }
 return {need,next,info,line,notice,dialog:()=>dialog()+details(),open,openCard,statement,valid,validStatement,event};
})();
