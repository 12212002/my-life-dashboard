/* Opt-in, per-account, device-only storage. Only opaque IDs enter the dashboard. */
const TodoFiles=(()=>{
 const urls=new Set();
 const active=owner=>!!owner&&cloudReady&&googleOwner===owner;
 function cleanup(){urls.forEach(u=>URL.revokeObjectURL(u));urls.clear()}
 function request(owner,mode,fn){
   return new Promise((resolve,reject)=>{
     if(!active(owner)||!globalThis.indexedDB)return reject(Error('Local storage unavailable'));
     const db=indexedDB.open('mylife.todo.files.'+owner,1);
     db.onupgradeneeded=()=>db.result.createObjectStore('files');
     db.onerror=()=>reject(Error('Device storage unavailable'));
     db.onsuccess=()=>{
       const store=db.result;
       if(!active(owner)){store.close();return reject(Error('Account changed'))}
       const tx=store.transaction('files',mode),op=fn(tx.objectStore('files'));
       tx.oncomplete=()=>{store.close();if(active(owner))resolve(op.result);else reject(Error('Account changed'))};
       tx.onabort=()=>{store.close();reject(Error('Device storage failed'))};
     };
   });
 }
 const read=(user,id)=>request(user,'readonly',s=>s.get(id));
 const keys=user=>request(user,'readonly',s=>s.getAllKeys());
 const remove=(user,id)=>request(user,'readwrite',s=>s.delete(id));
 async function put(user,file,usage){
   TodoModel.must(file&&file.size>0&&file.size<=2097152,'Choose a nonempty file up to 2 MiB.');
   if(usage!=='file')TodoModel.must(['image/png','image/jpeg','image/webp'].includes(file.type),'Choose a PNG, JPEG or WebP.');
   TodoModel.must((await keys(user)).length<25,'25 device files maximum. Remove unused files in Tools.');
   const id=uid();await request(user,'readwrite',s=>s.add({file,usage},id));return id;
 }
 async function show(el,user){
   try{
     const data=await read(user,el.dataset.file);
     if(!el.isConnected||!active(user)||!data)return;
     const {file,usage}=data;
     if(el.dataset.action==='download'){
       el.textContent='Download '+file.name;
       el.onclick=e=>{e.preventDefault();e.stopPropagation();if(!active(user))return;
         const a=document.createElement('a'),url=URL.createObjectURL(new Blob([file],{type:'application/octet-stream'}));
         a.href=url;a.download=file.name;a.click();URL.revokeObjectURL(url)};
     }else if(['background','cover','sticker'].includes(usage)){
       const url=URL.createObjectURL(file);urls.add(url);
       el.style.backgroundImage='url("'+url+'")';el.style.backgroundSize='cover';el.style.backgroundPosition='center';
       el.classList.remove('missing');el.querySelector('.missing-note')?.remove();
     }
   }catch{} // The missing-file label remains visible.
 }
 function render(el,user){if(el)for(const item of el.querySelectorAll('[data-file]'))show(item,user)}
 return {render,cleanup,keys,remove,put,read};
})();
