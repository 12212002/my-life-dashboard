// Run in the offline GTK WebKit harness with --motion. Synthetic fixtures only.
(async()=>{
 const wait=(ms=35)=>new Promise(r=>setTimeout(r,ms));
 const ok=(value,msg)=>{if(!value)throw Error(msg)};
 const get=(q,node=document)=>{const el=node.querySelector(q);ok(el,'Missing '+q);return el};
 const until=async(fn,label)=>{for(let i=0;i<90;i++){if(fn())return;await wait()}throw Error(label)};
 const step=label=>document.title='Checking '+label;
 const shot=name=>new Promise(resolve=>{window.advance=resolve;document.title='shot '+name});
 const key=(el,type,k=' ')=>el.dispatchEvent(new KeyboardEvent(type,{key:k,bubbles:true,cancelable:true}));
 const check=(n,label)=>ok(!net&&!errors.length&&saves===n,label+' expected '+n+' saves, saw '+saves+' / '+net+' network '+errors.join('|'));
 const mobile=innerWidth<=760;
 googleOwner='fixture';cloudReady=true;accessOwner=true;cloudSave=async data=>{saves++;window.saved=data};
 Object.assign(state,{theme:mode,aiConsent:true,forecastExpenseMode:'scheduled',
  semesters:[{id:'sem',title:'Fall 2026'}],courses:[
   {id:'acct',title:'Managerial Accounting',semesterId:'sem',finalWeight:25},
   {id:'ops',title:'Business Operations',semesterId:'sem',finalWeight:0},
   {id:'lab',title:'Business Strategy',semesterId:'sem',finalWeight:0}],
  university:[['acct',75,86],['ops',100,83],['lab',100,43]].map(([courseId,weight,grade],i)=>({
    id:'a'+i,courseId,semesterId:'sem',weight,grade,title:'Coursework',course:'Sample'})),
  accountOpening:{cutoff:'2026-12-01',balances:{Chequing:155035,'Budget account':22000,Mastercard:13000}},
  transactions:[['Library supplies',24.75],['Music plan',12.35],['Groceries',51.24]].map(([title,amount],i)=>({
    title,id:'t'+i,type:'Expense',category:'Other',amount,date:'2026-12-14',account:'Mastercard',repeat:i===1?'Monthly':'Once',end:''})),
  work:['Review the final project','Print course notes','Return library books','Check next week’s schedule','Book a study room','Submit the report'].map((title,i)=>({
    title,id:'w'+i,date:i?'':'2026-12-18',category:'Personal',status:i<3?'To do':i<5?'In progress':'Done',notes:'',priority:'Normal'}))
 });
 semesterId='sem';
 document.body.classList.add('authenticated');$('authGate').hidden=true;$('authGate').classList.remove('restoring-session');$('cloudStatus').textContent='Offline preview';
 step('Theme and toggle');await wait(240);
 go('Finances');await wait(150);check(0,'navigation');
 const dark=mode!=='dark';
 $('theme').click();
 await until(()=>document.body.classList.contains('dark')===dark,'Theme did not change');
 ok($('theme').classList.contains('eclipse-moving')||$('theme').classList.contains(dark?'ml-on':'ml-off'),'Switch moves');
 await wait(520);check(1,'theme');
 step('Transaction digits');
 const before=trackedBalances(today()).balances.Mastercard;
 state.transactions.push({id:'new',date:today(),type:'Expense',amount:24.99,account:'Mastercard',repeat:'Once',end:'',title:'Dinner',category:'Food'});
 save();render();
 ok(trackedBalances(today()).balances.Mastercard===before+2499,'balance in cents');
 ok(get('#financeSummary .ml-wheel').textContent.includes('$'),'roll');
 await wait(680);ok(!document.querySelector('.ml-wheel'),'digits settled');
 render();ok(!document.querySelector('.ml-wheel'),'no replay after unchanged render');
 check(2,'transaction');await shot('finance');
 const series='[data-delete="transactions:t1"]',once='[data-delete="transactions:t0"]';
 step('Transaction history safeguards');
 openTransactionHistory('all');
 const history=$('transactionHistoryDialog');
 get(series,history).click();get('[data-history-confirm-delete]',history).click();
 get('.ml-confirm .secondary').click();await wait();
 ok(history.open&&state.transactions.some(t=>t.id==='t1'),'history cancellation');
 get('[data-history-cancel]',history).click();get(once,history).click();
 ok(!document.querySelector('.ml-confirm'),'one-off history confirmation');
 closeTransactionHistory();await wait();check(2,'history cancel');
 step('Short press, blur, cancel and release');
 get(series).scrollIntoView({block:'center'});get(series).click();
 const hold=get('.ml-hold');hold.focus();
 key(hold,'keydown');await wait(90);key(hold,'keyup');
 check(2,'short hold');ok(hold.isConnected&&!hold.classList.contains('holding'),'hold cancelled early');
 key(hold,'keydown');window.dispatchEvent(new Event('blur'));key(hold,'keyup');
 ok(!hold.classList.contains('holding'),'interrupted hold');check(2,'blur');
 key(hold,'keydown');await shot('hold');
 await wait(1050);check(2,'not committed until release');key(hold,'keyup');await wait(340);
 ok(!state.transactions.some(t=>t.id==='t1'),'series removed');check(3,'series');
 get(once).scrollIntoView({block:'center'});get(once).click();
 ok(!document.querySelector('.ml-hold'),'one-time deletion stays ordinary');
 get('[data-yes]').click();
 ok(document.querySelector('tr[inert]'),'collapse starts');
 await wait(410);ok(!document.querySelector('tr[inert]'),'exit removed');check(4,'one-time deletion');
 step('Confirm reset only on deliberate activation');
 go('Settings');$('reset').click();get('.ml-confirm summary').click();
 const field=get('.ml-confirm input');field.value='DELET';field.dispatchEvent(new Event('input'));
 ok(get('.ml-confirm details button').disabled,'reject partial typing');
 get('.ml-confirm .secondary').click();check(4,'cancelled reset');
 ok(state.courses.length===3,'reset cancelled');
 step('Course checks and true final completion');
 go('University');ok(!document.querySelector('.ml-done[data-course=acct]'),'missing final withheld');
 get('.ml-done[data-course=ops]');get('.ml-done.below[data-course=lab]');
 const field=get('[data-uni-grade="f:acct"]');field.value='78';
 field.scrollIntoView({block:'center'});field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}));await wait();
 const mark=get('.ml-done[data-course=acct].ml-draw');
 ok(mark.closest('section').textContent.includes('84.00%'),'final grade');
 ok(!document.querySelector('.ml-draw[data-course=ops]'),'completed course did not replay');
 mark.scrollIntoView({block:'center'});await wait(490);check(5,'course');await shot('course');
 step('Menu origin, search and drag');
 localStorage.setItem('mylife.todo.1.fixture',JSON.stringify({view:'Board',simple:1}));go('To Do');window.scrollTo(0,0);await wait(120);
 get('button[title="Board menu"]').click();
 ok(get('.td.modal[open]').getAnimations().length,'menu animation');
 get('.td.modal [title=Close]').click();
 get(mobile?'button[title="Search"]':'.toolbar button[title*="Search"].desktop').click();
 const q=get('dialog[open] input[type=search]');ok(q===document.activeElement,'Search focus');
 q.value='library';q.dispatchEvent(new Event('input',{bubbles:true}));
 ok(get('dialog[open] .results').textContent.includes('Return library books'),'search results');
 get('dialog[open] button[title=Close]').click();
 if(!mobile){
   const src=get('.face[data-card=w0]'),to=get('.face[data-card=w3]'),dataTransfer=new DataTransfer();
   const drag=(n,t)=>n.dispatchEvent(new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer}));
   drag(src,'dragstart');drag(to,'dragover');ok(src.classList.contains('ml-lift'),'lift');await shot('drag');
   drag(src,'dragend');ok(!document.querySelector('.ml-lift,.insert'),'drag cleanup');
 }
 check(5,'menus, search, drag cancel');
 step('Loading states');
 homeAgendaLoading=true;go('Home');ok(document.querySelectorAll('.home-agenda .ml-bone').length>0,'agenda placeholder');
 homeAgendaLoading=false;render();get('.home-agenda.ml-arrive');ok(!document.querySelector('.ml-bone'),'agenda loaded');
 step('Linked Values isolation, masking and copying');
 state.workspace={'workspaceFinalTest.pages':JSON.stringify([{id:'desk',name:'Study desk',heading:'Study desk',elements:[
  {id:'linked',type:'linked',label:'Linked Values',pos:{x:0,y:0,w:mobile?12:6,h:26},
   linked:{dropdownLabel:'Project',items:['Coursework','Winter schedule'].map((name,i)=>({id:'option'+i,name,fields:[
    {id:'ref',name:'Reference',value:i?'WINTER-2027':'FALL-2026',mask:false},
    {id:'code',name:'Private code',value:'example-private',mask:true}]}))}},
  {id:'links',type:'links',label:'Quick links',links:[],pos:{x:mobile?0:6,y:mobile?26:0,w:mobile?12:6,h:12}}
 ]}])};
 go('Workspace');get('.ml-wait');window.scrollTo(0,0);
 const iframe=$('workspaceFrame');
 await until(()=>iframe.contentDocument?.querySelector('[data-linked-select]')&&!document.querySelector('.ml-wait'),'Workspace load');
 const doc=iframe.contentDocument,win=iframe.contentWindow;
 let copied='';Object.defineProperty(win.navigator,'clipboard',{configurable:true,value:{writeText:async v=>{copied=v}}});
 const select=get('[data-linked-select]',doc),preview=get('[data-linked-preview=ref]',doc),change=()=>{
   select.value='option1';select.dispatchEvent(new win.Event('change',{bubbles:true}));
 };
 change();
 const decoded=get('[data-linked-preview=ref]',doc),masked=get('[data-linked-preview=code]',doc);
 ok(!preview.isConnected&&decoded.classList.contains('decoding')&&decoded.textContent==='WINTER-2027','real value throughout decode');
 ok(!masked.classList.contains('decoding')&&!masked.outerHTML.includes('example-private'),'no hidden text');
 get('[data-linked-copy=ref]',doc).click();await wait();ok(copied==='WINTER-2027','clipboard');
 const show=get('[data-linked-reveal]',doc);show.click();ok(masked.classList.contains('decoding'),'reveal');
 show.click();ok(!masked.outerHTML.includes('example-private')&&!masked.hasAttribute('data-glyphs'),'immediate re-mask');
 await wait(490);ok(!doc.querySelector('.decoding,[data-glyphs]'),'decode settled');
 get('[data-search]',doc).focus();ok(!doc.querySelector('.decoding'),'ordinary search unaffected');
 check(6,'Workspace one saved selection');
 await until(()=>$('toast').style.display==='none','grade notification cleared');
 await shot('workspace');
 const oldDark=doc.body.classList.contains('dark');
 $('theme').click();await until(()=>doc.body.classList.contains('dark')!==oldDark&&!document.querySelector('.eclipse-shade'),'Workspace theme changed');
 ok(iframe.contentDocument===doc&&select.value==='option1'&&doc.body.classList.contains('dark')!==oldDark,'Workspace preserved across theme change');
 check(7,'theme without iframe reload');
 get('#editMode',doc).click();get('[data-action=all]',doc).click();get('[data-action=deleteSelected]',doc).click();
 get('.ml-confirm .secondary').click();await wait();ok(doc.querySelectorAll('.widget').length===2,'bulk cancel');
 get('[data-action=builder]',doc).click();get('button[onclick*="deleteCurrentPage"]',doc).click();
 get('.ml-confirm .secondary').click();await wait();
 ok(doc.querySelectorAll('.widget').length===2,'page delete cancellation');
 step('Reduced motion and stale confirmation');
 const original=window.matchMedia;
 window.matchMedia=s=>s.includes('prefers-reduced-motion')?{matches:true}:original(s);
 go('Finances');state.transactions[0].amount+=10;render();ok(!document.querySelector('.ml-wheel'),'reduced motion');
 go('Settings');$('reset').click();render();await wait();
 ok(!document.querySelector('.ml-confirm'),'stale reset closed');
 check(7,'stale reset');window.matchMedia=original;
 ok(document.documentElement.scrollWidth<=innerWidth,'horizontal overflow');
 step('Confirmed full reset of isolated fixture');
 $('reset').click();get('.ml-confirm summary').click();
 const typed=get('.ml-confirm input');typed.value='DELETE';typed.dispatchEvent(new Event('input'));
 get('.ml-confirm details button').click();await wait(100);
 ok(!state.courses.length&&!state.work.length&&!state.transactions.length,'typed fixture reset');
 check(8,'confirmed reset');
 document.title='PASS theme · totals · hold · ordinary deletion · reset · course · menu · search · '+(mobile?'':'drag · ')+'skeleton · workspace · decode · reduced motion · 8 mock saves · 0 external calls';
})().catch(e=>{document.title='FAIL '+document.title+' / '+e.message+' '+e.stack});
