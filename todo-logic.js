/* No service clients. All queries, summaries and rules use the loaded private document. */
const TodoLogic=(()=>{
 'use strict';
 const {by,must,days,safe,copy,next}=TodoModel;
 function markdown(s){
   const inline=line=>esc(line).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*(.+?)\*/g,'<em>$1</em>').replace(/~~(.+?)~~/g,'<s>$1</s>').replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gi,(m,n,u)=>safe(u)&&!/[<>]/.test(u)?'<a rel="noopener noreferrer" target="_blank" href="'+u+'">'+n+'</a>':m);
   return s.split('```').map((block,i)=>i%2?'<pre>'+esc(block)+'</pre>':block.split('\n').map(line=>/^#+ /.test(line)?'<h3>'+inline(line.replace(/^#+ /,''))+'</h3>':inline(line.replace(/^[-*] /,'• '))+'<br>').join('')).join('');
 }
 function due(a,m,day){
   if(a.status==='Done')return 'done';
   if(!a.date)return 'undated';
   return a.date<day||a.date===day&&m.time&&m.time<easternParts(new Date()).time?'late':days(day,a.date)<=2?'soon':'later';
 }
 const low=x=>String(x??'').toLowerCase();
 function matches(d,a,key,value){
   const m=d.meta(a.id),b=d.parent(a.id),l=d.list(m.list),has=s=>low(s).includes(value);
   const items=(m.checks||[]).flatMap(c=>[c.name,...c.items.map(i=>i.name)]),comments=(m.comments||[]).map(c=>c.text);
   const labels=(m.labels||[]).map(k=>by(b?.labels||[],k)?.name);
   const done=a.status==='Done';
   switch(key){
     case 'member':return value==='me'?!!m.me:value==='none'||value==='unassigned'?!m.me:false;
     case 'board':return has(b?.name);
     case 'group':return has(by(d.t.groups,b?.group)?.name);
     case 'list':return has(l?.name||'Inbox');
     case 'label':return value==='none'?!labels.length:labels.some(has);
     case 'description':return has(a.notes);
     case 'name':return has(a.title);
     case 'checklist':return items.some(has);
     case 'comment':return comments.some(has);
     case 'field':return Object.values(m.values||{}).some(has);
     case 'status':return low(a.status)===value;
     case 'category':return a.category==='All'||low(a.category||'Work')===value;
     case 'priority':return low(a.priority)===value;
     case 'created':case 'edited':case 'due':{
       const date=key==='due'?a.date:m[key];
       if(['none','undated'].includes(value))return !date;
       if(value==='overdue')return due(a,m,d.day)==='late';
       if(value==='complete'||value==='incomplete')return done===(value==='complete');
       if(!date)return false;
       if(TodoModel.date(value))return date===value;
       const n=({today:0,day:1,week:7,month:30})[value]??Number(value.replace(/d$/,''));
       const distance=days(d.day,date)*(key==='due'?1:-1);
       return distance>=0&&distance<=n;
     }
     case 'has':return !!({attachment:m.links?.length||m.files?.length,attachments:m.links?.length||m.files?.length,description:a.notes,cover:m.cover,covers:m.cover,member:m.me,members:m.me,stickers:m.sticker,sticker:m.sticker,checklist:items.length,comments:comments.length,due:a.date,labels:labels.length})[value];
     case 'is':return !!({open:d.active(a.id),starred:b?.star,complete:done,incomplete:!done,archived:m.archived||l?.archived,closed:b?.closed,watched:m.watch,inbox:m.list==='inbox',overdue:due(a,m,d.day)==='late'})[value];
     default:return value==='*'||[a.title,a.notes,...items,...comments,...labels,...Object.values(m.values||{})].some(has);
   }
 }
 function query(input=''){
   must(!(input.split('"').length%2===0),'Close the quoted phrase.');
   let order='';
   const parts=(input.match(/(?:[^\s"]+|"[^"]*")+/g)||[]).map(token=>{
     const neg=token.startsWith('-'),s=low(token.replace(/^-/,'').replaceAll('"','').replace(/^@/,'member:').replace(/^#/,'label:'));
     const i=s.indexOf(':'),k=i<0?'keyword':s.slice(0,i),v=s.slice(i+1);
     must(v&&'keyword member board group list label name description checklist comment created edited due has is sort priority category status field'.split(' ').includes(k),'Unknown search operator “'+k+'”. See Help.');
     if(k==='sort'){must(['due','created','edited','title'].includes(v),'Sort by due, created, edited or title');order=v}
     if(k==='is')must('open starred complete incomplete archived closed watched inbox overdue'.split(' ').includes(v),'Unknown is: option');
     if(k==='has')must('attachment attachments description cover covers member members sticker stickers checklist comments due labels'.split(' ').includes(v),'Unknown has: option');
     if(['due','created','edited'].includes(k))must(/^(none|undated|overdue|complete|incomplete|today|day|week|month|\d+d?)$/.test(v)||TodoModel.date(v),'Unknown date window');
     return {neg,k,v};
   });
   return {order,test:(d,a)=>parts.every(({k,v,neg})=>k==='sort'||!!matches(d,a,k,v)!==neg)};
 }
 function filter(d,a,f={}){
   return Object.entries(f).every(([k,v])=>{
     if(!v?.length||k==='mode')return true;
     if(k==='keyword')return query(v).test(d,a);
     return (Array.isArray(v)?v:[v])[f.mode==='Exact'?'every':'some'](q=>matches(d,a,k,low(q)));
   });
 }
 function compare(d,k){
   const value=a=>k==='date'||k==='due'?a.date||'9999':k==='title'?a.title:d.meta(a.id)[k]||'';
   return (a,b)=>String(value(a)).localeCompare(String(value(b)))*(['edited','created'].includes(k)?-1:1);
 }
 function sort(d,lid,k){
   const rows=d.rows(lid,true);const open=rows.filter(a=>a.status!=='Done'&&!d.meta(a.id).archived).sort(compare(d,k));
   const ordered=k==='unfinished'?open.sort(compare(d,'date')):rows.filter(a=>!d.meta(a.id).archived).sort(compare(d,k));
   const positions=rows.map(a=>d.meta(a.id).order);let i=0;for(const [index,a] of rows.entries())if(!d.meta(a.id).archived&&(k!=='unfinished'||a.status!=='Done'))d.meta(ordered[i++].id).order=positions[index];
 }
 function bins(d,rows,k){
   const map=new Map();
   for(const a of new Set(rows)){
     const m=d.meta(a.id),keys=k==='List'?[d.list(m.list).name]:k==='Member'?[m.me?'Me':'Unassigned']:k==='Label'?(m.labels||[]).map(id=>by(d.parent(a.id).labels,id)?.name||'Unnamed'):[due(a,m,d.day)];
     for(const name of new Set(keys.length?keys:['No label']))map.set(name,(map.get(name)||0)+1);
   }
   return [...map];
 }
 function focus(d,v){
   must(TodoModel.date(v.day)&&v.from>=0&&v.from<v.to&&v.to<=1440,'Choose a valid time range.');
   for(const n of [v.from,v.to])if(n<1440)easternInstant(v.day+'T'+String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'));
   must(v.ids.every(id=>d.active(id)||d.meta(id)?.list==='inbox'),'Unavailable task.');
   const block=by(d.t.blocks,v.id);
   if(block)Object.assign(block,v);else d.t.blocks.push({...v,id:uid()});
 }
 function execute(u,r,ids,key){
   const board=by(u.t.boards,r.board);
   must(board&&!board.closed&&!board.off&&r.enabled,'Automation is disabled');
   if(key&&u.t.seen[key]&&(!r.start||u.t.seen[key]===u.day))return 0;
   const rows=ids.filter(id=>u.active(id)&&u.parent(id)===board&&query(r.condition).test(u,u.get(id)));
   must(rows.length*r.actions.length<=200,'Narrow this rule to 200 operations.');
   const sorted=new Set();
   for(const id of rows){
     const a=u.get(id),m=u.meta(id);
     for(const action of r.actions){
       const val=action.value.replaceAll('{title}',()=>a.title).replaceAll('{today}',u.day);
       const label=board.labels.find(x=>x.name===val);
       switch(action.kind){
         case 'Move':{const l=u.t.lists.find(x=>x.board===board.id&&x.name===val&&!x.archived);must(l,'List missing');u.move(id,l.id);break}
         case 'Sort':if(!sorted.has(m.list)){sort(u,m.list,'unfinished');sorted.add(m.list)}break;
         case 'Assign':m.me=m.watch=true;break;
         case 'Complete':if(a.status!=='Done')u.status(id,'Done');break;
         case 'Due':must(/^-?\d{1,3}$/.test(val),'Enter offset in days');a.date=shiftDay(u.day,+val);break;
         case 'Clear date':a.date='';m.time=m.repeat=m.reminder='';break;
         case 'Label':if(!label)board.labels.push({id:uid(),name:val,color:0});m.labels=[...new Set([...(m.labels||[]),(label||board.labels.at(-1)).id])];break;
         case 'Unlabel':m.labels=(m.labels||[]).filter(k=>k!==label?.id);break;
         case 'Field':{
           const [name,value]=val.split('='),f=board.fields.find(x=>x.name===name);
           must(f&&value!=null,'Use name=value');(m.values??={})[f.id]=f.type==='Number'?Number(value):f.type==='Checkbox'?value==='true':value;break;
         }
         case 'Checklist':(m.checks??=[]).push({name:val,id:uid(),items:[]});break;
         case 'Comment':(m.comments??=[]).push({id:uid(),text:val,time:new Date().toISOString()});break;
         case 'Copy':u.move(id,m.list,undefined,true);break;
         case 'Archive':m.archived=true;break;
         default:throw Error('Unsupported action');
       }
     }
   }
   if(key)u.t.seen[key]=u.day;
   u.t.runs.unshift({name:r.name,day:u.day,count:rows.length});u.t.runs=u.t.runs.slice(0,40);return rows.length;
 }
 function trigger(u,id,event){
   const board=u.parent(id);if(!board||board.off)return;
   // Only original user events dispatch rules. Actions never redispatch.
   const triggered=board.rules.filter(r=>r.enabled&&r.type==='Event'&&r.event===event);
   must(triggered.length<=10,'Too many matching rules');
   for(const r of triggered){
     if(r.list&&u.list(u.meta(id).list).name!==r.list)continue;
     if(r.allChecked){const items=(u.meta(id).checks||[]).flatMap(c=>c.items);if(!items.length||items.some(i=>!i.done))continue}
     execute(u,r,[id]);
   }
 }
 function exportScope(d,id,group,archives){
   const selected=by(d.t.boards,id);
   const boards=d.t.boards.filter(b=>(group?b.group===selected.group:b===selected)&&(archives||!b.closed));
   const lists=d.t.lists.filter(l=>by(boards,l.board)&&(archives||!l.archived));
   const cards=d.cards.filter(a=>by(lists,d.meta(a.id).list)&&(archives||!d.meta(a.id).archived));
   const meta=Object.fromEntries(cards.map(a=>{
     const m=copy(d.meta(a.id));if(m.needs)m.needs=m.needs.filter(k=>by(cards,k));
     if(!by(boards,m.boardLink))delete m.boardLink;
     return [a.id,m];
   }));
   return {version:1,boards,lists,cards,meta,mirrors:d.t.mirrors.filter(m=>by(lists,m.list)&&by(cards,m.source)),activity:d.t.log.filter(r=>by(boards,r.board)&&(!r.card||by(cards,r.card)))};
 }
 return {exportScope,query,filter,compare,sort,bins,markdown,due,execute,trigger,focus};
})();
