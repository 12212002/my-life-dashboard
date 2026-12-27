const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {execFileSync}=require('node:child_process');
const base=process.env.MYLIFE_BASELINE_FILE?fs.readFileSync(process.env.MYLIFE_BASELINE_FILE,'utf8'):execFileSync('git',['show','4312966dbb4cfc258d2bcc7006ecd488f3ea9e57:index.html'],{encoding:'utf8'});
const source=fs.readFileSync('index.html','utf8');
const cut=(s,a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start);assert.ok(start>=0&&end>start,a);return s.slice(start,end)};
const cases=[
 ['complete',25,null,[[50,90],[25,80]],'86.67%'],
 ['partial',25,null,[[40,90],[20,null]],'90.00%',true],
 ['no-final',0,null,[[65,80]],null],
 ['no-grades',25,null,[[75,null]],null],
 ['graded-zero',25,0,[[50,90]],null],
 ['graded',25,80,[[75,90]],null],
 ['zero-average',25,undefined,[[75,0]],'0.00%'],
 ['perfect',25,null,[[75,100]],'100.00%'],
 ['invalid',25,null,[[80,80]],null],
 ['final-only',100,null,[],null],
 ['other-target',25,null,[[75,70]],'70.00%',false,85],
 ['missing-list',25,null,[[25,80]],'80.00%',true],
 ['fractional',25,null,[[37.5,100],[37.5,73.333333333]],'86.67%'],
];
function app(s){
 for(const match of s.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){
   if(match[0].startsWith('<script type="module"'))continue;
   new vm.Script(match[1]); // syntax-check every classic inline script
 }
 const ctx=vm.createContext({console,Date,Intl,window:{scrollY:0,scrollX:0,scrollTo(){}},notify(){},render(){ctx.rendered=vm.runInContext('university()',ctx)},fixture:cases});
 const run=x=>vm.runInContext(x,ctx);
 run(cut(s,'const $=id=>','migrateUniversity();')+
     cut(s,'function card(title,body){','function parseAmount(v){')+
     cut(s,'function parseAssessmentWeight(v){','function scrollToEditForm(key){')+
     cut(s,'function idSelect(label,name,items,value,placeholder=','let workCategoryFilter=')+
     cut(s,"const calendarZone='America/Toronto';",'function easternInstant(value){')+
     `let googleOwner='test';let accessAdmin=false;let saveCount=0;cloudReady=true;cloudSave=async()=>{saveCount++};
      page='University';state.semesters=[{id:'sem',title:'Test'},{id:'other',title:'Other'}];semesterId='sem';
      state.courses=fixture.map(([id,finalWeight,finalGrade,,,,passingTarget])=>({id,title:id,semesterId:'sem',finalWeight,finalGrade,passingTarget}));
      state.university=fixture.flatMap(([id,,,marks])=>marks.map(([weight,grade],i)=>({id:id+'-'+i,courseId:id,semesterId:'sem',course:id,title:'Assessment '+i,weight,grade})));
      state.courses.push({id:'foreign',title:'Other semester',semesterId:'other',finalWeight:25});
     `);
 return {ctx,run,html:()=>run('university()')};
}
const section=/<section class="maintain-average"[\s\S]*?<\/section>/g;
function panel(html,id){const card=html.split('<section class="pass-course pass-course-compact"').find(x=>x.includes('<h3>'+id+'</h3>'));assert.ok(card,id);return card.match(section)?.[0]??null;}
function check(html,id,value,estimate=false){
 const p=panel(html,id);
 if(value===null){assert.equal(p,null,id);return}
 assert.ok(p,id);
 assert.deepEqual([...p.matchAll(/<strong>(.*?)<\/strong>/g)].map(m=>m[1]),[value,value],id);
 assert.equal(p.includes('Estimated final exam grade'),estimate,id);
 assert.equal(p.includes('Estimate assumes missing coursework marks match your current average'),estimate,id);
}
(async()=>{
 const original=app(base),updated=app(source),prev=original.html(),next=updated.html();
 const badge=/<svg class="ml-done(?: below)?" data-course="([^"]+)"[^>]*>[\s\S]*?<\/svg>/g;
 assert.deepEqual([...next.matchAll(badge)].map(m=>m[1]).sort(),['graded']);
 assert.equal(next.replace(section,'').replace(badge,''),prev);console.log('PASS: University markup apart from maintain-average sections and completed course checkmarks is byte-identical (passing calculator, progress bars, forms and other UI)');
 for(const [id,,,,value,estimate] of cases){check(next,id,value,estimate);console.log('PASS: '+id+' → '+(value??'hidden')+(estimate?' (estimate)':''));}
 assert.equal(updated.run('saveCount'),0);
 updated.run(`state.university.find(a=>a.id==='partial-1').grade=60`);
 check(updated.html(),'partial','80.00%',true);
 updated.run(`state.university.push({id:'partial-2',courseId:'partial',course:'partial',semesterId:'sem',title:'Remaining',weight:15,grade:80})`);
 check(updated.html(),'partial','80.00%');
 console.log('PASS: updates when coursework marks are entered and estimate disappears when complete');
 // Exercise the existing save handler with an in-memory form and cloud saver.
 const names={finalExamGrade:{value:'0'},passingTarget:{value:'50'},finalExamDateTime:{value:''}};
 const elements=Object.values(names);elements.namedItem=n=>names[n];
 const form={dataset:{finalExamForm:'complete'},elements,querySelector:()=>({hidden:true})};
 updated.ctx.mockForm=form;
 await updated.run('saveFinalExamGrade(mockForm)');
 check(updated.ctx.rendered,'complete',null);
 names.finalExamGrade.value='';
 await updated.run('saveFinalExamGrade(mockForm)');
 check(updated.ctx.rendered,'complete','86.67%');
 assert.equal(updated.run('saveCount'),2);
 console.log('PASS: real grade save handler hides at 0% and restores after clearing (mock cloud saves)');
 updated.run("semesterId='other'");assert.equal((updated.html().match(section)||[]).length,0);
 console.log('PASS: other semesters do not show unrelated course results');
 // Keep the original University fixtures above. Compare the unrelated Firebase
 // module byte for byte with the reviewed pre-Smart Depart main (55026f36).
 // Approved additions: sync the calendar once after sign-in, and the School task category in four
 // assistant checks. Everything else must still match.
 const added='void calendarAutoSync(true);',whole=source.slice(source.indexOf('<script type="module">'));
 assert.equal(whole.split(added).length,2,'calendar sync runs once after sign-in');
 const school="['School','Work','Personal','All']";assert.equal(whole.split(school).length,5,'School category appears in four places');
 const moduleText=whole.replace(added,'').replaceAll(school,"['Work','Personal','All']");
 const digest=require('node:crypto').createHash('sha256').update(moduleText).digest('hex');
 assert.equal(digest,'8739973f4204ee26fc945b03a80360b575480cbe269d20ba1f2473eaa1c925cd','unexpected Firebase module change');
 console.log('PASS: Firebase module matches the approved dashboard baseline');
})().catch(e=>{console.error(e);process.exitCode=1});
