// WebKitGTK, synthetic data, no external services. Injected by todo-webkit.py.
(async()=>{
 "use strict";
 const wait=(ms=30)=>new Promise(r=>setTimeout(r,ms));
 let checks=0;
 function ok(v,label){if(!v)throw Error(label);checks++;}
 const until=async(fn,label)=>{for(let i=0;i<100;i++){if(fn())return;await wait();}throw Error(label);};
 const step=s=>document.title="Checking "+s;
 const shot=name=>new Promise(resolve=>{window.advance=resolve;document.title="shot "+name;});
 const auth={currentUser:{uid:"fixture"}},calls=[],replies=[];
 let appChecks=0;
 /* GUIDE */
 const getAI=()=>({}),initializeAppCheck=()=>{appChecks++;};
 class ReCaptchaEnterpriseProvider{}
 class GoogleAIBackend{}
 function getGenerativeModel(){
   return {async generateContent(parts){
     calls.push(JSON.stringify(parts));
     if(!replies.length)throw Error("Unexpected model request");
     const r=await replies.shift();
     return {response:{text:()=>typeof r==="string"?r:JSON.stringify(r)}};
   }};
 }
 /* ASSISTANT */
 const bridge=/* ADAPTER */;
 googleOwner="fixture";cloudReady=true;accessOwner=true;cloudSave=async()=>{saves++;};
 const tx=[
   ["Groceries",72.48,"Food","Expense","Mastercard",14],["Bookstore",48,"Shopping","Expense","Mastercard",11],
   ["Refund",8,"Shopping","Card refund","Mastercard",13],["Transfer",100,"Transfer","Card repayment","Chequing",15],
   ["Music plan",12,"Subscriptions","Expense","Chequing",12],["Fuel",46,"Gas","Expense","Chequing",7],
   ["Phone bill",40,"Other","Expense","Chequing",21],["Card",100,"Transfer","Card repayment","Chequing",23]
 ];
 Object.assign(state,{theme:mode,aiConsent:true,forecastExpenseMode:"scheduled",monthlySpendingBudget:400,
   semesters:[{id:"sem",title:"Fall 2026"}],courses:[
   {id:"acct",title:"Managerial Accounting",semesterId:"sem",finalWeight:25,finalExamDateTime:"2026-12-19T09:00"},
   {id:"ops",title:"Business Operations",semesterId:"sem",finalWeight:0}],
   university:[["acct",75,86],["ops",90,83],["ops",10,null]].map(([courseId,weight,grade],i)=>({
    id:"a"+i,courseId,semesterId:"sem",weight,grade,date:"2026-12-16",title:i===2?"Case study":"Coursework",course:"Sample"})),
   accountOpening:{cutoff:"2026-12-01",balances:{Chequing:155000,"Budget account":22000,Mastercard:13000}},
   transactions:tx.map(([title,amount,category,type,account,d],i)=>({id:"t"+i,title,type,category,amount,account,date:"2026-12-"+String(d).padStart(2,"0"),repeat:"Once",end:""})),
   work:["Return library books","Book a study room","Study for exam","Check next week’s schedule"].map((title,i)=>({
    title,id:"w"+i,date:"2026-12-"+(15+i),category:"Personal",status:i===3?"Done":"To do",notes:"",priority:"Normal"})),
   calendar:[{id:"cal",title:"Team meeting",date:"2026-12-16",time:"10:00"}],
   vehicle:[{id:"v1",title:"Oil change",date:"2026-08-12",amount:60,next:"2026-12-22"}],
   workspace:{"workspaceFinalTest.pages":JSON.stringify([{name:"Study",elements:[{type:"knowledge",notes:[{title:"Parking options",text:"unique-private-test"}]},{type:"linked",label:"invisible-secret"}]}])}
 });
 semesterId="sem";document.body.classList.add("authenticated");$("authGate").hidden=true;$("authGate").classList.remove("restoring-session");$("cloudStatus").textContent="Offline preview";
 await wait(120);go("Home");await wait(200);
 let counted=0;
 const quick=bridge.quick;
 bridge.quick=(...args)=>{const reply=quick(...args);if(reply)counted++;return reply;};
 mylifeAI=installMyLifeAI({},bridge);
 const ai=n=>$("mylifeAi"+n),dialog=ai("Dialog"),launch=ai("Open"),prompt=ai("Prompt"),form=ai("Form"),result=ai("Result");
 const send=async q=>{prompt.value=q;form.requestSubmit();await until(()=>!ai("Analyze").disabled,"stalled "+q);await wait(15);};
 const answer=()=>[...result.querySelectorAll(".mylife-ai-bubble.assistant")].at(-1)?.textContent||"";
 const check=(s)=>ok(answer().includes(s),"Expected "+s+", saw "+answer()+" / "+ai("Status").textContent);
 const hidden=()=>getComputedStyle(launch).visibility==="hidden";
 const fits=()=>{const b=dialog.getBoundingClientRect();ok(b.left>=0&&b.right<=innerWidth&&b.bottom<=innerHeight&&b.top>=0&&ai("Scroll").scrollWidth<=ai("Scroll").clientWidth+1,"clipped panel");};
 const key=(el,key,options={})=>el.dispatchEvent(new KeyboardEvent("keydown",{key,bubbles:true,cancelable:true,...options}));
 step("Launcher and focus");
 launch.click();ok(hidden()&&dialog.open,"launcher still visible");await wait(450);fits();
 ok(document.activeElement===prompt,"composer focus");
 await shot("welcome");
 ai("Suggestions").firstElementChild.click();check("Team meeting");fits();await shot("today");
 await send("How much have I spent this month?");check("170.48");fits();await shot("spending");
 await send("Compare it");check("170.48");check("Nov");
 await send("Spending this month");
 await send("What about last month?");check("No expenses");
 await send("Show my balances");check("1,392.00");check("142.48");check("1,612.00");fits();
 await send("Show my budget");check("241.52");
 await send("Upcoming payments");check("140.00");check("100.00");
 step("Across tabs, privacy and local follow-ups");
 await send("What can you do?");check("Draft a task");
 await send("What do I need to pass?");check("-58.00%");check("No final");
 await send("Show my grades");check("86.00%");check("83.00%");
 await send("School deadlines");check("Case study");check("19");
 await send("Show overdue tasks");check("Return library books");
 await send("What's due today?");check("Book a study room");
 await send("What about tomorrow?");check("Study for exam");
 await send("Show my boards");check("3 open");
 const board={boards:[{id:"tasks",name:"Private board"}],lists:[{id:"lane-0",board:"tasks"}],meta:{}};
 board.meta.w0={list:"lane-0",checks:[{name:"Study materials",items:[{done:true},{done:false}]}]};state.todo=board;
 await send("Show checklists");check("1 left");
 await send("Show my boards");check("Private board");
 delete state.todo;
 await send("Next service");check("Oil change");
 await send("Service history");check("60.00");
 await send("Search workspace for parking");check("Parking options");
 ok(!answer().includes("unique-private-test")&&!answer().includes("invisible-secret"),"Workspace private contents");
 await send("How do I use Smart Depart?");check("destination");
 const original=state.work[0].title;
 state.work[0].title='<img src=x onerror="alert(1)">';
 await send("Show overdue tasks");check("<img");ok(!result.querySelector("img"),"Unsafe markup");
 state.work[0].title=original;
 await send("Double check");check(original);
 ok(!calls.length&&!saves&&!net&&!appChecks,"A shortcut used an external service");
 await send("How much do I owe on my Mastercard?");check("You owe $142.48");
 const initial=state.accountOpening;
 state.accountOpening=null;await send("Show my balances");check("aren’t set up");
 state.accountOpening={...initial,balances:{...initial.balances,Mastercard:-10000}};
 await send("Mastercard balance");check("$87.52 Mastercard credit");
 state.accountOpening=initial;
 const quickCount=counted;ok(quickCount===27,"shortcut count "+quickCount);
 ok(!calls.length&&!appChecks&&!net&&!saves&&result.querySelectorAll(".ai-lead").length===20,"conversation cap");
 step("Minimize, reopen, keyboard and interrupted transitions");
 prompt.value="A draft that should stay";prompt.dispatchEvent(new Event("input"));
 const before=result.textContent;
 ai("Close").click();await until(()=>!dialog.open,"did not close");
 ok(!hidden()&&document.activeElement===launch&&launch.getAttribute("aria-expanded")==="false","button not restored");
 await shot("minimized");
 key(document,"i",{altKey:true});await wait(430);
 ok(dialog.open&&hidden()&&prompt.value==="A draft that should stay"&&result.textContent===before,"lost draft on Alt+I");
 key(prompt,"Escape");await until(()=>!dialog.open,"Esc");
 launch.click();await wait(70);
 const anim=dialog.getAnimations().length>0;
 ok(anim&&hidden()&&getComputedStyle(dialog).clipPath!=="none","missing panel morph");
 ai("Close").click();await wait(20);launch.click();await wait(480);
 ok(dialog.open&&hidden()&&!dialog.getAnimations().length,"toggle race");
 const media=window.matchMedia;
 window.matchMedia=query=>query.includes("reduced-motion")?{matches:true}:media(query);
 ai("Close").click();ok(!dialog.open&&!hidden(),"reduced close");launch.click();
 ok(dialog.open&&hidden()&&!dialog.getAnimations().length,"reduced open");window.matchMedia=media;
 window.confirm=()=>false;ai("New").click();ok(result.textContent===before,"cancel new chat");
 window.confirm=()=>true;ai("New").click();
 ok(!prompt.value&&!result.textContent&&!ai("Welcome").hidden,"new chat");
 ai("Menu").click();fits();await shot("options");ai("Local").click();ai("Menu").click();
 const hold=new DataTransfer();hold.items.add(new File(["private"],"local.txt",{type:"text/plain"}));
 ai("Files").files=hold.files;ai("Files").dispatchEvent(new Event("change"));
 ok(!ai("Attachments").textContent&&!calls.length&&ai("Status").textContent.includes("File analysis"),"device-only file guard");
 await send("What do I have today?");ok(!calls.length&&!net&&ai("Status").textContent.includes("Nothing was sent"),"agenda guard");
 await send("Explain supply chains");ok(!calls.length&&ai("Status").textContent.includes("Nothing was sent")&&prompt.value,"local guard");
 ai("New").click();ok(ai("Local").checked&&ai("Choose").disabled,"device setting reset unexpectedly");
 await send("Show my budget");check("241.52");
 await send("How much did I spend on food this month?");check("72.48");ok(!calls.length&&!net,"local read guard");
 ai("Menu").click();ai("Local").click();ai("Menu").click();
 await send("Search workspace for parking");check("Parking options");
 await send("Show my balances");check("142.48");
 const controls=()=>result.querySelectorAll("input[type=checkbox]");
 step("Model protocol, privacy, pending changes and confirmations");
 ok(!bridge.quick("Delete my tasks")&&!bridge.quick("Spend $40 on food")&&!bridge.quick("Show my spending in May"),"ambiguous or write request intercepted");
 ok(!localReadPlan("How much did I spend at the bookstore this month?",bridge.today(),[]),"wrong merchant totals");
 const shortTitle=state.work[0].title;state.work[0].title="a".repeat(280);
 await send("Show overdue tasks");fits();
 const dateCell=[...result.querySelectorAll("dd")].at(-1);
 ok(dateCell.offsetHeight<30,"wrapped date");state.work[0].title=shortTitle;
 ai("New").click();
 await send("Search workspace for parking");check("Parking options");
 await send("Show my balances");check("142.48");
 await send("Show overdue tasks");check(shortTitle);
 const task={kind:"task",title:"Prepare slides",category:"Personal",date:"2026-12-17",priority:"Normal",notes:""};
 replies.push({mode:"propose",message:"I’ve drafted **Prepare slides** for tomorrow.",entries:[task]});
 await send("Add a task to prepare slides tomorrow");
 ok(calls.length===1&&appChecks===1&&calls[0].includes("thoughtful personal assistant")&&calls[0].includes("Current MyLife tab: Home"),"model guidance");
 ok(!/Parking options|unique-private-test|invisible-secret|142\.48|1,612\.00|Search workspace for parking/.test(calls[0]),"dashboard data leaked");
 ok(result.querySelector(".mylife-ai-markdown strong")&&controls().length&&ai("SaveSelected")&&!saves,"draft not rendered "+ai("Status").textContent+" "+[!!result.querySelector(".mylife-ai-markdown strong"),controls().length,!!ai("SaveSelected"),saves]+" "+result.textContent.slice(-250));
 fits();await shot("draft");
 const names=JSON.stringify(state.work);
 replies.push({mode:"chat",message:"A checklist can break the work into smaller steps.",draftPolicy:"keep"});
 await send("What is a checklist?");
 ok(ai("SaveSelected")&&!saves&&JSON.stringify(state.work)===names,"side question changed draft");
 const choice=result.querySelector(".mylife-ai-compact-line input");
 choice.click();ok(ai("SaveSelected").disabled,"unchecked save");choice.click();
 ai("SaveSelected").click();await until(()=>saves===1&&!ai("Analyze").disabled,"save "+ai("Status").textContent);
 ok(state.work.filter(t=>t.title===task.title).length===1,"confirmation");
 ai("Menu").click();
 const undo=[...ai("History").querySelectorAll("button")].find(b=>b.textContent==="Undo latest");
 ok(undo,"no undo");undo.click();await until(()=>saves===2&&ai("Info").hidden,"undo");await wait(70);
 ok(JSON.stringify(state.work)===names,"history changed after undo");
 step("Files, failure recovery, monthly cap, sign-out");
 ai("New").click();
 await send("Show my balances");
 result.querySelector(".ai-jump").click();
 await until(()=>!dialog.open,"jump minimize");
 ok(page==="Finances"&&!net&&saves===2,"page shortcut");
 launch.click();ai("New").click();
 ok(ai("Suggestions").firstElementChild.textContent==="Show my balances","contextual starters");
 const drop=new DataTransfer();drop.items.add(new File(["class notes"],"notes.txt",{type:"text/plain"}));
 ai("Files").files=drop.files;ai("Files").dispatchEvent(new Event("change"));
 ok(ai("Attachments").textContent.includes("notes.txt"),"missing file "+[ai("Choose").disabled,ai("Status").textContent,ai("Local").checked,drop.files.length,bridge.ready(),ai("Attachments").innerHTML]);
 ai("Close").click();await until(()=>!dialog.open,"file minimize");launch.click();
 ok(ai("Attachments").textContent.includes("notes.txt"),"lost file");
 replies.push("invalid json",{mode:"chat",message:"Here is a short summary."});
 await send("Summarize");
 ok(calls.length===4&&calls[2].includes("class notes")&&!ai("Attachments").textContent,"file repair "+calls.length+" "+ai("Status").textContent);
 check("summary");
 const usage=[...storageMap.keys()].find(k=>k.startsWith("mylife.ai.usage."));
 ok(+storageMap.get(usage)===4,"meter");
 storageMap.set(usage,"499");replies.push("invalid json");await send("Try something else");
 ok(calls.length===5&&+storageMap.get(usage)===500&&prompt.value==="Try something else","cap bypass");
 await send("Try again");ok(calls.length===5&&ai("Status").textContent.includes("500"),"limit ignored");
 await send("Show my budget");check("241.52");
 storageMap.set(usage,"5");let release;
 replies.push(new Promise(r=>release=r));
 prompt.value="a pending message";form.requestSubmit();await until(()=>calls.length===6,"pending");
 state.aiConsent=false;syncAIControl();release({mode:"chat",message:"Stale answer"});await wait(90);
 ok(!dialog.open&&launch.hidden&&!result.textContent&&!prompt.value&&!ai("Attachments").textContent&&!ai("History").textContent,"session cleanup");
 ok(!net&&saves===2&&!errors.length,"traffic or errors "+net+" "+saves+" "+errors.join("|"));
 document.title="PASS "+checks+" checks | "+quickCount+" local replies before first model test | 0 fetches | 6 mocked model calls (includes repair and interrupted session) | 2 simulated saves (confirm and undo)";
})().catch(e=>document.title="FAIL "+e.message+" "+e.stack);
