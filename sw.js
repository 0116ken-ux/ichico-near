// 通信できれば最新版、できなければ保存済みを使う
const C='ichico-v2',F=['./','app.css','app.js','stores.json','vendor/leaflet.js','vendor/leaflet.css','manifest.webmanifest','icon-180.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('ichico-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
// GitHub Pagesの「10分間は使い回してよい」という指示を消す。残すと、更新後に開き直しても古い画面が出る
function fresh(r){const h=new Headers(r.headers);h.set('cache-control','no-cache');return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h})}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  u.search='';
  e.respondWith((async()=>{const c=await caches.open(C);
    try{const r=await fetch(e.request,{cache:'no-cache',signal:AbortSignal.timeout(4000)});if(r.ok){e.waitUntil(c.put(u.href,r.clone()));return fresh(r)}throw 0}
    catch{const r=await c.match(u.href);return r?fresh(r):Response.error()}})());
});
