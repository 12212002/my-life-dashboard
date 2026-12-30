/* One add button for spending, tasks, events and grades.
   Uses the dashboard's own validation and save paths. */
const QuickAdd=(()=>{
 'use strict';
 const kinds=['Spending','Task','Event','Grade'];
 const startOn={'To Do':'Task',Calendar:'Event',University:'Grade'};
 let kind='Spending',money_='Expense',busy=false,openedBy='';
 const moneyKinds=[['Expense','Purchase'],['Card repayment','Card payment'],['Account transfer','Transfer']],saveLabel={'Card repayment':'payment','Account transfer':'transfer'};
 const box=()=>$('quickAddDialog'),form=()=>box().querySelector('form');
 const accountKey=()=>'mylife.quickadd.account.'+googleOwner;
 const lastAccount=()=>{try{return localStorage.getItem(accountKey())||''}catch{return ''}};
 const writable=()=>googleToken?googleCalendars.filter(c=>['owner','writer'].includes(c.accessRole)):[];
 const option=(value,label,on)=>'<option value="'+esc(value)+'"'+(on?' selected':'')+'>'+esc(label)+'</option>';
 const chips=(attr,items,on)=>'<div class="qa-chips">'+items.map(([v,label])=>'<button type="button" '+attr+'="'+esc(v)+'" aria-pressed="'+(v===on)+'">'+esc(label)+'</button>').join('')+'</div>';
 const input=(label,name,extra='')=>'<label>'+label+'<input name="'+name+'" autocomplete="off" '+extra+'></label>';
 const show=(...pages)=>{if(pages.includes(page))render()};

 function openGrades(){
  const courses=state.courses.filter(c=>c.semesterId===semesterId);
  return {courses,
   items:state.university.filter(a=>a.grade==null&&courses.some(c=>c.id===a.courseId)).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')),
   finals:courses.filter(c=>Number(c.finalWeight)>0&&c.finalGrade==null)};
 }
 const fields={
  Spending(){
   const last=accountOptions('Expense').includes(lastAccount())?lastAccount():'';
   if(!state.accountOpening)money_='Expense';
   const pick=state.accountOpening?chips('data-qa-money',moneyKinds,money_):'';
   if(money_!=='Expense'){
    const move=money_==='Account transfer';
    return pick+input('How much? (CAD)','amount','class="qa-big" inputmode="decimal" placeholder="0.00"')+
     '<div class="'+(move?'qa-pair':'')+'"><label>'+accountPrompt(money_)+'<select name="account">'+accountChoices(money_,'')+'</select></label>'+
     (move?'<label>Move to<select name="toAccount">'+toAccountChoices('')+'</select></label>':'')+'</div>'+
     input('Date','date','type="date" value="'+today()+'"')+input('Description (optional)','title')+
     '<p>'+(move?'Moves money between your two cash accounts. It isn’t income or spending.':'Lowers your cash and what you owe on Mastercard. No money moves at your bank.')+'</p>';
   }
   return pick+input('How much? (CAD)','amount','class="qa-big" inputmode="decimal" placeholder="0.00"')+
    '<div role="group" aria-labelledby="qaCategory"><span class="qa-label" id="qaCategory">What for?</span>'+chips('data-qa-category',expenseCats.map(c=>[c,c]))+'<input type="hidden" name="category"></div>'+
    '<div class="'+(state.accountOpening?'qa-pair':'')+'">'+(state.accountOpening?'<label>Paid with<select name="account">'+accountChoices('Expense',last)+'</select></label>':'')+
    input('Date','date','type="date" value="'+today()+'"')+'</div>'+
    input('Description (optional)','title');
  },
  Task:()=>input('What needs doing?','title')+
   '<div>'+input('Due (optional)','date','type="date"')+'<div class="qa-chips" style="margin-top:8px"><button type="button" data-qa-day="0">Today</button><button type="button" data-qa-day="1">Tomorrow</button></div></div>'+
   '<label>Category<select name="category">'+['Personal','School','Work','All'].map(c=>option(c,c==='All'?'Work and Personal':c)).join('')+'</select></label>',
  Event(){
   const list=writable();
   return input('What is happening?','title')+input('Date','date','type="date" value="'+(page==='Calendar'&&calAnchor>easternToday()?calAnchor:easternToday())+'"')+
    '<div class="qa-pair">'+input('Starts','time','type="time"')+input('Ends','end','type="time"')+'</div>'+
    '<p data-qa-times></p>'+input('Location (optional)','location')+(typeof favChips==='function'?favChips('location'):'')+
    '<label>Save to<select name="calendar">'+list.map(c=>option(c.id,c.summary,c.primary)).join('')+option('','MyLife only')+'</select></label>'+
    (list.length?'':'<p>Google Calendar isn’t connected, so this will be saved in MyLife only.</p>');
  },
  Grade(){
   const {courses,items,finals}=openGrades();
   if(!courses.length)return '<p>Add a course first, then you can add grades from here.</p><button type="button" class="qa-save" data-qa-go="University">Open University</button>';
   return '<label>Which one?<select name="entry">'+items.map(a=>option('a:'+a.id,a.course+': '+a.title)).join('')+
     finals.map(c=>option('f:'+c.id,c.title+': Final exam')).join('')+option('new','Something not listed')+'</select></label>'+
    '<div data-qa-new style="display:grid;gap:16px"><label>Course<select name="course">'+courses.map(c=>option(c.id,c.title)).join('')+'</select></label>'+
     input('Name','title','placeholder="Midterm"')+'<div class="qa-pair">'+input('Worth (% of the class)','weight','inputmode="decimal"')+input('Due (optional)','date','type="date"')+'</div></div>'+
    input('Your grade (%)','grade','class="qa-big" inputmode="decimal" placeholder="75"')+'<p data-qa-ungraded>Leave the grade blank if you don’t have it yet.</p>';
  }
 };
 function sync(){
  const f=form(),el=f.elements;
  if(kind==='Grade'&&el.entry)f.querySelector('[data-qa-new]').hidden=f.querySelector('[data-qa-ungraded]').hidden=el.entry.value!=='new';
  if(kind==='Event'){
   const google=!!el.calendar.value,timed=!!el.time.value;
   el.end.closest('label').hidden=!google;
   el.end.disabled=!timed;
   f.querySelector('[data-qa-times]').textContent=!timed?'Leave the start time blank for an all-day event.':google&&!el.end.value?'Ends one hour later unless you set a time.':'';
  }
 }
 function draw(title=''){
  const noForm=kind==='Grade'&&!openGrades().courses.length;
  box().innerHTML='<header><h2 id="quickAddTitle">Add</h2><button type="button" class="secondary" data-qa-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></header>'+
   chips('data-qa-kind',kinds.map(k=>[k,k]),kind)+
   '<form novalidate>'+fields[kind]()+'<p class="qa-error" role="alert" hidden></p>'+(noForm?'':'<button type="submit" class="qa-save">Save '+(kind==='Spending'&&saveLabel[money_]||kind.toLowerCase())+'</button>')+
   (kind==='Spending'?'<button type="button" class="qa-more" data-qa-full>Income, refund or repeating? Use the full form</button>':kind==='Event'?'<button type="button" class="qa-more" data-qa-event>Repeats or lasts several days? Use the full form</button>':'')+'</form>';
  if(title&&form().elements.title)form().elements.title.value=title;
  sync();
  (form().querySelector('input:not([type=hidden])')||box().querySelector('[data-qa-close]')).focus();
 }
 function open(){
  if(!cloudReady||busy||box().open)return;
  openedBy=googleOwner;kind=startOn[page]||'Spending';money_='Expense';
  box().showModal();draw();
 }
 function close(){busy=false;if(box().open)box().close();box().replaceChildren();}

 const save_={
  // Checks the entry first, so a likely duplicate can be shown before anything is saved.
  draft(v){
   if(!v.amount.trim())throw Error('Enter an amount.');
   if(!(parseAmount(v.amount)>0))throw Error('Enter an amount above zero.');
   if(!financeDateValid(v.date))throw Error('Choose a date.');
   if(money_==='Expense'&&!v.category)throw Error('Choose what it was for.');
   if(state.accountOpening&&!v.account)throw Error(money_==='Expense'?'Choose how you paid.':'Choose an account.');
   return transactionRecord({type:money_,title:v.title,amount:v.amount,category:v.category,date:v.date,repeat:'Once',end:'',...(state.accountOpening?{account:v.account}:{}),...(money_==='Account transfer'?{toAccount:v.toAccount}:{})});
  },
  async Spending(v,draft){
   const a=await saveTransaction(draft);
   if(v.account&&a.type==='Expense')try{localStorage.setItem(accountKey(),v.account)}catch{}
   if(page==='Finances'){month=a.date.slice(0,7);breakdownMonth=null;breakdownDay=null;}
   show('Home','Finances');
   const message=transactionSavedMessage(a);
   return message!=='Transaction saved.'?message:a.type==='Expense'?money(a.amount)+' saved to '+a.category+'.':a.type==='Account transfer'?money(a.amount)+' transfer saved.':money(a.amount)+' card payment saved.';
  },
  async Task(v){
   if(!v.title.trim())throw Error('Enter what needs doing.');
   await Todo.quickSave({title:v.title.trim(),date:v.date||'',category:v.category,priority:'Normal',notes:'',status:'To do'});
   return 'Task added.';
  },
  async Event(v){
   const title=v.title.trim();
   if(!title)throw Error('Enter what is happening.');
   if(!financeDateValid(v.date))throw Error('Choose a date.');
   if(!v.calendar){
    state.calendar.push({title,date:v.date,time:v.time||'',notes:v.location.trim(),description:'',id:uid()});
    save();show('Home','Calendar');return 'Event added to MyLife.';
   }
   if(googleBusy)throw Error('Google Calendar is busy. Try again in a moment.');
   if(!writable().some(c=>c.id===v.calendar))throw Error('Google Calendar was disconnected. Choose MyLife only, or reconnect it in Calendar.');
   const body={summary:title,location:v.location.trim()};
   if(!v.time){body.start={date:v.date};body.end={date:shiftDay(v.date,1)};}
   else{
    const start=easternInstant(v.date+'T'+v.time),end=v.end?easternInstant(v.date+'T'+v.end):new Date(Date.parse(start)+3600000).toISOString();
    if(Date.parse(end)<=Date.parse(start))throw Error('The end time must be after the start time.');
    body.start={dateTime:start,timeZone:calendarZone};body.end={dateTime:end,timeZone:calendarZone};
   }
   googleBusy=true;
   try{await googleSeriesWrite(v.calendar,undefined,'this',undefined,body);}finally{googleBusy=false;}
   // The event exists now, so a refresh problem must not invite a second save.
   Promise.resolve(googleRefresh()).then(()=>{refreshActiveEventSearch();show('Home');}).catch(()=>notify('Event added. Refresh Calendar to see it.'));
   return 'Event added to Google Calendar.';
  },
  Grade(v){
   const later=v.entry==='new'&&!v.grade.trim();
   if(!later&&!v.grade.trim())throw Error('Enter your grade.');
   let grade=null;if(!later)try{grade=parseAssessmentWeight(v.grade);}catch{throw Error('Enter a grade from 0 to 100.');}
   if(v.entry==='new'){
    const c=state.courses.find(c=>c.id===v.course&&c.semesterId===semesterId);
    if(!c)throw Error('Choose a course.');
    if(!v.title.trim())throw Error('Enter a name, such as Midterm.');
    if(!v.weight.trim())throw Error('Enter how much it is worth.');
    if(v.date&&!financeDateValid(v.date))throw Error('Choose a valid due date.');
    const weight=parseAssessmentWeight(v.weight);
    if(sum(state.university.filter(a=>a.courseId===c.id).map(a=>a.weight))+weight+Number(c.finalWeight??0)>100.00001)throw Error('That would take '+c.title+' over 100%. Check how much it is worth.');
    state.university.push({courseId:c.id,title:v.title.trim(),weight,date:v.date||'',grade,course:c.title,semesterId,id:uid()});
   }else{
    const id=v.entry.slice(2),final=v.entry[0]==='f',row=(final?state.courses:state.university).find(a=>String(a.id)===id);
    if(!row||(final?row.finalGrade:row.grade)!=null)throw Error('This grade changed on another device. Close this and check University.');
    row[final?'finalGrade':'grade']=grade;
   }
   save();show('Home','University','Calendar');return later?'Added. You can enter the grade later.':'Grade saved.';
  }
 };
 async function submit(e){
  e.preventDefault();
  if(busy)return;
  const f=form(),error=f.querySelector('.qa-error'),button=f.querySelector('.qa-save');
  error.hidden=true;
  if(!cloudReady||openedBy!==googleOwner){close();return;}
  const values=Object.fromEntries(['amount','category','account','toAccount','title','date','time','end','location','calendar','entry','course','weight','grade'].map(k=>[k,f.elements[k]?.value||'']));
  let draft;const label=()=>f.dataset.duplicateOk&&f.querySelector('.tx-duplicate')?'Save anyway':'Save '+(kind==='Spending'&&saveLabel[money_]||kind.toLowerCase());
  if(kind==='Spending'){
   try{draft=save_.draft(values);}catch(err){error.textContent=err.message;error.hidden=false;error.scrollIntoView({block:'nearest'});return;}
   if(!duplicateCleared(f,draft,null,button))return;
  }
  busy=true;button.disabled=true;button.textContent='Saving…';f.inert=true;
  const slow=setTimeout(()=>{button.textContent='Still saving… keep this open';},10000);
  let message='',failure='';
  try{message=await save_[kind](values,draft);}catch(err){failure=err.message;}
  clearTimeout(slow);f.inert=false;
  busy=false;
  if(!cloudReady||openedBy!==googleOwner)return;
  // The dialog may have been closed or reopened while saving.
  if(!f.isConnected||!box().open){close();notify(failure||message);return;}
  if(failure){button.disabled=false;button.textContent=label();error.textContent=failure;error.hidden=false;error.scrollIntoView({block:'nearest'});return;}
  close();notify(message);
 }
 function click(e){
  if(e.target===box()&&!busy){
   const r=box().getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
   return;
  }
  const b=e.target.closest('button');
  if(!b)return;
  // Spending stays open until the cloud answers, so a failed save can be tried again.
  if(busy&&kind==='Spending')return;
  if(b.hasAttribute('data-qa-close')){box().close();return;}
  if(busy)return;
  const d=b.dataset,f=form();
  if(d.qaKind){if(d.qaKind!==kind){const title=f.elements.title?.value||'';kind=d.qaKind;draw(title);box().querySelector('[data-qa-kind="'+kind+'"]').focus();}}
  if(d.qaMoney&&d.qaMoney!==money_){const amount=f.elements.amount.value;money_=d.qaMoney;draw();form().elements.amount.value=amount;box().querySelector('[data-qa-money="'+money_+'"]').focus();return;}
  if(d.qaCategory){
   f.elements.category.value=d.qaCategory;
   for(const x of f.querySelectorAll('[data-qa-category]'))x.setAttribute('aria-pressed',String(x===b));
   updateFinanceDescription(f);
  }
  if(d.qaDay)f.elements.date.value=shiftDay(easternToday(),Number(d.qaDay));
  if(d.qaGo){close();go(d.qaGo);}
  if(b.hasAttribute('data-qa-event')){
   const from=f.elements;close();if(page!=='Calendar')go('Calendar');calPanelOpen('form');
   const to=$('googleEventForm')?.elements;if(!to)return;
   to.summary.value=from.title.value;to.location.value=from.location.value;to.calendarId.value=from.calendar.value;to.calendarId.dispatchEvent(new Event('change',{bubbles:true}));
   for(const [name,value] of [['date',from.date.value],['time',from.time.value],['endTime',from.end.value]])if(value){to[name].value=value;to[name].dispatchEvent(new Event('change',{bubbles:true}));}
   return;
  }
  if(b.hasAttribute('data-qa-full')){close();go('Finances');document.querySelector('#content [data-add-tx="Expense"]')?.click();}
 }
 $('quickAdd').onclick=open;
 box().addEventListener('click',click);
 box().addEventListener('submit',submit);
 box().addEventListener('input',()=>{form().querySelector('.qa-error').hidden=true;duplicateReset(form());sync();});
 box().addEventListener('cancel',e=>{if(busy&&kind==='Spending')e.preventDefault();});
 box().addEventListener('change',e=>{
  const el=form().elements,to=el.toAccount,other=k=>cashAccounts.find(x=>x!==k)||'';
  if(to&&e.target===to&&to.value)el.account.value=other(to.value);else if(to&&e.target===el.account)to.value=other(el.account.value);
  sync();
 });
 return {open,close};
})();
