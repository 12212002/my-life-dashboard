// Every theme: nothing turns another theme's colour under the mouse. In Eclipse nothing turns blue or bright orange under the mouse, and the loading logo matches the chosen colours.
// Offline, made-up data. Run: node tests/hover-flow.cjs
const {chromium}=require('playwright'),assert=require('assert/strict'),fs=require('fs'),path=require('path');
const hues={forest:[110,170],ocean:[180,225],graphite:[190,240]},side={eclipse:'rgb(42, 35, 33)',original:'rgb(44, 65, 100)'};
const hsl=(r,g,b)=>{const M=Math.max(r,g,b),d=M-Math.min(r,g,b);return {chroma:d,hue:d?((M===r?(g-b)/d:M===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360:0};};
const root=path.join(__dirname,'..'),types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'},OUT=process.env.OUT;
async function run(b,colours,theme){
 const c=await b.newContext({viewport:{width:1280,height:900},reducedMotion:'reduce'}),p=await c.newPage(),errors=[],found=[];
 p.setDefaultTimeout(5000);p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);return u.host==='dashboard.test'&&fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:types[f.split('.').pop()]}):r.abort();});
 await p.addInitScript(x=>localStorage.setItem('mylife.colours',x),colours);
 await p.goto('https://dashboard.test/');
 // The loading and sign-in screens, before anything is known about the account.
 const logos=await p.evaluate(()=>[...document.querySelectorAll('.session-loader img,.login-brand img,.login-logo,.sidebar-brand img')].map(e=>(getComputedStyle(e).content.match(/mylife-sidebar-(\w+)/)||[])[1]||'original'));
 assert.deepEqual(logos,Array(4).fill(colours),'logos '+colours);
 if(OUT)await p.screenshot({path:path.join(OUT,'load-'+colours+'.png')});
 await p.evaluate(([colours,theme])=>{
  googleOwner='fixture';cloudReady=true;accessOwner=true;cloudSave=async()=>{};calendarBackend=async()=>({state:'off',trips:[]});
  const d=easternToday();
  Object.assign(state,{colours,theme,aiConsent:true,departHidden:false,
   work:[{id:'w',title:'Task',date:d,category:'School',status:'To do',notes:'',priority:'Normal'}],
   transactions:[{id:'t',title:'Lunch',type:'Expense',category:'Food',amount:5,date:d,repeat:'Once',end:''}],
   calendar:[{id:'c',title:'Dentist',date:d,time:'10:00',notes:''}],
   semesters:[{id:'s',title:'Winter'}],
   courses:[{id:'k',semesterId:'s',title:'Finance',finalWeight:40,finalGrade:null,link:'https://school.test'}],
   university:[{id:'a',courseId:'k',semesterId:'s',course:'Finance',title:'Quiz',weight:10,grade:null,date:d}]});
  document.body.classList.add('authenticated');$('authGate').hidden=true;render();
 },[colours,theme]);
 const parts=e=>Object.fromEntries(['backgroundColor','borderTopColor','color','boxShadow'].map(k=>[k,getComputedStyle(e)[k]]));
 for(const n of ['Home','University','To Do','Calendar','Finances','Vehicle','Smart Depart','Settings']){
  await p.evaluate(n=>go(n),n);await p.waitForTimeout(60);
  const seen=new Set();
  for(const e of await p.$$('button:visible,a:visible,select:visible,input:visible,summary:visible')){
   const kind=await e.evaluate(e=>e.tagName+'.'+e.className+'#'+(e.closest('nav')?'nav':e.id)+(e.type||''));
   if(seen.has(kind))continue;seen.add(kind);
   const before=await e.evaluate(parts);
   try{await e.hover({force:true,timeout:800});}catch{continue;}
   const after=await e.evaluate(parts);
   for(const k in after){
    if(after[k]===before[k])continue;
    for(const m of after[k].matchAll(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/g)){
     const [r,g,bl]=[+m[1],+m[2],+m[3]],a=m[4]===undefined?1:+m[4];
     const h=hsl(r,g,bl),own=hues[colours];
     // Red and green keep their meaning (delete, done), so they may appear in any theme.
     const meaning=(h.hue<15||h.hue>340)||(h.hue>=140&&h.hue<=165);
     if(a>.05&&(own?h.chroma>24&&!meaning&&(h.hue<own[0]||h.hue>own[1]):(bl>r+18||(r===255&&g===138&&bl===61))))found.push(n+' '+kind.slice(0,70)+' '+k+' '+m[0]);
    }
   }
  }
 }
 await p.evaluate(()=>go('Home'));
 const nav=p.locator('#nav button',{hasText:'Finances'});await nav.hover();
 assert.equal(await nav.evaluate(e=>getComputedStyle(e).backgroundColor),side[colours]||'rgb('+fs.readFileSync(path.join(root,'colour-themes.css'),'utf8').match(new RegExp('theme-'+colours+' nav button:hover\\{background:#(\\w{6})'))[1].match(/../g).map(x=>parseInt(x,16)).join(', ')+')');
 if(OUT)await p.screenshot({path:path.join(OUT,`hover-${colours}-${theme}.png`),clip:{x:0,y:0,width:520,height:560}});
 if(colours!=='original')assert.deepEqual([...new Set(found)],[]);else assert(found.length,'the original colours are kept');
 assert.deepEqual(errors,[]);await c.close();console.log('PASS hover '+colours+' '+theme);
}
(async()=>{
 const b=await chromium.launch(),rs=await Promise.allSettled([run(b,'eclipse','light'),run(b,'eclipse','dark'),run(b,'original','light'),...['forest','ocean','graphite'].flatMap(x=>[run(b,x,'light'),run(b,x,'dark')])]);
 await b.close();const bad=rs.filter(r=>r.status==='rejected');bad.forEach(r=>console.error(String(r.reason.stack).slice(0,2500)));process.exit(bad.length?1:0);
})();
