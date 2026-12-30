/* When the Mastercard payment is due. The date repeats every month. MyLife shows a reminder from a week before, and can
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
 const when=d=>d===0?'today':d===1?'tomorrow':'in '+d+' days';
 const long=d=>dateObj(d).toLocaleDateString('en-CA',{weekday:'short',month:'short',day:'numeric'});
 function line(){
  const i=info();
  return `<button type="button" class="bank-due" data-card-due>${i?'Due '+long(i.date)+' · '+when(i.days):'Add due date'}</button>`;
 }
 // Shown on Home and Tracking for the last week, while something is still owed.
 function notice(home=false){
  const i=info();if(!i||i.days>EARLY)return '';
  const owed=displayBalances(today())?.balances.Mastercard??0;if(owed<=0)return '';
  return `<p class="notice card-due-notice" role="status"><strong>Your Mastercard payment is due ${when(i.days)}</strong>${i.days>1?' ('+long(i.date)+')':''}. You owe ${money(owed/100)}.${i.paid?' You’ve paid '+money(i.paid/100)+' since '+bankDate(i.before)+'.':''}${home?' <button type="button" class="bank-link" data-go="Finances">Open Finances</button>':''}</p>`;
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
  return `<dialog id="cardDueDialog" class="card-due-dialog" aria-labelledby="cardDueTitle"><div class="bank-row"><h2 id="cardDueTitle">Mastercard due date</h2><button type="button" aria-label="Close" class="secondary" data-due-close>${bankIcon('close')}</button></div>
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
 return {next,info,line,notice,dialog,open,valid,event};
})();
