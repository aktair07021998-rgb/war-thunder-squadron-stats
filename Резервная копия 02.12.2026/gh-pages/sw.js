// Manual interface updates. Keep the approved shell across worker upgrades.
const CACHE="3bepb-manual-shell-v1";
const ROOT=new URL("./",self.location.href);
const SHELL=new URL("index.html",ROOT).href;
const BOOT_VERSION="1.1.0";
const validVersion=v=>typeof v==="string"&&/^\d+\.\d+\.\d+$/.test(v);
function remote(name,version) {
  const url=new URL(name,ROOT);
  if(version)url.searchParams.set("v",version);
  url.searchParams.set("_",Date.now());
  return fetch(url.href,{cache:"no-store"});
}
async function verifiedShell(version) {
  const response=await remote("index.html",version);
  if(!response.ok)throw Error("Интерфейс ещё не опубликован");
  const body=await response.clone().text();
  const match=body.match(/<meta\s+name="app-version"\s+content="(\d+\.\d+\.\d+)"\s*\/?>/i);
  if(!match||match[1]!==version)throw Error("Версия интерфейса ещё не совпадает с опубликованной");
  return response;
}
async function latestVersion() {
  const response=await remote("version.json");
  if(!response.ok)throw Error("Не удалось проверить опубликованную версию");
  const info=await response.json();
  if(!validVersion(info.version))throw Error("Некорректная версия");
  return info.version;
}
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    if(!await cache.match(SHELL)){
      const version=await latestVersion();
      await cache.put(SHELL,await verifiedShell(version));
    }
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    // Only remove obsolete caches from the old, automatic-update implementation.
    for(const key of await caches.keys())if(key.startsWith("3bepb-shell-"))await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  if(event.request.mode!=="navigate"||new URL(event.request.url).origin!==ROOT.origin)return;
  const u=new URL(event.request.url);
  if(u.pathname!==ROOT.pathname&&u.pathname!==new URL(SHELL).pathname)return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const approved=await cache.match(SHELL);
    if(approved)return approved;
    // Storage was cleared: initialize from the currently published, verified release.
    try {
      const version=await latestVersion(), response=await verifiedShell(version);
      await cache.put(SHELL,response.clone());
      return response;
    } catch {return Response.error();}
  })());
});
let installing=false;
self.addEventListener("message",event=>{
  const data=event.data,port=event.ports?.[0];
  if(data?.type!=="INSTALL_APP_VERSION"||!port)return;
  event.waitUntil((async()=>{
    if(installing){port.postMessage({ok:false,error:"Обновление уже выполняется"});return;}
    installing=true;
    try{
      if(!validVersion(data.version)||await latestVersion()!==data.version)throw Error("Доступная версия изменилась. Проверьте обновления снова");
      const cache=await caches.open(CACHE);
      const response=await verifiedShell(data.version);
      await cache.put(SHELL,response);
      port.postMessage({ok:true,version:data.version});
    }catch(error){port.postMessage({ok:false,error:error.message||"Не удалось загрузить обновление"});}
    finally{installing=false;}
  })());
});