// Cache Core 1.0.0: validated public data only; preserve legacy storage format.
const CacheCore=(()=>{
 const VERSION="1.0.0",rules=Object.freeze({report:{key:"3bepb-report:main:Состав полка.md",field:"markdown",ttl:0,cap:524288},history:{key:"3bepb-history-v1",field:"text",ttl:300000,cap:1572864}});
 function createCache({storage,clock=()=>Date.now(),validators={},reportKey=rules.report.key,event=()=>{},change=()=>{}}={}){
  const scopedRules={...rules,report:{...rules.report,key:reportKey}};
  const mem=new Map(),tickets=new WeakSet(),stats={hits:0,misses:0,memoryHits:0,diskHits:0,staleHits:0,invalid:0,writes:0,writeFailures:0,oversized:0,invalidations:0};let storageOK=true;
  const disk=()=>storage===undefined?localStorage:storage;
  const emit=code=>{try{event(code);}catch{}};const changed=()=>{try{change();}catch{}};
  const rule=k=>{if(!Object.hasOwn(scopedRules,k))throw Error("Unsupported public cache");return scopedRules[k];};
  const dateOK=s=>typeof s==="string"&&Number.isFinite(Date.parse(s))&&Date.parse(s)<=clock()+60000;
  function isFresh(k,saved){const age=clock()-Date.parse(saved);return dateOK(saved)&&age>=0&&age<rule(k).ttl;}
  function prepare(kind,raw){rule(kind);if(typeof raw!=="string"||typeof validators[kind]!=="function")throw Error("Invalid input");const value=validators[kind](raw);if(value==null)throw Error("Invalid data");const t=Object.freeze({kind,raw,value});tickets.add(t);return t;}
  function store(t){if(!tickets.has(t))throw Error("Unvalidated entry");tickets.delete(t);const {kind,raw,value}=t,r=rule(kind),saved=new Date(clock()).toISOString(),serialized=JSON.stringify({[r.field]:raw,saved}),bytes=serialized.length*2;
   if(bytes>r.cap){stats.oversized++;mem.delete(kind);emit("cache.oversized");changed();return {saved,persisted:false};}
   const e={value,saved,bytes,persisted:false};mem.set(kind,e);try{disk().setItem(r.key,serialized);storageOK=true;stats.writes++;e.persisted=true;}catch{storageOK=false;stats.writeFailures++;emit("cache.storage");}changed();return {saved,persisted:e.persisted};}
  function get(kind,{freshOnly=false}={}){const r=rule(kind);let e=mem.get(kind),layer="memory";
   if(!e){layer="disk";let raw;try{raw=disk().getItem(r.key);storageOK=true;}catch{storageOK=false;emit("cache.storage");}
    if(raw)try{if(raw.length*2>r.cap)throw Error("Oversized");const p=JSON.parse(raw);if(!dateOK(p.saved)||typeof p[r.field]!=="string")throw Error("Invalid metadata");const t=prepare(kind,p[r.field]);tickets.delete(t);e={value:t.value,saved:p.saved,bytes:raw.length*2,persisted:true};mem.set(kind,e);}catch{stats.invalid++;emit("cache.invalid");}}
   const fresh=e&&isFresh(kind,e.saved);if(!e||(freshOnly&&!fresh)){stats.misses++;changed();return null;}
   stats.hits++;if(layer==="memory")stats.memoryHits++;else stats.diskHits++;if(!fresh)stats.staleHits++;changed();return {value:e.value,saved:e.saved,fresh:!!fresh,layer,persisted:e.persisted};}
  function invalidate(k){rule(k);mem.delete(k);stats.invalidations++;changed();}
  function onStorage(key){for(const [k,r] of Object.entries(scopedRules))if(key===null||key===r.key)invalidate(k);}
  function snapshot(){return {...stats,storageOK,estimatedBytes:[...mem.values()].reduce((n,e)=>n+e.bytes,0),budgetBytes:2097152,entries:Object.fromEntries([...mem].map(([k,e])=>[k,{saved:e.saved,fresh:isFresh(k,e.saved),bytes:e.bytes,persisted:e.persisted}]))};}
  return Object.freeze({prepare,store,get,invalidate,onStorage,isFresh,snapshot});
 }
 const validators={report:raw=>{const report=PerformanceCore.measure("report.parse",()=>readReport(raw)),audit=PerformanceCore.measure("report.audit",()=>auditReport(report));if(audit.errors)throw Object.assign(Error("Report rejected"),{audit});return {report,audit};},history:raw=>parseHistory(raw)};
 const hooks={validators,event:code=>{try{JournalCore.record(code,"warning");}catch{}},change:()=>{try{document.dispatchEvent(new Event("cache-change"));}catch{}}};
 let c=createCache(hooks),configured=false;
 function configureReport(branch,path){if(configured)throw Error("Report cache already configured");if(!["main","experiment-analytics"].includes(branch)||!(path==="Состав полка.md"||/^Рабочие файлы\/Сортировка\/[а-яё-]+-(возрастание|убывание)\.md$/.test(path)))throw Error("Invalid report source");configured=true;c=createCache({...hooks,reportKey:"3bepb-report:"+branch+":"+path});}
 let initialized=false;function init(){if(!initialized){initialized=true;window.addEventListener("storage",e=>c.onStorage(e.key));}}
 return Object.freeze({VERSION,createCache,init,configureReport,...Object.fromEntries(["prepare","store","get","invalidate","onStorage","isFresh","snapshot"].map(k=>[k,(...args)=>k==="get"||k==="store"?PerformanceCore.measure(k==="get"?"cache.read":"cache.write",()=>c[k](...args)):c[k](...args)]))});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=CacheCore;
