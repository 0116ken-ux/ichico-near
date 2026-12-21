// 通信できれば最新版、できなければ保存済みを使う
const C='ichico-v1',F=['./','app.css','app.js','stores.json','vendor/leaflet.js','vendor/leaflet.css','manifest.webmanifest','icon-180.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith((async()=>{const c=await caches.open(C);
    try{const r=await fetch(e.request,{cache:'no-cache',signal:AbortSignal.timeout(4000)});if(r.ok){e.waitUntil(c.put(e.request,r.clone()));return r}throw 0}
    catch{return await c.match(e.request,{ignoreSearch:true})||Response.error()}})());
});
