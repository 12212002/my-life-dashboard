/* Movement for tabs, dialogs, dates, task cards and undo. It runs on this device, makes no requests and saves nothing.
   Every movement starts from where things are on screen now, so it can be interrupted at any point. */
const MyLifeMoves=(()=>{
 'use strict';
 const on=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches,ease='cubic-bezier(.22,.72,.2,1)';
 const all=(q,root=document)=>[...root.querySelectorAll(q)],shown=el=>el?.isConnected&&el.getClientRects().length>0;
 // Each tab group, and the content that slides when its choice changes.
 const groups=[
  ['#nav',()=>['To Do','Workspace'].includes(page)?[]:[$('content')]],
  ['.depart-tabs',g=>{const out=[];for(let n=g.closest('.sd28')?.nextElementSibling;n;n=n.nextElementSibling)out.push(n);return out;}],
  ['#transactionHistoryDialog .tx-history-tabs',()=>all('#transactionHistoryDialog .tx-history-scroll>*')],
  ['#content .spending-period',()=>all('#spendingBudgetCard>:not(.spending-budget-head)')],
  ['#content .bank-nav>div',g=>all('#content>*').filter(x=>!x.contains(g))],
  ['#quickAddDialog>.qa-chips',()=>all('#quickAddDialog form')],
  // Filtering moves the cards themselves, so only the highlight slides here.
  ['#td .sb-cats',()=>[]],
  ['#content .uni-chips',()=>[]],
  ['#uniDialog .uni-chips',()=>all('#uniDialog form')],
  ['#content .row:has(>[data-cal-view])',()=>all('#content .cal-scroll>*')],
  ['#td .sb-tabs',()=>all('#td .sb-grid')],
  ['#correctionDialog .correction-modes',g=>all('#correctionForm [data-fields]>*').filter(x=>x!==g)]
 ];
 const chosen=g=>g.querySelector(':scope>.active,:scope>[aria-pressed="true"],:scope>[data-cal-view]:not(.secondary)');
 const place=(el,g)=>{const a=el.getBoundingClientRect(),b=g.getBoundingClientRect();return {x:a.left-b.left+g.scrollLeft,y:a.top-b.top+g.scrollTop,w:a.width,h:a.height};};
 function tabs(){
  return groups.map(([q])=>{
   const g=document.querySelector(q),b=g&&chosen(g);if(!shown(b))return null;
   return {...place(b.querySelector(':scope>.ml-pill')||b,g),i:[...g.children].indexOf(b),label:b.textContent};
  });
 }
 function slide(els,dir){
  for(const el of els.filter(shown)){
   el.getAnimations().filter(a=>a.id==='ml-slide').forEach(a=>a.cancel());
   const parent=el.parentElement,a=el.animate([{transform:'translateX('+dir*36+'px)',opacity:.25},{transform:'none',opacity:1}],{duration:240,easing:ease,id:'ml-slide'});
   parent.style.overflowX='clip';
   const done=()=>{if(![...parent.children].some(x=>x.getAnimations().some(a=>a.id==='ml-slide'&&a.playState==='running')))parent.style.overflowX='';};
   a.onfinish=a.oncancel=done;
  }
 }
 function moveTabs(old){
  groups.forEach(([q,content],n)=>{
   const g=document.querySelector(q),b=g&&chosen(g),from=old[n];if(!from||!shown(b)||b.textContent===from.label||g.matches('.sb-tabs')&&[...g.children].indexOf(b)===from.i)return;
   movePill(b,from,place(b,g));
   slide(content(g),[...g.children].indexOf(b)>from.i?1:-1);
  });
 }
 function movePill(b,from,to){
   const style=getComputedStyle(b),pill=document.createElement('span');
   b.querySelector(':scope>.ml-pill')?.remove();
   pill.className='ml-pill';pill.setAttribute('aria-hidden','true');
   Object.assign(pill.style,{position:'absolute',inset:'0',zIndex:'-1',background:style.backgroundColor,borderRadius:style.borderRadius,transformOrigin:'0 0',pointerEvents:'none'});
   const keep=[b.style.position,b.style.isolation,b.style.background,b.style.zIndex];
   Object.assign(b.style,{position:'relative',isolation:'isolate',zIndex:'1'});b.style.setProperty('background','transparent','important');
   b.prepend(pill);
   const a=pill.animate([{transform:'translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px) scale('+from.w/to.w+','+from.h/to.h+')'},{transform:'none'}],{duration:260,easing:ease});
   a.onfinish=a.oncancel=()=>{pill.remove();[b.style.position,b.style.isolation,b.style.background,b.style.zIndex]=keep;};
 }
 // Choices in the task form slide the same way.
 const picked=new WeakMap();
 document.addEventListener('change',e=>{
  const g=e.target.closest?.('.sb-pick>div');if(!g)return;
  const inputs=all('input',g),was=picked.get(g)??inputs.findIndex(x=>x.defaultChecked),now=inputs.indexOf(e.target);picked.set(g,now);
  if(!on()||was<0||was===now)return;
  const old=inputs[was].nextElementSibling,b=e.target.nextElementSibling;
  movePill(b,place(old.querySelector(':scope>.ml-pill')||old,g),place(b,g));
 });
 // A dialog grows out of the row or button that opened it.
 function grow(dialog,from){
  if(dialog.id==='mylifeAiDialog'||!shown(dialog)||!from.width||dialog.getAnimations().length)return;
  const to=dialog.getBoundingClientRect();
  dialog.animate([
   {transformOrigin:'0 0',transform:'translate('+(from.left-to.left)+'px,'+(from.top-to.top)+'px) scale('+from.width/to.width+','+from.height/to.height+')',opacity:0},
   {opacity:1,offset:.45},{transformOrigin:'0 0',transform:'none',opacity:1}],{duration:280,easing:ease});
 }
 const stepped={
  cal:()=>all('#content .cal-scroll>*'),
  budgetShift:()=>all('#spendingBudgetCard>:not(.spending-budget-head)'),
  breakdownShift:()=>all('#monthlyBreakdownCard>:not(.breakdown-head)')
 };
 // Entries that stay on screen travel to their new place when a list is filtered, and new ones fade in.
 const rowKey=x=>x.querySelector('[data-delete]').dataset.delete;
 const entries=()=>all('#content :is(tr,.task-card):has([data-delete])').filter(shown);
 function filtering(){
  const was=new Map(entries().map(x=>[rowKey(x),x.getBoundingClientRect()])),where=page;
  return ()=>{
   if(page!==where)return;
   for(const x of entries()){
    const a=was.get(rowKey(x)),b=x.getBoundingClientRect();if(b.top>innerHeight)continue;
    if(!a)x.animate([{opacity:0},{opacity:1}],{duration:240,easing:ease,id:'ml-row'});
    else if(Math.abs(a.top-b.top)>1)x.animate([{translate:'0 '+(a.top-b.top)+'px'},{translate:'0 0'}],{duration:280,easing:ease,id:'ml-row'});
   }
  };
 }
 document.addEventListener('change',e=>{
  if(!cloudReady||!on()||!e.target.matches?.('#content select,#content input[type=date]')||e.target.closest('form[data-form],#td'))return;
  const settle=filtering();requestAnimationFrame(()=>cloudReady&&settle());
 },true);
 document.addEventListener('click',e=>{
  const b=e.target.closest?.('button,a,[data-go]');if(!b||!cloudReady||!on())return;
  const old=tabs(),open=new Set(all('dialog[open]')),from=(b.closest('tr')||b).getBoundingClientRect();
  const step=Object.keys(stepped).find(k=>['1','-1'].includes(b.dataset[k])),dir=Number(b.dataset[step]);
  // The task calendar, timeline and planner have their own arrows, and Today can go either way.
  const plan=b.closest('#td')&&['Previous','Next'].includes(b.title)?b.title==='Next'?1:-1:0,day=b.dataset.cal==='today'?calAnchor:'';
  const settle=b.matches('[data-tx-filter],[data-clear-tx],[data-clear-work],[data-clear-links]')?filtering():null;
  requestAnimationFrame(()=>{
   if(!cloudReady)return;
   moveTabs(old);
   if(step)slide(stepped[step](),dir);
   if(plan)slide(all('#td :is(.days,.timeline,.plan)'),plan);
   if(day&&calAnchor!==day)slide(stepped.cal(),calAnchor>day?1:-1);
   settle?.();
   for(const d of all('dialog[open]'))if(!open.has(d))grow(d,from);
  });
 },true);
 // Task cards travel to their new place after sorting, filtering or dropping.
 function cards(root){
  if(!root||!on())return ()=>{};
  const was=new Map(all('.pile>.face[data-card],.sb-lane>.sb-card[data-card]',root).filter(shown).map(x=>[x.dataset.card,x.getBoundingClientRect()]));
  return ()=>{
   for(const x of was.size?all('.pile>.face[data-card],.sb-lane>.sb-card[data-card]',root):[]){
    const a=was.get(x.dataset.card),b=x.getBoundingClientRect();
    if(!a&&shown(x)&&x.matches('.sb-card'))x.animate([{opacity:0,scale:.97},{opacity:1,scale:1}],{duration:220,easing:ease});
    if(!a||!shown(x)||b.top>innerHeight&&a.top>innerHeight)continue;
    const dx=a.left-b.left,dy=a.top-b.top;
    if(Math.abs(dx)+Math.abs(dy)>1)x.animate([{translate:dx+'px '+dy+'px'},{translate:'0 0'}],{duration:280,easing:ease});
   }
  };
 }
 // Bring a restored entry back into the same spot, moving its neighbours down again.
 function arrive(key,id){
  const root=$('transactionHistoryDialog')?.open?$('transactionHistoryDialog'):$('content');
  const row=root.querySelector('[data-delete="'+CSS.escape(key+':'+id)+'"]')?.closest('tr,.task-card')||(key==='work'&&root.querySelector('.face[data-card="'+CSS.escape(id)+'"]'));
  if(!shown(row)||!on())return;
  const h=row.getBoundingClientRect().height;
  row.animate([{opacity:0,transform:'translateX(14px)'},{opacity:1,transform:'none'}],{duration:260,delay:90,fill:'backwards',easing:ease});
  row.animate([{outline:'2px solid #5573ee',outlineOffset:'-2px'},{outline:'2px solid transparent',outlineOffset:'-2px'}],{duration:1500,easing:'ease-in'});
  for(let n=row.nextElementSibling;n&&n.getBoundingClientRect().top<innerHeight;n=n.nextElementSibling)n.animate([{translate:'0 '+-h+'px'},{translate:'0 0'}],{duration:240,easing:ease});
 }
 function offer(message,restore){
  const owner=googleOwner,button=document.createElement('button');button.type='button';button.textContent='Undo';
  notify(message);
  const history=$('transactionHistoryDialog'),strip=document.createElement('div');
  if(history?.open){
   // The page behind an open dialog can't be tapped, so the offer goes inside it.
   strip.className='ml-undo';strip.setAttribute('role','status');strip.append(message,button);history.querySelector('.tx-history-scroll').before(strip);
  }else{$('toast').append(button);clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('toast').style.display='none',8000);}
  button.onclick=async()=>{
   button.disabled=true;strip.remove();
   if(!cloudReady||googleOwner!==owner)return;
   try{await restore();}catch(e){notify(e.message);}
  };
 }
 // Call before the entry leaves the list. The result offers to put it back exactly where it was.
 function removed(key,item){
  const at=state[key].indexOf(item);
  return message=>offer(message,()=>{
   if(state[key].some(a=>a.id===item.id))return;
   if(key==='courses'&&item.semesterId&&!state.semesters.some(s=>s.id===item.semesterId)||key==='university'&&item.courseId&&!state.courses.some(c=>c.id===item.courseId))throw Error('Its course or semester was deleted too, so it can’t be restored.');
   const back=()=>state[key].splice(Math.min(at,state[key].length),0,item);
   if(key==='transactions')replaceEntry(null,item,back);else back();
   save();render();arrive(key,item.id);notify('Restored.');
  });
 }
 return {cards,removed,offer,arrive};
})();
