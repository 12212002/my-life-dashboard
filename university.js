/* University: every class at a glance, then one class at a time.
   The grade formulas (passModel, requiredExam, finalCourseResult) are shared with the assistant and live in index.html. */
const Uni=(()=>{
 'use strict';
 let listing=false,listFilter='',more=false,pretend=null,down=false,day='',form=null;
 let drafts={},problems={};
 const box=()=>$('uniDialog'),pct=n=>Number(n.toFixed(2))+'%',upward=n=>pct(Math.ceil(n*100-1e-8)/100),blank=v=>v===null||v===undefined;
 const courses=()=>examOrderedCourses(state.courses.filter(c=>c.semesterId===semesterId)),items=c=>state.university.filter(a=>a.courseId===c.id);
 const icon=d=>'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
 const dots='<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>';
 const button=(act,label,cls='',extra='')=>'<button type="button" class="'+cls+'" data-uni="'+act+'" '+extra+'>'+label+'</button>';

 function numbers(c,rows=state.university){
  const m=passModel(c,rows),final=finalCourseResult(c,m),exam=m.f>0&&typeof c.finalGrade==='number';
  const weight=m.w+(exam?m.f:0),points=m.p+(exam?m.f*c.finalGrade/100:0);
  return {m,final,exam,weight,points,average:weight>0?points/weight*100:null};
 }
 // Every class counts the same until each one has credits.
 function semesterAverage(list,rows=state.university){
  const found=list.map(c=>({c,average:numbers(c,rows)})).filter(x=>x.average.m.valid&&x.average.average!==null).map(x=>({c:x.c,average:x.average.average}));
  const credits=found.length>0&&found.every(x=>Number(x.c.credits)>0),size=x=>credits?Number(x.c.credits):1;
  return {rows:found,credits,average:found.length?sum(found.map(x=>x.average*size(x)))/sum(found.map(size)):null};
 }
 function need(n){
  const {m,final}=n,t=pct(m.target);
  if(!m.valid)return {tone:'bad',html:'Weights add up to more than 100%'};
  if(final?.complete)return final.points+1e-9>=m.target?{tone:'good',html:'Finished. You reached '+t}:{tone:'bad',html:'Finished, below your '+t+' target'};
  if(final)return {html:final.estimate===null?'Exam graded':'Heading for <strong>'+pct(final.estimate)+'</strong>'};
  if(!m.f)return {html:'No final exam'};
  if(m.average===null&&m.remaining>0.00001)return {html:'Add a grade to see what you need'};
  const x=requiredExam(m);
  if(x>100.0000001)return {tone:'bad',html:t+' is out of reach'};
  if(x<=0)return {tone:'good',html:'Your '+t+' target is already safe'};
  return {html:'<strong>'+upward(x)+'</strong> on the final gets you '+t};
 }
 const gap=d=>Math.round((Date.parse(d+'T00:00:00Z')-Date.parse(easternToday()+'T00:00:00Z'))/86400000);
 function when(d){
  const n=gap(d);
  if(n===0)return 'today';if(n===1)return 'tomorrow';if(n===-1)return 'yesterday';
  return dateObj(d).toLocaleDateString('en-US',n>0&&n<7?{weekday:'long'}:{month:'short',day:'numeric',...(d.slice(0,4)===easternToday().slice(0,4)?{}:{year:'numeric'})});
 }
 const examWhen=v=>when(v.slice(0,10))+', '+timeLabel(v.slice(11,16));
 function countdown(c){
  if(!(Number(c.finalWeight)>0)||!blank(c.finalGrade))return '';
  const s=finalExamCountdownState(c.finalExamDateTime);
  return s.label?'<span data-exam-countdown="'+esc(c.id)+'" data-exam-tone="'+s.tone+'">'+esc(s.label)+'</span>':'';
 }
 function bar(n,legend=false){
  if(!n.m.valid)return '';
  const parts=[['Graded',n.weight,'graded'],['Not graded yet',Math.max(0,n.m.remaining),'open'],['Final exam',n.exam?0:n.m.f,'exam']].filter(p=>p[1]>0.00001);
  return '<span class="uni-bar" role="img" aria-label="'+parts.map(p=>p[0]+' '+pct(p[1])).join(', ')+'">'+parts.map(p=>'<i class="'+p[2]+'" style="width:'+p[1]+'%"></i>').join('')+'</span>'+
   (legend?'<span class="uni-key" aria-hidden="true">'+parts.map(p=>'<span><i class="'+p[2]+'"></i>'+p[0]+' '+pct(p[1])+'</span>').join('')+'</span>':'');
 }
 const key='<div class="uni-key" aria-hidden="true"><span><i class="graded"></i>Graded</span><span><i class="open"></i>Not graded yet</span><span><i class="exam"></i>Final exam</span></div>';
 const average=(c,n,tag='span')=>'<'+tag+' class="uni-average" data-uni-average="'+esc(c.id)+'">'+(n.average===null?'–':pct(n.average))+'</'+tag+'>';
 const done=(c,n)=>n.final?.complete?courseCompleteMark(c.id,n.final.points+1e-9<n.m.target):'';
 function classPage(c,cls=''){
  const url=safeURL(c.link||'');
  return url?'<a class="uni-link '+cls+'" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" aria-label="Open the '+esc(c.title)+' class page in a new tab">Class page '+icon('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>')+'</a>':'';
 }

 // Assignments and finals share one row shape. The id of a final starts with "f:".
 const work=c=>items(c).map(a=>({id:'a:'+a.id,c,title:a.title,date:a.date||'',weight:a.weight,grade:a.grade}));
 const finals=c=>Number(c.finalWeight)>0?[{id:'f:'+c.id,c,final:true,title:'Final exam',date:(c.finalExamDateTime||'').slice(0,10),at:c.finalExamDateTime||'',weight:Number(c.finalWeight),grade:c.finalGrade}]:[];
 const byDate=(a,b)=>(a.date||'9999').localeCompare(b.date||'9999');
 function source(id){
  const final=id[0]==='f',row=(final?state.courses:state.university).find(a=>String(a.id)===id.slice(2));
  return row?{row,field:final?'finalGrade':'grade'}:null;
 }
 function dateText(r){
  if(!r.date)return r.final?'no date yet':'';
  if(r.final)return examWhen(r.at);
  return !blank(r.grade)?when(r.date):(gap(r.date)<0?'was due ':'due ')+when(r.date);
 }
 function gradeInput(r,value,label='Grade for '+r.title+', '+r.c.title){
  return '<span class="uni-grade"><input inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="Grade" aria-label="'+esc(label)+'" data-uni-grade="'+esc(r.id)+'" value="'+esc(value)+'" '+(problems[r.id]?'aria-invalid="true"':'')+'> %</span>';
 }
 function line(r,{course=false,trying=false,table=false}={}){
  const sub=[course?r.c.title:'','worth '+pct(r.weight),dateText(r)].filter(Boolean).join(', '),text=sub[0].toUpperCase()+sub.slice(1);
  const value=trying?gradeInput(r,pretend.raw[r.id]??(blank(r.grade)?'':String(r.grade)),'Pretend grade for '+r.title):blank(r.grade)?gradeInput(r,drafts[r.id]??''):'<strong class="uni-value">'+pct(r.grade)+'</strong>';
  const cells=table?'<span class="uni-cell">'+esc(r.c.title)+'</span><span class="uni-cell">'+esc(r.date?(r.final?examWhen(r.at):when(r.date)).replace(/^./,x=>x.toUpperCase()):'–')+'</span><span class="uni-cell">'+pct(r.weight)+'</span>':'';
  return '<div class="uni-row"><span class="uni-name"><strong>'+esc(r.title)+'</strong><small>'+esc(text)+'</small></span>'+cells+value+
   (trying?'':button('edit',dots,'uni-dots','data-id="'+esc(r.id)+'" aria-label="Edit '+esc(r.title+', '+r.c.title)+'" title="Edit"'))+
   (problems[r.id]&&!trying?'<p class="uni-problem" role="alert">'+esc(problems[r.id])+'</p>':'')+'</div>';
 }
 const list=(rows,options)=>'<div class="uni-card uni-rows '+(options?.table?'uni-table':'')+'">'+rows.map(r=>line(r,options)).join('')+'</div>';

 function top(all){
  const a=semesterAverage(all);
  return '<div class="uni-top"><label class="uni-semester"><span class="uni-hide">Semester</span><select data-uni-semester>'+state.semesters.map(s=>'<option value="'+esc(s.id)+'" '+(s.id===semesterId?'selected':'')+'>'+esc(s.title)+'</option>').join('')+'<option value="+manage">Manage semesters…</option></select></label>'+
   (a.average===null?'':'<p class="uni-overall" title="'+(a.credits?'Weighted by credits':'Every class counts equally')+'">Semester average <strong data-uni-average="semester">'+pct(a.average)+'</strong></p>')+button('add','+ Add','uni-main')+'</div>';
 }
 function tile(c){
  const n=numbers(c),t=need(n),next=work(c).filter(r=>blank(r.grade)&&r.date&&gap(r.date)>=0).sort(byDate)[0];
  return '<div class="uni-tile"><button type="button" data-uni="open" data-id="'+esc(c.id)+'"><span class="uni-title">'+done(c,n)+esc(c.title)+'</span>'+average(c,n)+'<span class="uni-need '+(t.tone||'')+'">'+t.html+'</span>'+bar(n)+
   '<span class="uni-next">'+(next?esc(next.title)+' due '+esc(when(next.date)):countdown(c)||'Nothing due')+'</span></button>'+classPage(c,'uni-quick')+'</div>';
 }
 function overview(all){
  const rows=all.flatMap(c=>[...work(c),...finals(c)]).filter(r=>blank(r.grade)&&r.date).sort(byDate);
  const due=rows.filter(r=>gap(r.date)>=0),back=rows.filter(r=>gap(r.date)<0);
  return '<section aria-label="Classes"><div class="uni-head"><h2>'+all.length+(all.length===1?' class':' classes')+'</h2>'+key+'</div><div class="uni-tiles">'+all.map(tile).join('')+'</div></section>'+
   '<div class="uni-pair"><section><div class="uni-head"><h2>Due next</h2>'+button('list','All grades','uni-text')+'</div>'+(due.length?'<div class="uni-card uni-rows">'+due.slice(0,3).map(r=>'<div class="uni-row"><span class="uni-name"><strong>'+esc(r.title)+'</strong><small>'+esc(r.c.title)+', worth '+pct(r.weight)+'</small></span><strong class="uni-date">'+esc(when(r.date).replace(/^./,x=>x.toUpperCase()))+'</strong>'+button('edit',dots,'uni-dots','data-id="'+esc(r.id)+'" aria-label="Edit '+esc(r.title+', '+r.c.title)+'" title="Edit"')+'</div>').join('')+'</div>':'<p class="uni-card uni-empty">Nothing coming up. Give an assignment a due date to see it here.</p>')+'</section>'+
   (back.length?'<section><div class="uni-head"><h2>Did you get this back?</h2></div>'+list(back.slice(-4).reverse(),{course:true})+'</section>':'')+'</div>';
 }
 function strip(all,c){
  return '<div class="uni-strip" role="group" aria-label="Classes">'+all.map(x=>{const n=numbers(x);return '<button type="button" data-uni="open" data-id="'+esc(x.id)+'" aria-pressed="'+(x===c)+'"><span class="uni-title">'+esc(x.title)+'</span>'+average(x,n)+bar(n)+'</button>';}).join('')+'</div>';
 }
 // The figures with any pretend grades swapped in. The saved grades are never touched.
 function tried(c){
  if(pretend?.course!==c.id)return numbers(c);
  const read=(id,old)=>{if(!(id in pretend.raw))return old;const v=pretend.raw[id].trim();if(!v)return null;try{return parseAssessmentWeight(v)}catch{return old}};
  return numbers({...c,finalGrade:read('f:'+c.id,c.finalGrade)},items(c).map(a=>({...a,grade:read('a:'+a.id,a.grade)})));
 }
 function panel(c){
  const n=tried(c),{m,final}=n,trying=pretend?.course===c.id,guess=m.remaining>0.00001,row=(label,value,cls='')=>'<div class="uni-target '+cls+'"><span>'+label+'</span><strong>'+value+'</strong></div>';
  const mark=x=>x>100.0000001?'Out of reach':x<=0?'0%':upward(x),target=t=>requiredExam({...m,target:t});
  let body='';
  if(!m.valid)body='<p class="uni-note bad">The weights add up to more than 100%. Check the weight of each assignment and the final exam.</p>';
  else if(final){
   body='<div class="uni-sub"><h3>'+(final.complete?'Final grade':'Where you are heading')+'</h3>'+button('target','Edit target','uni-text')+'</div>'+
    row(final.complete?(final.points+1e-9>=m.target?'You reached your '+pct(m.target)+' target':'Below your '+pct(m.target)+' target'):final.estimate===null?'Points earned so far':'Estimated final grade',pct(final.estimate??final.points),'chosen')+
    (final.complete?'':'<p class="uni-note">'+pct(final.remaining)+' of the class is not graded yet.'+(final.estimate===null?'':' This assumes it averages '+pct(m.average)+', like your work so far.')+'</p>');
  }
  else if(!m.f)body='<p class="uni-note">No final exam.'+(guess?' '+pct(m.remaining)+' of the class is not graded yet.':'')+'</p>'+button('target','Edit class','uni-text');
  else if(m.average===null&&guess)body='<p class="uni-note">Add a grade to see what you need on the final.</p>';
  else{
   const x=target(m.target),others=[...new Set([60,80])].filter(t=>t!==m.target);
   body='<div class="uni-sub"><h3>What you need on the final</h3>'+button('target','Edit target','uni-text')+'</div>'+row('To finish with <b>'+pct(m.target)+'</b>, your target',mark(x),'chosen'+(x>100.0000001?' bad':''))+
    (x>100.0000001?'<p class="uni-note bad">You would need '+upward(x)+' on the final. Change your target to see what is possible.</p>':x<=0?'<p class="uni-note">Even 0% on the final gets you to '+pct(m.target)+'.</p>':'')+
    '<details data-uni-more '+(more?'open':'')+'><summary>See more</summary>'+(m.average===null?'':row('To keep your <b>'+pct(m.average)+'</b> average',pct(m.average)))+others.map(t=>row('To finish with <b>'+t+'%</b>',mark(target(t)))).join('')+'</details>'+
    (guess?'<p class="uni-note">Estimate: assumes the rest of your work averages '+pct(m.average)+'.</p>':'');
  }
  return '<section class="uni-card uni-panel" id="uniPanel" aria-label="Your grade"><div class="uni-figure"><div><small>'+(trying?'Average with these grades':n.final?.complete?'Your average':'Your average so far')+'</small>'+average(trying?{id:'try'}:c,n,'strong')+'</div><div class="uni-side">'+(countdown(c)||'')+'<small>'+pct(n.points)+' earned</small></div></div>'+bar(n,true)+body+'</section>';
 }
 function detail(all,c){
  const trying=pretend?.course===c.id,rows=[...work(c).sort(byDate),...finals(c)],n=numbers(c);
  return strip(all,c)+'<div class="uni-course"><h2>'+done(c,n)+esc(c.title)+'</h2>'+classPage(c,'uni-main')+'<div class="uni-actions">'+button('course','Edit class','uni-soft')+button('close','All classes','uni-soft')+'</div></div>'+
   '<div class="uni-pair uni-detail">'+panel(c)+'<section><div class="uni-head"><h2>Grades</h2><div>'+(rows.length?button('try',trying?'Done':'What if?','uni-text','aria-pressed="'+trying+'"'):'')+(trying?'':button('add-grade','+ Add','uni-text'))+'</div></div>'+
   (trying?'<p class="uni-trying" role="status">Try any grades you like. Nothing here is saved.</p>':'')+(rows.length?list(rows,{trying}):'<p class="uni-card uni-empty">No assignments or tests yet.</p>')+'</section></div>';
 }
 function everything(all){
  if(!all.some(c=>c.id===listFilter))listFilter='';
  const rows=all.filter(c=>!listFilter||c.id===listFilter).flatMap(c=>[...work(c),...finals(c)]).sort(byDate);
  return '<div class="uni-course"><h2>All grades</h2><div class="uni-actions">'+button('close','All classes','uni-soft')+'</div></div><div class="uni-chips" role="group" aria-label="Show">'+[{id:'',title:'Every class'},...all].map(c=>'<button type="button" data-uni="filter" data-id="'+esc(c.id)+'" aria-pressed="'+(c.id===listFilter)+'">'+esc(c.title)+'</button>').join('')+'</div>'+
   (rows.length?list(rows,{course:true,table:true}):'<p class="uni-card uni-empty">No assignments or tests yet.</p>');
 }
 function view(){
  const all=courses(),c=all.find(x=>x.id===courseFilter);
  if(pretend&&pretend.course!==c?.id)pretend=null;
  day=easternToday();
  const start=(title,text,act,label)=>'<section class="uni-card uni-start"><h2>'+title+'</h2><p>'+text+'</p>'+button(act,label,'uni-main')+'</section>';
  return '<div class="uni">'+(!state.semesters.length?start('Start with a semester','Then add your classes and grades.','add-semester','Add a semester'):top(all)+(!all.length?start('Add your first class','You will see its average, what is due and what you need on the final.','add-class','Add a class'):c?detail(all,c):listing?everything(all):overview(all)))+'</div>';
 }

 function redraw(focus){
  if(!cloudReady||page!=='University')return;
  const el=document.activeElement,id=el?.dataset?.uniGrade,range=id&&[el.selectionStart,el.selectionEnd],at={top:scrollY,left:scrollX,behavior:'instant'};
  render();window.scrollTo(at);
  const next=id?document.querySelector('.uni [data-uni-grade="'+CSS.escape(id)+'"]'):focus?document.querySelector(focus):null;
  if(next){next.focus({preventScroll:true});if(range&&next.setSelectionRange)next.setSelectionRange(...range);}
 }
 // Leaving a grade box by pressing a button must not remove that button before the press finishes.
 const soon=fn=>{const go=()=>setTimeout(fn,60);if(down)addEventListener('pointerup',go,{once:true});else go();};
 function commit(input){
  const id=input.dataset.uniGrade,text=input.value.trim();
  if(!text){delete drafts[id];if(problems[id]){delete problems[id];soon(redraw);}return;}
  let grade;
  try{grade=parseAssessmentWeight(text);}catch{problems[id]='Enter a grade from 0 to 100.';soon(redraw);return;}
  const found=source(id);
  if(!found||!blank(found.row[found.field])){delete drafts[id];notify('This grade changed on another device.');soon(redraw);return;}
  delete drafts[id];delete problems[id];
  const {row,field}=found;row[field]=grade;save();
  soon(()=>{
   if(!cloudReady)return;
   redraw();
   MyLifeMoves.offer('Grade saved.',()=>{const now=source(id);if(now&&now.row[field]===grade){now.row[field]=null;save();redraw();}notify('Grade removed.');});
  });
 }

 const input=(label,name,value='',extra='')=>'<label>'+label+'<input name="'+name+'" autocomplete="off" value="'+esc(value??'')+'" '+extra+'></label>';
 const decimal='inputmode="decimal"';
 const fields={
  grade(x){
   const all=courses();
   return '<label>Class<select name="courseId">'+all.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===(x.courseId||courseFilter)?'selected':'')+'>'+esc(c.title)+'</option>').join('')+'</select></label>'+
    input('Assignment or test','title',x.title,'placeholder="Midterm"')+input('Due date (optional)','date',x.date,'type="date"')+'<div class="uni-two">'+input('Worth (%)','weight',x.weight,decimal)+input('Your grade (%)','grade',x.grade,decimal+' placeholder="Not graded yet"')+'</div>';
  },
  class:x=>input('Class name or code','title',x.title,'placeholder="FIN 3000 Finance"')+input('Class home page link (optional)','link',x.link,'type="text" inputmode="url" autocapitalize="none" spellcheck="false" placeholder="https://"')+
   '<div class="uni-two">'+input('Final exam weight (%)','finalWeight',x.finalWeight??'',decimal+' placeholder="0 if none"')+input('Your target (%)','passingTarget',x.id?coursePassingTarget(x):'',decimal+' placeholder="50"')+'</div>'+input('Credits (optional)','credits',x.credits,decimal+' aria-describedby="uniCredits"')+'<p id="uniCredits">Credits only change your semester average, once every class has them.</p>',
  semester:x=>input('Semester name','title',x.title,'placeholder="Winter 2027"'),
  exam:x=>'<label>Date and time (Toronto)<input type="datetime-local" name="date" value="'+esc(x.finalExamDateTime||'')+'"></label>'+input('Exam grade (%)','grade',x.finalGrade,decimal+' placeholder="Not graded yet"')+'<p>The exam is worth '+pct(Number(x.finalWeight))+'. Change that in Edit class.</p>',
  semesters:()=>'<div class="uni-rows">'+state.semesters.map(s=>'<div class="uni-row"><span class="uni-name"><strong>'+esc(s.title)+'</strong>'+(s.id===semesterId?'<small>Showing now</small>':'')+'</span>'+button('rename','Edit','uni-text','data-id="'+esc(s.id)+'" aria-label="Edit '+esc(s.title)+'"')+'</div>').join('')+'</div>'
 };
 const names={grade:['Add a grade or assignment','Edit grade'],class:['Add a class','Edit class'],semester:['Add a semester','Edit semester'],exam:['','Final exam'],semesters:['Semesters','']};
 const keys={grade:'university',class:'courses',semester:'semesters',exam:'courses'};
 function show(kind,id='',chips=false){
  if(!cloudReady)return;
  const x=id?state[keys[kind]].find(a=>String(a.id)===String(id)):{};
  if(!x){notify('Entry no longer available.');return;}
  form={kind,id:x.id||'',owner:googleOwner,chips};
  const options=[['grade','Assignment'],['class','Class'],['semester','Semester']].filter(([k])=>k==='semester'||state.semesters.length&&(k!=='grade'||courses().length));
  const remove=id?(kind==='exam'?(blank(x.finalGrade)?'':button('clear','Clear exam grade','uni-delete')):button('delete','Delete','uni-delete')):'';
  box().innerHTML='<header><h2 id="uniDialogTitle">'+(id&&kind==='exam'?esc(x.title)+' final exam':names[kind][id?1:0])+'</h2><button type="button" data-uni="dismiss" class="uni-close" aria-label="Close">'+icon('<path d="M6 6l12 12M18 6 6 18"/>')+'</button></header>'+
   (chips?'<div class="uni-chips" role="group" aria-label="What to add">'+options.map(([k,label])=>'<button type="button" data-uni="kind" data-id="'+k+'" aria-pressed="'+(k===kind)+'">'+label+'</button>').join('')+'</div>':'')+
   '<form novalidate>'+fields[kind](x)+'<p class="uni-problem" role="alert" hidden></p><div class="uni-foot">'+remove+(kind==='semesters'?button('add-semester','+ Add semester','uni-main'):'<button type="submit" class="uni-main">Save</button>')+'</div></form>';
  if(!box().open)box().showModal();
  if(!id||kind==='semesters')(box().querySelector('form input')||box().querySelector('.uni-close')).focus();
 }
 function close(){form=null;if(box().open)box().close();box().replaceChildren();}
 function link(v){
  const text=v.trim();if(!text)return '';
  const url=safeURL(/^[a-z][a-z\d+.-]*:/i.test(text)?text:'https://'+text);
  if(!url||!new URL(url).hostname.includes('.'))throw Error('Enter a web address, such as https://school.ca/class.');
  return url;
 }
 const percent=(v,message)=>{try{return parseAssessmentWeight(v)}catch{throw Error(message)}};
 const savers={
  grade(v,old){
   const c=state.courses.find(c=>c.id===v.courseId&&c.semesterId===semesterId);
   if(!c)throw Error('Choose a class.');
   if(!v.title.trim())throw Error('Enter a name, such as Midterm.');
   if(v.date&&!financeDateValid(v.date))throw Error('Choose a valid due date.');
   if(!v.weight.trim())throw Error('Enter how much it is worth.');
   const weight=percent(v.weight,'Enter how much it is worth, from 0 to 100.'),grade=v.grade.trim()?percent(v.grade,'Enter a grade from 0 to 100, or leave it blank.'):null;
   if(sum(items(c).filter(a=>a.id!==old?.id).map(a=>a.weight))+weight+Number(c.finalWeight??0)>100.00001)throw Error('That would take '+c.title+' over 100%. Check how much it is worth.');
   return {courseId:c.id,course:c.title,semesterId,title:v.title.trim(),date:v.date,weight,grade};
  },
  class(v,old){
   const title=v.title.trim();
   if(!title)throw Error('Enter the class name.');
   if(state.courses.some(c=>c.semesterId===semesterId&&c.id!==old?.id&&c.title.toLowerCase()===title.toLowerCase()))throw Error('This class is already in this semester.');
   const finalWeight=v.finalWeight.trim()?percent(v.finalWeight,'Enter a final exam weight from 0 to 100.'):0;
   if(old&&sum(items(old).map(a=>a.weight))+finalWeight>100.00001)throw Error('That would take the class over 100%. Check the final exam weight.');
   const credits=v.credits.trim()?percent(v.credits,'Enter the credits as a number, or leave it blank.'):null;
   const next={title,semesterId,finalWeight,passingTarget:v.passingTarget.trim()?percent(v.passingTarget,'Enter a target from 0 to 100.'):50,finalGrade:old?.finalGrade??null,link:link(v.link),credits};
   return next;
  },
  semester(v,old){
   const title=v.title.trim();
   if(!title)throw Error('Enter the semester name.');
   if(state.semesters.some(s=>s.id!==old?.id&&s.title.toLowerCase()===title.toLowerCase()))throw Error('This semester already exists.');
   return {title};
  },
  exam:v=>({finalExamDateTime:parseFinalExamDateTime(v.date),finalGrade:v.grade.trim()?percent(v.grade,'Enter a grade from 0 to 100, or leave it blank.'):null})
 };
 function submit(e){
  e.preventDefault();
  if(!form||form.kind==='semesters')return;
  const {kind,id,owner}=form,f=e.target,problem=f.querySelector('.uni-problem');
  if(!cloudReady||owner!==googleOwner){close();return;}
  try{
   const field=keys[kind],old=id?state[field].find(a=>a.id===id):null;
   if(id&&!old)throw Error('This was deleted on another device.');
   const next=savers[kind](Object.fromEntries([...f.elements].filter(x=>x.name).map(x=>[x.name,x.value])),old);
   if(old)Object.assign(old,next);else{next.id=uid();state[field].push(next);}
   if(kind==='class'&&old)items(old).forEach(a=>a.course=old.title);
   if(kind==='semester'&&!old){semesterId=next.id;courseFilter='';listing=false;}
   if(kind==='grade'){const id='a:'+(old||next).id;delete drafts[id];delete problems[id];}
   if(kind==='exam'){delete drafts['f:'+old.id];delete problems['f:'+old.id];}
   save();close();redraw();notify('Saved.');
  }catch(error){problem.textContent=error.message;problem.hidden=false;problem.scrollIntoView({block:'nearest'});}
 }
 function open(id){
  const c=state.courses.find(c=>c.id===id);if(!c)return;
  semesterId=c.semesterId;courseFilter=courseFilter===id&&page==='University'?'':id;listing=false;pretend=null;
  if(page!=='University'){go('University');return;}
  redraw(courseFilter?'.uni-strip [aria-pressed="true"]':'.uni [data-uni="open"]');
  document.querySelector('.uni-strip [aria-pressed="true"]')?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  if(matchMedia('(max-width:760px)').matches)window.scrollTo({top:0,behavior:'instant'});
 }
 function edit(id){if(id[0]==='f')show('exam',id.slice(2));else show('grade',id.slice(2));}
 const actions={
  open,edit,add:()=>show(courses().length?'grade':state.semesters.length?'class':'semester','',true),
  'add-grade':()=>show('grade'),'add-class':()=>show('class'),'add-semester':()=>show('semester'),course:()=>show('class',courseFilter),
  target:()=>{show('class',courseFilter);box().querySelector('[name=passingTarget]')?.select();},
  rename:id=>show('semester',id),kind:id=>show(id,'',true),
  close:()=>{courseFilter='';listing=false;pretend=null;redraw('.uni [data-uni="open"]');},
  list:()=>{courseFilter='';listing=true;listFilter='';redraw('.uni-chips button');window.scrollTo({top:0,behavior:'instant'});},
  filter:id=>{listFilter=id;redraw('.uni-chips [aria-pressed="true"]');},
  try:()=>{pretend=pretend?null:{course:courseFilter,raw:{}};redraw('.uni [data-uni="try"]');},
  dismiss:close,
  clear:()=>{const c=state.courses.find(c=>c.id===form.id);if(!c)return close();const old=c.finalGrade;c.finalGrade=null;save();close();redraw();MyLifeMoves.offer('Exam grade cleared.',()=>{const now=state.courses.find(x=>x.id===c.id);if(now&&blank(now.finalGrade)){now.finalGrade=old;save();redraw();}notify('Restored.');});},
  // The page's own confirmation asks first, and offers Undo afterwards.
  delete:()=>{const {kind,id}=form;close();showDelete(keys[kind],String(id));}
 };
 function click(e){
  const b=e.target.closest('[data-uni]');
  if(e.target===box()){const r=box().getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();return;}
  if(!b||!cloudReady)return;
  if(!b.closest('#uniDialog,.uni'))return;
  actions[b.dataset.uni]?.(b.dataset.id);
 }
 document.addEventListener('click',click);
 document.addEventListener('pointerdown',()=>down=true,true);
 for(const type of ['pointerup','pointercancel'])document.addEventListener(type,()=>down=false,true);
 // Remembered straight away, because the toggle event can arrive after the page redraws.
 document.addEventListener('click',e=>{const d=e.target.closest?.('[data-uni-more] summary')?.parentElement;if(d)more=!d.open;},true);
 document.addEventListener('toggle',e=>{if(e.target.isConnected&&e.target.matches?.('[data-uni-more]'))more=e.target.open;},true);
 document.addEventListener('input',e=>{
  const id=e.target.dataset?.uniGrade;if(!id)return;
  if(!pretend){drafts[id]=e.target.value;return;}
  pretend.raw[id]=e.target.value;
  let ok=true;try{if(e.target.value.trim())parseAssessmentWeight(e.target.value);}catch{ok=false}
  if(ok)e.target.removeAttribute('aria-invalid');else e.target.setAttribute('aria-invalid','true');
  const c=state.courses.find(c=>c.id===pretend.course);if(c)$('uniPanel').outerHTML=panel(c);
 });
 document.addEventListener('change',e=>{
  if(!cloudReady)return;
  if(e.target.dataset?.uniGrade&&!pretend)commit(e.target);
  if(e.target.matches?.('[data-uni-semester]')){
   if(e.target.value==='+manage'){e.target.value=semesterId;show('semesters');return;}
   semesterId=e.target.value;courseFilter='';listing=false;pretend=null;redraw('[data-uni-semester]');
  }
 });
 document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset?.uniGrade){e.preventDefault();e.target.blur();}});
 box().addEventListener('submit',submit);
 box().addEventListener('close',()=>{if(!box().open)form=null;});
 setInterval(()=>{
  if(!cloudReady||page!=='University')return;
  if(day!==easternToday()&&!box().open&&!document.activeElement?.dataset?.uniGrade){redraw();return;}
  for(const el of document.querySelectorAll('[data-exam-countdown]')){
   const s=finalExamCountdownState(state.courses.find(c=>c.id===el.dataset.examCountdown)?.finalExamDateTime);
   if(el.textContent!==s.label)el.textContent=s.label;
   el.dataset.examTone=s.tone;
  }
 },1000);
 return {view,numbers,need,semesterAverage,open:id=>{courseFilter='';open(id);},edit:(key,id)=>show(Object.keys(keys).find(k=>keys[k]===key),id),reset(){close();drafts={};problems={};listing=false;listFilter='';pretend=null;}};
})();
