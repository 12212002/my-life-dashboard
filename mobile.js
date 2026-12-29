/* Phones: the More tab in the bottom menu, and when the saved-to-cloud line can stay out of the way. */
const MyLifeMobile=(()=>{
 'use strict';
 const phone=matchMedia('(max-width:760px)'),main=['Home','To Do','Finances'];
 const calm=/^(Connecting…|Cloud connected|Synced from cloud|Saving to cloud…|Saved to cloud)$/;
 const menu=document.createElement('dialog');menu.id='moreMenu';menu.setAttribute('aria-labelledby','moreMenuTitle');document.body.append(menu);
 function open(){
  menu.innerHTML='<header><h2 id="moreMenuTitle">More</h2><button type="button" class="secondary" aria-label="Close">×</button></header><nav aria-label="More pages">'+shownSections().map(([n])=>n).filter(n=>!main.includes(n)).map(n=>'<button type="button" data-more="'+esc(n)+'"'+(n===page?' aria-current="page"':'')+'>'+navMonoIcons[n]+'<span>'+esc(n)+'</span></button>').join('')+'</nav>';
  menu.showModal();
 }
 menu.addEventListener('click',e=>{
  const b=e.target.closest('[data-more]');
  if(b||e.target===menu||e.target.closest('header button'))menu.close();
  if(b)go(b.dataset.more);
 });
 // Called whenever the menu is drawn.
 function update(){
  document.body.dataset.page=page;
  const nav=$('nav');if(!nav.children.length)return;
  if(!$('moreTab')){
   const b=document.createElement('button');b.type='button';b.id='moreTab';b.setAttribute('aria-haspopup','dialog');
   b.innerHTML='<svg class="nav-mono-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg><span class="nav-label">More</span>';
   b.onclick=open;nav.append(b);
  }
  // Pages under More light up the More tab.
  if(phone.matches&&!main.includes(page)){nav.querySelector('.active')?.classList.remove('active');$('moreTab').classList.add('active');}
  if(phone.matches)$('today').textContent=new Date().toLocaleDateString('en-CA',{weekday:'short',month:'short',day:'numeric'});
 }
 const status=()=>document.body.classList.toggle('cloud-ok',calm.test($('cloudStatus').textContent.trim())&&$('oldBackup').hidden);
 new MutationObserver(status).observe($('cloudBar'),{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});
 status();
 phone.addEventListener('change',()=>{menu.close();if(cloudReady)render()});
 return {update,open};
})();
