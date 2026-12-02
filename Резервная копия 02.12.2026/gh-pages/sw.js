const CACHE="3bepb-shell-v1.0.0";
const SHELL=new URL("./index.html",self.location.href).href;
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE).then(c=>c.add(new Request(SHELL,{cache:"reload"}))).then(()=>self.skipWaiting()));});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("3bepb-shell-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",event=>{
  if(event.request.mode!=="navigate"||new URL(event.request.url).origin!==self.location.origin)return;
  const u=new URL(event.request.url),scope=new URL("./",self.location.href);
  if(u.pathname!==scope.pathname&&u.pathname!==new URL(SHELL).pathname)return;
  event.respondWith((async()=>{try{const response=await fetch(event.request,{cache:"no-cache"});if(response.ok){const cache=await caches.open(CACHE);await cache.put(SHELL,response.clone());return response;}throw Error("network");}catch{const saved=await caches.match(SHELL);return saved||Response.error();}})());
});