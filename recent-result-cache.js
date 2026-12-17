// Disposable device cache; member history stays in the existing account store.
// No tokens, account documents, HTML or external requests are stored here.
export function indexedResultBackend(factory){
 let opened;
 const db=()=>opened||=(new Promise((resolve,reject)=>{const f=factory===undefined?globalThis.indexedDB:factory;if(!f)return reject(new Error('IndexedDB unavailable'));const r=f.open('mpl-recent-results',1);r.onupgradeneeded=()=>r.result.createObjectStore('results',{keyPath:'key'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);}));
 async function operation(mode,action){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction('results',mode),r=action(tx.objectStore('results'));let value;r.onsuccess=()=>value=r.result;tx.oncomplete=()=>resolve(value);tx.onabort=tx.onerror=()=>reject(tx.error||r.error);});}
 return {get:key=>operation('readonly',s=>s.get(key)),put:row=>operation('readwrite',s=>s.put(row)),delete:key=>operation('readwrite',s=>s.delete(key)),list:()=>operation('readonly',s=>s.getAll())};
}
export function createRecentResultCache({backend=indexedResultBackend(),now=Date.now,maxItems=20,maxBytes=40*1024*1024,maxEntryBytes=8*1024*1024,maxAge=7*86400000}={}){
 const fallback=new Map();let chain=Promise.resolve();
 const enqueue=task=>{const next=chain.catch(()=>{}).then(task);chain=next;return next;};
 const keyFor=(owner,id)=>JSON.stringify([owner,id]);
 async function trim(){const rows=await backend.list();let bytes=rows.reduce((sum,r)=>sum+r.bytes,0),count=rows.length;for(const row of rows.sort((a,b)=>a.usedAt-b.usedAt)){if(row.expiresAt<=now()||count>maxItems||bytes>maxBytes){await backend.delete(row.key);bytes-=row.bytes;count--;}}}
 function trimMemory(){let bytes=[...fallback.values()].reduce((n,r)=>n+r.bytes,0);for(const [k,r]of fallback){if(r.expiresAt<=now()||fallback.size>maxItems||bytes>maxBytes){fallback.delete(k);bytes-=r.bytes;}}}
 return {
  put(owner,id,payload){const copy=structuredClone(payload);return enqueue(async()=>{
   const key=keyFor(owner,id),bytes=new TextEncoder().encode(JSON.stringify(copy)).length,t=now();const row={key,owner,id,payload:copy,bytes,schema:1,savedAt:t,usedAt:t,expiresAt:t+maxAge};
   try{if(bytes>maxEntryBytes||bytes>maxBytes)throw new Error('Snapshot too large');await backend.put(row);await trim();fallback.delete(key);return 'device';}
   catch{fallback.set(key,row);trimMemory();return fallback.has(key)?'tab':'unavailable';}
  });},
  get(owner,id){return enqueue(async()=>{
   const key=keyFor(owner,id);let row=fallback.get(key);if(!row)try{row=await backend.get(key);}catch{}
   if(!row||row.schema!==1||row.owner!==owner||row.expiresAt<=now()){fallback.delete(key);if(row)try{await backend.delete(key);}catch{}return null;}
   row.usedAt=now();if(!fallback.has(key))try{await backend.put(row);}catch{}return structuredClone(row.payload);
  });},
  remove(owner,id){return enqueue(async()=>{const key=keyFor(owner,id);fallback.delete(key);try{await backend.delete(key);}catch{}});},
  clear(owner){return enqueue(async()=>{for(const[k,r]of fallback)if(r.owner===owner)fallback.delete(k);try{for(const r of await backend.list())if(r.owner===owner)await backend.delete(r.key);}catch{}});}
 };
}
