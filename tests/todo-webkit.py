import ctypes as c
import os,tempfile
# Isolate test-origin IndexedDB and disk cache across runs.
profile=tempfile.TemporaryDirectory()
os.environ.update(XDG_DATA_HOME=profile.name+'/data',XDG_CACHE_HOME=profile.name+'/cache')
from ctypes import c_void_p as P,c_char_p as S,c_int as I
import gi
gi.require_version("Gtk","3.0")
from gi.repository import Gtk,GLib,Gdk
def fn(lib,name,ret,*args):
 f=getattr(c.CDLL(lib),name);f.argtypes=args;f.restype=ret;return f
def wk(*a):return fn('libwebkit2gtk-4.1.so.0',*a)
w=Gtk.Window()
# Linux WebKitGTK 4.1, GTK 3, isolated X display. Run from the checkout root.
from pathlib import Path
import sys,re,base64,json
width=int(sys.argv[1])
height=900 if width>=760 else 850
theme=sys.argv[2]
out=Path(sys.argv[3])
out.mkdir(exist_ok=True)
w.set_default_size(width,height)
v=wk('webkit_web_view_new',P)()
fn('libgtk-3.so.0','gtk_container_add',None,P,P)(hash(w),v)
w.show_all()
meter='--requests' in sys.argv
motion='--motion' in sys.argv
assistant='--assistant' in sys.argv
smart='--smart' in sys.argv
bank='--bank' in sys.argv or smart
baseline=not bank and len(sys.argv)>4 and not motion and not assistant and sys.argv[4]!='--requests'
html=Path(sys.argv[4] if baseline else 'index.html').read_text()
source=html.split('<script type="module">')[1].split('const gate=')[1].split('</script>')[0]
module=source.split('try{\n  const app=initializeApp')[0]
html=html.split('<script src="https://accounts.google.com')[0]
logo=Path('mylife-sidebar.svg')
if not logo.exists():logo=Path('../visual/mylife-sidebar.svg')
html=html.replace('./mylife-sidebar.svg?v=4','data:image/svg+xml;base64,'+base64.b64encode(logo.read_bytes()).decode())
html=re.sub(r'<link rel="stylesheet" href="((?:todo|quick-add)\.css)">',lambda m:'<style>'+Path(m[1]).read_text()+'</style>',html)
html=re.sub(r'<script src="((?:todo|quick-add)[^"]*\.js)"></script>',lambda m:'<script>'+Path(m[1]).read_text()+'</script>',html)
html=html.replace('<head>','''<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:">
<script>
let errors=[],saves=0,net=0,intervals=new Set(),baseTimer=window.setInterval,baseClear=window.clearInterval;
window.setInterval=(...a)=>{let t=baseTimer(...a);intervals.add(t);return t};
window.clearInterval=t=>{intervals.delete(t);baseClear(t)};
window.onerror=(a,b,l)=>{errors.push(a+' at '+l);document.title='ERROR '+errors.join('|')};
window.onunhandledrejection=e=>{errors.push('unhandled '+e.reason);document.title='ERROR '+errors.join('|')};
window.fetch=()=>{net++;throw Error('network')};
window.confirm=()=>true;
const storageMap=new Map();Object.defineProperty(window,"localStorage",{value:{getItem:k=>storageMap.get(k),setItem:(k,v)=>storageMap.set(k,v),removeItem:k=>storageMap.delete(k)}});const RealDate=Date;Date=class extends RealDate{constructor(...a){super(...(a.length?a:['2026-12-16T17:00:00Z']))}static now(){return +new Date()}};
</script>''')
if bank:
 html+='<script>const gate='+module+'</script><script>const mode="'+theme+'";\n'+Path('tests/smart-flow.js' if smart else 'tests/bank-flow.js').read_text()+'</script></body></html>'
elif assistant:
 # Actual assistant, dashboard adapters, confirmation and validation code.
 # Replace only the remote imports and SDKs. The test origin has no network.
 ai=re.sub(r'^import [^\n]+$','',Path('mylife-ai.js').read_text(),flags=re.M)
 ai=ai.replace('export function installMyLifeAI','function installMyLifeAI')
 adapter=source.split('mylifeAI=installMyLifeAI(app,')[1].split(');\n')[0]
 script=Path('tests/assistant-flow.js').read_text()
 guide=Path('dashboard-guide.js').read_text().replace('export const ','const ')
 script=script.replace('/* GUIDE */',guide).replace('/* ASSISTANT */',ai).replace('/* ADAPTER */',adapter)
 html+='<script>const gate='+module+'</script><script>const mode='+json.dumps(theme)+';\n'+script+'</script></body></html>'
elif motion:
 # Use the actual same-origin Workspace content without allowing network access.
 from html import escape
 frame=escape(Path('workspace.html').read_text(),quote=True).replace('\\','\\\\').replace(chr(10),'&#10;')
 html=re.sub('src="workspace.html[?][^"]+"',lambda _: 'srcdoc="'+frame+'"',html)
 html=html.replace("img-src data: blob:","img-src data: blob:; frame-src 'self' about:")
 html+='<script>const gate='+module+'</script><script>const mode="'+theme+'";\n'+Path('tests/motion-flow.js').read_text()+'</script></body></html>'
elif meter:
 # Keep the actual sign-in handler and write queue, replacing only SDK calls.
 # CSP denies all external connections even if a future edit introduces one.
 assert 'await setDoc(ref,{state:data})' in source and 'onAuthStateChanged(auth' in source
 script=Path('tests/todo-requests.js').read_text()
 assert script.count('/* DASHBOARD_MODULE */')==1
 script=script.replace('/* DASHBOARD_MODULE */','const gate='+source)
 html+='<script>const mode='+json.dumps(theme)+',baseRun='+json.dumps(baseline)+',idleTest='+json.dumps(os.getenv('MYLIFE_IDLE_TEST')=='1')+';\n'+script+'</script></body></html>'
else:
 html+='<script>const gate='+module+'</script><script>const mode="'+theme+'",baseRun='+json.dumps(baseline)+';\n'+Path('tests/todo-flow.js').read_text()+'</script></body></html>'
wk('webkit_web_view_load_html',None,P,S,S)(v,html.encode(),b'https://dashboard.test/')
evaluate=wk('webkit_web_view_evaluate_javascript',None,P,S,c.c_long,S,S,P,P,P)
last='';ticks=0;passed=False;chunks=[]
def run():
 global last,ticks,passed
 ticks+=1
 title=(wk('webkit_web_view_get_title',S,P)(v) or b'').decode()
 if ticks>(6000 if meter else 370 if motion or bank else 170):
  print('Timed out',last);Gtk.main_quit();return False
 if title==last:return True
 last=title
 if meter and title.startswith('part '):
  _,seq,data=title.split(' ',2)
  assert int(seq)==len(chunks)
  chunks.append(data)
  evaluate(v,b'advance()',-1,None,None,None,None,None)
  return True
 print(width,theme,title[:700],flush=True)
 if title.startswith(('FAIL','ERROR','PASS')):
  if meter and title.startswith('PASS'):
   try:
    result=json.loads(base64.b64decode(''.join(chunks),validate=True))
    assert result and len(result)==int(title.split()[1])
    name=('base' if baseline else 'todo')+'-requests-'+str(width)+'-'+theme+'.json'
    (out/name).write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
   except Exception as e:
    print('FAIL recording metrics',e);Gtk.main_quit();return False
  passed=title.startswith('PASS')
  Gtk.main_quit();return False
 if title.startswith('shot'):
  def shot():
   name=str(out/(str(width)+'-'+theme+'-'+title.split()[1]+'.png'))
   Gdk.pixbuf_get_from_window(w.get_window(),0,0,width,height).savev(name,'png',[],[])
   evaluate(v,b'advance()',-1,None,None,None,None,None)
   return False
  GLib.timeout_add(210,shot)
 return True
GLib.timeout_add(35 if meter else 50 if motion else 115,run)
Gtk.main()
sys.exit(0 if passed else 1)
