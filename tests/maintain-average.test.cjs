const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source=fs.readFileSync('index.html','utf8');
const cut=(s,a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start);assert.ok(start>=0&&end>start,a);return s.slice(start,end)};
const cases=[
 ['complete',25,null,[[50,90],[25,80]],'86.67%'],
 ['partial',25,null,[[40,90],[20,null]],'90%',true],
 ['no-final',0,null,[[65,80]],null],
 ['no-grades',25,null,[[75,null]],null],
 ['graded-zero',25,0,[[50,90]],null],
 ['graded',25,80,[[75,90]],null],
 ['zero-average',25,undefined,[[75,0]],'0%'],
 ['perfect',25,null,[[75,100]],'100%'],
 ['invalid',25,null,[[80,80]],null],
 ['final-only',100,null,[],null],
 ['other-target',25,null,[[75,70]],'70%',false,85],
 ['missing-list',25,null,[[25,80]],'80%',true],
 ['fractional',25,null,[[37.5,100],[37.5,73.333333333]],'86.67%'],
];
function app(s){
 for(const match of s.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){
   if(match[0].startsWith('<script type="module"'))continue;
   new vm.Script(match[1]); // syntax-check every classic inline script
 }
 const node={addEventListener(){},open:false},document={getElementById:()=>node,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){}};
 const ctx=vm.createContext({console,document,setInterval(){},addEventListener(){},safeURL:()=>'',Date,Intl,window:{scrollY:0,scrollX:0,scrollTo(){}},notify(){},render(){ctx.rendered=vm.runInContext('university()',ctx)},fixture:cases});
 const run=x=>vm.runInContext(x,ctx);
 run(cut(s,'const $=id=>','migrateUniversity();')+
     cut(s,'function card(title,body){','function parseAmount(v){')+
     cut(s,'function parseAssessmentWeight(v){','function scrollToEditForm(key){')+
     cut(s,'function coursePassingTarget(','let workCategoryFilter=')+
     fs.readFileSync('university.js','utf8')+
     cut(s,"const calendarZone='America/Toronto';",'function easternInstant(value){')+
     `let googleOwner='test';let accessAdmin=false;let saveCount=0;cloudReady=true;cloudSave=async()=>{saveCount++};
      page='University';state.semesters=[{id:'sem',title:'Test'},{id:'other',title:'Other'}];semesterId='sem';
      state.courses=fixture.map(([id,finalWeight,finalGrade,,,,passingTarget])=>({id,title:id,semesterId:'sem',finalWeight,finalGrade,passingTarget}));
      state.university=fixture.flatMap(([id,,,marks])=>marks.map(([weight,grade],i)=>({id:id+'-'+i,courseId:id,semesterId:'sem',course:id,title:'Assessment '+i,weight,grade})));
      state.courses.push({id:'foreign',title:'Other semester',semesterId:'other',finalWeight:25});
     `);
 return {run,html:id=>run(`courseFilter=${JSON.stringify(id)};university()`)};
}
// If the rest of the work matches the current average, the exam has to match it too.
function check(html,id,value,estimate=false){
 const row=html.match(/To keep your <b>(.*?)<\/b> average<\/span><strong>(.*?)<\/strong>/);
 assert.deepEqual(row&&[row[1],row[2]],value&&[value,value],id);
 if(value)assert.equal(html.includes('Estimate: assumes the rest of your work averages '),estimate,id);
}
(async()=>{
 const app1=app(source);
 for(const [id,,,,value,estimate] of cases){check(app1.html(id),id,value,estimate);console.log('PASS: '+id+' → '+(value??'hidden')+(estimate?' (estimate)':''));}
 assert.deepEqual([...app1.html('').matchAll(/<svg class="ml-done(?: below)?" data-course="([^"]+)"/g)].map(m=>m[1]),['graded']);
 app1.run(`state.university.find(a=>a.id==='partial-1').grade=60`);check(app1.html('partial'),'partial','80%',true);
 app1.run(`state.university.push({id:'partial-2',courseId:'partial',course:'partial',semesterId:'sem',title:'Remaining',weight:15,grade:80})`);check(app1.html('partial'),'partial','80%');
 app1.run(`state.courses[0].finalGrade=0`);check(app1.html('complete'),'complete',null);
 app1.run(`state.courses[0].finalGrade=null`);check(app1.html('complete'),'complete','86.67%');
 assert.equal(app1.run('saveCount'),0);
 app1.run("semesterId='other'");assert(!app1.html('').includes('perfect'));
 console.log('PASS: follows new grades, hides once the exam is graded, and keeps semesters apart');
 // Compare the unrelated Firebase
 // module byte for byte with the reviewed pre-Smart Depart main (55026f36).
 // Approved additions: sync the calendar once after sign-in, and the School task category in four
 // assistant checks. Everything else must still match.
 const added='void calendarAutoSync(true);',whole=source.slice(source.indexOf('<script type="module">'));
 assert.equal(whole.split(added).length,2,'calendar sync runs once after sign-in');
 const school="['School','Work','Personal','All']";assert.equal(whole.split(school).length,5,'School category appears in four places');
 // The semester average is worked out by the University page, so both always agree.
 const back=[['QuickAdd.close();Uni.reset();','QuickAdd.close();'],["const semester=Uni.semesterAverage(courses,s.university),vals=semester.rows;","const vals=models.filter(({m})=>m.valid&&m.average!==null);"],["pct(semester.average)","pct(sum(vals.map(x=>x.m.average))/vals.length)"],
  ["vals.sort((a,b)=>b.average-a.average).map(({c,average})=>[T(c.title),pct(average)])","vals.sort((a,b)=>b.m.average-a.m.average).map(({c,m})=>[T(c.title),pct(m.average)])"],["'_Graded work only, '+(semester.credits?'weighted by credits':'with every course counted equally')+'. It isn’t an official GPA._'","'_Graded coursework only, with every course counted equally. It isn’t an official GPA._'"]];
 // Forecast, affordability and savings answers now come from forecast.js, so the pinned hash changed with 1.26.0.
 // The assistant can draft a transfer between the two cash accounts, and stamps entries it adds.
 const between=(t,a,b)=>{const i=t.indexOf(a),j=t.indexOf(b,i);assert(i>0&&j>i,a);return t.slice(i,j);};
 back.push([between(whole,"    case 'transfer':{","    case 'expense':case 'income':{"),''],["...(key==='transactions'?{addedAt:stamp()}:{})",''],
  [between(whole," if(out.kind==='transfer'){"," if(['expense','income'].includes(out.kind)){"),''],['{...record,id,}','{...record,id}'],['MyLifeForecast.reset();',''],
  // Undoing an assistant entry keeps a balance that was matched to the bank since.
  [between(whole,"\n if(e.changes.transactions){","try{await saver(JSON.parse(JSON.stringify(next)),true);}catch(err){if(state===next&&googleOwner===owner)"),'']);
 const reverted=back.reduce((t,[now,old])=>{assert.equal(t.split(now).length,2,now);return t.replace(now,()=>old);},whole);
 // Signing out also clears the calendar colours saved in the browser.
 const forget='calendarColourForget();';assert.equal(reverted.split(forget).length,3,'both sign-out buttons clear the saved colours');
 const moduleText=reverted.replaceAll(forget,'').replace(added,'').replaceAll(school,"['Work','Personal','All']");
 const digest=require('node:crypto').createHash('sha256').update(moduleText).digest('hex');
 assert.equal(digest,'f633704edf594b873d9975eb6e8971d7e016fc21ff0b5199f882628dc0534402','unexpected Firebase module change');
 console.log('PASS: Firebase module matches the approved dashboard baseline');
})().catch(e=>{console.error(e);process.exitCode=1});
