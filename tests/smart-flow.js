// Synthetic offline Calendar states. Run tests/todo-webkit.py WIDTH THEME OUT --smart.
(async()=>{
 const wait=ms=>new Promise(r=>setTimeout(r,ms)), q=s=>document.querySelector(s);
 let count=0;
 function ok(value,message){if(!value)throw Error(message);count++;}
 const shot=name=>new Promise(resolve=>{window.advance=resolve;document.title="shot "+name;});
 const banner=()=>q("[data-depart-status]");
 const check=text=>ok(banner()?.textContent.includes(text),text+" missing on "+page);
 const fit=()=>ok(document.documentElement.scrollWidth<=innerWidth+1,"Horizontal overflow");
 googleOwner="fixture";cloudReady=true;accessOwner=true;cloudSave=async()=>{saves++};state.theme=mode;state.aiConsent=true;
 document.body.classList.add("authenticated");$("authGate").hidden=true;
 $("authGate").classList.remove("restoring-session");$("cloudStatus").textContent="Offline preview";
 await wait(100);const settingsTab=()=>q("[data-depart-tab=Settings]").click();
 calendarBackend=async()=>({state:"off",trips:[]});go("Smart Depart");settingsTab();await wait(550);fit();
 check("Smart Depart is inactive");check("Google Calendar is disconnected");
 ok(banner().getAttribute("role")==="status"&&banner().querySelector("svg"),"warning icon");
 ok(q("#directionsOnce"),"manual directions");await shot("warning");
 banner().querySelector("button").click();await wait(450);ok(page==="Calendar","Open calendar");check("is inactive");fit();
 go("Home");await wait(450);check("is inactive");fit();
 rememberCalendar(true);go("Smart Depart");settingsTab();await wait(450);check("status unverified");
 const accept=smartDepart=>acceptCalendarToken({accessToken:"fake",expiresIn:3600,smartDepart});
 accept();check("paused");fit();await shot("paused");
 accept("waiting");check("is connecting");
 accept("watching");check("90 and 10 minutes before departure");fit();await shot("connected");
 const input=q("#directionsOnce [name=destination]");input.value="Saved destination";
 googleDisconnect(false);check("is inactive");ok(input.value==="Saved destination","lost directions");
 let calls=0;
 calendarBackend=async action=>{calls++;ok(action==="status","unexpected connection request");return {connected:false};};
 await googleRestorePersistent();check("is inactive");ok(calls===1,"polling");
 accept("watching");calendarBackend=async()=>{throw Object.assign(Error("revoked"),{status:401})};
 await googleRenew(true).catch(()=>{});check("is inactive");
 const actions=[];
 calendarBackend=async(action,data)=>{
  actions.push({action,data});
  if(action==="setSmartDepartMaster"&&data.enabled===false)return {requested:false,enabled:false,version:"after-stop",pending:[],smartDepart:"paused"};
  return {requested:false,enabled:false,ready:false,version:"off",pending:[],connected:true};
 };
 ok(q("[data-depart-stop]"),"stop before status check");
 q("[data-depart-stop]").click();await wait(90);
 ok(actions.length===1&&actions[0].data.enabled===false,"stop sent once");
 ok(q("[data-master-label]").textContent==="Off","stop confirmed");
 q("[data-master-check]").click();await wait(100);
 ok(q("[data-master-label]").textContent==="Off"&&!q("[data-depart-start]"),"server safety stop");
 ok(actions.length===2,"no status polling");check("is inactive");fit();
 const toggle=()=>q("[data-depart-switch] [role=switch]");
 let active=false,version="v1";
 calendarBackend=async(action,data)=>{
   actions.push({action,data});
   if(action==="setSmartDepartMaster"){
     if(data.enabled)ok(data.confirmStart==="owner-switch-v1"&&data.version===version,"fresh confirmation");
     active=data.enabled;version+="x";
   }
   return {requested:active,enabled:active,version,ready:true,connected:true,pending:[],protocol:"owner-switch-v1",smartDepart:active?"watching":"stopped"};
 };
 q("[data-master-check]").click();await wait(100);
 ok(toggle().getAttribute("aria-checked")==="false"&&!toggle().disabled,"available and off");
 ok(actions.length===3,"only one manual read");fit();await shot("off");
 window.confirm=()=>false;toggle().click();await wait(70);ok(!active&&actions.length===3,"cancel start");
 window.confirm=()=>true;toggle().click();await wait(100);
 ok(toggle().getAttribute("aria-checked")==="true"&&active&&actions.length===4,"one explicit start");
 check("90 and 10 minutes before departure");fit();await shot("on");
 toggle().click();await wait(100);
 ok(!active&&actions.length===5&&toggle().getAttribute("aria-checked")==="false","one click shutdown");
 check("is inactive");await wait(350);ok(actions.length===5,"off stays idle");
 calendarBackend=async()=>({requested:false,enabled:false,version:"x",connected:false,ready:true,protocol:"owner-switch-v1"});
 q("[data-master-check]").click();await wait(90);
 ok(toggle().disabled&&!q("[data-depart-start]"),"disconnected switch");check("disconnected");
 calendarBackend=async()=>({requested:false,enabled:false,version:"x",pending:["timer","queue"]});
 q("[data-depart-stop]").click();await wait(80);
 ok(q("[data-depart-switch]").textContent.includes("task queue"),"unverified cleanup shown");
 calendarBackend=async()=>{throw Error("network down")};
 q("[data-depart-stop]").click();await wait(80);
 ok(q("[data-depart-switch]").textContent.includes("Shutdown unconfirmed")&&!q("[data-depart-stop]").disabled,"retry button");
 ok(q("#directionsOnce [name=destination]").value==="Saved destination","switch preserved manual input");
 accessOwner=false;go("Smart Depart");await wait(350);
 ok(!q("[data-depart-stop]")&&!q(".depart-state")&&q("#directionsOnce"),"nonowner manual access");
 ok(net===0&&!errors.length,"network or runtime error "+errors.join(" "));
 document.title="PASS "+count+" checks · "+saves+" mock saves · 0 external calls";
})().catch(e=>document.title="FAIL "+e.message+" "+e.stack);
