// Runs tests/assistant-flow.js in Chromium with synthetic data, a mocked model and no network.
// Run: node tests/assistant-flow.cjs [screenshot folder]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),out=process.argv[2];
const setup=`<script>
let errors=[],saves=0,net=0;
window.onerror=(a,b,l)=>{errors.push(a+' at '+l);document.title='ERROR '+errors.join('|')};
window.onunhandledrejection=e=>{errors.push('unhandled '+e.reason);document.title='ERROR '+errors.join('|')};
window.fetch=()=>{net++;throw Error('network')};window.confirm=()=>true;
const storageMap=new Map();Object.defineProperty(window,"localStorage",{value:{getItem:k=>storageMap.get(k),setItem:(k,v)=>storageMap.set(k,v),removeItem:k=>storageMap.delete(k)}});
const RealDate=Date;Date=class extends RealDate{constructor(...a){super(...(a.length?a:['2026-12-16T17:00:00Z']))}static now(){return +new Date()}};
</script>`;
function build(mode){
 let html=read('index.html');
 const source=html.split('<script type="module">')[1].split('const gate=')[1].split('</script>')[0];
 const gate=source.split('try{\n  const app=initializeApp')[0],adapter=source.split('mylifeAI=installMyLifeAI(app,')[1].split(');\n')[0];
 html=html.split('<script src="https://accounts.google.com')[0]
  .replace(/<link rel="stylesheet" href="((?:todo|quick-add|motion|mobile)\.css)[^"]*">/g,(_,f)=>'<style>'+read(f)+'</style>')
  .replace(/<script src="((?:todo|quick-add|motion|mobile)[^"?]*\.js)[^"]*"><\/script>/g,(_,f)=>'<script>'+read(f)+'</script>')
  .replace('<head>',()=>'<head>'+setup);
 const ai=read('mylife-ai.js').replace(/^import [^\n]+$/gm,'').replace('export function installMyLifeAI','function installMyLifeAI');
 const guide=read('dashboard-guide.js').replaceAll('export const ','const ');
 const script=read('tests/assistant-flow.js').replace('/* GUIDE */',()=>guide).replace('/* ASSISTANT */',()=>ai).replace('/* ADAPTER */',()=>adapter);
 return html+'<script>const gate='+gate+'</script><script>const mode='+JSON.stringify(mode)+';\n'+script+'</script></body></html>';
}
(async()=>{
 const browser=await chromium.launch();let failed=false;
 for(const [width,height,mode] of [[390,850,'light'],[1280,900,'dark']]){
  const page=await browser.newPage({viewport:{width,height},timezoneId:'America/Toronto',deviceScaleFactor:out?2:1}),html=build(mode);
  await page.route('**/*',r=>r.request().url()==='https://dashboard.test/'?r.fulfill({body:html,contentType:'text/html'}):r.abort());
  await page.goto('https://dashboard.test/');
  let last='';
  for(let i=0;i<1500;i++){
   const title=await page.title();
   if(title!==last&&title.startsWith('shot ')){await page.waitForTimeout(200);if(out)await page.screenshot({path:path.join(out,width+'-'+title.slice(5)+'.png')});await page.evaluate(()=>{document.title='go';advance();});}
   last=title;
   if(/^(PASS|FAIL|ERROR)/.test(title))break;
   await page.waitForTimeout(30);
  }
  console.log(width,mode,last.slice(0,900));if(!last.startsWith('PASS'))failed=true;
  await page.close();
 }
 await browser.close();process.exit(failed?1:0);
})();
