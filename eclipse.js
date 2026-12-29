/* The light and dark switch. At rest it is a plain switch. Touching it swells the thumb into a glass
   lens, which slides over the track while the moon eclipses the sun, then settles back.
   Drag it to move the eclipse by hand; let go and it finishes on the nearer side.
   Drawn on this device. It makes no requests, saves nothing, and only runs while it is moving. */
const MyLifeEclipse=(()=>{
 'use strict';
 // Lens position at each of 24 equal steps: it leaves, lingers through the eclipse, then settles.
 const path=[0,.02,.06,.12,.18,.25,.31,.36,.4,.43,.45,.465,.48,.495,.51,.525,.54,.565,.61,.67,.75,.83,.91,.975,1];
 const last=24,swap=11,duration=2300;
 const vertex='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
 const fragment=`precision highp float;
uniform vec2 size;uniform float x,i,d,px,g;uniform vec3 bg;
float box(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float smax(float a,float b,float k){float h=clamp(.5-.5*(b-a)/k,0.,1.);return mix(b,a,h)+k*h*(1.-h);}
float fill(float s){return clamp(.5-s/px,0.,1.);}
float line(float s,float w){w=max(w,px*.8);return exp(-s*s/(w*w));}
float ease(float a,float b){return smoothstep(a,b,i);}
void main(){
 vec2 p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)*px+vec2(-34.,-24.);
 vec2 c=p-vec2(x,277.);
 float G=clamp(g,0.,1.);vec2 area=mix(vec2(119.),vec2(205.,249.),g);
 float knob=box(c,area,min(mix(119.,198.,g),min(area.x,area.y))),track=box(p-vec2(458.,276.5),vec2(365.,135.5),135.5);
 float gold=ease(8.,10.5)*(1.-ease(17.,19.));
 vec3 glass=mix(vec3(.585,.575,.615),vec3(.125,.125,.142),d),edge=mix(vec3(1.),vec3(.36,.36,.43),d);
 // Track, with light caught along its edge.
 vec3 col=glass*(1.+.07*(276.-p.y)/135.);float a=fill(track);
 col=mix(col,edge,line(track+2.,3.2)*mix(.95,.6,d));
 float halo=(1.-d)*.42*exp(-max(track,0.)/13.)*(1.-a);
 col=mix(col,vec3(1.),halo/(halo+a+.0001)*(1.-a));a=max(a,halo);
 // The lens throws a soft shadow.
 float shade=exp(-max(box(c-vec2(6.,26.)*G,area-vec2(9.,13.)*G,min(area.x,area.y)-13.),0.)/mix(12.,30.,G))*mix(.3,.5,d)*mix(.45,1.,G);
 float over=shade*(1.-fill(knob));col=mix(col,col*.55,over*a);col=mix(vec3(0.),col,a/(a+over*(1.-a)+.0001));a=a+over*(1.-a);
 // Inside the lens the track bends out to meet the rim, leaving clear glass above and below it.
 float k=fill(knob);
 if(k>0.){
  float left=x-205.,right=x+205.;
  float l=mix(154.,262.,smoothstep(14.,62.,93.-left)),r=mix(154.,262.,smoothstep(14.,62.,right-823.));
  float clear=smax(-track,max(c.x-r,-c.x-l),62.);
  vec3 body=glass*mix(1.04,1.22,d);
  body+=mix(.07,.03,d)*exp(-dot(c,c)/36000.);
  vec3 lit=mix(mix(vec3(.80,.79,.80),bg,.35),mix(vec3(.21,.185,.185),bg,.25),d);
  vec3 low=mix(mix(vec3(.71,.69,.71),bg,.25),mix(vec3(.105,.098,.1),bg,.2),d);
  vec3 through=mix(lit,low,smoothstep(-215.,225.,c.y));
  through+=(1.-d)*.3*exp(-dot((c-vec2(-10.,-212.))/vec2(62.,16.),(c-vec2(-10.,-212.))/vec2(62.,16.)));
  body=mix(mix(vec3(.685,.675,.715),vec3(.235,.235,.265),d),body,G);
  vec3 lens=mix(body,through,fill(clear)*G);
  vec3 bend=mix(vec3(.97,.97,1.),vec3(.40,.39,.50),d);
  lens=mix(lens,bend,line(clear,3.)*mix(.85,.62,d)*G);
  lens=mix(lens,bend,smoothstep(26.,0.,abs(clear-6.))*smoothstep(-46.,-4.,knob)*.28*G);
  vec2 s=c;float R=mix(34.,58.,ease(2.6,6.)),q=length(s);
  // Warm light spills from the ring onto the glass.
  lens+=gold*vec3(.30,.19,.09)*exp(-q/88.);
  // Rays, pulled in as the sun swells.
  float turn=atan(s.y,s.x),seg=mod(turn+.3927,.7854)-.3927;vec2 ray=q*vec2(cos(seg),sin(seg));
  float grow=1.-ease(3.,7.),rays=fill(box(ray-vec2(mix(55.,63.,grow),0.),vec2(mix(5.,10.5,grow),mix(3.,5.,grow)),mix(3.,5.,grow)))*(1.-ease(6.4,7.4));
  // The moon: in from the lower left, over the sun, then partly out to the upper right.
  vec2 m=mix(vec2(-1.9,1.4),vec2(-.86,.68),ease(4.6,6.4));m=mix(m,vec2(-.4,.3),clamp((i-6.2)/1.3,0.,1.));m=mix(m,vec2(0.),clamp((i-7.4)/2.,0.,1.));
  m=mix(m,vec2(.47,-.43),ease(16.8,20.4));
  float M=R*mix(1.,.86,ease(17.5,20.4)),moon=length(s-m*R)-M,sun=q-R;
  float cut=ease(4.8,5.4),bite=mix(1.,1.-fill(moon),cut);
  float hidden=ease(8.6,9.8)*(1.-ease(16.8,18.));
  float bright=max(fill(sun),rays)*bite*(1.-hidden);
  float glow=exp(-max(sun,0.)/mix(15.,17.,d))*mix(1.,bite,mix(.75,.25,ease(17.,20.)))*(1.-hidden);
  lens+=glow*mix(.20,.34,d)*(1.-fill(sun));
  // The moon's own dark face, fading into the glass once it has passed.
  float face=fill(moon)*cut*mix(1.,.28*smoothstep(1.1,-.3,dot(s/R,vec2(.7,-.7))),ease(17.,20.))*max(fill(sun-1.),.38*ease(5.2,7.)*smoothstep(1.9,.9,q/R)*(1.-ease(16.,18.)));
  lens=mix(lens,mix(vec3(.13),vec3(.055,.052,.055),gold),face*.92*step(.01,cut));
  lens=mix(lens,vec3(1.),bright);
  // Corona and the diamond flash.
  float ring=q-58.;
  lens=mix(lens,vec3(.045,.042,.045),gold*fill(ring+1.));
  lens+=gold*(vec3(1.,.93,.78)*line(ring-1.5,3.6)+vec3(1.,.72,.38)*(.85*exp(-max(ring,0.)/9.)+.30*exp(-max(ring,0.)/34.))*(1.-fill(ring)));
  float flash=ease(10.2,12.)*(1.-ease(13.4,15.4));vec2 g=s-vec2(45.,-38.);
  vec2 g1=vec2(g.x*.8-g.y*.6,g.x*.6+g.y*.8);
  lens+=flash*(vec3(1.,.96,.88)*2.3*exp(-length(g)/9.)+vec3(1.,.8,.5)*(1.1*exp(-abs(g1.y)/2.2-abs(g1.x)/42.)+.6*exp(-abs(g1.x)/2.2-abs(g1.y)/30.)));
  // Rim of the lens, brighter where the light falls.
  float rim=line(knob+2.,3.);vec2 n=normalize(c/area+vec2(.0001));
  vec3 rimColor=mix(vec3(1.),mix(vec3(.38,.37,.40),vec3(.62,.60,.60),smoothstep(.1,-1.,n.y)),d);
  lens=mix(lens,rimColor,rim*mix(.95,.85,d)*mix(.35,1.,G));
  lens+=gold*vec3(1.,.72,.38)*rim*1.1*smoothstep(.35,.95,dot(n,vec2(.6,.8)));
  lens+=mix(.10,.05,d)*smoothstep(-26.,0.,knob)*G;
  col=mix(col,lens,k);a=max(a,k);
 }
 gl_FragColor=vec4(clamp(col,0.,1.)*a,a);
}`;
 let host,canvas,gl,at={},light,dark,step=0,frame=0,failed=false,shade,apply,moving=false,shown=false,pressed=false,glass=0,speed=0,before=0,drag=null,offset=0,ignore=0;
 const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
 function compile(){
  gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false});if(!gl)return false;
  const program=gl.createProgram();
  for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);gl.attachShader(program,s);}
  gl.bindAttribLocation(program,0,'a');gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS)){console.warn('Theme switch drawing unavailable:',gl.getProgramInfoLog(program));return false;}
  gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  for(const n of ['size','x','i','d','px','bg','g'])at[n]=gl.getUniformLocation(program,n);
  return true;
 }
 function setup(){
  if(failed)return false;if(host)return true;
  const button=document.getElementById('theme');if(!button)return false;
  canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
  try{if(!compile())throw 0}catch{failed=true;return false}
  host=button;host.textContent='';host.classList.remove('secondary');host.classList.add('eclipse');
  light=document.createElement('span');light.textContent='Light';light.className='eclipse-light';
  dark=document.createElement('span');dark.textContent='Dark';dark.className='eclipse-dark';
  for(const x of [light,dark])x.setAttribute('aria-hidden','true');
  host.append(canvas,light,dark);
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
  canvas.addEventListener('webglcontextrestored',()=>{if(compile())draw()});
  addEventListener('resize',draw);
  host.addEventListener('pointerdown',hold);addEventListener('pointermove',move);
  addEventListener('pointerup',e=>{release(e,false);if(ignore===Infinity)ignore=performance.now()+350});for(const name of ['pointercancel','blur'])addEventListener(name,e=>release(e,true));
  // The browser also sends a tap at the end of a drag.
  host.addEventListener('click',e=>{if(e.isTrusted&&e.detail&&performance.now()<ignore){e.preventDefault();e.stopImmediatePropagation()}},true);
  // Once it is a drag, the phone must not turn it into a scroll or a back swipe.
  host.addEventListener('touchmove',e=>{if(drag?.on&&e.cancelable)e.preventDefault()},{passive:false});
  host.addEventListener('dragstart',e=>e.preventDefault());
  return true;
 }
 // Page colour behind the glass. It has to be a plain colour, because the page itself is never copied.
 const page=()=>{const c=getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g)||[244,246,250];return c.slice(0,3).map(v=>v/255)};
 const along=s=>{const n=Math.min(last-1,Math.floor(s));return path[n]+(path[n+1]-path[n])*(s-n)};
 function draw(){
  if(!host||gl.isContextLost())return;
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w)return;
  const ratio=clamp(devicePixelRatio||1,2,3),W=Math.round(w*ratio),H=Math.round(h*ratio);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
  const place=clamp(along(step)+offset,0,1),d=smooth(1,8,step);
  gl.viewport(0,0,W,H);gl.uniform2f(at.size,W,H);gl.uniform1f(at.x,228+459*place);gl.uniform1f(at.i,step);gl.uniform1f(at.d,d);gl.uniform1f(at.px,984/W);gl.uniform3fv(at.bg,page());gl.uniform1f(at.g,glass);
  gl.drawArrays(gl.TRIANGLES,0,3);
  light.style.opacity=1-smooth(1.5,5,step);dark.style.opacity=smooth(19,22.5,step);
  if(shade)shade.style.opacity=step<swap?.94*smooth(2,swap-1,step):.94*(1-smooth(swap,swap+4,step));
 }
 function settle(){
  moving=false;host.classList.remove('eclipse-moving');shade?.remove();shade=null;
  const done=apply;apply=null;done?.();
 }
 // One loop for both parts: the glass swelling under a finger, and the eclipse itself.
 function tick(now){
  const time=clamp((now-before)/1000,0,.05),on=state.theme==='dark';before=now;frame=0;
  const want=pressed||moving?1:0;
  for(let n=0;n<4;n++){speed+=((want-glass)*300-speed*27)*time/4;glass+=speed*time/4;}
  if(Math.abs(want-glass)<.004&&Math.abs(speed)<.05){glass=want;speed=0;}
  if(drag?.on){
   // The lens stays under the finger and the eclipse follows it evenly, both ways.
   const at=drag.at+(drag.to-drag.at)*Math.min(1,time*30);drag.at=at;step=at*last;offset=at-along(step);preview(step>=swap);
  }else{offset*=Math.exp(-time*8);if(Math.abs(offset)<.001)offset=0;}
  if(moving){
   step=clamp(step+(on?1:-1)*time*1000*last/duration,0,last);
   const next=step>=swap;if(next!==shown&&next===on){shown=next;apply?.()}
   if(step===(on?last:0))settle();
  }
  host.classList.toggle('eclipse-glass',glass>.02);draw();
  if(moving||pressed||glass!==0||speed!==0||offset!==0)wake();
 }
 function wake(){if(!frame){frame=requestAnimationFrame(tick)}}
 function start(){if(!frame)before=performance.now();wake()}
 // Match the theme without moving, unless it is already on its way there.
 function sync(on){if(!setup())return false;if(!moving&&!drag?.on){step=on?last:0;draw()}return true}
 function dim(){if(!shade){shade=document.createElement('div');shade.className='eclipse-shade';shade.setAttribute('aria-hidden','true');document.body.append(shade);}}
 // While dragging, only show the other theme. It is chosen and saved on letting go.
 function preview(on){
  if(document.body.classList.contains('dark')===on)return;
  document.body.classList.toggle('dark',on);document.getElementById('workspaceFrame')?.contentDocument?.body?.classList.toggle('dark',on);
 }
 function hold(e){if(e.button||still()||drag)return;ignore=0;drag={id:e.pointerId,x:e.clientX,on:false,at:0,to:0,time:e.timeStamp,pace:0,since:e.timeStamp,start:e.clientX,far:0};pressed=true;start()}
 function move(e){
  if(!drag||e.pointerId!==drag.id)return;
  const wide=canvas.getBoundingClientRect().width*459/984;drag.far=Math.max(drag.far,Math.abs(e.clientX-drag.start));
  if(!drag.on){
   if(Math.abs(e.clientX-drag.x)<5)return;
   drag.on=true;drag.at=drag.to=clamp(along(step)+offset,0,1);drag.from=drag.at;drag.x=e.clientX;moving=false;dim();host.classList.add('eclipse-moving');
  }
  const to=clamp(drag.from+(e.clientX-drag.x)/wide,0,1),gap=Math.max(1,e.timeStamp-drag.time);
  drag.pace=drag.pace*.4+(to-drag.to)/gap*.6;drag.to=to;drag.time=e.timeStamp;start();
 }
 function release(e,cancelled){
  if(!drag||e.pointerId!==undefined&&e.pointerId!==drag.id)return;
  const d=drag;drag=null;pressed=false;start();if(!d.on)return;
  ignore=cancelled?Infinity:performance.now()+350;
  const dark=state.theme==='dark',flick=e.timeStamp-d.time<80?d.pace:0;
  let on=Math.abs(flick)>.004?flick>0:d.to*last>=swap;if(!cancelled&&d.far<12&&e.timeStamp-d.since<300)on=!dark;if(cancelled)on=dark;
  // Letting go on the other side is the same as a tap: it saves once.
  if(on!==dark)host.click();else play(MyLifeMotion.refreshTheme);
 }
 // The page dims with the sun, changes at totality, and comes back up. Tapping again turns it around from where it is.
 function play(update){
  if(!setup()||still()||!host.getClientRects().length)return false;
  apply=update;
  dim();
  if(!moving){moving=true;shown=document.body.classList.contains('dark');}
  host.classList.add('eclipse-moving');host.setAttribute('aria-checked',String(state.theme==='dark'));
  start();return true;
 }
 return {play,sync,pose(n,g=1){if(setup()){step=n;glass=g;draw()}}};
})();
