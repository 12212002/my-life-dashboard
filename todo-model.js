/* Private To Do schema. work is the active projection consumed by the dashboard.
   Parked records MOVE out of work. No duplicate task bodies or assistant metadata. */
const TodoModel = (()=>{
 'use strict';
 const statuses=['To do','In progress','Waiting','Done'];
 const copy=x=>JSON.parse(JSON.stringify(x));
 const must=(ok,msg='Invalid To Do backup')=>{if(!ok)throw Error(msg)};
 const valid=id=>typeof id==='string'&&/^[a-zA-Z0-9-]+$/.test(id)&&!(id in Object.prototype);
 const date=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&localDate(dateObj(d))===d;
 const safe=s=>{try{return /^https?:\/\//i.test(s)&&!new URL(s).username&&!new URL(s).password}catch{return false}};
 const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
 const by=(a,id)=>a.find(x=>x.id===id);
 function empty(owner){
   return {version:1,owner,rev:0,groups:[{id:'personal',name:'Personal'}],
    boards:[board('My Tasks','personal','tasks')],lists:statuses.map((name,i)=>({id:'lane-'+i,name,board:'tasks',status:name})),
    meta:{},parked:[],mirrors:[],blocks:[],views:[],log:[],runs:[],seen:{}};
 }
 function board(name,group,id=uid()){
   return {id,name,group,labels:[],fields:[],rules:[],tiles:['List','Due','Member','Label'].map((key,i)=>({key,id:'tile-'+i,style:'Bar'}))};
 }
 function measure(obj){
   let entries=0,depth=0,over=0;
   function visit(x,n){
     if(typeof x==='object'&&x!==null){
       depth=Math.max(depth,n);over+=36;
       for(const k of Object.keys(x)){
         must(!['__proto__','constructor','prototype'].includes(k),'Unsupported property');
         over+=10;visit(x[k],n+1);
       }
     }else entries++;
   }
   visit(obj,1);
   const bytes=new TextEncoder().encode(JSON.stringify(obj)).length;
   return {bytes,estimate:bytes+over+4096,depth,entries};
 }
 function checkSize(obj){
   const s=measure(obj);
   must(s.depth<=17&&s.estimate<=930000&&s.entries<=17500,'Dashboard storage limit approaching. Export a backup and free space before saving.');
   return s;
 }
 function next(anchor,unit,after){
   must(date(anchor)&&date(after),'Choose a valid recurrence date');
   const elapsed=days(anchor,after);
   if(elapsed<0)return anchor;
   if(['Daily','Weekly'].includes(unit)){
     const step=unit==='Daily'?1:7;
     return shiftDay(anchor,(Math.floor(elapsed/step)+1)*step);
   }
   const step=unit==='Monthly'?1:12;
   const count=(Number(after.slice(0,4))-Number(anchor.slice(0,4)))*12+Number(after.slice(5,7))-Number(anchor.slice(5,7));
   const i=Math.floor(count/step)*step;
   return addMonths(anchor,i)>after?addMonths(anchor,i):addMonths(anchor,i+step);
 }
 function validate(data,owner,importing=true){
   must(Array.isArray(data.work));
   const ids=new Set(),t=data.todo;
   if(t!=null){
     must(t.version===1&&t.owner===owner&&!!owner,'Unsupported To Do version or different account.');
     for(const k of ['groups','boards','lists','mirrors','blocks','views','log','runs','parked'])must(Array.isArray(t[k]));
     must(t.meta&&typeof t.meta==='object'&&!Array.isArray(t.meta)&&Number.isSafeInteger(t.rev)&&t.groups.length);
     for(const a of [t.groups,t.boards,t.lists,t.mirrors,t.blocks,t.views]){
       must(new Set(a.map(x=>x.id)).size===a.length);
       for(const x of a)must(valid(x.id));
     }
     for(const x of [...t.groups,...t.boards,...t.lists])must(typeof x.name==='string');
     for(const b of t.boards){
       must(by(t.groups,b.group)&&[b.rules,b.labels,b.fields,b.tiles].every(Array.isArray)&&b.fields.length<=50);
       for(const f of [...b.fields,...b.labels,...b.tiles,...b.rules])must(valid(f.id));
       for(const f of b.fields)must(f.name.length<=25&&['Text','Number','Date','Checkbox','Dropdown'].includes(f.type)&&f.options.length<=50);
       for(const r of b.rules)must(Array.isArray(r.actions)&&r.actions.length<=12);
     }
     for(const l of t.lists)must(by(t.boards,l.board)&&(!l.status||l.board==='tasks'&&l.id==='lane-'+statuses.indexOf(l.status)));
     for(const v of t.views)must(v.boards.length<=20&&v.boards.every(id=>by(t.boards,id)?.group===v.group));
     for(const x of t.blocks)must(date(x.day)&&Array.isArray(x.ids)&&Number.isInteger(x.from)&&x.from>=0&&x.to>x.from&&x.to<=1440);
     for(const x of t.mirrors)must(by(t.lists,x.list)&&valid(x.source));
     for(const [id,m] of Object.entries(t.meta)){
       must(valid(id)&&m&&(m.list==='inbox'||by(t.lists,m.list))&&Number.isFinite(m.order));
       for(const k of ['checks','labels','links','comments','needs','history'])if(k in m)must(Array.isArray(m[k]));
       for(const a of m.links||[])must(safe(a.url));
       for(const c of m.checks||[])must(valid(c.id)&&Array.isArray(c.items)&&c.items.every(i=>valid(i.id)&&typeof i.name==='string'));
       if(m.url)must(safe(m.url));
       if(m.start)must(date(m.start));
       if(m.repeat)must(date(m.anchor)&&['Daily','Weekly','Monthly','Yearly'].includes(m.repeat));
     }
     if(importing) checkSize(data);
     else measure(t);
     must(t.seen&&typeof t.seen==='object'&&t.log.length<=100&&t.runs.length<=40);
     const string=x=>typeof x==='string';
     for(const b of t.boards){
       if(b.image)must(valid(b.image));
       for(const defs of [b.fields,b.labels,b.rules,b.tiles])must(new Set(defs.map(x=>x.id)).size===defs.length);
       for(const f of b.fields)must(string(f.name)&&Array.isArray(f.options)&&f.options.every(string));
       for(const l of b.labels)must(string(l.name)&&Number.isInteger(l.color)&&l.color>=0&&l.color<=30);
       for(const r of b.rules)must(r.board===b.id&&string(r.name)&&r.actions.every(a=>string(a.value)&&string(a.kind)));
     }
     for(const v of t.views)must(string(v.name)&&['Table','Calendar'].includes(v.view)&&by(t.groups,v.group)&&string(v.query||''));
     for(const item of t.blocks)must(Number.isInteger(item.to)&&item.ids.every(valid));
     for(const [id,m] of Object.entries(t.meta)){
       const list=by(t.lists,m.list),b=list&&by(t.boards,list.board);
       if(m.kind)must(['board','template','divider','link'].includes(m.kind));
       if(m.time)must(/^([01]\d|2[0-3]):[0-5]\d$/.test(m.time));
       if(m.reminder)must(['0','15','60','1440'].includes(m.reminder));
       if(m.files)must(Array.isArray(m.files)&&m.files.every(valid));
       for(const k of ['stickerImage','coverImage'])if(m[k])must(valid(m[k]));
       for(const c of m.comments||[])must(valid(c.id)&&string(c.text)&&string(c.time));
       for(const c of m.checks||[])must(c.items.every(i=>!i.date||date(i.date)));
       for(const k of m.labels||[])must(b&&by(b.labels,k));
       for(const [k,v] of Object.entries(m.values||{})){
         const f=b&&by(b.fields,k);must(f,'Unrecognized custom field');
         must(f.type==='Checkbox'?typeof v==='boolean':f.type==='Number'?Number.isFinite(v):string(v)&&(f.type!=='Date'||date(v))&&(f.type!=='Dropdown'||f.options.includes(v)),'Invalid custom field value.');
       }
       if(m.repeater)must(date(m.repeater.start)&&valid(m.repeater.list)&&Array.isArray(m.repeater.weekdays));
     }
   }
   for(const a of [...data.work,...(t?.parked||[])]){
     must(valid(a.id)&&!ids.has(a.id)&&typeof a.title==='string'&&(!a.date||date(a.date)));
     ids.add(a.id);
   }
   if(t){
     const parked=new Set(t.parked.map(a=>a.id));
     for(const id of parked)must(t.meta[id]);
     for(const id of ids)if(t.meta[id])must(eligible(t,t.meta[id])!==parked.has(id),'Invalid task visibility');
     // A legacy assistant delete can leave dormant metadata until its undo window ends.
     for(const m of t.mirrors)must(t.meta[m.source]);
     for(const b of t.blocks)must(b.ids.every(id=>t.meta[id]));
   }
   return true;
 }
 function eligible(t,m){
   const l=by(t.lists,m.list);
   return !!(l&&!l.archived&&!by(t.boards,l.board)?.closed&&!m.archived&&!m.kind);
 }
 function open(data,owner,day=easternToday()){
   validate(data,owner,false);
   const t=data.todo?copy(data.todo):empty(owner);
   const cards=copy([...data.work,...t.parked]),index=new Map(cards.map(x=>[x.id,x]));
   t.parked=[];
   const get=id=>index.get(id),meta=id=>t.meta[id],list=id=>by(t.lists,id),parent=id=>by(t.boards,list(meta(id)?.list)?.board);
   const rows=(lid,all=false)=>cards.filter(x=>meta(x.id).list===lid&&(all||!meta(x.id).archived)).sort((a,b)=>meta(a.id).order-meta(b.id).order);
   const active=id=>!!get(id)&&eligible(t,meta(id));
   const lane=status=>t.lists.find(l=>l.status===status&&!l.archived&&!by(t.boards,l.board).closed);
   function fallback(status){
     const l=lane(status)||(status!=='Done'&&lane('To do'));
     if(l)return l.id;
     let b=t.boards.find(b=>!b.closed);
     if(!b){b=board('My Tasks',t.groups[0].id,'recovered-'+t.rev);t.boards.push(b)}
     let dest=t.lists.find(x=>x.board===b.id&&!x.archived&&!x.status);
     if(!dest){dest={id:'recovered-list-'+t.rev,name:'New tasks',board:b.id};t.lists.push(dest)}
     return dest.id;
   }
   let bottom=Object.values(t.meta).reduce((max,m)=>Math.max(max,m.order),0);
   for(const a of cards){
     let m=meta(a.id);
     if(!m)m=t.meta[a.id]={list:fallback(a.status),order:++bottom,status:a.status||'To do'};
     if(!a.date){delete m.time;delete m.start;delete m.repeat;delete m.reminder}
     if(m.status!==a.status&&list(m.list)?.status&&eligible(t,m)){
       if(m.status!=='Done')m.previous=m.status;
       m.list=fallback(a.status);m.order=++bottom;
     }
     m.status=a.status||'To do';
   }
   function project(){
     for(const id of Object.keys(t.meta))if(!get(id))delete t.meta[id];
     const enabledKeys=new Set();
     for(const b of t.boards)for(const r of b.rules){
       if(r.type==='Scheduled')enabledKeys.add(r.id);
       if(r.type==='Due date')for(const a of cards)if(parent(a.id)===b)enabledKeys.add(r.id+'-'+a.id);
     }
     for(const key of Object.keys(t.seen))if(!enabledKeys.has(key))delete t.seen[key];
     t.mirrors=t.mirrors.filter(x=>get(x.source)&&list(x.list));
     for(const x of t.blocks)x.ids=x.ids.filter(id=>get(id));
     for(const m of Object.values(t.meta)){
       if(m.needs)m.needs=m.needs.filter(id=>get(id));
       if(m.repeater&&!list(m.repeater.list))delete m.repeater;
       if(m.boardLink&&!by(t.boards,m.boardLink))delete m.boardLink;
     }
     t.views=t.views.filter(v=>(v.boards=v.boards.filter(id=>by(t.boards,id)?.group===v.group)).length);
     t.parked=cards.filter(a=>!active(a.id));
     return {work:cards.filter(a=>active(a.id)),todo:t};
   }
   function position(id,lid,at){
     must(lid==='inbox'||list(lid)&&!list(lid).archived&&!by(t.boards,list(lid).board).closed,'Choose an open list');
     const all=rows(lid,true).filter(a=>a.id!==id);
     meta(id).list=lid;
     all.splice(at??all.length,0,get(id));all.forEach((x,i)=>meta(x.id).order=i);
   }
   function status(id,s,keep=false){
     const a=get(id),m=meta(id);
     must(a&&!m.archived&&!m.kind,'Unavailable card');
     if(s==='Done'&&a.status!=='Done'){
       must(!(m.needs||[]).some(k=>get(k)&&get(k).status!=='Done'),'Finish prerequisite cards first.');
       m.previous=a.status;
       if(m.repeat&&a.date){
         const through=[a.date,day,m.last||'',m.nextDue||m.anchor].sort().at(-1);
         if(m.last===day&&m.nextDue===a.date)throw Error('Already advanced today');
         (m.history??=[]).unshift({date:a.date,done:day});m.history.length=Math.min(12,m.history.length);
         m.last=day;
         const due=next(m.anchor,m.repeat,through);
         if(m.start)m.start=shiftDay(m.start,days(a.date,due));
         a.date=m.nextDue=due;s=m.previous||'To do';keep=false;
       }
     }
     a.status=m.status=s;
     if(!keep&&list(m.list)?.status){
       const to=fallback(s);if(to!==m.list)position(id,to);
     }
   }
   function move(id,lid,at,clone=false,omit=false){
     const src=get(id),sm=meta(id),from=parent(id),dest=by(t.boards,list(lid)?.board);
     must(src&&dest,'Missing card or destination');
     const m=copy(sm);
     if(dest!==from)delete m.repeater;
     if(dest!==from){
       m.labels=(sm.labels||[]).map(k=>{
         const label=by(from.labels,k);must(label,'Missing label');
         let found=dest.labels.find(x=>x.name===label.name&&x.color===label.color);
         if(!found)dest.labels.push(found={...label,id:uid()});
         return found.id;
       });
       m.values={};
       for(const [k,v] of Object.entries(sm.values||{})){
         const f=by(from.fields,k);must(f,'Missing field');
         let target=dest.fields.find(x=>x.name===f.name);
         must(!target||target.type===f.type,'Incompatible field '+f.name+'. Rename the destination field first.');
         if(!target)dest.fields.push(target={...copy(f),id:uid()});
         if(f.type==='Dropdown'&&v&&!target.options.includes(v))target.options.push(v);
         m.values[target.id]=v;
       }
     }
     if(clone){
       const a={...copy(src),id:uid()};id=a.id;cards.push(a);index.set(id,a);
       m.created=day;delete m.repeater;delete m.history;delete m.last;delete m.nextDue;
       if(omit){delete m.comments;delete m.me;delete m.watch;for(const c of m.checks||[])for(const i of c.items)delete i.me}
     }
     delete m.archived;t.meta[id]=m;
     position(id,lid,at);
     if(list(lid).status&&!m.kind)status(id,list(lid).status,true);
     return id;
   }
   function add(title,lid,at,fields={}){
     must(title.trim(),'A title is required');
     const id=uid(),a={priority:'Normal',category:'Personal',notes:'',date:'',status:list(lid)?.status||'To do',...fields,title:title.trim(),id};
     cards.push(a);index.set(id,a);
     const m=t.meta[id]={created:day,list:lid,order:0,status:a.status};
     if(title==='---')m.kind='divider';
     if(safe(title)){m.kind='link';m.url=title}
     position(id,lid,at);return id;
   }
   function remove(id){
     must(get(id));cards.splice(cards.indexOf(get(id)),1);index.delete(id);delete t.meta[id];t.log=t.log.filter(x=>x.card!==id);
   }
   function link(id,other){
     const visited=new Set();
     function visit(k){must(k!==id&&get(k),'Invalid or circular prerequisite');if(visited.has(k))return;visited.add(k);(meta(k).needs||[]).forEach(visit)}
     visit(other);meta(id).needs=[...new Set([...(meta(id).needs||[]),other])];
   }
   return {t,cards,get,meta,list,parent,rows,active,lane,fallback,project,position,status,move,add,remove,link,day};
 }
 const csv=rows=>rows.map(row=>row.map(v=>'"'+String(v??'').replace(/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');
 return {open,validate,copy,statuses,next,board,checkSize,safe,days,by,date,csv,must,measure};
})();
