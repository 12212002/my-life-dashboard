// Runs the dashboard's own finance code offline with a fixed clock. Any network use throws.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const html=read('index.html');
const inline=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('function buildCashForecast('));
function load(state={},{day='2026-06-15',files=[]}={}){
 const dom={addEventListener(){},getElementById(){return {replaceChildren(){}}},querySelector(){return null},querySelectorAll(){return []}};
 const blocked=name=>function(){throw Error('No network in finance tests: '+name)};
 const context=vm.createContext({window:dom,document:dom,setInterval(){},setTimeout(){},clearTimeout(){},console,performance,
  fetch:blocked('fetch'),XMLHttpRequest:blocked('XMLHttpRequest'),WebSocket:blocked('WebSocket'),EventSource:blocked('EventSource'),Worker:blocked('Worker'),Image:blocked('Image'),
  navigator:{sendBeacon:blocked('sendBeacon')},input:structuredClone({forecastExpenseMode:'scheduled',...state})});
 const run=code=>vm.runInContext(code,context);
 run("const Clock=Date; Date=class extends Clock {constructor(...a){super(...(a.length?a:['"+day+"T12:00:00']))}}");
 run(inline);for(const f of files)run(read(f));
 run('state={...defaults(),...input}');
 return code=>{const r=run(code);return r?.then?r.then(v=>structuredClone(v)):structuredClone(r)};
}
module.exports={load,html,read,root};
