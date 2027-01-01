
    "use strict";
    const repository = "aktair07021998-rgb/war-thunder-squadron-stats";
    
const AccountsCore=(()=>{
  const views=["member","officer","guest"];
  const query=new URLSearchParams(location.search);
  const role=views.includes(query.get("demo"))?query.get("demo"):"member";
  function switchPreview(value){
    const u=new URL(location.href);
    if(value==="pending")u.searchParams.set("confirm","1");else u.searchParams.delete("confirm");
    u.searchParams.set("demo",views.includes(value)?value:"member");
    if(document.getElementById("app-help").open)u.hash="app-help";
    location.replace(u);
    return true;
  }
  function init(){
    const get=id=>document.getElementById(id);
    get("demo-view").value=role==="member"&&query.get("confirm")==="1"?"pending":role;
    get("demo-view").addEventListener("change",e=>switchPreview(e.target.value));
    const showHelp=()=>{
      get("app-help").open=true;
      get("app-help").scrollIntoView({block:"start"});
      get("app-help").querySelector("summary").focus({preventScroll:true});
    };
    get("demo-help").addEventListener("click",showHelp);
    if(location.hash==="#app-help")showHelp();
    get("account-form").addEventListener("submit",e=>e.preventDefault());
  }
  const prefs=new Map();
  const read=k=>prefs.get(k)||null,save=(k,v)=>{prefs.set(k,v);return true;};
  return Object.freeze({
    init,hasSession:()=>false,verifySession:async()=>true,profileName:()=>"Демо",isCurrentActor:()=>false,
    restoreUrl:()=>new URLSearchParams(location.search),saveUrl:()=>true,
    previewRole:()=>role,switchPreview,
    rpc:async name=>{
      // A local fixture for AccessCore.effective. Only demo roles are selectable.
      if(name==="squadron_my_access")return {role:"owner",permissions:[]};
      throw Error("Серверные действия в демо отключены.");
    },
    publicRoster:(source=measurementSnapshot)=>({schema:1,members:RosterCore.seedFromReport(source)}),
    getAppearance:()=>read("style"),setAppearance:(_,x)=>save("style",x),
    getWorkspace:()=>read("workspace"),setWorkspace:(_,x)=>save("workspace",x),
    getNotificationPrefs:()=>read("notice"),setNotificationPrefs:(_,x)=>save("notice",x),
    getModules:()=>read("modules"),setModules:x=>save("modules",JSON.stringify(x)),
    getAvatar:()=>null,setAvatar:()=>false
  });
})();

    const query = AccountsCore.restoreUrl();
    const appMode = false;
    document.getElementById("release-mode").textContent="Тест";
    const analytics = query.get("view") === "analytics";
    const compact = query.get("layout") === "compact";
    if (compact) document.querySelector("main").classList.add("compact");
    const branch = analytics ? "experiment-analytics" : "main";
    const legacy = { rank: "звание", rb: "рб-за-месяц", sb: "сб-за-месяц", "from-rb": "рб-первый-замер",
                     "from-sb": "сб-первый-замер", "to-rb": "рб-второй-замер", "to-sb": "сб-второй-замер" };
    const previousKey = legacy[query.get("sort")];
    const requested = query.get("order") || (typeof previousKey === "string" ?
      previousKey + (query.get("dir") === "asc" ? "-возрастание" : "-убывание") : "");
    let order = requested === "alphabet" || /^[а-яё-]+-(возрастание|убывание)$/.test(requested) ? requested : "";
    const path = "Состав полка.md";
    const encoded = path.split("/").map(encodeURIComponent).join("/");
    const testReportUrl = "./measurements/2026-12-29/" + encoded;
    document.getElementById("source").href = testReportUrl;

    function updateViewNav() {
      for (const [id, mode] of [["phone-view","compact"],["pc-view",""]]) {
        const url = new URL(location.href); url.hash = "";
        if (mode) url.searchParams.set("layout",mode); else url.searchParams.delete("layout");
        document.getElementById(id).href = url.href;
      }
    }
    updateViewNav();
    const backTop = document.getElementById("back-top");
    function checkScroll() { const hidden=window.scrollY<600;if(backTop.hidden!==hidden)backTop.hidden=hidden; }
    window.addEventListener("scroll",checkScroll,{passive:true});
    backTop.addEventListener("click",()=>window.scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}));
    checkScroll();

    function viewLink(ordering) {
      const url = new URL(location.pathname, location.origin);url.searchParams.set("demo",AccountsCore.previewRole());
      if (compact) url.searchParams.set("layout", "compact");
      if (appMode) url.searchParams.set("mode","app"); else if(query.get("mode")==="web")url.searchParams.set("mode","web");
      if (analytics) url.searchParams.set("view", "analytics");
      url.searchParams.set("order", ordering||"default");
      url.searchParams.set("show", "1");
      for (const key of ["q", "rank-filter", "new-only", "density", "activity", "focus"]) if (query.get(key)) url.searchParams.set(key, query.get(key));
      return url.href;
    }

    function node(tag, text) {
      const el = document.createElement(tag);
      if (text !== undefined) el.textContent = text;
      return el;
    }

    /* BEGIN BUNDLED MODULES */
// Performance Core 1.0.0 — local, bounded, allowlisted measurements only.
const PerformanceCore=(()=>{
  const VERSION="1.0.0", LIMIT=128, HISTORY=20, KEY="3bepb-analytics-test-performance-v1";
  const names=Object.freeze(["startup.bootstrap","startup.accounts","startup.access","startup.interface","startup.staff","startup.report","startup.workspace","startup.navigation","report.fetch","report.body","report.parse","report.audit","report.render","report.features","report.cache","network.account","network.rpc","network.queue","network.transport","scheduler.wait","scheduler.run","recovery.run","render.commit","cache.read","cache.write","release.check","release.install","roster.draw"]);
  const allowed=new Set(names), buckets=new Map(), active=new WeakMap(), listeners=new Set();
  const clock=typeof performance!=="undefined"&&typeof performance.now==="function"?()=>performance.now():null;
  let observer=null, longTasks=null, started=false, historySaved=false;
  const finite=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
  function now(){try{const n=clock?.();return finite(n)?n:null;}catch{return null;}}
  function record(name,ms,status="ok"){if(!allowed.has(name)||!finite(ms)||!["ok","error","http-error"].includes(status))return false;
    let b=buckets.get(name);if(!b){b={count:0,errors:0,values:[],last:null};buckets.set(name,b);}
    b.count++;if(status!=="ok")b.errors++;b.last=ms;b.values.push(ms);if(b.values.length>LIMIT)b.values.shift();for(const fn of listeners){try{fn({name,ms,status});}catch{}}return true;}
  function subscribe(fn){if(typeof fn!=="function")return ()=>{};listeners.add(fn);return ()=>listeners.delete(fn);}
  function begin(name){const t=now();if(!allowed.has(name)||t===null)return null;const token={};active.set(token,{name,t});return token;}
  function end(token,status="ok"){if(!token||!active.has(token))return false;const {name,t}=active.get(token);active.delete(token);const finish=now();return finish!==null&&record(name,finish-t,status);}
  function measure(name,fn){const t=begin(name);try{const v=fn();end(t);return v;}catch(e){end(t,"error");throw e;}}
  async function measureAsync(name,fn,classify){const t=begin(name);try{const v=await fn();let status="ok";try{if(classify&&classify(v)===false)status="http-error";}catch{}end(t,status);return v;}catch(e){end(t,"error");throw e;}}
  function percentile(a,p){return a[Math.max(0,Math.ceil(a.length*p)-1)]??null;}
  const round=n=>n===null?null:Math.round(n*1000)/1000;
  function latest(name){return round(buckets.get(name)?.last??null);}
  function snapshot(){const operations={};for(const [name,b] of buckets){if(b.stats?.count!==b.count){
    const sorted=b.values.slice().sort((x,y)=>x-y);
    b.stats={count:b.count,errors:b.errors,samples:sorted.length,lastMs:round(b.last),medianMs:round(percentile(sorted,.5)),p95Ms:round(percentile(sorted,.95))};
   }
   operations[name]={...b.stats};}
    return {version:VERSION,clockAvailable:!!clock,longTasks:longTasks?{...longTasks}:null,operations};}
  function init(){if(started)return;started=true;try{if(typeof PerformanceObserver==="undefined"||!PerformanceObserver.supportedEntryTypes?.includes("longtask"))return;longTasks={count:0,totalMs:0,maxMs:0};observer=new PerformanceObserver(list=>{for(const e of list.getEntries()){if(!finite(e.duration))continue;longTasks.count++;longTasks.totalMs+=e.duration;longTasks.maxMs=Math.max(longTasks.maxMs,e.duration);}});observer.observe({type:"longtask",buffered:true});}catch{longTasks=null;observer=null;}}
  function stop(){try{observer?.disconnect();}catch{}observer=null;}
  function navigationReady(){const t=now();try{if(t!==null&&performance.getEntriesByType("navigation").length)record("startup.navigation",t);}catch{}}
  function cleanEntry(x){if(!x||typeof x.build!=="string"||!/^[A-Za-z0-9._-]{1,64}$/.test(x.build)||!["app","web"].includes(x.mode)||!["online","cache","failed","unknown"].includes(x.source)||typeof x.at!=="string"||!Number.isFinite(Date.parse(x.at)))return null;const operations={};for(const name of names){const m=x.operations?.[name];if(m&&Number.isSafeInteger(m.count)&&m.count>0&&Number.isSafeInteger(m.errors)&&m.errors>=0&&m.errors<=m.count&&Number.isSafeInteger(m.samples)&&m.samples>0&&m.samples<=LIMIT&&m.samples<=m.count&&[m.lastMs,m.medianMs,m.p95Ms].every(finite))operations[name]={count:m.count,errors:m.errors,samples:m.samples,lastMs:m.lastMs,medianMs:m.medianMs,p95Ms:m.p95Ms};}return {build:x.build,mode:x.mode,source:x.source,at:x.at,operations};}
  function history(){try{const raw=localStorage.getItem(KEY);if(!raw||raw.length>262144)return [];const entries=JSON.parse(raw);return Array.isArray(entries)?entries.slice(-HISTORY).map(cleanEntry).filter(Boolean):[];}catch{return [];}}
  function saveStartup(build,mode,source){if(historySaved)return false;const item=cleanEntry({build,mode,source,at:new Date().toISOString(),operations:snapshot().operations});if(!item)return false;try{const next=[...history(),item].slice(-HISTORY);localStorage.setItem(KEY,JSON.stringify(next));historySaved=true;return true;}catch{return false;}}
  return Object.freeze({VERSION,init,stop,record,subscribe,begin,end,measure,measureAsync,latest,snapshot,navigationReady,history,saveStartup});
})();

// Network Core 1.0.0: bounded foreground transport; no persisted requests or credentials.
const NetworkCore=(()=>{
 const VERSION="1.0.0",ROOT="aktair07021998-rgb/war-thunder-squadron-stats";
 const err=(code)=>Object.assign(Error(code),{name:code==="cancelled"||code==="timeout"?"AbortError":"NetworkError",code});
 const defaultClock=()=>typeof performance!=="undefined"?performance.now():Date.now();
 function createManager({fetcher=(...a)=>fetch(...a),clock=defaultClock,limit=4,maxPending=64,observe=()=>{},event=()=>{},change=()=>{},online=()=>typeof navigator==="undefined"||navigator.onLine!==false}={}){
  const queue=[],jobs=new Set(),flights=new Map(),sources={};let active=0,noncritical=0,seq=0;
  const stats={submitted:0,attempts:0,joined:0,completed:0,failed:0,cancelled:0,timeouts:0,retries:0,rejected:0,peakActive:0,peakQueued:0};
  const notify=(name,ms,status="ok")=>{try{observe(name,Math.max(0,ms),status);}catch{}};
  const signalEvent=code=>{try{event(code);}catch{}};let changePending=false;const changed=()=>{if(changePending)return;changePending=true;Promise.resolve().then(()=>{changePending=false;try{change();}catch{}});};
  function publicKey(url,opts,kind){
   if(!["report","history"].includes(kind)||String(opts.method||"GET").toUpperCase()!=="GET"||opts.body!=null||opts.credentials!=="omit")return null;
   try{const u=new URL(url),h=new Headers(opts.headers||{});if([...h.keys()].some(k=>k!=="accept")||u.username||u.password||u.hash)return null;
    const p=decodeURIComponent(u.pathname);const raw=u.origin==="https://raw.githubusercontent.com"&&p.startsWith("/"+ROOT+"/refs/heads/main/")&&!u.search;
    const api=u.origin==="https://api.github.com"&&p==="/repos/"+ROOT+"/contents/Состав полка.md"&&u.search==="?ref=main";
    if(kind==="report"&&!(raw&&p.endsWith("/Состав полка.md")||api)||kind==="history"&&!(raw&&p.endsWith("/Рабочие файлы/История замеров.csv")))return null;
    if(Object.keys(opts).some(k=>!["method","headers","credentials","cache","signal"].includes(k)))return null;
    return kind+"|"+u.href+"|"+(h.get("accept")||"")+"|"+(opts.cache||"default");
   }catch{return null;}
  }
  function finish(j,value,error){
   if(j.done)return;j.done=true;clearTimeout(j.timer);jobs.delete(j);if(j.key&&flights.get(j.key)===j)flights.delete(j.key);
   const i=queue.indexOf(j);if(i>=0)queue.splice(i,1);
   if(j.running){active--;if(j.priority!==0)noncritical--;}
   if(error){if(error.code==="timeout"){stats.timeouts++;signalEvent("network.timeout");}else if(error.code!=="cancelled"&&error.code!=="stale"){stats.failed++;signalEvent("network.failure");}}
   else{stats.completed++;if(!value.ok)stats.failed++;}
   for(const c of j.consumers){c.signal?.removeEventListener("abort",c.abort);error?c.reject(error):c.resolve(value);}j.consumers.clear();pump();changed();
  }
  function abortJob(j,code){if(j.done)return;j.reason=code;j.controller.abort();finish(j,null,err(code));}
  function subscribe(j,signal){return new Promise((resolve,reject)=>{
    const c={resolve,reject,signal,abort:null};c.abort=()=>{if(!j.consumers.delete(c))return;signal?.removeEventListener("abort",c.abort);stats.cancelled++;reject(err("cancelled"));if(!j.consumers.size)abortJob(j,"cancelled");};
    j.consumers.add(c);if(signal?.aborted)c.abort();else signal?.addEventListener("abort",c.abort,{once:true});
   });}
  function delay(j,ms){return new Promise((resolve,reject)=>{const s=j.controller.signal;if(s.aborted){reject(err(j.reason||"cancelled"));return;}const abort=()=>{clearTimeout(t);reject(err(j.reason||"cancelled"));};const t=setTimeout(()=>{s.removeEventListener("abort",abort);resolve();},ms);s.addEventListener("abort",abort,{once:true});});}
  async function execute(j){
   const {controller,kind,opts}=j;let value;
   try{
    if(j.guard&&!j.guard())throw err("stale");
    if(!online())throw err("offline");
    for(let n=0;;n++){
     if(controller.signal.aborted)throw err(j.reason||"cancelled");
     if(j.guard&&!j.guard())throw err("stale");
     const begin=clock();stats.attempts++;
     try{
      const response=await fetcher(j.url,{...opts,signal:controller.signal});
      const headerTime=clock()-begin;
      if(j.metric)notify(j.metric,headerTime,response.ok?"ok":"http-error");
      const bodyStart=clock();const body=await response.text();
      if(j.done)return;
      if(j.bodyMetric&&response.ok)notify(j.bodyMetric,clock()-bodyStart);
      notify("network.transport",clock()-begin,response.ok?"ok":"http-error");
      sources[kind]={status:response.ok?"ok":response.status===429?"rate-limit":response.status===401||response.status===403?"denied":response.status>=500?"server":"http",at:Date.now()};
      value=Object.freeze({ok:response.ok,status:response.status,text:()=>Promise.resolve(body),json:()=>Promise.resolve().then(()=>JSON.parse(body))});
      if(!(j.retry&&n===0&&[502,503,504].includes(response.status)))break;
     }catch(e){if(j.done)return;if(controller.signal.aborted)throw err(j.reason||"cancelled");
      if(j.metric)notify(j.metric,clock()-begin,"error");notify("network.transport",clock()-begin,"error");sources[kind]={status:"transport",at:Date.now()};
      if(!(j.retry&&n===0&&e instanceof TypeError))throw err("transport");
     }
     stats.retries++;signalEvent("network.retry");await delay(j,250);
    }
    if(j.guard&&!j.guard())throw err("stale");
    finish(j,value,null);
   }catch(e){if(!j.done)finish(j,null,e?.code?e:err("transport"));}
  }
  function pump(){for(;;){if(active>=limit)return;const eligible=queue.filter(j=>!j.done&&(j.priority===0||noncritical<Math.max(1,limit-1))).sort((a,b)=>a.priority-b.priority||a.seq-b.seq);const j=eligible[0];if(!j)return;queue.splice(queue.indexOf(j),1);j.running=true;active++;if(j.priority!==0)noncritical++;stats.peakActive=Math.max(stats.peakActive,active);notify("network.queue",clock()-j.queued);void execute(j);}}
  function request(url,opts={},policy={}){
   stats.submitted++;const kind=["report","history","release","account","rpc","activity"].includes(policy.kind)?policy.kind:"account";
   if(opts.signal?.aborted){stats.cancelled++;return Promise.reject(err("cancelled"));}
   const key=publicKey(url,opts,kind);const existing=key&&flights.get(key);
   if(existing&&!existing.done&&existing.consumers.size<32){stats.joined++;changed();return subscribe(existing,opts.signal);}
   const priority=Number.isInteger(policy.priority)&&policy.priority>=0&&policy.priority<=3?policy.priority:1;
   // Reserve admission capacity for authorization even during a normal-priority flood.
   if(jobs.size>=maxPending||(priority!==0&&[...jobs].filter(j=>j.priority!==0).length>=Math.max(1,maxPending-1))){stats.rejected++;changed();return Promise.reject(err("queue-full"));}
   const timeout=Math.min(30000,Math.max(1,Number(policy.timeoutMs)||8000));
   const j={url,opts:{...opts},kind,key,priority,metric:policy.metric,bodyMetric:policy.bodyMetric,guard:typeof policy.guard==="function"?policy.guard:null,retry:!!key&&kind==="history"&&policy.retry===true,queued:clock(),seq:seq++,controller:new AbortController(),consumers:new Set(),done:false,running:false,timer:null};
   jobs.add(j);if(key)flights.set(key,j);queue.push(j);stats.peakQueued=Math.max(stats.peakQueued,queue.length);j.timer=setTimeout(()=>abortJob(j,"timeout"),timeout);const p=subscribe(j,opts.signal);pump();changed();return p;
  }
  function snapshot(){return {...stats,active,queued:queue.length,sources:Object.fromEntries(Object.entries(sources).map(([k,v])=>[k,{...v}]))};}
  return Object.freeze({request,snapshot});
 }
 const manager=createManager({change:()=>{try{document.dispatchEvent(new Event("network-change"));}catch{}},observe:(n,ms,s)=>{try{PerformanceCore.record(n,ms,s);}catch{}},event:code=>{try{JournalCore.record(code,code==="network.retry"?"warning":"error");}catch{}}});
 return Object.freeze({VERSION,createManager,init:()=>{},request:manager.request,snapshot:manager.snapshot});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=NetworkCore;

// Cache Core 1.1.0: validated public data only; preserve legacy storage format.
const CacheCore=(()=>{
 const VERSION="1.1.0",rules=Object.freeze({report:{key:"3bepb-analytics-test-report-20261229:main:Состав полка.md",field:"markdown",ttl:0,cap:524288},history:{key:"3bepb-analytics-test-history-20261229",field:"text",ttl:300000,cap:1572864}});
 function createCache({storage,clock=()=>Date.now(),reuseReport=false,validators={},reportKey=rules.report.key,event=()=>{},change=()=>{}}={}){
  const scopedRules={...rules,report:{...rules.report,key:reportKey}};
  const mem=new Map(),tickets=new WeakSet(),rejectedDisk=new Map(),stats={hits:0,misses:0,memoryHits:0,diskHits:0,staleHits:0,invalid:0,writes:0,writeFailures:0,oversized:0,invalidations:0};let storageOK=true;
  const disk=()=>storage===undefined?localStorage:storage;
  const emit=code=>{try{event(code);}catch{}};let changePending=false;const changed=()=>{if(changePending)return;changePending=true;Promise.resolve().then(()=>{changePending=false;try{change();}catch{}});};
  const rule=k=>{if(!Object.hasOwn(scopedRules,k))throw Error("Unsupported public cache");return scopedRules[k];};
  const dateOK=s=>typeof s==="string"&&Number.isFinite(Date.parse(s))&&Date.parse(s)<=clock()+60000;
  function isFresh(k,saved){const age=clock()-Date.parse(saved);return dateOK(saved)&&age>=0&&age<rule(k).ttl;}
  function freezeReport(data){
   if(!data||typeof data!=="object")return;
   for(const key of Object.keys(data))freezeReport(data[key]);
   Object.freeze(data);
  }
  function prepare(kind,raw){rule(kind);if(typeof raw!=="string"||typeof validators[kind]!=="function")throw Error("Invalid input");const cached=kind==="report"&&reuseReport?mem.get(kind):null;
   // A storage read never skips validation. Reuse only an identical, immutable in-memory report.
   const value=cached&&cached.raw===raw?cached.value:validators[kind](raw);
   if(value==null)throw Error("Invalid data");
   if(kind==="report"&&reuseReport&&value!==cached?.value)freezeReport(value);
   const t=Object.freeze({kind,raw,value});tickets.add(t);return t;}
  function store(t){if(!tickets.has(t))throw Error("Unvalidated entry");tickets.delete(t);const {kind,raw,value}=t,r=rule(kind),saved=new Date(clock()).toISOString(),serialized=JSON.stringify({[r.field]:raw,saved}),bytes=serialized.length*2;
   if(bytes>r.cap){stats.oversized++;mem.delete(kind);emit("cache.oversized");changed();return {saved,persisted:false};}
   const e={value,raw:reuseReport&&kind==="report"?raw:null,saved,bytes,persisted:false};rejectedDisk.delete(kind);mem.set(kind,e);try{disk().setItem(r.key,serialized);storageOK=true;stats.writes++;e.persisted=true;}catch{storageOK=false;stats.writeFailures++;emit("cache.storage");}changed();return {saved,persisted:e.persisted};}
  function get(kind,{freshOnly=false}={}){const r=rule(kind);let e=mem.get(kind),layer="memory";
   if(!e){layer="disk";let raw;try{raw=disk().getItem(r.key);storageOK=true;}catch{storageOK=false;emit("cache.storage");}
    if(raw&&rejectedDisk.get(kind)!==true)try{if(raw.length*2>r.cap)throw Error("Oversized");const p=JSON.parse(raw);if(!dateOK(p.saved)||typeof p[r.field]!=="string")throw Error("Invalid metadata");const t=prepare(kind,p[r.field]);tickets.delete(t);e={value:t.value,raw:reuseReport&&kind==="report"?t.raw:null,saved:p.saved,bytes:raw.length*2,persisted:true};mem.set(kind,e);}catch{rejectedDisk.set(kind,true);stats.invalid++;emit("cache.invalid");}}
   const fresh=e&&isFresh(kind,e.saved);if(!e||(freshOnly&&!fresh)){stats.misses++;changed();return null;}
   stats.hits++;if(layer==="memory")stats.memoryHits++;else stats.diskHits++;if(!fresh)stats.staleHits++;changed();return {value:e.value,saved:e.saved,fresh:!!fresh,layer,persisted:e.persisted};}
  function invalidate(k){rule(k);mem.delete(k);rejectedDisk.delete(k);stats.invalidations++;changed();}
  function onStorage(key){for(const [k,r] of Object.entries(scopedRules))if(key===null||key===r.key)invalidate(k);}
  function snapshot(){return {...stats,storageOK,estimatedBytes:[...mem.values()].reduce((n,e)=>n+e.bytes,0),budgetBytes:2097152,entries:Object.fromEntries([...mem].map(([k,e])=>[k,{saved:e.saved,fresh:isFresh(k,e.saved),bytes:e.bytes,persisted:e.persisted}]))};}
  return Object.freeze({prepare,store,get,invalidate,onStorage,isFresh,snapshot});
 }
 const validators={report:raw=>{const report=PerformanceCore.measure("report.parse",()=>readReport(raw)),audit=PerformanceCore.measure("report.audit",()=>auditReport(report));if(audit.errors)throw Object.assign(Error("Report rejected"),{audit});RosterCore.seedFromReport(report);return {report,audit};},history:raw=>parseHistory(raw)};
 const hooks={validators,reuseReport:true,event:code=>{try{JournalCore.record(code,"warning");}catch{}},change:()=>{try{document.dispatchEvent(new Event("cache-change"));}catch{}}};
 let c=createCache(hooks),configured=false;
 function configureReport(branch,path){if(configured)throw Error("Report cache already configured");if(!["main","experiment-analytics"].includes(branch)||!(path==="Состав полка.md"||/^Рабочие файлы\/Сортировка\/[а-яё-]+-(возрастание|убывание)\.md$/.test(path)))throw Error("Invalid report source");configured=true;c=createCache({...hooks,reportKey:"3bepb-analytics-test-report-20261229:"+branch+":"+path});}
 let initialized=false;function init(){if(!initialized){initialized=true;window.addEventListener("storage",e=>c.onStorage(e.key));}}
 return Object.freeze({VERSION,createCache,init,configureReport,...Object.fromEntries(["prepare","store","get","invalidate","onStorage","isFresh","snapshot"].map(k=>[k,(...args)=>k==="get"||k==="store"?PerformanceCore.measure(k==="get"?"cache.read":"cache.write",()=>c[k](...args)):c[k](...args)]))});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=CacheCore;

// Scheduler Core 1.0.0 — one foreground timer, bounded lanes, no background catch-up storm.
const SchedulerCore=(()=>{
 const VERSION="1.0.0";
 function createScheduler({clock=()=>Date.now(),setTimer=(fn,ms)=>setTimeout(fn,ms),clearTimer=t=>clearTimeout(t),visible=()=>!document.hidden,online=()=>navigator.onLine!==false,observe=()=>{},event=()=>{},onChange=()=>{}}={}){
  const tasks=new Map(),stats={started:0,completed:0,errors:0,coalesced:0,cancelled:0,wakes:0,peakRunning:0};let timer=null,enabled=false,pumping=false;
  const changed=()=>{try{onChange();}catch{}},metric=(n,t,s="ok")=>{try{observe(n,Math.max(0,t),s);}catch{}};
  const notify=code=>{try{event(code);}catch{}};
  const eligible=t=>{try{return enabled&&visible()&&online()&&t.allowed();}catch{return false;}};
  function disarm(){if(timer!==null){clearTimer(timer);timer=null;}}
  function arm(){disarm();if(!enabled||!visible()||!online())return;let critical=false,normal=false;for(const t of tasks.values())if(t.running){if(t.priority===0)critical=true;else normal=true;}let earliest=Infinity;for(const t of tasks.values())if(!t.running&&eligible(t)&&t.due!==null&&(t.priority===0?!critical:!normal))earliest=Math.min(earliest,t.due);
   if(earliest!==Infinity)timer=setTimer(()=>{timer=null;pump();},Math.max(0,earliest-clock()));}
  function pump(){if(pumping)return;pumping=true;try{disarm();if(!enabled||!visible()||!online())return;
   const now=clock(),ready=[...tasks.values()].filter(t=>!t.running&&t.due!==null&&t.due<=now&&eligible(t)).sort((a,b)=>a.priority-b.priority||a.due-b.due);
   for(const t of ready){if([...tasks.values()].some(x=>x.running&&(x.priority===0)===(t.priority===0)))continue;
    const due=t.due;t.due=null;t.running=true;const start=clock(),epoch=t.epoch;stats.started++;t.runs++;stats.peakRunning=Math.max(stats.peakRunning,[...tasks.values()].filter(x=>x.running).length);metric("scheduler.wait",start-due);
    Promise.resolve().then(()=>{if(epoch!==t.epoch||!eligible(t))return;return t.run();}).then(()=>{stats.completed++;metric("scheduler.run",clock()-start);},()=>{stats.errors++;t.errors++;metric("scheduler.run",clock()-start,"error");notify("scheduler.failure");}).finally(()=>{t.running=false;if(tasks.get(t.id)===t&&t.due===null&&t.interval&&epoch===t.epoch)t.due=clock()+t.interval;changed();pump();});
   }
  }finally{pumping=false;arm();changed();}}
  function register(id,{run,interval=0,priority=2,allowed=()=>true,resume=false,dropOnPause=false}={}){if(!/^[a-z][a-z0-9.-]{0,40}$/.test(id)||tasks.has(id)||tasks.size>=32||typeof run!=="function"||!Number.isFinite(interval)||interval<0||!Number.isInteger(priority)||priority<0||priority>3)throw Error("Invalid task");tasks.set(id,{id,run,interval,priority,allowed,resume,dropOnPause,due:interval?clock()+interval:null,running:false,epoch:0,runs:0,errors:0});arm();}
  function trigger(id,delay=0){const t=tasks.get(id);if(!t)return false;if(t.due!==null||t.running)stats.coalesced++;t.due=clock()+Math.max(0,Number(delay)||0);arm();changed();return true;}
  function cancel(id){const t=tasks.get(id);if(!t)return false;t.epoch++;t.due=null;stats.cancelled++;arm();changed();return true;}
  function wake(){stats.wakes++;if(!visible()||!online()){for(const t of tasks.values())if(t.dropOnPause&&t.due!==null){t.due=null;stats.cancelled++;}disarm();changed();return;}
   for(const t of tasks.values())if(t.resume&&eligible(t)){if(t.running||t.due!==null&&t.due<=clock())stats.coalesced++;t.due=clock();}arm();changed();}
  function start(){if(enabled)return;enabled=true;arm();}
  function stop(){enabled=false;disarm();for(const t of tasks.values()){t.epoch++;t.due=null;}changed();}
  function snapshot(){const list=[...tasks.values()].map(t=>({id:t.id,priority:t.priority,intervalMs:t.interval,state:t.running?"running":!eligible(t)?"paused":t.due!==null?"waiting":"idle",runs:t.runs,errors:t.errors}));return {...stats,timerActive:timer!==null,running:list.filter(t=>t.state==="running").length,waiting:list.filter(t=>t.state==="waiting").length,paused:list.filter(t=>t.state==="paused").length,tasks:list};}
  return Object.freeze({register,trigger,cancel,wake,start,stop,snapshot});
 }
 let initialized=false;const manager=createScheduler({observe:(n,t,s)=>{try{PerformanceCore.record(n,t,s);}catch{}},event:code=>{try{JournalCore.record(code,"error");}catch{}},onChange:()=>{try{document.dispatchEvent(new Event("scheduler-change"));}catch{}}});
 function init(){if(initialized)return;initialized=true;manager.start();document.addEventListener("visibilitychange",manager.wake);window.addEventListener("online",manager.wake);window.addEventListener("offline",manager.wake);}
 return Object.freeze({VERSION,createScheduler,init,...manager});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=SchedulerCore;

// Recovery Core 1.0.0 — only public report recovery; no private actions or automatic page reload.
const RecoveryCore=(()=>{
 const VERSION="1.0.0",DELAYS=[2000,15000,60000];
 function createRecovery({clock=()=>Date.now(),schedule=()=>{},eligible=()=>true,probe=async()=>null,apply=async()=>false,change=()=>{},event=()=>{},observe=()=>{}}={}){
  const sources={raw:{failures:0,until:0,last:"unknown"},api:{failures:0,until:0,last:"unknown"}};
  let state="idle",attempts=0,successes=0,failures=0,blocked=0,nextAt=null,running=false,reason="none";
  const emit=code=>{try{event(code);}catch{}},update=()=>{try{change();}catch{}};
  function canAttempt(source){return Object.hasOwn(sources,source)&&sources[source].until<=clock();}
  function note(source,outcome){if(!Object.hasOwn(sources,source)||!["ok","offline","timeout","transport","server","rate-limit","denied","http","invalid"].includes(outcome))return;
   const s=sources[source];s.last=outcome;if(outcome==="ok"){s.failures=0;s.until=0;}else if(outcome!=="offline"){s.failures++;if(outcome==="rate-limit"||outcome==="denied")s.until=clock()+120000;else if(s.failures>=2)s.until=clock()+60000;}update();}
  function queue(delay){state="waiting";nextAt=clock()+delay;schedule(delay);update();}
  function degrade(why){if(state!=="idle")return false;reason=why==="cache"?"cache":"failed";queue(DELAYS[0]);emit("recovery.waiting");return true;}
  function isPending(){return state==="waiting"&&!running&&eligible();}
  async function run(){if(!isPending())return false;
   if(nextAt!==null&&clock()<nextAt){schedule(nextAt-clock());return false;}
   if(!Object.keys(sources).some(canAttempt)){blocked++;queue(Math.max(1000,Math.min(...Object.values(sources).map(x=>x.until))-clock()));emit("recovery.blocked");return false;}
   if(attempts>=DELAYS.length){state="exhausted";nextAt=null;update();return false;}
   running=true;state="running";nextAt=null;attempts++;const start=clock();update();emit("recovery.attempt");
   let outcome=false;try{const result=await probe();if(result&&eligible())outcome=await apply(result);}catch{}
   running=false;try{observe("recovery.run",Math.max(0,clock()-start),outcome?"ok":"error");}catch{}
   if(outcome==="recovered"||outcome==="available"){successes++;state=outcome;emit(outcome==="recovered"?"recovery.success":"recovery.available");}
   else{failures++;emit("recovery.failure");if(attempts>=DELAYS.length){state="exhausted";nextAt=null;emit("recovery.exhausted");}else queue(DELAYS[attempts]);}update();return !!outcome;
  }
  function snapshot(){return {state,reason,attempts,successes,failures,blocked,nextAt,maxAttempts:DELAYS.length,sources:Object.fromEntries(Object.entries(sources).map(([k,v])=>[k,{...v,open:v.until>clock()}]))};}
  return Object.freeze({degrade,run,canAttempt,note,isPending,snapshot});
 }
 let manager=null;
 function init({probe,apply}){if(manager)return;manager=createRecovery({probe,apply,eligible:()=>navigator.onLine!==false&&!document.hidden,schedule:ms=>SchedulerCore.trigger("recovery.report",ms),change:()=>{try{document.dispatchEvent(new Event("recovery-change"));}catch{}},event:code=>{try{JournalCore.record(code,code==="recovery.success"||code==="recovery.available"?"ok":code==="recovery.failure"||code==="recovery.exhausted"?"warning":"info");}catch{}},observe:(n,t,s)=>{try{PerformanceCore.record(n,t,s);}catch{}}});
  SchedulerCore.register("recovery.report",{run:manager.run,priority:2,allowed:manager.isPending});}
 return Object.freeze({VERSION,createRecovery,init,degrade:why=>manager?.degrade(why),canAttempt:source=>manager?.canAttempt(source)??true,note:(...a)=>manager?.note(...a),snapshot:()=>manager?.snapshot()??{state:"idle",attempts:0,successes:0,failures:0,blocked:0,maxAttempts:3,sources:{}}});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=RecoveryCore;

// Render Core 1.1.0 — viewport-aware cards, keyed list updates and coalesced search input.
const RenderCore=(()=>{
 const VERSION="1.1.0";
 function createRenderer({setTimer=(fn,ms)=>setTimeout(fn,ms),clearTimer=t=>clearTimeout(t),clock=()=>typeof performance!=="undefined"?performance.now():Date.now(),observe=()=>{},event=()=>{},change=()=>{},limit=256}={}){
  const pending=new Map(),pool=new Map(),keys=new Map();const stats={requested:0,coalesced:0,cancelled:0,drawn:0,skipped:0,created:0,reused:0,invalidations:0,errors:0};
  let notifyPending=false;const notify=()=>{if(notifyPending)return;notifyPending=true;Promise.resolve().then(()=>{notifyPending=false;try{change();}catch{}});};
  function cancel(id){const p=pending.get(id);if(!p)return false;clearTimer(p.timer);pending.delete(id);stats.cancelled++;notify();return true;}
  function run(p){try{p.fn();}catch(e){stats.errors++;try{event("render.failure");}catch{}throw e;}finally{notify();}}
  function request(id,fn,delay=80){stats.requested++;if(pending.has(id)){cancel(id);stats.coalesced++;}if(pending.size>=16)throw Error("Render queue full");const p={fn,timer:null};p.timer=setTimer(()=>{if(pending.get(id)!==p)return;pending.delete(id);try{run(p);}catch{}},Math.max(0,delay));pending.set(id,p);notify();}
  function flush(id){const p=pending.get(id);if(!p)return false;clearTimer(p.timer);pending.delete(id);run(p);return true;}
  function draw(id,key,fn){if(keys.get(id)===key){stats.skipped++;notify();return false;}const t=clock();try{fn();keys.set(id,key);stats.drawn++;try{observe("render.commit",Math.max(0,clock()-t),"ok");}catch{}return true;}catch(e){keys.delete(id);stats.errors++;try{observe("render.commit",Math.max(0,clock()-t),"error");event("render.failure");}catch{}throw e;}finally{notify();}}
  function reuse(key,make){if(pool.has(key)){const n=pool.get(key);pool.delete(key);pool.set(key,n);stats.reused++;return n;}const n=make();stats.created++;pool.set(key,n);while(pool.size>limit)pool.delete(pool.keys().next().value);return n;}
  function invalidate(){keys.clear();pool.clear();stats.invalidations++;notify();}
  function snapshot(){return {...stats,pending:pending.size,retained:pool.size,limit};}
 // Keep the entire search index available. Only build complex cards near the viewport.
 function createCardList(root){
  const pending=new WeakMap(),groups=new Map();
  let observer=null;
  function fill(host){
   const make=pending.get(host);
   if(!make)return;
   const content=make();
   observer?.unobserve(host);pending.delete(host);
   host.className=content.className;
   host.replaceChildren(...content.childNodes);
   host.removeAttribute("tabindex");
   host.removeAttribute("aria-label");
  }
  function stop(){
   observer?.disconnect();
   observer=null;
  }
  function begin(){
   stop();
   if(typeof IntersectionObserver==="function"){
    const io=new IntersectionObserver(entries=>{
     if(observer!==io||!root.isConnected)return;
     for(const entry of entries){
      if(entry.isIntersecting&&entry.target.parentElement===root)fill(entry.target);
     }
    },{rootMargin:"600px 0px"});
    observer=io;
   }
  }
  function item(row,make,label,immediate,full){
   const host=reuse(row,()=>{
    if(!observer||immediate)return make();
    const el=document.createElement("article");
    el.className=full?"deferred-player deferred-full":"deferred-player";
    el.textContent=label;el.tabIndex=0;
    pending.set(el,make);
    return el;
   });
   if(pending.has(host)){
    if(immediate||!observer)fill(host);
    else observer.observe(host);
   }
   return host;
  }
  function group(label){
   if(!groups.has(label)){
    const h=document.createElement("h2");h.className="rank-group";h.textContent=label;groups.set(label,h);
   }
   return groups.get(label);
  }
  function commit(nodes,reshuffle){
   // Remove filtered rows before walking siblings so retained entries stay attached.
   // Sorting moves almost every row. Do that in a single batch, not one move per player.
   if(!root.firstChild||reshuffle||nodes.length>root.childElementCount+16){root.replaceChildren(...nodes);return;}
   const wanted=new Set(nodes);
   for(let n=root.firstChild,next;n;n=next){next=n.nextSibling;if(!wanted.has(n))n.remove();}
   let cursor=root.firstChild;
   for(const n of nodes){
    if(n===cursor)cursor=cursor.nextSibling;
    else if(root.moveBefore&&n.parentNode===root)root.moveBefore(n,cursor);
    else root.insertBefore(n,cursor);
   }
  }
  root.addEventListener("focusin",e=>{
   const host=e.target;if(!pending.has(host))return;
   fill(host);
   host.querySelector("a,button")?.focus({preventScroll:true});
  });
  window.addEventListener("beforeprint",()=>{for(const host of root.querySelectorAll(".deferred-player"))fill(host);});
  return {begin,stop,item,group,commit};
 }
  return Object.freeze({request,cancel,flush,draw,reuse,invalidate,createCardList,snapshot});
 }
 const engine=createRenderer({observe:(n,t,s)=>{try{PerformanceCore.record(n,t,s);}catch{}},event:code=>{try{JournalCore.record(code,"error");}catch{}},change:()=>{try{document.dispatchEvent(new Event("render-change"));}catch{}}});
 return Object.freeze({VERSION,createRenderer,init:()=>{},...engine});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=RenderCore;

// Access Control 1.1 candidate: server-derived roles and feature grants.
const AccessCore=(()=>{
  const publicPermissions=Object.freeze(["data","integrity","roster","system","updates","accounts","access","ratios"]);
  const labels=Object.freeze({statistics:"Сводка и отчёты",monitor:"Мониторинг активности",history:"История замеров",leaders:"ТОП-5 СБ и активность РБ",charts:"Графики",csv:"Экспорт CSV",copy:"Копирование отчёта",journal:"Технический журнал",profile:"Карточки участников",archive:"Счётчики по датам",ranks:"Аналитика по званиям",calendar:"Прирост между датами","module-settings":"Менеджер модулей","personal-profile":"Персональные функции"});
  const memberPermissions=Object.freeze(Object.keys(labels));
  const policies=Object.freeze({guest:publicPermissions,member:Object.freeze([...publicPermissions,...memberPermissions]),owner:Object.freeze([...publicPermissions,...memberPermissions,"manage-accounts"])});
  function allows(role,permission){return Object.hasOwn(policies,role)&&policies[role].includes(permission);}
  function normalizeGrants(value){if(!Array.isArray(value)||value.some(p=>!Object.hasOwn(labels,p)))return null;return memberPermissions.filter(p=>value.includes(p));}
  function normalizeAccess(value){if(!value||!["member","owner"].includes(value.role))return {role:"guest",grants:[]};const grants=normalizeGrants(value.permissions);if(!grants)return {role:"guest",grants:[]};return {role:value.role,grants:value.role==="owner"?[...memberPermissions]:grants};}
  let real={role:"guest",grants:[]},state=real,checking=null,locked=false;
  function effective(actual,preview){if(actual.role!=="owner"||!["guest","member","officer"].includes(preview))return actual;return {role:preview==="officer"?"member":preview,grants:preview==="guest"?[]:[...memberPermissions]};}
  function preview(){return real.role==="owner"?(AccountsCore.previewRole?.()||null):null;}
  function selectPreview(role){if(real.role!=="owner"||(!Object.hasOwn(policies,role)&&role!=="officer"))return false;return AccountsCore.switchPreview(role==="owner"?null:role);}
  function syncState(){state=effective(real,preview());}
  function can(permission){if(!allows(state.role,permission))return false;if(state.role==="member"&&memberPermissions.includes(permission))return state.grants.includes(permission);return true;}
  function apply(){const role=state.role,member=role!=="guest";document.documentElement.dataset.access=member?"member":"guest";document.documentElement.dataset.role=role;document.getElementById("activity-launch").hidden=role!=="owner";if(role!=="owner"){const d=document.getElementById("activity-dialog");if(d.open)d.close?.();document.getElementById("activity-content").replaceChildren();}
    document.getElementById("account-summary").textContent=member?"👤 Мой профиль":"👤 Войти / Создать аккаунт";document.getElementById("system-label").textContent=member?"Центр системы":"Обновление приложения";document.getElementById("profile-modules-title").textContent=role==="owner"?"Модули":"Мои функции";
    document.getElementById("access-level").textContent=role==="owner"?"Владелец · разработчик":member?"Пользователь":"Гость";
    document.getElementById("access-note").textContent=role==="owner"?"Доступна панель управления пользователями.":member?"Функции определяются персональными полномочиями.":AccountsCore.hasSession()?"Сессия или права не подтверждены сервером. Пока доступны функции гостя.":"Войдите в аккаунт для расширенных функций.";
    const p=preview();document.getElementById("officer-preview-info").hidden=p!=="officer";const bar=document.getElementById("role-preview-bar");
    bar.hidden=real.role!=="owner";
    if(bar.hidden)bar.open=false;
    if(p){bar.open=true;document.getElementById("account-summary").textContent+= " · тест";}
    document.getElementById("role-preview-select").value=p||"owner";
    const note=document.getElementById("role-preview-note");note.hidden=!p;note.textContent=p==="officer"?"Тестовый вид офицера · записи только демонстрационные.":p?"Предпросмотр · права не изменены.":"";
    document.getElementById("role-preview-exit").hidden=!p;
    const form=document.getElementById("account-form"),out=document.getElementById("account-logout");
    if(p==="officer")document.getElementById("access-level").textContent="Офицер · тестовый вид";
    if(p){form.hidden=p!=="guest";out.hidden=true;for(const id of ["account-nick","account-password","account-login","account-register"])document.getElementById(id).disabled=true;
      document.getElementById("account-status").textContent=p==="guest"?"Гостевой интерфейс · вход отключён в предпросмотре.":p==="officer"?"Демонстрационный профиль офицера · реальная сессия сохранена.":"Демонстрационный профиль пользователя · реальная сессия сохранена.";
      document.getElementById("access-note").textContent=p==="guest"?"Войдите в аккаунт для расширенных функций.":"Функции стандартного зарегистрированного пользователя.";}
    const profileSettings=document.getElementById("profile-settings");
    profileSettings.hidden=!member||!can("module-settings");
    if(profileSettings.hidden){profileSettings.open=false;document.getElementById("profile-modules").open=false;document.getElementById("module-list").replaceChildren();}
    document.getElementById("staff-owner").hidden=!can("manage-accounts");
    if(!can("manage-accounts")){const d=document.getElementById("staff-owner-dialog");if(d.open)d.close?.();document.getElementById("staff-owner-body").replaceChildren();document.getElementById("staff-owner-status").textContent="";}
  }
  async function check(){if(locked)return normalizeAccess(null);if(checking)return checking;checking=(async()=>{try{if(!await AccountsCore.verifySession())return normalizeAccess(null);return normalizeAccess(await AccountsCore.rpc("squadron_my_access"));}catch{return normalizeAccess(null);}})();try{return await checking;}finally{checking=null;}}
  async function init(){real=await check();
    if(real.role!=="owner"&&AccountsCore.previewRole?.()){AccountsCore.switchPreview(null);return;}
    syncState();apply();
    document.getElementById("role-preview-select").addEventListener("change",e=>{if(!selectPreview(e.target.value))e.target.value=preview()||"owner";});
    document.getElementById("role-preview-exit").addEventListener("click",()=>selectPreview("owner"));
    const update=next=>{if(locked||JSON.stringify(next)===JSON.stringify(real))return;real=next;if(real.role!=="owner"&&AccountsCore.previewRole?.()){AccountsCore.switchPreview(null);return;}syncState();apply();try{document.dispatchEvent(new Event("access-state-change"));}catch{}if(typeof JournalCore!=="undefined")JournalCore.refreshAccess();if(typeof ModuleCore!=="undefined")ModuleCore.refreshAccess();if(typeof SystemCore!=="undefined")SystemCore.refreshCenterAccess();else if(typeof selectSystemTab==="function")selectSystemTab("overview");if(next.role!=="guest")location.reload();};
    let connectionEpoch=0;
    const revisit=async()=>{const epoch=connectionEpoch,next=await check();if(epoch===connectionEpoch&&navigator.onLine!==false)update(next);};
    window.addEventListener("offline",()=>{connectionEpoch++;if(!AccountsCore.previewRole())update(normalizeAccess(null));});
    if(typeof SchedulerCore!=="undefined")SchedulerCore.register("access.verify",{run:revisit,interval:60000,priority:0,allowed:()=>!locked&&AccountsCore.hasSession(),resume:true});
    else{window.addEventListener("online",revisit);document.addEventListener("visibilitychange",()=>{if(!document.hidden)revisit();});setInterval(()=>{if(!document.hidden&&AccountsCore.hasSession())revisit();},60000);}
  }
  function lockGuest(){locked=true;real=normalizeAccess(null);state=real;try{apply();}catch{}try{if(typeof JournalCore!=="undefined")JournalCore.refreshAccess();}catch{}try{if(typeof ModuleCore!=="undefined")ModuleCore.refreshAccess();}catch{}try{if(typeof SystemCore!=="undefined")SystemCore.refreshCenterAccess();}catch{}}
  return Object.freeze({lockGuest,policies,allows,normalizeAccess,normalizeGrants,labels,can,init,effective,selectPreview,getRole:()=>state.role,getRealRole:()=>real.role});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=AccessCore;

// Ordinary account permissions are independent of verified staff permissions.
const OwnerCore=(()=>{
 function check(){if(!AccessCore.can("manage-accounts")||AccountsCore.previewRole())throw Error("Доступно только владельцу.");}
 async function list(){check();const users=await AccountsCore.rpc("squadron_list_accounts");check();if(!Array.isArray(users))throw Error("Список аккаунтов недоступен.");return users.filter(u=>typeof u.user_id==="string"&&typeof u.nickname==="string"&&["member","owner"].includes(u.role)&&AccessCore.normalizeGrants(u.permissions)!==null);}
 async function save(user,permissions){check();if(!AccessCore.normalizeGrants(permissions))throw Error("Неверные разрешения.");await AccountsCore.rpc("squadron_set_permissions",{p_user:user,p_permissions:permissions});check();}
 return Object.freeze({init(){},list,save});
})();

// Roster Core: pure read model; no network, storage or permission grants.
function createProjection(roster){
 const dash="—";
 const battle=raw=>{const s=String(raw).replace(/^\*\*|\*\*$/g,"").replace(/^\$\\color\{(?:red|green|gray)\}|\$/g,"").replace(/[{}\s]/g,"");const n=/^\d+$/.test(s)?Number(s):null;return Number.isSafeInteger(n)&&n>=0?n:null;};
 const formats=new Map();
 const format=(n,d=2)=>{
  if(n===null)return dash;
  if(!formats.has(d))formats.set(d,new Intl.NumberFormat("ru-RU",{maximumFractionDigits:d,useGrouping:true}));
  return formats.get(d).format(n);
 };
 const mean=(sum,n)=>n?sum/n:null;
 const displayMean=n=>n===null?dash:"$\\color{#3196A0}\\text{"+format(n)+"}$";
 const escapeNick=s=>String(s).replace(/[&[\]|_*<>\\]/g,c=>"&#"+c.charCodeAt(0)+";");
 const safeUrl=s=>s.replace(/[()]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());
 const rankWeight={"Командир":5,"Заместитель командира":4,"Заместитель":4,"Зам. ком.":4,"Офицер":3,"Сержант":2,"Рядовой":1};
 const rankText=rank=>rankWeight[rank]===4?"Зам. ком.":rank;
 const rankColors={"Командир":"#B8860B","Зам. ком.":"#A855F7","Офицер":"#3984D8","Сержант":"#299C65"};
 function rankCell(rank){const label=rankText(rank);return rankColors[label]?"$\\color{"+rankColors[label]+"}\\text{"+label+"}$":label;}
 const fields={"звание":1,"рб-первый-замер":2,"сб-первый-замер":3,"рб-второй-замер":4,"сб-второй-замер":5,"рб-за-месяц":6,"сб-за-месяц":7};
 const prefix=row=>String(row[0]).split("[")[0];
 function sortRows(entries,order){const m=String(order||"").match(/^(.+)-(возрастание|убывание)$/),field=m?fields[m[1]]:undefined,sign=m?.[2]==="убывание"?-1:1;
 return entries.slice().sort((a,b)=>{if(field!==undefined){const va=field===1?rankWeight[a.rank]:battle(a.row[field]),vb=field===1?rankWeight[b.rank]:battle(b.row[field]);if(va===null||va===undefined){if(vb!==null&&vb!==undefined)return 1;}else if(vb===null||vb===undefined)return -1;else if(va!==vb)return sign*(va-vb);}return a.nick.toLocaleLowerCase("ru").localeCompare(b.nick.toLocaleLowerCase("ru"),"ru")||a.nick.localeCompare(b.nick,"ru");});}
 function project(report,records,order=""){
  const byNick=new Map(),joined=roster.join(report,records,byNick);
  const entries=joined.active.map(p=>{const old=byNick.get(roster.nickKey(p.nick));let mark=old?prefix(old):"🆕 ";if(p.rank==="Сержант")mark=mark.replace(/❗/gu,"").trimStart();const row=[mark+"["+escapeNick(p.nick)+"]("+safeUrl(p.profile_url)+")",rankCell(p.rank),...p.measurement];return {...p,row:old&&old.length===row.length&&row.every((cell,i)=>cell===old[i])?old:row};});
  const players=(order===null?entries:sortRows(entries,order)).map(p=>p.row),numbers=players.map(r=>r.slice(2).map(battle));
  const cols=Array.from({length:6},(_,i)=>numbers.map(r=>r[i]).filter(n=>n!==null));
  const sums=cols.map(c=>c.reduce((a,b)=>a+b,0)),means=cols.map((c,i)=>mean(sums[i],c.length));
  const pairs=numbers.filter(r=>r[4]!==null&&r[5]!==null),rb=sums[4],sb=sums[5],nr=cols[4].length,ns=cols[5].length,total=rb+sb;
  const combined=mean(pairs.reduce((n,r)=>n+r[4]+r[5],0),pairs.length),count=f=>pairs.filter(f).length;
  const activity={active:count(r=>r[4]+r[5]>0),idle:count(r=>r[4]+r[5]===0),sb:count(r=>r[5]>r[4]),rb:count(r=>r[4]>r[5]),equal:count(r=>r[4]===r[5]&&r[4]>0),noSB:count(r=>r[5]===0),unknown:players.length-pairs.length,new:players.filter(r=>prefix(r).includes("🆕")).length,warning:players.filter(r=>prefix(r).includes("❗")&&!prefix(r).includes("❗❗")).length,review:players.filter(r=>prefix(r).includes("❗❗")).length};
  const historical=report.sections[0].find(s=>s.includes("**Игроков в последнем замере**")||s.includes("**Участников в последнем замере**"));
  const plan=report.sections[1].find(s=>s.includes("**Планка СБ**"));
  const share=n=>nr&&ns&&total?format(100*n/total,1)+"%":dash;
  const stats=["👥 **Участников в актуальном составе**: "+players.length,...(historical?[historical]:[]),"🔎 **Сопоставимых по обоим режимам**: "+pairs.length,"🟠 **РБ**: "+(nr?rb:dash)+" · 🔵 **СБ**: "+(ns?sb:dash)+" · ⚔️ **Всего**: "+(nr&&ns?total:dash),"🟠 **Доля РБ**: "+share(rb)+" · 🔵 **Доля СБ**: "+share(sb),"🟠 **Среднее РБ**: "+format(means[4])+" · 🔵 **Среднее СБ**: "+format(means[5]),"ℹ️ Текущие показатели рассчитаны по активному составу и доступным ручным замерам. Отсутствие замера не равно нулю."];
  const monitor=["✅ **Активные**: "+activity.active+" · ⚪ **Без боёв**: "+activity.idle,"🔵 **Преимущественно СБ**: "+activity.sb+" · 🟠 **Преимущественно РБ**: "+activity.rb,"🚫 **Без боёв в СБ**: "+activity.noSB,"❔ **Нет полного сравнения**: "+activity.unknown,"🆕 **Новые участники**: "+activity.new,"❗ **Предупреждения**: "+activity.warning+" · ❗❗ **На рассмотрении**: "+activity.review,...(plan?[plan]:[])];
  const meta=formatRosterMeta(report.meta,players.length);
  return {...report,players,average:[report.average[0],report.average[1],...means.map(displayMean)],target:report.target.slice(),sections:[stats,monitor,report.sections[2].slice()],meta,rosterSummary:{active:players.length,archived:joined.archive.length,unmatched:joined.unmatchedMeasurements.slice(),comparable:pairs.length,knownRB:nr,knownSB:ns,rb:nr?rb:null,sb:ns?sb:null,combined,activity}};
 }
 return Object.freeze({project,battle});
}
function formatRosterMeta(meta,count=null){
 const fields=String(meta||"").split(/\s*·\s*/).filter(x=>x.trim()&&!/^(?:Игроков|Участников|Актуальный состав)\s*:\s*\d+\s*$/i.test(x.trim()));
 if(Number.isInteger(count)&&count>=0)fields.push("Актуальный состав: "+count);
 return fields.join(" · ");
}
function createRosterCore(){
 const VERSION="1.1.0", ranks=new Set(["Рядовой","Сержант","Офицер","Заместитель","Заместитель командира","Зам. ком.","Командир"]);
 function decode(s){return String(s).replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(m,k)=>{if(k[0]==="#"){const n=k[1].toLowerCase()==="x"?parseInt(k.slice(2),16):Number(k.slice(1));return n>0&&n<=0x10ffff?String.fromCodePoint(n):m;}return {amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "}[k.toLowerCase()]??m;});}
 function nickKey(nick){return String(nick??"").trim().normalize("NFC").toLowerCase();}
 function validateNick(nick){const n=String(nick??"").trim();if(!n||n.length>64||/[\u0000-\u001f\u007f]/.test(n))throw Error("Некорректный игровой ник");return n;}
 function normalizeRank(rank){const s=String(rank??"").replace(/^\$\\color\{#[0-9a-f]{6}\}\\text\{([^}]+)\}\$/i,"$1").trim();if(!ranks.has(s))throw Error("Неизвестное звание: "+s);return s;}
 function profileUrl(nick,raw){const n=validateNick(nick);if(raw!==undefined&&raw!==null&&raw!==""){const m=String(raw).trim().match(/^https:\/\/(?:www\.)?warthunder\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?community\/userinfo\/?\?nick=([^&#\s]+)$/i);if(!m||nickKey(decodeURIComponent(m[1].replace(/\+/g," ")))!==nickKey(n))throw Error("Ссылка должна вести на официальный профиль указанного участника");}return "https://warthunder.com/ru/community/userinfo/?nick="+encodeURIComponent(n);}
 const identities=new WeakMap();
 function rowIdentity(row){
  if(!Array.isArray(row)||row.length!==8)throw Error("Неверная строка замера");
  const cached=identities.get(row);
  if(cached&&row[0]===cached.raw&&row[1]===cached.label)return cached.identity;
  const m=String(row[0]).match(/\[([^\]]+)\]\(([^)]+)\)/);
  if(!m)throw Error("Отсутствует ссылка на профиль");
  const nick=validateNick(decode(m[1]));
  const identity=Object.freeze({nick,rank:normalizeRank(row[1]),profile_url:profileUrl(nick,m[2])});
  identities.set(row,{raw:row[0],label:row[1],identity});
  return identity;
 }
 // UI-only roster priority. Developer nickname is a display identity, not an access grant.
 const defaultGroups=["Разработчик","Новые участники","Командир","Заместитель командира","Офицеры","Сержанты","Рядовые"];
 function defaultGroup(row){
  const p=rowIdentity(row);
  if(nickKey(p.nick)==="altair0702")return defaultGroups[0];
  if(String(row[0]).split("[")[0].includes("🆕"))return defaultGroups[1];
  return ({"Командир":defaultGroups[2],"Заместитель":defaultGroups[3],"Заместитель командира":defaultGroups[3],"Зам. ком.":defaultGroups[3],"Офицер":defaultGroups[4],"Сержант":defaultGroups[5],"Рядовой":defaultGroups[6]})[p.rank];
 }
 // The roster, dossier and help all use these same labels and glyphs.
 const rankIcons=Object.freeze([
  {key:"developer",symbol:"⚙",label:"Разработчик"},
  {key:"new",symbol:"🆕",label:"Новый участник"},
  {key:"commander",symbol:"★",label:"Командир"},
  {key:"deputy",symbol:"◆",label:"Заместитель командира"},
  {key:"officer",symbol:"⬟",label:"Офицер"},
  {key:"sergeant",symbol:"»",label:"Сержант"},
  {key:"private",symbol:"●",label:"Рядовой"}
 ].map(Object.freeze));
 function rankIcon(row){return rankIcons[defaultGroups.indexOf(defaultGroup(row))];}
  const sortNumber=raw=>{const n=String(raw).replace(/^\*\*|\*\*$/g,"").replace(/^\$\\color\{(?:red|green|gray)\}|\$/g,"").replace(/[{}\s]/g,"");return /^\d+$/.test(n)?Number(n):null;};
 const names=new Intl.Collator("ru");
 const lowerNames=new WeakMap();
 function lowerName(identity){
   let lower=lowerNames.get(identity);
   if(lower===undefined){lower=identity.nick.toLocaleLowerCase("ru");lowerNames.set(identity,lower);}
   return lower;
 }
 function sortDisplayRows(rows,order=""){
  if(!order||order==="default")return defaultOrder(rows);
  const fields={"звание":1,"рб-первый-замер":2,"сб-первый-замер":3,"рб-второй-замер":4,"сб-второй-замер":5,"рб-за-месяц":6,"сб-за-месяц":7};
  const weights={"Командир":5,"Заместитель командира":4,"Заместитель":4,"Зам. ком.":4,"Офицер":3,"Сержант":2,"Рядовой":1};
  const match=String(order).match(/^(.+)-(возрастание|убывание)$/),field=match?fields[match[1]]:undefined,sign=match?.[2]==="убывание"?-1:1;
  return rows.map(row=>{
   const identity=rowIdentity(row),{nick,rank}=identity;
   const weight=field===1?weights[rank]:field===undefined?0:sortNumber(row[field]);
   return {row,nick,needle:lowerName(identity),weight};
  }).sort((a,b)=>{
   if(a.weight==null&&b.weight!=null)return 1;
   if(b.weight==null&&a.weight!=null)return -1;
   if(a.weight!=null&&b.weight!=null&&a.weight!==b.weight)return sign*(a.weight-b.weight);
   return names.compare(a.needle,b.needle)||names.compare(a.nick,b.nick);
  }).map(x=>x.row);
 }
 function defaultOrder(rows){
  return rows.map(row=>{
   const identity=rowIdentity(row),{nick}=identity;
   return {row,nick,needle:lowerName(identity),priority:defaultGroups.indexOf(defaultGroup(row))};
  }).sort((a,b)=>a.priority-b.priority||names.compare(a.needle,b.needle)||names.compare(a.nick,b.nick)).map(x=>x.row);
 }
 function seedFromReport(report){if(!Array.isArray(report?.players))throw Error("Нет строк замера");const seen=new Set();return report.players.map(row=>{const p=rowIdentity(row),key=nickKey(p.nick);if(seen.has(key))throw Error("Повтор ника в замере: "+p.nick);seen.add(key);return {...p,id:null,active:true};});}
 function normalizeRoster(records){if(!Array.isArray(records))throw Error("Нет реестра участников");const ids=new Set(),keys=new Set();return records.map(p=>{const nick=validateNick(p.nick),key=nickKey(nick),id=String(p.id??"").trim();if(!id||ids.has(id)||keys.has(key)||typeof p.active!=="boolean")throw Error("Некорректная или повторная запись: "+nick);ids.add(id);keys.add(key);return {id,nick,rank:normalizeRank(p.rank),active:p.active,profile_url:profileUrl(nick,p.profile_url)};});}
 function join(report,records,byNick=new Map()){const roster=normalizeRoster(records),seed=seedFromReport(report);seed.forEach((p,i)=>byNick.set(nickKey(p.nick),report.players[i]));const active=[],archive=[];for(const p of roster){const row=byNick.get(nickKey(p.nick));const entry={...p,hasMeasurement:!!row,measurement:row?row.slice(2):Array(6).fill("—")};(p.active?active:archive).push(entry);}const known=new Set(roster.map(p=>nickKey(p.nick)));return {active,archive,unmatchedMeasurements:seed.filter(p=>!known.has(nickKey(p.nick))).map(p=>p.nick)};}
 function prepareAddition(input,records,allowElevated=false){
 const nick=validateNick(input?.nick),rank=normalizeRank(input?.rank);
 if(!allowElevated&&!["Рядовой","Сержант"].includes(rank))throw Error("Офицер может назначить только рядового или сержанта. Старшие звания назначает владелец.");
 if(typeof input?.profile_url!=="string"||!input.profile_url.trim())throw Error("Вставьте ссылку на официальный профиль.");
 const profile_url=profileUrl(nick,input.profile_url);
 if(!Array.isArray(records))throw Error("Состав не загружен.");
 const existing=records.find(p=>nickKey(p.nick)===nickKey(nick));
 if(existing)throw Error("Участник уже зарегистрирован в реестре.");
 return {p_nick:nick,p_rank:rank,p_profile_url:profile_url};
}
 function canChangeStatus(person,actor){
 if(!person||typeof person.active!=="boolean"||!person.id||!actor||actor.allowed!==true||person.id===actor.person_id)return false;
 return actor.owner===true||["Рядовой","Сержант"].includes(person.rank);
}
 function prepareStatus(person,active,reason,actor){
 if(!canChangeStatus(person,actor))throw Error("Недостаточно полномочий для изменения состава.");
 if(typeof active!=="boolean"||person.active===active)throw Error("Статус уже изменён. Обновите состав.");
 const why=String(reason??"").trim();
 if(!why||why.length>2000)throw Error("Укажите причину от 1 до 2000 символов.");
 return {p_person:person.id,p_active:active,p_reason:why};
}
 const projectReport=createProjection({join,nickKey,rowIdentity}).project;
 function rosterPermission(access,grant,owner=false){
 if(!access||!Array.isArray(access.grants)||!access.grants.includes("read")||!access.grants.includes(grant))return false;
 if(owner&&access.owner===true)return true;
 return access.link?.active===true&&["Офицер","Заместитель командира","Командир"].includes(access.link.rank);
}
 function rosterEventName(event,verb=false){
 if(event?.action!=="roster")return null;
 const operation=event.operation||event.detail?.operation;
 const labels={delete:["Удаление участника","удалил участника"],add:["Добавление участника","добавил участника"],archive:["Исключение из состава","исключил из состава"],restore:["Восстановление участника","восстановил участника"],update:["Изменение состава","изменил запись состава"]};
 return (labels[operation]||labels.update)[verb?1:0];
}
 function measurementDate(report){
 const m=String(report?.headings?.[4]?.label||"").match(/^(\d{2})\.(\d{2})\.(\d{4}) РБ$/);
 if(!m||report.headings[5]?.label!==m[1]+"."+m[2]+"."+m[3]+" СБ")return null;
 const iso=m[3]+"-"+m[2]+"-"+m[1],t=Date.parse(iso);
 return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===iso?iso:null;
}
 function measurementTransition(previous,next){
 const a=measurementDate(previous),b=measurementDate(next);
 if(!a||!b)throw Error("Невозможно проверить дату ручного замера.");
 if(b<a)throw Error("Получен более старый замер. Текущие данные сохранены.");
 return JSON.stringify(previous)===JSON.stringify(next)?"same":"changed";
}
 return Object.freeze({VERSION,nickKey,validateNick,normalizeRank,profileUrl,rowIdentity,lowerName,defaultGroup,rankIcon,rankIcons,defaultOrder,sortDisplayRows,seedFromReport,normalizeRoster,join,prepareAddition,canChangeStatus,prepareStatus,projectReport,rosterPermission,rosterEventName,measurementDate,measurementTransition,formatRosterMeta});
}
const RosterCore=createRosterCore();
if(typeof module!=="undefined"&&module.exports)module.exports=RosterCore;

// Roster sync controller. Public projection only, no credentials or private cache.
function createRosterSync({load,project,apply,initial=null,onState=()=>{},clock=()=>Date.now()}){
 let flight=null,epoch=0,dirty=false,signature=null,lastSuccess=null,lastPayload=null,hasPayload=false;
 if(initial){
  lastPayload=initial.payload;hasPayload=true;signature=JSON.stringify(initial.projected);lastSuccess=clock();
  onState({state:"live",at:lastSuccess});
 }
 function refresh({invalidate=false}={}){
  if(invalidate){epoch++;dirty=true;}
  if(flight)return flight;
  dirty=true;
  flight=Promise.resolve().then(async()=>{
   while(dirty){
    dirty=false;const current=epoch;
    try{
     const payload=await load();
     if(current!==epoch)continue;
     const next=project(payload),key=JSON.stringify(next);
     if(key!==signature){apply(next);signature=key;}
     lastPayload=payload;hasPayload=true;lastSuccess=clock();onState({state:"live",at:lastSuccess});
    }catch{
     if(current===epoch)onState({state:lastSuccess===null?"snapshot":"stale",at:lastSuccess});
    }
   }
  }).finally(()=>{flight=null;if(dirty)void refresh();});
  return flight;
 }
 function offline(){epoch++;dirty=false;onState({state:lastSuccess===null?"snapshot":"stale",at:lastSuccess});}
 // Reproject a new verified measurement against the last successful roster.
 // This does not mark the roster as fresh or make another server write/read.
 function reproject(projectNext,payload=lastPayload,measurementChanged=true){
  if(!hasPayload)return false;
  const next=projectNext(payload),key=JSON.stringify(next);
  if(key!==signature||measurementChanged)apply(next,measurementChanged);
  lastPayload=payload;signature=key;return true;
 }
 return Object.freeze({refresh,offline,reproject});
}
function decodePublicRoster(payload,core){
 if(!payload||payload.schema!==1||!Array.isArray(payload.members)||payload.members.length>10000)throw Error("Неверный формат состава");
 return core.normalizeRoster(payload.members.map(p=>{
  if(!p||typeof p.nick!=="string"||typeof p.rank!=="string"||typeof p.profile_url!=="string"||!p.profile_url.trim())throw Error("Неверная запись состава");
  return {id:core.nickKey(p.nick),nick:p.nick,rank:p.rank,profile_url:p.profile_url,active:true};
 }));
}
const RosterSyncCore=Object.freeze({createRosterSync,decodePublicRoster});
if(typeof module!=="undefined"&&module.exports)module.exports=RosterSyncCore;

// Officer Core: private data is never written to browser storage. Server is authoritative.
const StaffCore=(()=>{
 const $=id=>document.getElementById(id);
 const ranks=["Рядовой","Сержант","Офицер","Заместитель командира","Командир"];
 const grants={read:"Просмотр личных дел",note:"Заметки",comment:"Комментарии",discipline:"Предупреждения, баны, муты","revoke-own":"Снять своё наказание","revoke-any":"Снять любое наказание",review:"Рассмотрение",leave:"Отсутствие",exemption:"Освобождение",career:"Рекомендации","career-decide":"Кадровые решения",rank:"История званий",tag:"Служебные отметки",audit:"Общий журнал", "roster-add":"Добавление участников","roster-status":"Окончательное удаление участников"};
 const kinds={note:"Заметка",comment:"Комментарий",warning:"Предупреждение",ban:"Бан",mute:"Мут",review:"На рассмотрении",leave:"Отсутствие / отпуск",exemption:"Освобождение от активности",promote:"Повышение",demote:"Понижение",exclude:"Исключение",rank:"Изменение звания",tag:"Отметка"};
 const required={note:"note",comment:"comment",warning:"discipline",ban:"discipline",mute:"discipline",review:"review",leave:"leave",exemption:"exemption",promote:"career",demote:"career",exclude:"career",tag:"tag"};
 const marks={note:"📝",warning:"⚠",ban:"⛔",mute:"🔇",review:"📋",leave:"📅",exemption:"🛡",promote:"↑",demote:"↓",exclude:"×",tag:"•"};
 const states={open:"Активно / открыто",scheduled:"Запланировано",expired:"Срок истёк",revoked:"Снято",approved:"Одобрено",rejected:"Отклонено",withdrawn:"Отозвано",closed:"Закрыто"};
 let access={grants:[]},people=[],generation=0,selected=null,tab="cases",windowEpoch=0,ownerEpoch=0,returnFocus=null,ownerReturn=null,editorEpoch=0,editorOpen=false,editorBusy=false,editorDirty=false,editorReturn=null,ownerData=null,ownerPage="accounts",ownerFilter="all",ownerSearch="",ownerDirty=false,ownerBusy=false,ownerRevision=0,inboxUnreadOnly=true,quickRows=[],quickCount=0,quickAvailable=false,noticeTarget=null,noticeLoad=0,noticeSyncPending=false;
 const peopleByNick=new Map(),peopleById=new Map();
 function setPeople(list){
  people=list;peopleByNick.clear();peopleById.clear();
  for(const p of list){peopleByNick.set(p.nick,p);peopleById.set(p.id,p);}
 }
 function clearPeople(){
  setPeople([]);selected=null;
  $("staff-search").value="";$("staff-person").replaceChildren();$("staff-player-results").replaceChildren();
 }
 const demo=()=>AccountsCore.previewRole()==="officer"&&AccessCore.getRealRole?.()==="owner"&&AccessCore.getRole()==="member";
 let disabled=false;
 const permitted=()=>!disabled&&(demo()||(AccessCore.getRole()!=="guest"&&!AccountsCore.previewRole()));
 const can=g=>permitted()&&access.grants.includes(g);
 const self=id=>!!id&&access.link?.person_id===id;
 const canAdd=(id,k)=>can(required[k])&&(!self(id)||k==="leave"||k==="comment");
 let rosterAddButton=null;
 const realOwner=()=>!demo()&&access.owner===true&&AccessCore.getRole()==="owner";
 const rosterAllowed=grant=>can("read")&&typeof RosterCore!=="undefined"&&RosterCore.rosterPermission(access,grant,realOwner());
 const canRosterAdd=()=>rosterAllowed("roster-add");
 function syncRosterButton(){const allowed=canRosterAdd();if(rosterAddButton)rosterAddButton.hidden=!allowed;const table=$("roster-add-main");if(table)table.hidden=!allowed;}
 const rosterActor=()=>({allowed:rosterAllowed("roster-status"),owner:realOwner(),person_id:access.link?.person_id});
 const demoGrants=["read","roster-add","roster-status","note","comment","discipline","revoke-own","review","leave","career","tag"];
 const demoDeleted=new Set();
 const demoPeople=[{id:"demo-1",nick:"Тестовый игрок 01",rank:"Рядовой",active:true},{id:"demo-2",nick:"Тестовый игрок 02",rank:"Сержант",active:true},{id:"demo-3",nick:"Тестовый игрок 03",rank:"Офицер",active:true}];
 const ago=n=>new Date(Date.now()-n*60000).toISOString();
 let demoSeq=0;
 const demoRows=[
 {id:"demo-note",person_id:"demo-1",nick:demoPeople[0].nick,kind:"note",body:"Пример служебной заметки.",author:"Тестовый офицер",created_at:ago(30),starts_at:ago(30),status:"open",mine:false},
 {id:"demo-warning",person_id:"demo-2",nick:demoPeople[1].nick,kind:"warning",body:"Пример предупреждения.",author:"Я (тест)",created_at:ago(20),starts_at:ago(20),status:"open",mine:true},
 {id:"demo-leave",person_id:"demo-3",nick:demoPeople[2].nick,kind:"leave",body:"Пример отпуска на неделю.",author:"Тестовый офицер",created_at:ago(10),starts_at:ago(10),ends_at:new Date(Date.now()+7*86400000).toISOString(),status:"open",mine:false}];
 const demoEvents=demoRows.map((r,i)=>({...r,event_id:i+1,record_id:r.id,action:"add:"+r.kind}));
 const demoBan={id:"demo-ban",person_id:"demo-1",nick:demoPeople[0].nick,kind:"ban",body:"Пример бана в Discord.",author:"Тестовый офицер 02",created_at:ago(50),starts_at:ago(50),platform:"Discord",status:"revoked",mine:false};demoRows.push(demoBan);demoEvents.push({...demoBan,event_id:4,record_id:demoBan.id,action:"add:ban"},{...demoBan,event_id:5,record_id:demoBan.id,action:"close:revoked",author:"Тестовый командир",created_at:ago(5),body:"Наказание снято после рассмотрения."});
 const demoComment={id:"demo-comment",person_id:"demo-1",nick:demoPeople[0].nick,kind:"comment",body:"Пример комментария к наказанию.",author:"Тестовый офицер 03",created_at:ago(7),starts_at:ago(7),parent_id:demoBan.id,status:"open",mine:false};demoRows.push(demoComment);demoEvents.push({...demoComment,event_id:6,record_id:demoComment.id,action:"add:comment",parent_kind:"ban",parent_author:demoBan.author});
 const demoInbox=[{id:"demo-msg",action:"add:comment",kind:"comment",author:demoComment.author,nick:demoComment.nick,person_id:demoComment.person_id,record_id:demoComment.id,body:demoComment.body,reply_to:demoBan.author,context_body:demoBan.body,created_at:ago(7),read_at:null}];
 function demoRosterNotice(event,rank){demoInbox.unshift({id:"roster-"+event.event_id,action:"roster",operation:event.operation,kind:"roster",author:event.author,nick:event.nick,rank,person_id:event.person_id,record_id:null,body:event.body,created_at:event.created_at,read_at:null});}
 demoRosterNotice({event_id:601,operation:"add",author:"Тестовый офицер",nick:"Тестовый игрок 02",person_id:"demo-2",created_at:ago(2),body:"Участник добавлен для проверки уведомлений."},"Рядовой");
 const demoExpiry=[{id:"demo-expired",kind:"warning",nick:"Тестовый игрок 01",ends_at:ago(4)}];
 const demoStatus=r=>r.status==="open"&&r.ends_at&&Date.parse(r.ends_at)<=Date.now()?"expired":r.status==="open"&&Date.parse(r.starts_at)>Date.now()?"scheduled":r.status;
 const demoActive=r=>["open","scheduled"].includes(demoStatus(r))&&["warning","ban","mute","review","leave","exemption","promote","demote","exclude","tag"].includes(r.kind);
 function demoList(){
  const active=new Map();
  for(const r of demoRows){
   if(!marks[r.kind]||demoStatus(r)!=="open")continue;
   if(!active.has(r.person_id))active.set(r.person_id,new Set());
   active.get(r.person_id).add(r.kind);
  }
  return demoPeople.map(p=>({...p,marks:[...(active.get(p.id)||[])]}));
 }
 async function demoRpc(n,a){
 const copy=x=>JSON.parse(JSON.stringify(x));
 if(n==="my_access")return {owner:false,grants:[...demoGrants],link:{person_id:"demo-3",nick:"Тестовый офицер",rank:"Офицер",active:true}};
 if(n==="list")return demoList();
 if(n==="roster_add"){if(!canRosterAdd())throw Error("Недостаточно полномочий.");const p=RosterCore.prepareAddition({nick:a.p_nick,rank:a.p_rank,profile_url:a.p_profile_url},demoPeople,false);const id="demo-roster-"+(++demoSeq);demoPeople.push({id,nick:p.p_nick,rank:p.p_rank,profile_url:p.p_profile_url,active:true,marks:[],rosterCopy:true,rosterLocal:true});demoEvents.push({event_id:100+(++demoSeq),action:"roster",operation:"add",kind:"roster",person_id:id,nick:p.p_nick,author:"Я (тест)",body:"Ручное добавление участника",created_at:new Date().toISOString(),mine:true});demoRosterNotice(demoEvents.at(-1),p.p_rank);return {id};}
 if(n==="roster_promote"){const p=demoPeople.find(x=>x.id===a.p_person);if(!canRosterAdd()||!p?.active||p.rank!=="Рядовой"||self(p.id))throw Error("Повышение недоступно.");const why=String(a.p_reason||"").trim();if(!why||why.length>2000)throw Error("Укажите причину.");p.rank="Сержант";p.localRank=true;demoEvents.push({event_id:100+(++demoSeq),action:"roster",operation:"update",kind:"roster",person_id:p.id,nick:p.nick,author:"Я (тест)",body:"Рядовой → Сержант: "+why,created_at:new Date().toISOString(),mine:true});return {id:p.id,rank:p.rank};}
 if(n==="roster_delete"){const p=demoPeople.find(x=>x.id===a.p_person);if(!RosterCore.canChangeStatus(p,rosterActor()))throw Error("Недостаточно полномочий.");const why=String(a.p_reason||"").trim();if(!why||why.length>2000)throw Error("Укажите причину.");demoDeleted.add(RosterCore.nickKey(p.nick));for(let i=demoInbox.length-1;i>=0;i--)if(demoInbox[i].person_id===p.id)demoInbox.splice(i,1);demoPeople.splice(demoPeople.indexOf(p),1);for(let i=demoRows.length-1;i>=0;i--)if(demoRows[i].person_id===p.id)demoRows.splice(i,1);for(let i=demoEvents.length-1;i>=0;i--)if(demoEvents[i].person_id===p.id)demoEvents.splice(i,1);demoEvents.push({event_id:100+(++demoSeq),action:"roster",operation:"delete",kind:"roster",person_id:null,nick:p.nick,author:"Я (тест)",body:why,created_at:new Date().toISOString(),mine:true});demoRosterNotice(demoEvents.at(-1),p.rank);return {id:p.id,deleted:true};}
 if(n==="records")return copy(demoRows.filter(r=>(!a.p_person||r.person_id===a.p_person)&&(!a.p_active||demoActive(r))).slice().reverse().map(r=>({...r,effective_status:demoStatus(r)})));
 if(n==="actions")return copy(demoEvents.slice().sort((x,y)=>Date.parse(y.created_at)-Date.parse(x.created_at)||y.event_id-x.event_id));
 if(n==="audit"&&a.p_person)return copy(demoEvents.filter(x=>x.action==="roster"&&x.person_id===a.p_person).map(x=>({...x,id:x.event_id,detail:{operation:x.operation,reason:x.body}})));
 if(n==="expiry")return copy(demoExpiry);
 if(n==="ack"){const i=demoExpiry.findIndex(x=>x.id===a.p_record);if(i!==-1)demoExpiry.splice(i,1);return {marked:i===-1?0:1};}
 if(n==="inbox")return {unread:demoInbox.filter(x=>!x.read_at).length,items:copy(demoInbox.filter(x=>!a.p_unread||!x.read_at))};
 if(n==="inbox_read"){let marked=0;for(const x of demoInbox)if(!x.read_at&&a.p_ids.includes(x.id)){x.read_at=new Date().toISOString();marked++;}return {marked};}
 if(n==="add"){const p=demoPeople.find(x=>x.id===a.p_person);if(!p||!canAdd(a.p_person,a.p_kind)||!a.p_body?.trim())throw Error("Действие недоступно.");const id="demo-new-"+(++demoSeq);demoRows.push({id,person_id:p.id,nick:p.nick,kind:a.p_kind,body:a.p_body,author:"Я (тест)",created_at:new Date().toISOString(),starts_at:a.p_starts||new Date().toISOString(),ends_at:a.p_ends,platform:a.p_platform,target_rank:a.p_target_rank,parent_id:a.p_parent,status:"open",mine:true});const r=demoRows.at(-1),parent=demoRows.find(x=>x.id===r.parent_id);demoEvents.push({...r,event_id:100+demoSeq,record_id:id,action:"add:"+r.kind,parent_kind:parent?.kind,parent_author:parent?.author});return {id};}
 if(n==="close"){const r=demoRows.find(x=>x.id===a.p_record);if(!r||!["open","scheduled"].includes(demoStatus(r))||!a.p_reason?.trim()||(self(r.person_id)&&!(r.kind==="leave"&&r.mine&&a.p_status==="closed")))throw Error("Действие недоступно.");const ok=(["warning","ban","mute"].includes(r.kind)&&r.mine&&a.p_status==="revoked")||(["promote","demote","exclude"].includes(r.kind)&&r.mine&&a.p_status==="withdrawn")||(r.kind==="note"&&r.mine&&a.p_status==="closed")||(["review","leave","tag"].includes(r.kind)&&a.p_status==="closed");if(!ok)throw Error("Недостаточно полномочий.");r.status=a.p_status;demoEvents.push({...r,event_id:100+(++demoSeq),record_id:r.id,action:"close:"+a.p_status,body:a.p_reason,author:"Я (тест)",mine:true,created_at:new Date().toISOString()});return {id:r.id};}
 throw Error("Действие недоступно в тестовом виде.");
 }
 const rpc=async(n,a={})=>{if(demo()){const result=await demoRpc(n,a);if(["roster_add","roster_promote","roster_delete"].includes(n))document.dispatchEvent(new Event("roster-demo-change"));return result;}const result=await AccountsCore.rpc("staff_"+n,a);if(["roster_add","roster_promote","roster_delete","roster_update"].includes(n)){try{document.dispatchEvent(new Event("roster-server-change"));}catch{}}return result;};
 const fmt=s=>s?new Date(s).toLocaleString("ru-RU"):"";
 const el=(t,s)=>node(t,s);
 function button(t,fn,feedback=null){const b=el("button",t);b.type="button";let busy=false;b.addEventListener("click",async()=>{if(busy||b.disabled)return;busy=true;b.disabled=true;if(feedback)feedback.textContent="";try{await fn();}catch(e){if(permitted()){if(feedback)feedback.textContent=e.message;else{$("staff-status").textContent=e.message;$("staff-owner-status").textContent=e.message;}}}finally{busy=false;b.disabled=false;}});return b;}
 function select(opts){const s=el("select");for(const [v,t] of opts){const o=el("option",t);o.value=v;s.append(o);}return s;}
 function field(t,e){const l=el("label",t+" ");l.append(e);return l;}
 function inp(type="text"){const i=el("input");i.type=type;return i;}
 function detail(t){const d=el("details");d.className="core-part";d.append(el("summary",t));return d;}
 function dossierNavigation(individual=false){$("staff-tabs").hidden=individual;$("staff-dialog-title").textContent=individual?"Личное дело":"Офицерский центр";}
 function discardEditor(force=false){if(!editorOpen)return true;if(!force&&(editorBusy||(editorDirty&&!window.confirm("Закрыть форму без сохранения?"))))return false;editorEpoch++;editorOpen=false;editorBusy=false;editorDirty=false;$("staff-editor").replaceChildren();$("staff-editor").hidden=true;$("staff-workspace").hidden=false;dossierNavigation(tab==="cases"&&!!selected);const target=editorReturn;editorReturn=null;if(!force&&target?.isConnected)target.focus?.({preventScroll:true});return true;}
 function closeWindow(id,force=true){const d=$(id);if(id==="staff-dialog"&&!discardEditor(force))return;if(id==="staff-owner-dialog"&&!force&&!ownerLeave())return;if(d.open)d.close();}
 function edit(title,person,trigger,content,submit,grant){
 if(!can(grant)||!$("staff-dialog").open||!discardEditor())return;
 const e=++editorEpoch,epoch=windowEpoch;editorOpen=true;editorBusy=false;editorDirty=false;editorReturn=trigger;
 const root=$("staff-editor"),feedback=el("p");feedback.className="staff-feedback";feedback.setAttribute("role","status");
 const form=el("div");form.className="staff-form";form.append(...content);form.addEventListener("input",()=>{editorDirty=true;});form.addEventListener("change",()=>{editorDirty=true;});
 const actions=el("div");actions.className="staff-editor-actions";
 const cancel=el("button","Отмена");cancel.type="button";cancel.addEventListener("click",()=>discardEditor());
 const save=button("Сохранить",async()=>{if(editorBusy||!editorOpen||e!==editorEpoch||!stillOpen(epoch)||!can(grant))return;editorBusy=true;cancel.disabled=true;try{await submit();}catch(err){throw err;}finally{if(e===editorEpoch){editorBusy=false;cancel.disabled=false;}}if(e!==editorEpoch||!stillOpen(epoch))return;discardEditor(true);showStatus("Запись сохранена.");await refresh();if(stillOpen(epoch)){if(tab==="active")await active();else if(tab==="feed")await feed();else await dossier(selected||(peopleById.has(person.id)?person.id:null));showStatus("Изменения сохранены.");}},feedback);save.className="staff-save";actions.append(cancel,save);root.replaceChildren(el("h3",title),el("p",person.nick),form,feedback,actions);$("staff-workspace").hidden=true;root.hidden=false;$("staff-dialog-title").textContent=title;
 }

 function addRosterForm(trigger=rosterAddButton){if(!canRosterAdd()||!$("staff-dialog").open||typeof RosterCore==="undefined")return;const elevated=!demo()&&access.owner===true&&AccessCore.getRole()==="owner";const nick=inp(),rank=select((elevated?ranks:["Рядовой","Сержант"]).map(x=>[x,x])),url=inp("url");rank.value="Рядовой";nick.maxLength=64;url.maxLength=1024;url.placeholder="https://warthunder.com/ru/community/userinfo/?nick=...";nick.placeholder="Игровой ник";nick.autocomplete="off";nick.spellcheck=false;url.autocomplete="off";edit("Добавить участника",{id:null,nick:"Новый участник"},trigger,[field("Игровой ник",nick),field("Звание",rank),field("Официальный профиль War Thunder",url),el("p","Статистика будет добавлена при ручном замере. Сервер не запрашивает профиль.")],async()=>{if(!canRosterAdd())throw Error("Недостаточно полномочий.");const payload=RosterCore.prepareAddition({nick:nick.value,rank:rank.value,profile_url:url.value},people,!demo()&&access.owner===true&&AccessCore.getRole()==="owner");const result=await rpc("roster_add",payload);if(!result?.id)throw Error("Сервер не подтвердил добавление. Обновите состав.");selected=null;},"read");}
 function rosterPromoteControl(p){const root=el("div");if(!canRosterAdd()||!p?.active||p.rank!=="Рядовой"||self(p.id))return root;const title="Повысить до сержанта";const b=button(title,async()=>{const why=el("textarea");why.maxLength=2000;edit(title,p,b,[el("p","Рядовой → Сержант. Офицерские полномочия не назначаются."),field("Причина повышения (необязательно)",why)],async()=>{const current=peopleById.get(p.id);if(!canRosterAdd()||!current?.active||current.rank!=="Рядовой"||self(p.id))throw Error("Повышение недоступно.");const reason=why.value.trim()||"Без комментария";if(reason.length>2000)throw Error("Укажите причину.");const result=await rpc("roster_promote",{p_person:p.id,p_reason:reason});if(result?.id!==p.id||result?.rank!=="Сержант")throw Error("Сервер не подтвердил повышение.");},"read");});b.className="staff-secondary";root.append(b);return root;}
 function rosterStatusControl(p){const root=el("div");if(typeof RosterCore==="undefined"||!RosterCore.canChangeStatus(p,rosterActor()))return root;const title="Исключить из состава";const b=button(title,async()=>{const current=peopleById.get(p.id);if(!RosterCore.canChangeStatus(current,rosterActor()))throw Error("Участник недоступен.");const why=el("textarea"),confirmed=inp("checkbox");why.maxLength=2000;why.placeholder="Причина удаления (необязательно)";edit(title,p,b,[el("p","Участник и его личное дело будут удалены безвозвратно. Архива и восстановления нет. Старые замеры и запись об удалении сохранятся. При повторном вступлении добавьте участника заново."),field("Причина (необязательно)",why),field("Подтверждаю окончательное удаление",confirmed)],async()=>{if(!confirmed.checked)throw Error("Подтвердите удаление.");const latest=peopleById.get(p.id);if(!RosterCore.canChangeStatus(latest,rosterActor()))throw Error("Недостаточно полномочий.");const reason=why.value.trim()||"Без комментария";if(reason.length>2000)throw Error("Причина не должна превышать 2000 символов.");const result=await rpc("roster_delete",{p_person:p.id,p_reason:reason});if(result?.id!==p.id||result?.deleted!==true)throw Error("Сервер не подтвердил удаление.");selected=null;},"roster-status");});b.style.cssText="display:block;width:100%;min-height:54px;padding:14px 12px;border:1px solid #b91c1c;border-radius:10px;background:#b91c1c;color:white;font-size:1rem;font-weight:700;";root.style.cssText="margin-top:24px;padding-top:16px;border-top:1px solid var(--line);";root.append(b);return root;}
 function resetCase(){selected=null;dossierNavigation(false);$("staff-person").value="";$("staff-search").value="";$("staff-player-results").replaceChildren();$("staff-picker").hidden=false;$("staff-back").hidden=true;$("staff-dossier").replaceChildren(el("p","Выберите участника из списка или нажмите «Дело» рядом с его ником в таблице."));}
 function openWindow(id,trigger){const d=$(id);if(d.open)return true;if(typeof d.showModal!=="function"){showStatus("Браузер не поддерживает всплывающие окна. Обновите браузер.");return false;}if(id==="staff-dialog"){windowEpoch++;returnFocus=trigger||document.activeElement;}else{ownerEpoch++;ownerReturn=trigger||document.activeElement;}d.showModal();const body=d.querySelector?.(".staff-dialog-body");if(body)body.scrollTop=0;return true;}
 function stillOpen(e){return $("staff-dialog").open&&e===windowEpoch&&can("read");}
 function homeSummary(notifications=[],inbox=null){
 if(!arguments.length){quickRevision++;quickBusy=false;quickFeedback();}
 const n=notifications.length+(inbox?.unread||0);$("staff-center-summary").textContent="Дела полка";$("staff-home-notifications").textContent=notifications.length?"Новые уведомления: "+n:n?"Новые уведомления: "+n:"";$("staff-inbox-badge").textContent=n>99?"99+":String(n);$("staff-inbox-launch").setAttribute("data-unread",String(n>0));$("staff-inbox-launch").setAttribute("aria-label",n?"Уведомления офицеров: "+n+" непрочитанных":"Уведомления офицеров");quickCount=n;quickAvailable=!!inbox;quickRows=[...(inbox?.items||[]).filter(x=>!x.read_at).map(x=>({kind:"inbox",id:x.id,item:x,time:x.created_at})),...notifications.map(x=>({kind:"expiry",id:x.id,item:x,time:x.ends_at}))].sort((a,b)=>(Date.parse(b.time)||0)-(Date.parse(a.time)||0));if($("staff-quick-dialog").open)drawQuick();}
 async function getInbox(unread=false){try{return await rpc("inbox",{p_unread:unread});}catch(e){if(e.status===401||e.status===403)throw e;return null;}}
 // A challenge belongs only to the current unlinked account and is never persisted.
 let identityEpoch=0,requesting=false,expires=0,expiryTimer;
 function resetChallenge(){
   identityEpoch++;requesting=false;expires=0;
   if(expiryTimer)clearTimeout(expiryTimer);
   $("staff-code-value").textContent="";
   $("staff-code-result").textContent="";
   $("staff-code-copy").hidden=true;
   $("staff-code").disabled=false;
   $("staff-code").textContent="Получить код подтверждения";
 }
 function identityState(pending){
   $("identity-launch").hidden=!pending;
   $("staff-code").hidden=!pending||!!expires;
   if(!pending)resetChallenge();
 }
 function checkExpiry(){
   if(!expires||Date.now()<expires)return;
   resetChallenge();
   $("staff-code").hidden=false;
   $("staff-code-result").textContent="Срок действия кода истёк. Получите новый код.";
 }
 async function requestCode(){
   checkExpiry();
   if($("identity-launch").hidden||requesting||expires)return;
   const epoch=identityEpoch;
   requesting=true;$("staff-code").disabled=true;
   $("staff-code-result").textContent="Получаем код…";
   try{
     const r={code:"0000abcde123",expires_at:new Date(Date.now()+600000).toISOString()};
     if(epoch!==identityEpoch)return;
     const until=Date.parse(r?.expires_at);
     if(!/^[a-f0-9]{12}$/i.test(r?.code||"")||!(until>Date.now()))throw Error();
     expires=until;
     $("staff-code-value").textContent=r.code;
     $("staff-code-result").textContent="Учебный код · в полку не действует. Срок до "+fmt(r.expires_at);
     $("staff-code-copy").hidden=false;
     $("staff-code").hidden=true;
     expiryTimer=setTimeout(checkExpiry,until-Date.now()+30);
   }catch{
     if(epoch===identityEpoch){
       $("staff-code-result").textContent="Не удалось получить код. Проверьте соединение и повторите попытку.";
       $("staff-code").textContent="Повторить";
     }
   }finally{
     if(epoch===identityEpoch){requesting=false;$("staff-code").disabled=false;}
   }
 }
 function initIdentity(){
   if(AccountsCore.previewRole()==="member"&&new URLSearchParams(location.search).get("confirm")==="1"){
     $("staff-identity").hidden=false;
     document.documentElement.classList.add("pending-preview");
     $("account-status").textContent="Новый аккаунт · демонстрация";
     $("staff-identity").querySelector("summary").textContent="Подтвердить аккаунт";
     $("staff-identity-state").textContent="Назовите код только владельцу полка в голосовом канале Discord. Он сверит ваш игровой ник и подтвердит аккаунт.";
     identityState(true);
   }
   $("identity-launch").addEventListener("click",()=>{
     if($("identity-launch").hidden)return;
     $("profile-menu-account").click();
     $("staff-identity").open=true;
     const title=$("staff-identity").querySelector("summary");
     title.focus({preventScroll:true});title.scrollIntoView({block:"start"});
     requestCode();
   });
   $("staff-code").addEventListener("click",requestCode);
   $("staff-code-copy").addEventListener("click",async()=>{
     checkExpiry();
     if(!expires||$("identity-launch").hidden)return;
     const epoch=identityEpoch;
     try{
       await navigator.clipboard.writeText($("staff-code-value").textContent);
       if(epoch===identityEpoch)$("staff-code-result").textContent="Код скопирован · до "+fmt(expires);
     }catch{
       if(epoch===identityEpoch)$("staff-code-result").textContent="Выделите код и скопируйте вручную. Действует до "+fmt(expires);
     }
   });
   document.addEventListener("visibilitychange",checkExpiry);
   $("staff-identity").addEventListener("toggle",checkExpiry);
 }
 function clear(){identityState(false);noticeSyncPending=false;closeQuick();if(typeof NoticeCore!=="undefined")NoticeCore.clear();homeSummary();closeWindow("staff-dialog");closeWindow("staff-owner-dialog");windowEpoch++;ownerEpoch++;access={grants:[]};clearPeople();syncRosterButton();for(const id of ["staff-center","staff-owner","staff-identity","staff-filter-wrap","staff-inbox-launch"])$(id).hidden=true;for(const id of ["staff-dossier","staff-overview","staff-owner-body"])$(id).replaceChildren();$("staff-code-result").textContent="";$("staff-filter").value="";document.dispatchEvent(new Event("staff-refresh-view"));}
 function fillPeople(){
  if(!can("read"))return;
  const s=$("staff-person"),needle=$("staff-search").value.trim().toLocaleLowerCase("ru"),old=selected||s.value;
  const options=[],matches=[];
  const placeholder=el("option","Выберите участника");placeholder.value="";options.push(placeholder);
  let count=0;
  for(const p of people){
   const match=!needle||p.nick.toLocaleLowerCase("ru").includes(needle);
   if(!match&&p.id!==old)continue;
   const rank=p.rank+(p.active?"":" · Вне полка");
   const option=el("option",p.nick+" · "+rank);option.value=p.id;options.push(option);
   if(!needle||!match||count>=20)continue;
   const row=el("div"),info=el("div");row.className="staff-player-result";
   info.append(el("strong",p.nick),el("small",rank));
   row.append(info,button("Дело",async()=>{if(!can("read")||!peopleById.has(p.id))return;s.value=p.id;await dossier(p.id);}));
   matches.push(row);count++;
  }
  s.replaceChildren(...options);s.value=peopleById.has(old)?old:"";
  if(needle&&!count)matches.push(el("p","Никого не найдено."));
  $("staff-player-results").replaceChildren(...matches);
 }
 function switchTab(next){if(!can("read")||!$("staff-dialog").open)return false;if(next==="audit"&&!can("audit"))next="cases";tab=next;dossierNavigation(false);if(typeof ActivityCore!=="undefined")ActivityCore.visit(({feed:"staff-feed",cases:"staff",active:"staff-status",expiry:"inbox",audit:"staff-audit"})[next]);$("staff-case-panel").hidden=next!=="cases";$("staff-overview").hidden=next==="cases";for(const k of ["feed","cases","active","expiry","audit"])$("staff-"+k).setAttribute("aria-pressed",String(k===next));return true;}
 function actionName(x,event=null){if(x==="roster"&&typeof RosterCore!=="undefined")return RosterCore.rosterEventName(event||{action:x})||"Изменён состав";if(x.startsWith("add:"))return "Добавлено: "+(kinds[x.slice(4)]||x.slice(4));if(x.startsWith("close:"))return "Решение: "+(states[x.slice(6)]||x.slice(6));return ({confirm:"Личность подтверждена",unlink:"Подтверждение отменено",grants:"Изменены права",roster:"Изменён состав"})[x]||x;}
 function showStatus(text){$("staff-status").textContent=text;}
 async function refresh(){const g=++generation;if(!permitted()){clear();return;}try{const a=await rpc("my_access");if(g!==generation||!permitted())return;const changed=JSON.stringify(access)!==JSON.stringify(a);let peopleChanged=false;access=a;syncRosterButton();const show=can("read"),owner=a.owner&&AccessCore.getRole()==="owner";if(!owner&&AccessCore.getRole()==="member")$("access-level").textContent=demo()?"Офицер · тестовый вид":a.link?(a.link.active?a.link.rank:"Вне состава"):"Пользователь";$("staff-identity").hidden=owner||demo();$("staff-identity-state").textContent=a.link?"Подтверждён: "+a.link.nick+" · "+a.link.rank:"Назовите код только владельцу полка в голосовом канале Discord. Он сверит ваш игровой ник и подтвердит аккаунт.";identityState(!a.link&&!owner&&!demo()&&AccessCore.getRole()==="member");$("staff-identity").querySelector?.("summary")?.replaceChildren?.(a.link?"Участник подтверждён":"Подтвердить аккаунт");$("staff-center").hidden=!show;if(!show)$("staff-inbox-launch").hidden=true;$("staff-owner").hidden=!owner;$("staff-filter-wrap").hidden=!show;$("staff-audit").hidden=!can("audit");
 if(!owner){closeWindow("staff-owner-dialog");$("staff-owner-body").replaceChildren();}if(!show){closeQuick();if(typeof NoticeCore!=="undefined")NoticeCore.clear();closeWindow("staff-dialog");tab="cases";$("staff-case-panel").hidden=false;$("staff-overview").hidden=true;homeSummary();peopleChanged=people.length>0;clearPeople();$("staff-dossier").replaceChildren();$("staff-overview").replaceChildren();$("staff-filter").value="";}else{const ps=await rpc("list");if(g!==generation||!can("read"))return;if(!Array.isArray(ps))throw Error("Некорректный список участников.");peopleChanged=JSON.stringify(ps)!==JSON.stringify(people);
 if(peopleChanged){setPeople(ps);refreshAttention();}
 if($("staff-dialog").open&&!$("staff-picker").hidden&&(peopleChanged||changed))fillPeople();if(selected&&!peopleById.has(selected)&&$("staff-dialog").open&&tab==="cases"&&!editorOpen){resetCase();fillPeople();}const revision=quickRevision;const [notifications,inbox]=await Promise.all([rpc("expiry"),getInbox(true)]);if(g!==generation||!can("read"))return;if(!quickBusy&&revision===quickRevision){const oldNotice=JSON.stringify(quickRows.map(x=>[x.kind,x.id,x.item?.read_at]));const oldCount=quickCount;homeSummary(notifications,inbox);if(inbox&&(oldCount!==quickCount||oldNotice!==JSON.stringify(quickRows.map(x=>[x.kind,x.id,x.item?.read_at]))))noticeSyncPending=true;$("staff-inbox-launch").hidden=false;if(typeof NoticeCore!=="undefined")NoticeCore.observe(notifications,inbox);}if(changed){discardEditor(true);$("staff-dossier").replaceChildren();$("staff-overview").replaceChildren();if($("staff-dialog").open&&selected&&tab==="cases")await dossier(selected);else if(tab==="audit"&&!can("audit"))switchTab("cases");else if($("staff-dialog").open&&tab==="feed")await feed();}}
 if(noticeSyncPending&&$("staff-dialog").open&&tab==="expiry"&&!editorOpen&&!Array.from($("staff-overview").querySelectorAll?.("textarea")||[]).some(t=>t.value.trim()||document.activeElement===t))await expiry();
 if(changed||peopleChanged)document.dispatchEvent(new Event("staff-refresh-view"));}catch{if(g===generation)clear();}}
 function matches(nick){if(!can("read"))return true;const k=$("staff-filter").value;if(!k)return true;const p=peopleByNick.get(nick);return !!p&&(k==="career"?(p.marks||[]).some(x=>["promote","demote","exclude"].includes(x)):(p.marks||[]).includes(k));}
 const rosterIdentityRows=new Map();
 function rememberRoster(rows){rosterIdentityRows.clear();for(const row of rows){const p=RosterCore.rowIdentity(row);rosterIdentityRows.set(RosterCore.nickKey(p.nick),row);}refreshAttention();}
 function rosterDossierHeading(p){const h=el("h3");if(!p){h.textContent="Личное дело";return h;}const row=rosterIdentityRows.get(RosterCore.nickKey(p.nick));const candidate=row?[row[0],p.rank,...row.slice(2)]:["["+p.nick.replace(/[&[\]]/g,c=>"&#"+c.charCodeAt(0)+";")+"]("+RosterCore.profileUrl(p.nick)+")",p.rank,"—","—","—","—","—","—"];try{const {icon,label}=createRosterIcon(RosterCore.rankIcon(candidate));h.append(icon,document.createTextNode(p.nick),label);}catch{h.textContent=p.nick;}return h;}
 function decorate(root,nick,rank=null){if(!can("read")||!nick)return;let p=peopleByNick.get(nick);if(!p&&demo()){if(demoDeleted.has(RosterCore.nickKey(nick)))return;p=demoPeople.find(x=>x.nick===nick);if(!p){p={id:"demo-roster-"+(++demoSeq),nick,rank:rank||"Участник · тестовое дело",active:true,marks:[],rosterCopy:!!rank};demoPeople.push(p);}else if(rank&&p.rank==="Участник · тестовое дело"){p.rank=rank;p.rosterCopy=true;}people.push(p);peopleByNick.set(p.nick,p);peopleById.set(p.id,p);}if(!p)return;const b=button("Дело "+(p.marks||[]).filter(x=>marks[x]).map(x=>marks[x]).join(""),async()=>{if(!can("read")||!openWindow("staff-dialog",b))return;switchTab("cases");$("staff-search").value="";await dossier(p.id);});b.className="staff-mark";b.setAttribute("aria-label","Личное дело "+nick);root.append(b);}
 function record(r,withControls=true){const epoch=windowEpoch,d=el("div");d.className="staff-record";d.setAttribute("data-kind",r.kind);d.setAttribute("data-status",r.effective_status||r.status);d.append(el("strong",(kinds[r.kind]||r.kind)+" · "+(r.kind==="comment"?"История":(states[r.effective_status]||r.status))),el("p",r.nick+" · "+r.author+" · "+fmt(r.created_at)),el("p",r.body));if(r.platform)d.append(el("small",r.platform));if(r.target_rank)d.append(el("p","Звание: "+r.target_rank));if(r.ends_at)d.append(el("p","С "+fmt(r.starts_at)+" до "+fmt(r.ends_at)));if(!withControls)return d;
 const actions=[];if(r.status==="open"&&r.effective_status!=="expired"&&(!self(r.person_id)||(r.kind==="leave"&&r.mine))){if(["warning","ban","mute"].includes(r.kind)&&(can("revoke-any")||(r.mine&&can("revoke-own"))))actions.push(["revoked","Снять"]);if(["promote","demote","exclude"].includes(r.kind)){if(can("career-decide"))actions.push(["approved","Одобрить"],["rejected","Отклонить"]);if(r.mine&&can("career"))actions.push(["withdrawn","Отозвать"]);}if(["review","leave","exemption","tag"].includes(r.kind)&&can(r.kind))actions.push(["closed","Закрыть"]);}
 if(r.kind==="note"&&r.status==="open"&&r.effective_status!=="expired"&&!self(r.person_id)&&can("note")&&(r.mine||(!demo()&&access.owner===true&&AccessCore.getRole()==="owner")||can("revoke-any")))actions.push(["closed","Закрыть заметку"]);
 const controls=el("div");controls.className="staff-record-actions";
 if(actions.length){const b=el("button","Изменить статус");b.type="button";b.addEventListener("click",()=>{const why=el("textarea"),choice=select(actions);why.maxLength=2000;why.placeholder="Причина решения (необязательно)";const person={id:r.person_id,nick:r.nick};const grant= ["warning","ban","mute"].includes(r.kind)?(can("revoke-any")?"revoke-any":"revoke-own"):["promote","demote","exclude"].includes(r.kind)?(can("career-decide")?"career-decide":"career"):r.kind;edit(kinds[r.kind]+": изменить статус",person,b,[field("Решение",choice),field("Причина (необязательно)",why)],async()=>{const reason=why.value.trim()||"Без комментария";if(reason.length>2000)throw Error("Причина не должна превышать 2000 символов.");if(!actions.some(([status])=>status===choice.value))throw Error("Недопустимое решение.");await rpc("close",{p_record:r.id,p_status:choice.value,p_reason:reason});},grant);});controls.append(b);}
 if(can("comment")){const b=el("button","Комментировать");b.type="button";b.addEventListener("click",()=>{const t=el("textarea"),context=el("p",r.body);context.className="staff-editor-context";t.maxLength=2000;t.placeholder="Текст комментария";edit("Комментарий",{id:r.person_id,nick:r.nick},b,[context,field("Комментарий",t)],async()=>{if(!t.value.trim())throw Error("Введите комментарий.");if(t.value.trim().length>2000)throw Error("Комментарий не должен превышать 2000 символов.");await rpc("add",{p_person:r.person_id,p_kind:"comment",p_body:t.value,p_parent:r.id});},"comment");});controls.append(b);}
 if(controls.children.length)d.append(controls);return d;}
 function addForm(id){
 const root=el("div");root.className="staff-actions";const person=peopleById.get(id);if(!person)return root;
 if(self(id))root.append(el("small","Своё личное дело: можно оформить отсутствие и отвечать на существующие записи. Служебные решения принимает другой офицер."));
 const groups=[["Заметка",["note"]],["Наказание",["warning","ban","mute"]],["Отсутствие",["leave","exemption"]],["Решение / отметка",["review","promote","demote","exclude","tag"]]];
 for(const [label,keys] of groups){const opts=keys.filter(k=>canAdd(id,k)).map(k=>[k,kinds[k]]);if(!opts.length)continue;const b=el("button",label==="Заметка"?"+ Заметка":label);b.type="button";b.addEventListener("click",()=>{const k=select(opts),body=el("textarea"),start=inp("datetime-local"),end=inp("datetime-local"),platform=select(["Discord","War Thunder","Другое"].map(x=>[x,x])),rank=select(ranks.map(x=>[x,x]));body.maxLength=2000;body.placeholder=label==="Заметка"?"Текст заметки":"Причина / комментарий (необязательно)";const dates=el("div"),pf=field("Где применено",platform),rf=field("Новое звание",rank),duration=select([["permanent","Бессрочно"],["hour","1 час"],["1","1 день"],["3","3 дня"],["7","7 дней"],["14","14 дней"],["30","30 дней"],["custom","Указать даты"]]),custom=el("div");custom.append(field("Начало (пусто — сейчас)",start),field("Окончание",end));const termHint=el("small");termHint.setAttribute("aria-live","polite");dates.append(field("Срок",duration),custom,termHint);
 function show(){const timed=["warning","ban","mute","leave","exemption"].includes(k.value),absence=["leave","exemption"].includes(k.value);dates.hidden=!timed;pf.hidden=!["ban","mute"].includes(k.value);rf.hidden=!["promote","demote"].includes(k.value);custom.hidden=!timed||duration.value!=="custom";if(absence&&duration.value==="permanent"){duration.value="7";custom.hidden=true;}duration.options[0].disabled=absence;termHint.textContent=duration.value==="permanent"?"Без даты окончания.":duration.value==="custom"?"Окончание должно быть позже начала.":"Срок отсчитывается с момента сохранения.";}
 k.addEventListener("change",show);duration.addEventListener("change",show);show();const content=[];if(opts.length>1)content.push(field("Действие",k));content.push(field(label==="Заметка"?"Заметка":"Комментарий",body),dates,pf,rf);
 edit(label==="Заметка"?"Новая заметка":label,person,b,content,async()=>{if(!people.some(p=>p.id===id&&p.active!==false)||!canAdd(id,k.value))throw Error("Это действие недоступно для выбранного личного дела.");if(body.value.trim().length>2000)throw Error("Комментарий не должен превышать 2000 символов.");if(["leave","exemption"].includes(k.value)&&duration.value==="permanent")throw Error("Укажите срок отсутствия.");if(["note","comment"].includes(k.value)&&!body.value.trim())throw Error("Введите текст записи.");let begins=null,ends=null;if(!dates.hidden){if(duration.value==="custom"){if((start.value&&!Number.isFinite(Date.parse(start.value)))||(end.value&&!Number.isFinite(Date.parse(end.value))))throw Error("Проверьте даты.");begins=start.value?new Date(start.value).toISOString():null;ends=end.value?new Date(end.value).toISOString():null;if(!ends)throw Error("Укажите окончание.");}else if(duration.value!=="permanent"){const now=Date.now();begins=new Date(now).toISOString();ends=new Date(now+(duration.value==="hour"?3600000:Number(duration.value)*86400000)).toISOString();}}if(ends&&Date.parse(ends)<= (begins?Date.parse(begins):Date.now()))throw Error("Окончание должно быть позже начала.");await rpc("add",{p_person:id,p_kind:k.value,p_body:body.value.trim()||"Без комментария",p_starts:begins,p_ends:ends,p_platform:pf.hidden?null:platform.value,p_target_rank:rf.hidden?null:rank.value});},required[opts[0][0]]);});root.append(b);}
 return root;
 }
 async function dossier(id){if(!can("read")||!$("staff-dialog").open)return;switchTab("cases");selected=id||null;if(id&&typeof ActivityCore!=="undefined")ActivityCore.visit("dossier");const root=$("staff-dossier");if(!id){resetCase();fillPeople();return;}dossierNavigation(true);$("staff-picker").hidden=true;$("staff-back").hidden=false;const g=generation,e=windowEpoch;root.replaceChildren(el("p","Загрузка личного дела…"));let r,a;try{[r,a]=await Promise.all([rpc("records",{p_person:id}),rpc("audit",{p_person:id})]);}catch(err){if(g===generation&&stillOpen(e)&&selected===id&&tab==="cases"){root.replaceChildren(el("p","Не удалось загрузить личное дело."),button("Повторить",()=>dossier(id)));}return;}if(g!==generation||!stillOpen(e)||selected!==id||tab!=="cases")return;const p=peopleById.get(id);if(!p){root.replaceChildren(el("p","Участник больше недоступен."),button("К списку участников",()=>{resetCase();fillPeople();}));return;}if(!Array.isArray(r)||!Array.isArray(a)){root.replaceChildren(el("p","Получены некорректные данные личного дела."),button("Повторить",()=>dossier(id)));return;}root.replaceChildren(rosterDossierHeading(p),el("small",(p?.rank||"")+(p?.active===false?" · Вне полка":"")),addForm(id),el("h4","Записи · "+r.length));const list=el("div"),filter=select([["","Все записи"],["notes","Заметки и комментарии"],["discipline","Наказания"],["absence","Отсутствие"],["career","Кадровые решения"],["tags","Отметки и рассмотрения"]]);const categories={notes:["note","comment"],discipline:["warning","ban","mute"],absence:["leave","exemption"],career:["promote","demote","exclude","rank"],tags:["tag","review"]};function drawRecords(){const visible=r.filter(x=>!filter.value||categories[filter.value]?.includes(x.kind));list.replaceChildren(...(visible.length?visible.map(row=>record(row)):[el("p","Записей пока нет.")]));}filter.addEventListener("change",drawRecords);if(r.length){const label=field("Показать",filter);label.className="staff-record-filter";root.append(label);}root.append(list);drawRecords();const history=detail("История действий · "+a.length);for(const x of a)history.append(el("p",fmt(x.created_at)+" · "+x.author+" · "+actionName(x.action,x)+(x.detail?.reason?" · "+x.detail.reason:"")));root.append(history);const rosterControls=[rosterPromoteControl(p),rosterStatusControl(p)].filter(x=>x.childElementCount);if(rosterControls.length){const management=detail("Управление составом");management.className="staff-roster-management";management.append(...rosterControls);root.append(management);}}
 async function active(){if(!switchTab("active"))return;const g=generation,e=windowEpoch,r=await rpc("records",{p_active:true});if(g!==generation||!stillOpen(e)||tab!=="active")return;const root=$("staff-overview");root.replaceChildren(el("h3","Действующие и запланированные статусы"));renderFeedList(root,r,"Нет записей по выбранным условиям.",true);}
 const feedCategories={roster:["roster"],notes:["note","comment"],discipline:["warning","ban","mute"],absence:["leave","exemption"],career:["promote","demote","exclude","rank"],review:["review","tag"]};
 let feedFilter="",feedMine="all",feedSearch="",feedLimit=30;
 function eventVerb(r){if(r.action==="roster"&&typeof RosterCore!=="undefined")return RosterCore.rosterEventName(r,true);
 const added={note:"оставил заметку",comment:"оставил комментарий",warning:"выдал предупреждение",ban:"назначил бан",mute:"назначил мут",review:"вынес на рассмотрение",leave:"оформил отсутствие",exemption:"освободил от активности",promote:"предложил повысить",demote:"предложил понизить",exclude:"предложил исключить",tag:"поставил отметку"};
 if(r.action?.startsWith("add:"))return added[r.kind]||"добавил запись";
 const closed={"close:revoked":"снял наказание","close:approved":"одобрил рекомендацию","close:rejected":"отклонил рекомендацию","close:withdrawn":"отозвал рекомендацию","close:closed":"закрыл запись"};
 return closed[r.action]||"изменил запись";
 }
 function eventCard(r){const d=el("div");d.className="staff-event";
 d.append(el("small",fmt(r.created_at)),el("h4",r.author+" — "+eventVerb(r)),el("strong","Игрок: "+r.nick));
 if(r.action?.startsWith("close:"))d.append(el("small",kinds[r.kind]||r.kind));
 if(r.parent_kind)d.append(el("small","К записи: "+(kinds[r.parent_kind]||r.parent_kind)+(r.parent_author?" · "+r.parent_author:"")));
 if(r.platform)d.append(el("small",r.platform));if(r.target_rank)d.append(el("small","Звание: "+r.target_rank));
 if(r.body)d.append(el("p",r.body));if(r.ends_at&&r.action?.startsWith("add:"))d.append(el("small","До "+fmt(r.ends_at)));
 return d;}
 function renderFeedList(root,rows,empty,activeOnly=false,events=false){
 const filters=el("div"),search=inp("search"),scope=select([["all","Все офицеры"],["mine","Только мои записи"]]),category=select([["","Все записи"],["notes","Заметки и комментарии"],["discipline","Наказания"],["absence","Отсутствие"],["career","Кадровые решения"],["review","Рассмотрение и отметки"],["roster","Состав полка"]]),list=el("div"),count=el("p");filters.className="staff-feed-filters";count.className="staff-feed-meta";search.placeholder="Ник игрока или автора";search.value=feedSearch;scope.value=feedMine;category.value=feedFilter;filters.append(field("Поиск",search),field("Автор",scope),field("Тип записи",category));
 function draw(){if(!can("read")||!$("staff-dialog").open)return;list.replaceChildren();const q=feedSearch.trim().toLocaleLowerCase("ru");const shown=rows.filter(r=>(feedMine!=="mine"||r.mine)&&(!feedFilter||feedCategories[feedFilter]?.includes(r.kind))&&(!q||(r.nick+" "+r.author).toLocaleLowerCase("ru").includes(q)));count.textContent="Показано "+Math.min(feedLimit,shown.length)+" из "+shown.length+(activeOnly?"":" · последние 500 записей сервера");for(const r of shown.slice(0,feedLimit)){const d=events?eventCard(r):record(r);if(r.person_id)d.append(button("Личное дело",async()=>{if(!can("read"))return;await dossier(r.person_id);}));list.append(d);}if(!shown.length)list.append(el("p",empty));if(shown.length>feedLimit)list.append(button("Показать ещё",async()=>{feedLimit+=30;draw();}));}
 let searchTimer;search.addEventListener("input",()=>{feedSearch=search.value;feedLimit=30;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(list.isConnected)draw();},150);});scope.addEventListener("change",()=>{feedMine=scope.value;feedLimit=30;draw();});category.addEventListener("change",()=>{feedFilter=category.value;feedLimit=30;draw();});const options=detail("Поиск и фильтры");options.className="staff-feed-options";options.open=!!(feedSearch||feedFilter||feedMine==="mine");const resetFilters=button("Сбросить фильтры",async()=>{clearTimeout(searchTimer);feedSearch="";feedMine="all";feedFilter="";feedLimit=30;search.value="";scope.value="all";category.value="";draw();});options.append(filters,resetFilters);root.append(options,count,list);draw();
 }
 function attentionPanel(){
   if(!can("read")||!moduleEnabled("monitor")||!$("staff-dialog").open||tab!=="feed")return null;
   const groups=new Map();
   for(const row of rosterIdentityRows.values()){
     const {nick,rank}=RosterCore.rowIdentity(row);
     const person=peopleByNick.get(nick);
     if(person&&!person.active)continue;
     const reason=attentionReason(row,rank,person?.marks||[]);
     if(!reason)continue;
     if(!groups.has(reason.kind))groups.set(reason.kind,[]);
     groups.get(reason.kind).push({nick,rank,reason});
   }
   const total=[...groups.values()].reduce((s,list)=>s+list.length,0);
   const panel=detail("Мониторинг активности · "+total);
   panel.id="staff-attention";
   const date=measurementSnapshot?reportPeriod(measurementSnapshot).range:"";
   panel.append(el("small",date+" · Только для проверки. Статусы и наказания не меняются."));
   if(!total)panel.append(el("p",rosterIdentityRows.size?"Нет игроков по этим условиям.":"Состав ещё загружается."));
   const groupsBar=el("div");groupsBar.className="monitor-filters";
   const members=[...rosterIdentityRows.values()];
   for(const [code,label] of [["noSB","Без СБ"],["new","Новые"],["warning","С отметкой !"],["review","На рассмотрении"]]){
     const count=members.filter(r=>activityMatch(r,code)).length;
     const b=button(label+" · "+count,()=>{
       if(!can("read")||!moduleEnabled("monitor"))return;
       closeWindow("staff-dialog");
       document.dispatchEvent(new CustomEvent("staff-activity-filter",{detail:code}));
     });
     b.disabled=!count;groupsBar.append(b);
   }
   panel.append(el("small","Фильтры всего состава"),groupsBar);
   const list=el("div");list.className="attention-list";
   panel.append(list);
   function fill(){
     list.replaceChildren();
     if(!panel.open||!can("read")||!moduleEnabled("monitor")||!$("staff-dialog").open||tab!=="feed")return;
     for(const [kind,title] of [["missing","Сверить замеры"],["idle","Нет боёв в обоих режимах"],["sim","Только РБ"]]){
       const entries=groups.get(kind);if(!entries)continue;
       list.append(el("h4",title+" · "+entries.length));
       for(const {nick,rank,reason} of entries){
         const row=el("div"),copy=el("div");
         copy.append(el("strong",nick),el("small",reason.text));
         row.className="attention-row";row.dataset.reason=kind;row.append(copy);
         decorate(row,nick,rank);list.append(row);
       }
     }
   }
   panel.addEventListener("toggle",fill);
   panel.append(el("small","Нули проверяем только у рядовых без отпуска и освобождения. Пропуски замеров показываем отдельно для всех званий."));
   return panel;
 }
 function refreshAttention(){
   const current=$("staff-attention");
   if(!current){if($("staff-overview")?.querySelector(".staff-feed-summary")){const panel=attentionPanel();if(panel)$("staff-overview").querySelector("h3")?.after(panel);}return;}
   const next=attentionPanel();
   if(next){next.open=current.open;current.replaceWith(next);}else current.remove();
 }
 async function feed(){
 if(!switchTab("feed"))return;const g=generation,e=windowEpoch,root=$("staff-overview");root.replaceChildren(el("p","Загружаем записи…"));
 let r,events=true;try{r=await rpc("actions");}catch(err){if(err.status!==404)throw err;events=false;r=await rpc("records",{});}if(g!==generation||!stillOpen(e)||tab!=="feed")return;
 root.replaceChildren(el("h3","Работа офицеров"));const attention=attentionPanel();if(attention)root.append(attention);const summary=el("div");summary.className="staff-feed-summary";
 const tiles=[["На рассмотрении",["review","promote","demote","exclude"]],["С наказаниями",["warning","ban","mute"]],["Отсутствие / освобождение",["leave","exemption"]],["С отметками",["tag"]]];
 for(const [label,keys] of tiles){const n=people.filter(p=>p.active&&(p.marks||[]).some(k=>keys.includes(k))).length;const d=el("div");d.append(el("strong",String(n)),el("span",label));summary.append(d);}
 const overview=detail("Сводка по составу");overview.append(summary);root.append(overview,el("h4","Действия офицеров"));if(!events)root.append(el("p","Полная история действий пока не подключена. Показаны исходные записи."));renderFeedList(root,r,"Пока нет действий по выбранным условиям.",false,events);
 }
 function noticeTitle(x){if(x.action==="confirm")return "Личность подтверждена";if(x.action==="grants")return "Ваши офицерские права изменены";if(x.action==="roster")return x.operation==="add"?"Участник добавлен в состав":x.operation==="delete"?"Участник исключён из состава":"Изменена запись состава";if(x.action.startsWith("add:"))return "Добавлено: "+(kinds[x.kind]||kinds[x.action.slice(4)]||"Запись");if(x.action.startsWith("close:"))return (kinds[x.kind]||"Запись")+" — "+(states[x.action.slice(6)]||"Статус изменён");return "Служебное изменение";}
 function closeQuick(){const d=$("staff-quick-dialog");if(d.open)d.close();$("staff-quick-list").replaceChildren();$("staff-inbox-launch").setAttribute("aria-expanded","false");}
 function openFullNotice(target=null){if(!can("read")){closeQuick();return;}closeQuick();if(!openWindow("staff-dialog",$("staff-inbox-launch")))return;inboxUnreadOnly=!!target;noticeTarget=target;return safe(expiry);}
 // The quick window shows five items. The badge counts the entire unread inbox
 // plus expiry reminders, which are acknowledged through a separate endpoint.
 let quickBusy=false,quickRevision=0;
 function quickControls(){
  const blocked=quickBusy||!can("read");
  $("staff-quick-list").setAttribute("aria-busy",String(quickBusy));
  $("staff-quick-read-all").disabled=blocked||!quickCount||!quickAvailable;
  $("staff-quick-all").disabled=blocked;
  $("staff-quick-cases").disabled=blocked;
  for(const b of $("staff-quick-list").querySelectorAll?.("button")||[])b.disabled=blocked;
  $("staff-quick-count").textContent=quickBusy?"Отмечаем…":"Непрочитанные · "+quickCount;
 }
 function quickFeedback(message=""){
  const status=$("staff-quick-feedback");
  status.textContent=message;
  status.hidden=!message;
 }
 function drawQuick(){
  const root=$("staff-quick-list"),scroll=root.scrollTop;
  root.replaceChildren();
  if(!can("read"))return;
  if(!quickAvailable)root.append(el("small","Часть уведомлений недоступна. Попробуй открыть полный список."));
  if(!quickRows.length)root.append(el("p",quickAvailable?"Нет непрочитанных уведомлений.":"Нет доступных событий."));
  for(const row of quickRows.slice(0,5)){
   const x=row.item,d=el("div"),actions=el("div");
   d.className="staff-quick-item";
   const title=row.kind==="expiry"?"Срок истёк: "+(kinds[x.kind]||"Наказание"):noticeTitle(x);
   d.append(el("strong",title));
   const who=[x.author,x.reply_to,x.nick,x.action==="roster"?x.rank:null].filter(Boolean).join(" · ");
   if(who)d.append(el("small",who));
   if(typeof x.body==="string"&&x.body)d.append(el("p",x.body.length>160?x.body.slice(0,160)+"…":x.body));
   if(row.time)d.append(el("small",fmt(row.time)));
   actions.className="staff-quick-actions";
   actions.setAttribute("role","group");
   actions.setAttribute("aria-label",title+(who?" · "+who:""));
   const read=button("Прочитать",()=>readQuick(row));
   read.className="staff-quick-read";
   actions.append(button("Открыть",async()=>openFullNotice({kind:row.kind,id:row.id})),read);
   d.append(actions);root.append(d);
  }
  if(quickCount>5)root.append(el("small","Показаны 5 последних. «Прочитать все» охватывает все непрочитанные уведомления."));
  root.scrollTop=scroll||0;
  quickControls();
 }
 async function readQuick(row=null){
  const dialog=$("staff-quick-dialog");
  if(!dialog.open||quickBusy||!can("read")||!quickCount)return;
  if(row?!quickRows.includes(row):!quickAvailable)return;
  const snapshot=row?[row]:quickRows.slice();
  const expired=snapshot.filter(x=>x.kind==="expiry");
  const messages=snapshot.filter(x=>x.kind==="inbox");
  const total=row?messages.length:quickCount-expired.length;
  const index=row?quickRows.indexOf(row):-1;
  const revision=++quickRevision;
  const valid=()=>revision===quickRevision&&can("read");
  quickBusy=true;quickFeedback();quickControls();
  let failed=false;
  try{
   // Use only IDs present at the click. For inboxes larger than one server
   // page fetch older unread pages and leave later arrivals untouched.
   const seen=new Set(),latest=messages.reduce((t,m)=>Math.max(t,Date.parse(m.time)||0),0)||Date.now();
   let page=messages.map(m=>m.item);
   while(valid()&&seen.size<total){
    if(!page.length){
     const result=await rpc("inbox",{p_unread:true});
     if(!valid())return;
     page=result.items.filter(x=>!x.read_at&&(Date.parse(x.created_at)||0)<=latest);
    }
    const ids=[...new Set(page.filter(x=>x.id!=null&&!seen.has(String(x.id))).map(x=>x.id))].slice(0,Math.min(100,total-seen.size));
    if(!ids.length)break;
    await rpc("inbox_read",{p_ids:ids});
    ids.forEach(id=>seen.add(String(id)));
    page=[];
   }
   for(const event of expired){
    if(!valid())return;
    await rpc("ack",{p_record:event.id});
   }
  }catch(e){
   if(!valid())return;
   if(e.status===401||e.status===403){clear();return;}
   failed=true;
  }finally{
   if(valid()){
    // Always reconcile the badge, even after only some writes succeeded.
    let latest=null;
    try{
     const [expiryItems,inbox]=await Promise.all([rpc("expiry"),rpc("inbox",{p_unread:true})]);
     if(Array.isArray(expiryItems)&&Array.isArray(inbox?.items))latest={expiryItems,inbox};
    }catch(e){if(valid()&&(e.status===401||e.status===403))clear();}
    if(valid()){
     ++quickRevision;quickBusy=false;
     if(latest){
      homeSummary(latest.expiryItems,latest.inbox);
      const left=new Set(quickRows.map(x=>x.kind+":"+x.id));
      failed=failed||snapshot.some(x=>left.has(x.kind+":"+x.id));
     }else drawQuick();
     if(dialog.open){
      if(!latest)quickFeedback("Не удалось обновить список. Проверь подключение и повтори попытку.");
      else if(failed)quickFeedback("Часть уведомлений осталась непрочитанной. Попробуй ещё раз.");
      const next=$("staff-quick-list").querySelectorAll?.(".staff-quick-read")||[];
      const focus=next[Math.min(index,next.length-1)]||($("staff-quick-read-all").disabled?$("staff-quick-close"):$("staff-quick-read-all"));
      focus.focus?.({preventScroll:true});
     }
    }
   }
  }
 }
 function openQuick(){if(!can("read"))return;const d=$("staff-quick-dialog");if(d.open){closeQuick();return;}const rect=$("staff-inbox-launch").getBoundingClientRect?.();if(rect&&d.style){const w=window.innerWidth||360,h=window.innerHeight||640;d.style.setProperty("--quick-top",Math.max(8,Math.min(rect.bottom+8,h*.28))+"px");d.style.setProperty("--quick-right",Math.max(8,w-( $("profile-launch").getBoundingClientRect?.()?.right||rect.right))+"px");}quickFeedback();drawQuick();d.showModal();$("staff-inbox-launch").setAttribute("aria-expanded","true");}
 function focusNotice(d,kind,id){if(noticeTarget?.kind===kind&&String(noticeTarget.id)===String(id)){d.className+=" staff-notice-target";noticeTarget=null;return true;}return false;}
 async function expiry(){
 if(!switchTab("expiry"))return;const load=++noticeLoad,e=windowEpoch,root=$("staff-overview");root.replaceChildren(el("p","Загружаем уведомления…"));
 const [r,inbox]=await Promise.all([rpc("expiry"),getInbox(inboxUnreadOnly)]);if(load!==noticeLoad||!stillOpen(e)||tab!=="expiry")return;homeSummary(r,inbox);if(inbox)noticeSyncPending=false;
 root.replaceChildren(el("h3","Уведомления"));let focused=null;const view=select([["new","Непрочитанные"],["all","Все последние"]]);view.value=inboxUnreadOnly?"new":"all";view.addEventListener("change",()=>{inboxUnreadOnly=view.value==="new";safe(expiry);});root.append(field("Показать",view));
 if(!inbox)root.append(el("p","Общие уведомления пока недоступны. Истечение наказаний работает."));
 const items=inbox?.items||[],ids=items.filter(x=>!x.read_at).map(x=>x.id);
 if(ids.length)root.append(button("Отметить показанные прочитанными",async()=>{await rpc("inbox_read",{p_ids:ids});await refresh();if(stillOpen(e)&&tab==="expiry")await expiry();}));
 for(const x of items){const d=el("div"),actions=el("div"),feedback=el("p");d.className="staff-record"+(!x.read_at?" staff-notice-new":"");if(focusNotice(d,"inbox",x.id))focused=d;actions.className="staff-notice-actions";feedback.className="staff-feedback";feedback.setAttribute("role","status");d.append(el("strong",noticeTitle(x)),el("p","От: "+x.author),el("p","Кому: "+(x.action==="roster"?"Офицерам и разработчику":x.reply_to|| (x.person_id?"Офицерам с доступом":"Получателю уведомления"))),el("p",(x.nick?(x.action==="roster"?"Участник: ":"Личное дело: ")+x.nick+(x.rank?" · "+x.rank:"")+" · ":"")+fmt(x.created_at)));
 if(x.context_body){const context=el("p",x.context_body);context.className="staff-notice-context";d.append(el("small","Исходная запись"),context);}
 if(typeof x.body==="string"){const body=el("p",x.body);body.className="staff-notice-body";d.append(el("small",x.action==="roster"&&x.operation==="delete"?"Причина исключения":x.action.startsWith("close:")?"Причина решения":"Текст сообщения"),body);}else if(x.action.startsWith("add:")||x.action.startsWith("close:"))d.append(el("small","Полный текст пока недоступен. Откройте личное дело."));
 if(x.record_id&&x.person_id&&can("comment")){const reply=el("div"),t=el("textarea");reply.className="staff-notice-reply";reply.hidden=true;t.maxLength=2000;t.placeholder="Текст ответа";t.setAttribute("aria-label","Ответ на уведомление");const toggle=el("button","Ответить");toggle.type="button";toggle.addEventListener("click",()=>{if(!stillOpen(e)||tab!=="expiry"||!can("comment"))return;reply.hidden=!reply.hidden;if(!reply.hidden)t.focus?.();});actions.append(toggle);const send=button("Отправить",async()=>{if(!stillOpen(e)||tab!=="expiry"||!can("comment"))return;const body=t.value.trim();if(!body||body.length>2000)throw Error("Введите ответ от 1 до 2000 символов.");await rpc("add",{p_person:x.person_id,p_kind:"comment",p_body:body,p_parent:x.record_id});t.value="";reply.hidden=true;if(stillOpen(e)&&tab==="expiry")feedback.textContent="Ответ отправлен и сохранён в личном деле.";},feedback);reply.append(t,send);d.append(actions,reply,feedback);}else d.append(actions,feedback);
 if(!x.read_at)actions.append(button("Прочитано",async()=>{await rpc("inbox_read",{p_ids:[x.id]});await refresh();if(stillOpen(e)&&tab==="expiry")await expiry();},feedback));if(x.person_id)actions.append(button("Личное дело",async()=>{if(can("read"))await dossier(x.person_id);},feedback));root.append(d);}

 if(r.length)root.append(el("h4","Истёкшие наказания"));
 for(const x of r){const d=el("div");d.className="staff-record staff-notice-new";if(focusNotice(d,"expiry",x.id))focused=d;d.append(el("strong","Срок истёк: "+kinds[x.kind]),el("p",x.nick+" · "+fmt(x.ends_at)),button("Прочитано",async()=>{await rpc("ack",{p_record:x.id});await refresh();if(stillOpen(e)&&tab==="expiry")await expiry();}));root.append(d);}
 if(focused)focused.scrollIntoView?.({block:"nearest"});if(noticeTarget){root.append(el("small","Выбранное уведомление больше не находится в списке непрочитанных. Переключитесь на все последние."));noticeTarget=null;}
 if(!r.length&&!items.length&&inbox)root.append(el("p","Нет уведомлений по выбранному фильтру."));if(inbox)root.append(el("small",demo()?"Тестовые уведомления · только в этой вкладке.":"До 100 записей за раз. Непрочитанные сохраняются на сервере."));
 }
 function auditCategory(x){if(x.action==="roster")return "roster";const k=x.kind||x.detail?.kind||x.action.split(":")[1];if(x.action.startsWith("close:"))return "close";if(["note","comment"].includes(k))return "notes";if(["warning","ban","mute"].includes(k))return "discipline";if(["review","tag"].includes(k))return "review";if(["promote","demote","exclude","rank"].includes(k))return "career";if(["leave","exemption"].includes(k))return "absence";return "admin";}
 function auditCard(x,e){const d=el("article"),head=el("div"),badge=el("strong",x.action.startsWith("add:")?(kinds[x.kind||x.action.slice(4)]||actionName(x.action)):x.action.startsWith("close:")?(states[x.action.slice(6)]||actionName(x.action)):actionName(x.action,x)),when=el("small",new Date(x.created_at).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}));d.className="staff-audit-card";head.className="staff-audit-head";badge.className="staff-audit-badge audit-"+auditCategory(x);head.append(badge,when);const route=el("div");route.className="staff-audit-route";const from=el("span");from.append(el("small","Автор"),el("strong",x.author));route.append(from);if(x.nick){const to=el("span");to.append(el("small","Игрок"),el("strong",x.nick));route.append(to);}d.append(head,route);if(x.action.startsWith("close:")&&x.kind)d.append(el("small","Тип записи: "+(kinds[x.kind]||x.kind)));if(x.parent_author)d.append(el("small","Ответ на запись: "+x.parent_author));
 const body=x.action.startsWith("close:")||x.action==="roster"?x.detail?.reason||x.body:x.body;if(typeof body==="string"&&body){const content=el("div");content.className="staff-audit-text";content.append(el("small",x.action.startsWith("close:")||x.action==="roster"?"Причина решения":"Текст записи"),el("p",body));d.append(content);}else if(x.action.startsWith("add:"))d.append(el("small","Текст доступен в личном деле."));
 if(x.person_id)d.append(button("Личное дело",async()=>{if(stillOpen(e)&&tab==="audit"&&can("audit"))await dossier(x.person_id);}));return d;}
 async function audit(){if(!can("audit")||!switchTab("audit"))return;const g=generation,e=windowEpoch,root=$("staff-overview");root.replaceChildren(el("p","Загружаем журнал…"));let r,events,partial=false;try{[r,events]=await Promise.all([rpc("audit"),rpc("actions").catch(()=>{partial=true;return [];})]);if(!Array.isArray(r)||!Array.isArray(events))throw Error("Некорректные данные журнала.");}catch{if(g===generation&&stillOpen(e)&&can("audit")&&tab==="audit")root.replaceChildren(el("p","Не удалось загрузить журнал."),button("Повторить",()=>audit()));return;}if(g!==generation||!stillOpen(e)||!can("audit")||tab!=="audit")return;
 const eventMap=new Map(events.map(x=>[String(x.event_id),x]));const rows=r.map(x=>{const event=eventMap.get(String(x.id));return {...x,nick:x.nick||x.detail?.nick,kind:event?.kind||x.detail?.kind,body:event?.body,parent_author:event?.parent_author,mine:AccountsCore.isCurrentActor?.(x.actor)===true||event?.mine===true};}).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||Number(b.id)-Number(a.id));
 root.replaceChildren(el("h3","Журнал офицеров"));if(partial)root.append(el("p","Дополнительные сведения о действиях недоступны. Основной журнал загружен."),button("Обновить журнал",()=>audit()));
 const tools=el("div");tools.className="staff-audit-tools";const search=inp("search"),category=select([["","Все действия"],["notes","Заметки и комментарии"],["discipline","Наказания"],["review","Рассмотрение и отметки"],["career","Кадровые решения"],["absence","Отсутствие"],["close","Закрытия и решения"],["admin","Управление и права"],["roster","Состав полка"]]),scope=select([["all","Все офицеры"],["mine","Только мои действия"]]),list=el("div"),count=el("small");search.placeholder="Ник игрока или офицера";search.setAttribute("aria-label","Поиск по нику игрока или офицера");const filters=el("div");filters.className="staff-audit-selects";filters.append(field("Действие",category),field("Автор",scope));tools.append(search,filters,button("Сбросить фильтры",async()=>{search.value="";category.value="";scope.value="all";clearTimeout(auditTimer);limit=30;draw();}));count.className="staff-audit-count";root.append(tools);
 if(access.owner&&AccessCore.getRole()==="owner"&&!demo()){const admin=detail("Управление журналом"),feedback=el("p");admin.className="staff-audit-admin";feedback.setAttribute("role","status");admin.append(el("p","Очистка скрывает старые события из общего журнала для всех. Личные дела, уведомления и действия офицеров сохраняются."),button("Очистить журнал",async()=>{if(!stillOpen(e)||tab!=="audit"||!access.owner||AccessCore.getRole()!=="owner"||!window.confirm("Очистить общий журнал для всех? История личных дел и уведомления сохранятся."))return;await rpc("audit_clear");if(stillOpen(e)&&tab==="audit")await audit();},feedback),feedback);root.append(admin);}
 root.append(count,list);let limit=30;function draw(){if(!stillOpen(e)||tab!=="audit"||!can("audit"))return;list.replaceChildren();const q=search.value.trim().toLocaleLowerCase("ru"),shown=rows.filter(x=>(!category.value||auditCategory(x)===category.value)&&(scope.value!=="mine"||x.mine)&&(!q||((x.nick||"")+" "+x.author).toLocaleLowerCase("ru").includes(q)));count.textContent="Показано "+Math.min(limit,shown.length)+" из "+shown.length;let day=null;for(const x of shown.slice(0,limit)){const date=new Date(x.created_at).toLocaleDateString("ru-RU");if(date!==day){day=date;const today=new Date(),yesterday=new Date();yesterday.setDate(today.getDate()-1);const label=date===today.toLocaleDateString("ru-RU")?"Сегодня":date===yesterday.toLocaleDateString("ru-RU")?"Вчера":date;const title=el("h4",label===date?date:label+" · "+date);title.className="staff-audit-day";list.append(title);}list.append(auditCard(x,e));}if(!shown.length)list.append(el("p",rows.length?"Нет событий по выбранным фильтрам.":"Журнал пуст."));if(shown.length>limit)list.append(button("Показать ещё",async()=>{limit+=30;draw();}));}
 let auditTimer;for(const [control,event] of [[search,"input"],[category,"change"],[scope,"change"]])control.addEventListener(event,()=>{clearTimeout(auditTimer);limit=30;if(event==="input")auditTimer=setTimeout(draw,150);else draw();});draw();}

 function ownerAllowed(){return access.owner&&AccessCore.getRole()==="owner"&&permitted()&&$("staff-owner-dialog").open;}
 function ownerLeave(){return !ownerBusy&&(!ownerDirty||window.confirm("Закрыть без сохранения изменений?"));}
 function ownerMessage(t){$("staff-owner-status").textContent=t;}
 function ownerHeading(t){$("staff-owner-title").textContent=t;}
 function ownerButton(t,fn){return button(t,fn,$("staff-owner-status"));}
 function ownerScreen(title,children){if(!ownerAllowed())return;ownerHeading(title);$("staff-owner-body").replaceChildren(...children);$("staff-owner-refresh").hidden=true;}
 function ownerBack(){if(!ownerLeave())return;ownerDirty=false;ownerRevision++;ownerRender();}
 function ownerForm(title,context,content,submit,saveLabel="Сохранить"){
 if(!ownerAllowed())return;const revision=++ownerRevision,epoch=ownerEpoch;ownerDirty=false;const form=el("div");form.className="staff-form";form.append(...content);form.addEventListener("input",()=>{ownerDirty=true;});form.addEventListener("change",()=>{ownerDirty=true;});const actions=el("div");actions.className="staff-editor-actions";
 const back=ownerButton("Назад",async()=>ownerBack());const save=ownerButton(saveLabel,async()=>{if(!ownerAllowed()||revision!==ownerRevision||ownerBusy)return;ownerBusy=true;back.disabled=true;try{await submit();}finally{if(epoch===ownerEpoch){ownerBusy=false;back.disabled=false;}}if(!ownerAllowed()||epoch!==ownerEpoch||revision!==ownerRevision)return;ownerDirty=false;await owner("Изменения сохранены.");});save.className="staff-save";actions.append(back,save);ownerScreen(title,[el("p",context),form,actions]);
 }
 function ownerListRow(title,subtitle,label,onClick,verified=false){const row=el("div"),info=el("div"),small=el("small",subtitle);row.className="owner-list-row";if(verified)small.className="owner-verified";info.append(el("strong",title),small);row.append(info,ownerButton(label,onClick));return row;}
 function accountInfo(u){const p=ownerData.personnel.find(x=>x.id===u.person_id);return {p,description:u.owner?"Владелец приложения":!p?"Не подтверждён":!p.active?"Вне состава · доступ закрыт":p.nick+" · "+p.rank+" · "+(u.grants.length?"Офицерский доступ":"Без офицерского доступа")};}
 function accountPage(u){
 if(!ownerAllowed())return;const {p,description}=accountInfo(u),actions=el("div");actions.className="owner-controls";const back=ownerButton("← К пользователям",async()=>ownerBack());const items=[back,el("h3",u.nick),el("p",description)];
 if(u.owner){items.push(el("p","Полные права владельца. Изменить их здесь нельзя."));ownerScreen("Аккаунт",items);return;}
 if(!p)actions.append(ownerButton("Подтвердить личность",async()=>confirmPage(u)));else actions.append(ownerButton("Офицерские права",async()=>staffRightsPage(u,p)),ownerButton("Отменить подтверждение",async()=>unlinkPage(u,p)));
 actions.append(ownerButton("Обычные функции",async()=>ordinaryPage(u)));
 items.push(actions,el("p","Обычные функции — статистика и возможности приложения. Офицерские права — доступ к закрытым личным делам и управлению полком."));ownerScreen("Аккаунт",items);
 }
 function confirmPage(u){
 const options=[["","Выберите игрока"],...ownerData.personnel.filter(p=>p.active&&!ownerData.accounts.some(a=>a.person_id===p.id)).map(p=>[p.id,p.nick+" · "+p.rank])],person=select(options),code=inp();code.placeholder="12 символов из профиля";code.maxLength=12;code.autocomplete="off";const checked=inp("checkbox");const check=field("Лично узнал человека в Discord",checked);check.className="owner-checks";
 ownerForm("Подтвердить личность","Аккаунт: "+u.nick,[el("p","Узнайте игрока в голосе Discord. Выберите его настоящий игровой ник и введите код, который он назвал."),field("Игровой ник",person),field("Код подтверждения",code),check],async()=>{if(!person.value||!checked.checked||!(/^[a-f0-9]{12}$/i.test(code.value.trim())))throw Error("Выберите игрока, введите 12 символов кода и отметьте личное подтверждение.");await rpc("confirm",{p_user:u.user_id,p_person:person.value,p_code:code.value});},"Подтвердить");
 }
 function rightsChecks(labels,selected){const root=el("div"),boxes=[];root.className="owner-checks";for(const [id,title] of Object.entries(labels)){const c=inp("checkbox");c.checked=selected.includes(id);boxes.push([id,c]);root.append(field(title,c));}return {root,boxes,values:()=>boxes.filter(x=>x[1].checked).map(x=>x[0])};}
 function staffRightsPage(u,p){
 const checks=rightsChecks(grants,u.grants),mode=select([["custom","Выбрать вручную"],["default","По званию"],["none","Закрыть офицерский доступ"]]);mode.value=u.custom_grants===null?"default":u.custom_grants?.length===0?"none":"custom";checks.root.hidden=mode.value!=="custom";mode.addEventListener("change",()=>{checks.root.hidden=mode.value!=="custom";});const tip=el("p","По званию — стандартные права. Вручную — только отмеченные функции. Закрыть доступ — сохраняет подтверждение личности, но убирает все офицерские права. Добавление и удаление состава назначаются независимо; управление старшими званиями доступно только владельцу.");
 ownerForm("Офицерские права",u.nick+" · "+p.rank,[field("Как назначить доступ",mode),tip,checks.root],async()=>{let value=mode.value==="default"?null:mode.value==="none"?[]:checks.values();if(value?.length&&!value.includes("read"))throw Error("Для служебных действий включите «Просмотр личных дел».");await rpc("set_grants",{p_user:u.user_id,p_grants:value});});
 }
 function ordinaryPage(u){const base=ownerData.ordinary.find(x=>x.user_id===u.user_id);if(!base){ownerMessage("Не удалось загрузить обычные права аккаунта.");return;}const checks=rightsChecks(AccessCore.labels,base.permissions);ownerForm("Обычные функции",u.nick,[el("p","Отметьте доступные функции приложения. Это не меняет офицерские права."),checks.root],async()=>OwnerCore.save(u.user_id,checks.values()));}
 function unlinkPage(u,p){const why=el("textarea");why.placeholder="Причина";why.maxLength=2000;const confirm=inp("checkbox");ownerForm("Отменить подтверждение",u.nick+" · "+p.nick,[el("p","Аккаунт останется зарегистрированным, но потеряет привязку к игроку и все офицерские права. Для восстановления нужен новый код."),field("Причина (необязательно)",why),field("Я подтверждаю отмену",confirm)],async()=>{if(!confirm.checked)throw Error("Подтвердите отмену.");await rpc("unlink",{p_user:u.user_id,p_reason:why.value.trim()||"Без комментария"});},"Отменить подтверждение");}
 function rosterPage(p){const nick=inp(),rank=select(ranks.map(x=>[x,x])),why=el("textarea");nick.value=p?.nick||"";rank.value=p?.rank||ranks[0];why.maxLength=2000;ownerForm(p?"Изменить участника":"Добавить участника",p?.nick||"Новая запись служебного состава",[field("Игровой ник",nick),field("Звание",rank),field("Причина изменения (необязательно)",why),el("p","Изменение звания или состояния приостанавливает офицерские права до повторной настройки владельцем. Актуальный состав таблицы обновляется после синхронизации. Замеры остаются прежними.")],async()=>{if(!nick.value.trim())throw Error("Укажите ник.");await rpc("roster_update",{p_person:p?.id||null,p_nick:nick.value.trim(),p_rank:rank.value,p_active:p?.active!==false,p_reason:why.value.trim()||"Без комментария"});await refresh();});}
 function ownerRender(){
 if(!ownerAllowed()||!ownerData)return;ownerRevision++;ownerDirty=false;ownerHeading("Управление пользователями");$("staff-owner-refresh").hidden=false;
 const nav=el("div"),search=inp("search"),list=el("div"),counts=el("p");nav.className="owner-controls";counts.className="owner-caption";search.placeholder="Поиск по нику";search.value=ownerSearch;
 for(const [id,title] of [["accounts","Аккаунты"],["roster","Состав полка"]]){const b=ownerButton(title,async()=>{ownerPage=id;ownerSearch="";ownerFilter="all";ownerRender();});b.setAttribute("aria-pressed",String(ownerPage===id));nav.append(b);}
 const filter=select(ownerPage==="accounts"?[["all","Все аккаунты"],["pending","Без подтверждения"],["confirmed","Подтверждённые"],["staff","С офицерскими правами"]]:[["all","Весь состав"],["staff","Офицерский состав"]]);filter.value=ownerFilter;
 function draw(){if(!ownerAllowed()||!ownerData)return;list.replaceChildren();const q=ownerSearch.trim().toLocaleLowerCase("ru");let total=0;if(ownerPage==="accounts"){for(const u of ownerData.accounts){const {p,description}=accountInfo(u);if(q&&!(u.nick+" "+(p?.nick||"")).toLocaleLowerCase("ru").includes(q))continue;if(ownerFilter==="pending"&&(p||u.owner)||ownerFilter==="confirmed"&&!(p||u.owner)||ownerFilter==="staff"&&!u.grants.length)continue;total++;const row=ownerListRow(u.nick,description,u.owner?"Открыть":!p?"Подтвердить":"Управлять",async()=>!p&&!u.owner?confirmPage(u):accountPage(u),!!p||u.owner);if(!p&&!u.owner)row.append(ownerButton("Права",async()=>ordinaryPage(u)));list.append(row);}}
 else{for(const p of ownerData.personnel){if(q&&!p.nick.toLocaleLowerCase("ru").includes(q))continue;if(ownerFilter==="staff"&&(!p.active||ranks.indexOf(p.rank)<2))continue;total++;list.append(ownerListRow(p.nick,p.rank+(p.active?"":" · Вне полка"),"Изменить",async()=>rosterPage(p)));}}counts.textContent="Найдено: "+total;if(!total)list.append(el("p","Ничего не найдено."));}
 search.addEventListener("input",()=>{ownerSearch=search.value;draw();});filter.addEventListener("change",()=>{ownerFilter=filter.value;draw();});const root=$("staff-owner-body");const searchField=field("Поиск",search),filterField=field("Показать",filter);searchField.className="staff-search";filterField.className="staff-search";root.replaceChildren(nav,searchField,filterField,counts);if(ownerPage==="roster")root.append(ownerButton("+ Добавить участника",async()=>rosterPage(null)));root.append(list);draw();
 }
 async function owner(message=""){
 if(!ownerAllowed()||ownerBusy)return;const e=ownerEpoch,revision=++ownerRevision;ownerMessage("Загрузка…");const [d,ordinary]=await Promise.all([rpc("owner_data"),OwnerCore.list()]);if(e!==ownerEpoch||revision!==ownerRevision||!ownerAllowed())return;ownerData={...d,ordinary};ownerRender();ownerMessage(message||"");
 }
 async function safe(fn){try{await fn();}catch(e){$("staff-status").textContent=e.message;$("staff-owner-status").textContent=e.message;}}
 async function init(){
 document.addEventListener("module-policy-change",refreshAttention);
 $("staff-dialog").addEventListener("close",()=>$("staff-attention")?.remove());
 rosterAddButton=button("+ Добавить участника",async()=>addRosterForm());rosterAddButton.hidden=true;$("staff-picker").append(rosterAddButton);$("roster-add-main")?.addEventListener("click",()=>safe(async()=>{if(!canRosterAdd()||!openWindow("staff-dialog",$("roster-add-main")))return;switchTab("cases");resetCase();fillPeople();addRosterForm($("roster-add-main"));}));await refresh();initIdentity();$("staff-owner").addEventListener("click",()=>{if(access.owner&&permitted()&&openWindow("staff-owner-dialog",$("staff-owner"))){ownerPage="accounts";ownerSearch="";ownerFilter="all";safe(owner);}});$("staff-owner-close").addEventListener("click",()=>closeWindow("staff-owner-dialog",false));$("staff-owner-dialog").addEventListener("cancel",e=>{if(!ownerLeave())e.preventDefault();});$("staff-owner-dialog").addEventListener("close",()=>{ownerEpoch++;ownerRevision++;ownerData=null;ownerBusy=false;ownerDirty=false;$("staff-owner-body").replaceChildren();$("staff-owner-status").textContent="";ownerReturn?.focus?.();ownerReturn=null;});$("staff-owner-refresh").addEventListener("click",()=>{if(ownerLeave())safe(owner);});$("staff-person").addEventListener("change",()=>safe(()=>dossier($("staff-person").value)));let peopleSearchTimer;$("staff-search").addEventListener("input",()=>{clearTimeout(peopleSearchTimer);peopleSearchTimer=setTimeout(()=>{if($("staff-dialog").open&&can("read"))fillPeople();},150);});$("staff-cases").addEventListener("click",()=>safe(()=>dossier(selected||$("staff-person").value)));$("staff-center").addEventListener("click",()=>{if(can("read")&&openWindow("staff-dialog",$("staff-center"))){resetCase();fillPeople();feedFilter="";feedMine="all";feedSearch="";feedLimit=30;safe(feed);}});$("staff-inbox-launch").addEventListener("click",openQuick);$("staff-quick-close").addEventListener("click",closeQuick);$("staff-quick-dialog").addEventListener("close",()=>{if(!$("staff-quick-dialog").open){$("staff-quick-list").replaceChildren();$("staff-inbox-launch").setAttribute("aria-expanded","false");}});$("staff-quick-dialog").addEventListener("click",event=>{if(event.target!==$("staff-quick-dialog"))return;const r=event.target.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeQuick();});$("staff-quick-read-all").addEventListener("click",()=>readQuick());$("staff-quick-all").addEventListener("click",()=>openFullNotice());$("staff-quick-cases").addEventListener("click",()=>{if(!can("read")){closeQuick();return;}closeQuick();if(openWindow("staff-dialog",$("staff-inbox-launch"))){resetCase();fillPeople();feedFilter="";feedMine="all";feedSearch="";feedLimit=30;safe(feed);}});$("staff-feed").addEventListener("click",()=>safe(feed));$("staff-dialog-close").addEventListener("click",()=>closeWindow("staff-dialog",false));$("staff-dialog").addEventListener("cancel",e=>{if(editorOpen){e.preventDefault();discardEditor();}});$("staff-dialog").addEventListener("close",()=>{noticeTarget=null;discardEditor(true);windowEpoch++;resetCase();$("staff-overview").replaceChildren();feedSearch="";feedFilter="";feedMine="all";feedLimit=30;showStatus("");const target=returnFocus;returnFocus=null;if(target?.isConnected)target.focus?.({preventScroll:true});});$("staff-back").addEventListener("click",()=>{resetCase();fillPeople();});$("staff-refresh").addEventListener("click",()=>safe(async()=>{await refresh();if(can("read")){if(tab==="feed")await feed();else if(tab==="active")await active();else if(tab==="expiry")await expiry();else if(tab==="audit")await audit();else await dossier(selected||$("staff-person").value);}}));$("staff-active").addEventListener("click",()=>safe(active));$("staff-expiry").addEventListener("click",()=>safe(expiry));$("staff-audit").addEventListener("click",()=>safe(audit));window.addEventListener("offline",()=>{if(!demo()){generation++;clear();}});if(typeof SchedulerCore!=="undefined"){SchedulerCore.register("staff.refresh",{run:refresh,interval:30000,priority:1,allowed:permitted,resume:true});document.addEventListener("access-state-change",()=>{if(!permitted()){generation++;clear();}else SchedulerCore.trigger("staff.refresh");});}else{window.addEventListener("online",refresh);document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh();});setInterval(()=>{if(!document.hidden)refresh();},30000);}}
 function disable(){disabled=true;generation++;try{clear();}catch{access={grants:[]};setPeople([]);selected=null;syncRosterButton();for(const id of ["staff-center","staff-owner","staff-identity","staff-filter-wrap","staff-inbox-launch"])try{$(id).hidden=true;}catch{}}}
 function previewRoster(members){
 if(!demo())return members;
 const keys=new Set(),existingByKey=new Map(demoPeople.map(p=>[RosterCore.nickKey(p.nick),p]));
 for(const member of members){
   const key=RosterCore.nickKey(member.nick);keys.add(key);
   if(demoDeleted.has(key))continue;
   const existing=existingByKey.get(key);
   if(existing){
    if(!existing.localRank&&!existing.rosterLocal)existing.rank=member.rank;
    existing.profile_url=member.profile_url;existing.rosterCopy=true;
   }else demoPeople.push({id:"demo-roster-"+(++demoSeq),nick:member.nick,rank:member.rank,profile_url:member.profile_url,active:true,marks:[],rosterCopy:true});
 }
 // Keep the officer picker usable even when the roster section has never opened.
 for(let i=demoPeople.length-1;i>=0;i--){
  const p=demoPeople[i];
  if(p.rosterCopy&&!p.rosterLocal&&!keys.has(RosterCore.nickKey(p.nick)))demoPeople.splice(i,1);
 }
 if(can("read")){
  setPeople(demoList());
  if($("staff-dialog").open&&!$("staff-picker").hidden)fillPeople();
 }
 return demoPeople.filter(p=>p.rosterLocal||(p.rosterCopy&&keys.has(RosterCore.nickKey(p.nick))&&!demoDeleted.has(RosterCore.nickKey(p.nick)))).map(p=>({id:p.id,nick:p.nick,rank:p.rank,active:p.active,profile_url:RosterCore.profileUrl(p.nick,p.profile_url)}));
 }
 function canViewSystem(){return realOwner()||(can("read")&&(demo()||(access.link?.active===true&&["Офицер","Заместитель командира","Командир"].includes(access.link.rank))));}
 function markLegend(){
  if(!can("read"))return [];
  return Object.entries(marks).map(([key,symbol])=>({key,symbol,label:kinds[key]}));
 }
 return Object.freeze({init,decorate,rememberRoster,matches,disable,previewRoster,canViewSystem,markLegend});
})();

// Minimal transparent app telemetry. No free text, search queries, URLs or player IDs.
const ActivityCore=(()=>{
 const $=id=>document.getElementById(id);
 const labels={home:"Главная",profile:"Профиль",roster:"Состав полка",statistics:"Статистика",history:"История",staff:"Офицерский центр",inbox:"Уведомления",dossier:"Личное дело", "staff-feed":"Записи офицеров","staff-status":"Действующие статусы","staff-audit":"Офицерский журнал",help:"Справка",updates:"Обновление",owner:"Управление пользователями",system:"Настройки системы",activity:"Активность приложения"};
 const sections={"account-panel":"profile","players-section":"roster","member-analytics":"statistics","member-history":"history","app-help":"help","system-core":"updates"};
 let current="home",last=0,pending=null,busy=false,epoch=0,chosen=null,query="",report=null,reportBusy=false,reportAt=0;
 const allowed=()=>AccessCore.getRole()!=="guest"&&!AccountsCore.previewRole();
 const owner=()=>allowed()&&AccessCore.getRole()==="owner";
 const date=t=>t?new Date(t).toLocaleString("ru-RU"):"Нет данных";
 async function send(){if(busy||!allowed()||document.hidden||!navigator.onLine)return;busy=true;const section=current;try{await AccountsCore.rpc("app_activity_ping",{p_section:section});last=Date.now();}catch(e){if(e?.status===403&&section!=="home"&&allowed()){current="home";try{await AccountsCore.rpc("app_activity_ping",{p_section:"home"});last=Date.now();}catch{}}}finally{busy=false;}}
 function visit(section){if(!Object.hasOwn(labels,section)||!allowed())return;current=section;if(typeof SchedulerCore!=="undefined"){SchedulerCore.trigger("activity.visit",2200);return;}if(pending)clearTimeout(pending);pending=setTimeout(()=>{pending=null;send();},2200);}
 function button(text,fn){const b=node("button",text);b.type="button";b.addEventListener("click",fn);return b;}
 function render(){if(!owner()||!$("activity-dialog").open||!report)return;const root=$("activity-content");root.replaceChildren();
 if(chosen){const u=report.accounts.find(x=>x.id===chosen);root.append(button("← Все пользователи",()=>{chosen=null;load();}),node("h3",u?.nick||"Пользователь"),node("p","Последний вход: "+date(u?.last_login)),node("p","Последняя активность: "+date(u?.last_seen)),node("h4","Посещения разделов"));for(const e of report.events){const d=node("div");d.className="activity-event";d.append(node("strong",labels[e.section]||"Раздел"),node("small",date(e.seen_at)));root.append(d);}if(!report.events.length)root.append(node("p","Посещений пока нет."));root.append(node("small","Последние 100 посещений за 30 дней."));return;}
 const summary=node("p","Открывали приложение за 3 мин: "+report.accounts.filter(x=>x.recent).length+" · Аккаунтов: "+report.accounts.length);summary.className="activity-summary";const search=node("input");search.type="search";search.placeholder="Найти по нику";search.value=query;const list=node("div");
 function draw(){list.replaceChildren();for(const u of report.accounts.filter(x=>x.nick.toLowerCase().includes(query.toLowerCase()))){const d=node("div");d.className="activity-person";const status=node("small",u.recent?"Приложение открывалось за последние 3 минуты":"Последняя активность: "+date(u.last_seen));if(u.recent)status.className="activity-recent";d.append(node("strong",u.nick),status,node("small","Последний вход: "+date(u.last_login)),node("small","Последний раздел: "+(labels[u.section]||"Нет данных")),button("История",()=>{chosen=u.id;load();}));list.append(d);}if(!list.children.length)list.append(node("p","Никого не найдено."));}
 search.addEventListener("input",()=>{query=search.value;draw();});root.append(summary,search,list);draw();
 }
 async function load(background=false){if(!owner()||!$("activity-dialog").open||document.hidden||(background&&reportBusy))return;const e=++epoch,id=chosen;reportBusy=true;const root=$("activity-content");if(!background){$("activity-status").textContent="Загрузка…";root.replaceChildren();}try{const r=await AccountsCore.rpc("app_activity_report",{p_user:id});if(e!==epoch||!owner()||!$("activity-dialog").open)return;const changed=JSON.stringify(report)!==JSON.stringify(r);report=r;reportAt=Date.now();if(changed||!background){const focused=document.activeElement,searching=background&&focused?.type==="search"&&root.contains?.(focused);const start=searching?focused.selectionStart:null,end=searching?focused.selectionEnd:null;render();if(searching){const field=root.querySelector?.('input[type="search"]');field?.focus?.({preventScroll:true});try{field?.setSelectionRange(start,end);}catch{}}}$("activity-status").textContent="Обновлено: "+date(reportAt);}catch{if(e===epoch&&owner()&&$("activity-dialog").open)$("activity-status").textContent=report?"Нет связи. Последнее обновление: "+date(reportAt):"Не удалось загрузить отчёт. Проверьте подключение и настройку базы.";}finally{if(e===epoch)reportBusy=false;}}
 function close(){epoch++;report=null;reportBusy=false;reportAt=0;chosen=null;query="";$("activity-content").replaceChildren();$("activity-status").textContent="";}
 function init(){
 for(const [id,section] of Object.entries(sections))$(id).addEventListener("toggle",()=>{if($(id).open)visit(id==="system-core"&&owner()?"system":section);});
 $("staff-owner").addEventListener("click",()=>visit("owner"));
 $("staff-center").addEventListener("click",()=>visit("staff"));
 $("staff-inbox-launch").addEventListener("click",()=>visit("inbox"));
 $("activity-launch").addEventListener("click",()=>{if(!owner())return;const d=$("activity-dialog");if(!d.open)d.showModal();visit("activity");load();});
 $("activity-close").addEventListener("click",()=>$("activity-dialog").close());
 $("activity-dialog").addEventListener("close",close);$("activity-refresh").addEventListener("click",()=>load());
 window.addEventListener("offline",()=>{if($("activity-dialog").open)$("activity-dialog").close();});
 if(typeof SchedulerCore!=="undefined"){
 SchedulerCore.register("activity.heartbeat",{run:async()=>{if(Date.now()-last>=55000)await send();},interval:60000,priority:3,allowed,resume:true});
 SchedulerCore.register("activity.visit",{run:send,priority:3,allowed,resume:true,dropOnPause:true});
 SchedulerCore.register("activity.report",{run:()=>load(true),interval:30000,priority:2,allowed:()=>owner()&&$("activity-dialog").open,resume:true});
 }else{document.addEventListener("visibilitychange",()=>{if(!document.hidden){send();if(owner()&&$("activity-dialog").open)load(true);}});setInterval(()=>{if(!document.hidden&&Date.now()-last>=55000)send();},60000);setInterval(()=>{if(!document.hidden&&navigator.onLine&&owner()&&$("activity-dialog").open)load(true);},30000);}
 send();
 }
 return Object.freeze({init,visit});
})();

const DataCore=(()=>{

function decode(text) {
      const entities = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " " };
      return text.replace(/&(amp|lt|gt|quot|nbsp|#\d+|#x[\da-f]+);/gi, (whole, key) => {
        if (key[0] !== "#") return entities[key.toLowerCase()] ?? whole;
        const code = key[1].toLowerCase() === "x" ? parseInt(key.slice(2), 16) : Number(key.slice(1));
        return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
      });
    }

    // Читаем заголовки, порядок и значения из той же готовой таблицы, которую открывает GitHub.
    function neutralText(text) {
      const words={"игрок":"участник","игрока":"участника","игроку":"участнику","игроком":"участником","игроке":"участнике","игроки":"участники","игроков":"участников","игрокам":"участникам","игроками":"участниками","игроках":"участниках","полк":"состав","полка":"состава","полку":"составу","полком":"составом","полке":"составе"};
      return String(text).replace(/(?<![А-Яа-яЁё])(?:игрок(?:ами|ах|ам|ов|ом|а|у|е|и)?|полк(?:ом|а|у|е)?)(?![А-Яа-яЁё])/gi,word=>{const replacement=words[word.toLowerCase()];return word===word.toUpperCase()?replacement.toUpperCase():word[0]===word[0].toUpperCase()?replacement[0].toUpperCase()+replacement.slice(1):replacement;});
    }
    function readReport(markdown) {
      const lines = markdown.split(/\r?\n/).filter(line => line.startsWith("| "));
      const split = line => line.trim().slice(1, -1).split("|").map(cell => cell.trim());
      const headings = split(lines[0]).map(cell => {
        const match = /^\[([^\]]+)\]\(<([^>]+)>(?: "([^"]+)")?\)$/.exec(cell);
        if (!match) throw Error("Нет ссылки сортировки");
        const name = decode(match[1].replace(/\$\\color\{#[0-9A-Fa-f]{6}\}\\text\{(РБ|СБ)\}\$/g, "$1").replace(/<br\s*\/?>/gi, " ")).replace(/\s+/g, " ").trim();
        const label = (match[3] || name.replace(/\s*[↓↑]$/, "")).replace(/ за месяц$/, " за период");
        const filename = match[2].split("/").pop().split(".md")[0];
        return { name, label, order: filename, field: filename.replace(/-(убывание|возрастание)$/, "") };
      });
      const rows = lines.slice(2).map(split);
      if (headings.length < 8 || rows.length < 2 || rows.some(row => row.length !== headings.length)) throw Error("Неполная таблица");
      const meta = markdown.split(/\r?\n/).find(line => line.startsWith("**Отчётный период:**") || / · Игроков: \d+ · Замер /.test(line)) || "";
      const sections = ["Общая статистика полка","Мониторинг активности","История замеров"].map(title => {
        const marker = markdown.match(new RegExp("<summary>[^<]*" + title + "</summary>"));
        if (!marker) return [];
        const start = marker.index;
        const end = markdown.indexOf("</details>", start);
        if (end < 0) return [];
        return markdown.slice(start + marker[0].length, end).split(/\r?\n/).filter(line => line.startsWith("- ")).map(line => line.slice(2));
      });
      const players=rows.slice(1,-1), starts=Object.create(null);
      const note=markdown.match(/^<!-- measurement-starts (\{[^\n]*\}) -->$/m);
      if(note) for(const [nick,day] of Object.entries(JSON.parse(note[1]))){
        if(validDay(day)) starts[nick.normalize("NFC").toLowerCase()]=day;
      }
      // В старом отчёте <sub> хранит дату замера. Её нельзя выдавать за дату вступления.
      for(const row of players){
        const old=row[0].match(/ <sub>(\d{2}\.\d{2}\.\d{4})<\/sub>$/u);
        if(!old)continue;
        row[0]=row[0].slice(0,old.index);
        if(validDay(old[1])&&battleNumber(row[2])!==null) starts[rowKey(row)]=old[1];
      }
      return { headings, target: rows[0], players, starts, average: rows.at(-1), meta: neutralText(meta.replace(/\*\*/g, "")), sections };
    }

    function validDay(day){
      if(typeof day!=="string"||!/^\d{2}\.\d{2}\.\d{4}$/.test(day))return false;
      const iso=day.split(".").reverse().join("-");
      return Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().slice(0,10)===iso;
    }
    function rowKey(row){
      return decode((row[0].match(/\[([^\]]+)\]/)||[])[1]||"").normalize("NFC").toLowerCase();
    }
    function membershipDate(row){
      const date=String(row[0]).match(/^🆕 с (\d{2}\.\d{2}\.\d{4}) /u)?.[1];
      return validDay(date)?date:null;
    }
    function measurementStart(report,row){
      const day=report.starts?.[rowKey(row)];
      return validDay(day)?day:null;
    }

    function battleNumber(raw) {
      if(typeof raw!=="string")return null;
      const t=raw.replace(/^\*\*|\*\*$/g,"").replace(/^\$\\color\{(?:red|green|gray)\}|\$/g,"").replace(/[{}\s]/g,"");
      return /^\d+$/.test(t)&&Number.isSafeInteger(Number(t))?Number(t):null;
    }
    const activityLabels={"":"Все участники",active:"✅ Активные",idle:"⚪ Без боёв",sb:"🔵 Преимущественно СБ",rb:"🟠 Преимущественно РБ",noSB:"🚫 Без СБ",new:"🆕 Новые",unknown:"❔ Нет полного сравнения",warning:"❗ Предупреждения",review:"❗❗ На рассмотрении"};
    const activityKeys={"Активные":"active","Без боёв":"idle","Преимущественно СБ":"sb","Преимущественно РБ":"rb","Без боёв в СБ":"noSB","Нет полного сравнения":"unknown","Предупреждения":"warning","На рассмотрении":"review"};
    function activityMatch(row,key,a=battleNumber(row[6]),b=battleNumber(row[7]),prefix=row[0].split("[")[0]) {
      const known=a!==null&&b!==null;
      switch(key) {
        case "active":return known&&a+b>0;case "idle":return known&&a+b===0;
        case "sb":return known&&b>a;case "rb":return known&&a>b;case "noSB":return known&&b===0;
        case "new":return prefix.includes("🆕");case "unknown":return !known;
        case "warning":return prefix.includes("❗")&&!prefix.includes("❗❗");case "review":return prefix.includes("❗❗");
        default:return true;
      }
    }
    function analyticsValues(lines) {
      const result = {};
      for (const line of lines) for (const part of line.split(" · ")) {
        const m = part.match(/\*\*([^*]+)\*\*:\s*([\d\s]+(?:[,.]\d+)?%?)\s*$/);
        if (m) result[m[1]] = Number(m[2].replace(/[\s%]/g,"").replace(",","."));
      }
      return result;
    }

    
return Object.freeze({decode,neutralText,readReport,battleNumber,activityLabels,activityKeys,activityMatch,analyticsValues,membershipDate,measurementStart});
})();
const {decode,neutralText,readReport,battleNumber,activityLabels,activityKeys,activityMatch,analyticsValues}=DataCore;

const IntegrityCore=(()=>{
const {decode,battleNumber,analyticsValues,activityMatch}=DataCore;
function auditReport(report) {
      const checks=[], rows=report.players;
      const add=(name,ok,detail="",severity="error")=>checks.push({name,state:ok?"ok":severity,detail});
      add("Структура таблицы",report.headings.length===8&&rows.length>0&&[report.target,...rows,report.average].every(r=>r.length===8),"Строк: "+rows.length);
      const nicks=rows.map(r=>decode((r[0].match(/\[([^\]]+)\]/)||[])[1]||"").toLocaleLowerCase("ru"));
      add("Уникальность участников",nicks.every(Boolean)&&new Set(nicks).size===rows.length);
      const values=rows.map(r=>r.slice(2,8).map(battleNumber));
      const invalid=values.reduce((n,r,i)=>n+r.filter((v,j)=>rows[i][j+2]!=="—"&&(v===null||v<0)).length,0);
      add("Числовые значения",invalid===0,invalid?"Некорректных значений: "+invalid:"");
      function exactDate(s){const m=s.match(/^(\d{2})\.(\d{2})\.(\d{4}) (?:РБ|СБ)$/);if(!m)return null;const t=Date.UTC(+m[3],+m[2]-1,+m[1]);const d=new Date(t);return d.getUTCFullYear()===+m[3]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[1]?t:NaN;}
      let deltaErrors=0,resets=0,unchecked=0,dateErrors=0;
      for(let j=0;j<2;j++){
        const a=exactDate(report.headings[j+2].label),b=exactDate(report.headings[j+4].label);
        if(Number.isNaN(a)||Number.isNaN(b)||(a!==null&&b!==null&&b<=a))dateErrors++;
        for(const row of values){
          const before=row[j],after=row[j+2],delta=row[j+4];
          if(before===null||after===null){if(delta!==null)deltaErrors++;continue;}
          if(after<before){resets++;if(delta!==null)deltaErrors++;continue;}
          if(a===null||b===null){unchecked++;continue;}
          if(delta!==after-before)deltaErrors++;
        }
      }
      add("Хронология замеров",dateErrors===0);
      add("Прирост счётчиков",deltaErrors===0,deltaErrors?"Несовпадений: "+deltaErrors:"");
      if(resets||unchecked)add("Сбросы и неоднозначные даты",false,"Снижений: "+resets+"; без точной даты: "+unchecked,"warning");
      const columns=Array.from({length:6},(_,i)=>values.map(r=>r[i]).filter(n=>n!==null));
      const totals=columns.map(c=>c.reduce((a,b)=>a+b,0));
      function meanValue(raw){if(raw==="—")return null;const m=raw.match(/^\$\\color\{#3196A0\}\\text\{([\d\s,]+)\}\$/);return m?Number(m[1].replace(/\s/g,"").replace(",",".")):NaN;}
      const meanOK=columns.every((c,i)=>{const expected=c.length?totals[i]/c.length:null,shown=meanValue(report.average[i+2]);return expected===null?shown===null:Number.isFinite(shown)&&Math.abs(shown-expected)<=0.005000001;});
      add("Средние показатели",meanOK,"Проверено шесть столбцов");
      const stats=analyticsValues(report.sections[0]),activity=analyticsValues(report.sections[1]);
      const pairs=values.filter(r=>r[4]!==null&&r[5]!==null),rb=totals[4],sb=totals[5],sum=rb+sb;
      const statsOK=stats["Сопоставимых по обоим режимам"]===pairs.length&&
        (!columns[4].length?stats["РБ"]===undefined:stats["РБ"]===rb)&&(!columns[5].length?stats["СБ"]===undefined:stats["СБ"]===sb)&&
        (!columns[4].length||!columns[5].length?stats["Всего"]===undefined:stats["Всего"]===sum)&&
        [4,5].every((i,j)=>{const shown=stats[j?"Среднее СБ":"Среднее РБ"];return columns[i].length?Number.isFinite(shown)&&Math.abs(shown-totals[i]/columns[i].length)<=0.005000001:shown===undefined;})&&
        (!sum||!columns[4].length||!columns[5].length||[["Доля РБ",rb],["Доля СБ",sb]].every(([k,n])=>Number.isFinite(stats[k])&&Math.abs(stats[k]-100*n/sum)<=.050000001));
      add("Суммы и общая аналитика",statsOK,"РБ: "+rb+" · СБ: "+sb);
      const expected={"Активные":pairs.filter(r=>r[4]+r[5]>0).length,"Без боёв":pairs.filter(r=>r[4]+r[5]===0).length,"Преимущественно СБ":pairs.filter(r=>r[5]>r[4]).length,"Преимущественно РБ":pairs.filter(r=>r[4]>r[5]).length,"РБ и СБ поровну (не ноль)":pairs.filter(r=>r[4]===r[5]&&r[4]>0).length,"Без боёв в СБ":pairs.filter(r=>r[5]===0).length,"Нет полного сравнения":rows.length-pairs.length,"Предупреждения":rows.filter(r=>activityMatch(r,"warning")).length,"На рассмотрении":rows.filter(r=>activityMatch(r,"review")).length};
      add("Мониторинг активности",Object.entries(expected).every(([k,n])=>(k==="РБ и СБ поровну (не ноль)"&&activity[k]===undefined)||activity[k]===n));
      const ranks=new Set(["Рядовой","Сержант","Офицер","Заместитель","Заместитель командира","Зам. ком.","Командир"]);
      const unknownRanks=rows.filter(r=>!ranks.has(r[1].replace(/^\$\\color\{#[0-9a-f]{6}\}\\text\{([^}]+)\}\$/i,"$1"))).length;
      add("Звания",unknownRanks===0,unknownRanks?"Неизвестных: "+unknownRanks:"","warning");
      if(expected["Нет полного сравнения"])checks.push({name:"Неполные сравнения",state:"info",detail:String(expected["Нет полного сравнения"])});
      return {checks,errors:checks.filter(c=>c.state==="error").length,warnings:checks.filter(c=>c.state==="warning").length,rows:rows.length,complete:pairs.length,rb,sb};
    }
    
return Object.freeze({auditReport});
})();
const {auditReport}=IntegrityCore;

const ExportCore=(()=>{
const {decode,battleNumber}=DataCore;
function csvText(report,rows) {
      function quote(value) {
        let s=String(value??"");
        if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;
        return '"'+s.replace(/"/g,'""')+'"';
      }
      const fields=["НИК","ЗВАНИЕ",...report.headings.slice(2,6).map(h=>h.label),"ИТОГ РБ","ИТОГ СБ"];
      const data=rows.map(row=>{
        const nick=decode((row[0].match(/\[([^\]]+)\]/)||[])[1]||row[0]);
        const rank=row[1].replace(/^\$\\color\{#[0-9a-f]{6}\}\\text\{([^}]+)\}\$/i,"$1");
        return [nick,rank,...row.slice(2,8).map(battleNumber)];
      });
      return "\uFEFF"+[fields,...data].map(row=>row.map(quote).join(";")).join("\r\n")+"\r\n";
    }
    function downloadCSV(report,rows,kind) {
      const file=new Blob([csvText(report,rows)],{type:"text/csv;charset=utf-8"});
      const url=URL.createObjectURL(file),a=node("a");
      a.href=url;a.download="3BEPb-"+kind+"-"+new Date().toISOString().slice(0,10)+".csv";
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    }
    
return Object.freeze({csvText,downloadCSV});
})();
const {csvText,downloadCSV}=ExportCore;

const ModuleCore=(()=>{

    const VERSION="2.0.0";
    // Synchronous mounts return cleanup functions. Async work belongs to the mount's cancellation scope.
    function createLifecycle({allowed=()=>true,onError=()=>{}}={}){
      const tasks=new Map();let busy=false,again=false;
      function stop(t){if(t.state!=="running")return;const cleanup=t.cleanup;t.cleanup=null;t.state="waiting";try{cleanup?.();}catch{t.errors++;try{onError(t.id);}catch{}}}
      function refresh(){if(busy){again=true;return;}busy=true;try{do{again=false;
        for(const t of tasks.values()){let enabled=false,demand=false,key="";try{enabled=allowed(t.id)===true;demand=enabled&&t.demand()===true;if(demand)key=String(t.key());}catch{}
          if(t.state==="running"&&(!demand||key!==t.current))stop(t);
          if(!demand){t.state=enabled?"waiting":"disabled";continue;}
          if(t.state==="error"&&t.current===key)continue;
          if(t.state!=="running"){t.current=key;try{const cleanup=t.mount();if(typeof cleanup!=="function")throw Error("Missing cleanup");t.cleanup=cleanup;t.state="running";t.starts++;}catch{t.state="error";t.errors++;try{t.reset?.();}catch{}try{onError(t.id);}catch{}}}
        }
      }while(again);}finally{busy=false;}}
      function register(id,{demand=()=>true,key=()=>"",mount,reset}){if(tasks.has(id)||typeof mount!=="function")throw Error("Invalid module task");tasks.set(id,{id,demand,key,mount,reset,state:"waiting",current:null,cleanup:null,starts:0,errors:0});}
      function clear(){for(const t of tasks.values())stop(t);tasks.clear();}
      function snapshot(){return [...tasks.values()].map(({id,state,starts,errors})=>({id,state,starts,errors}));}
      return Object.freeze({register,refresh,clear,snapshot});
    }
    function taskAllowed(id){
      if(id==="timeline")return ["history","archive","calendar"].some(moduleEnabled);
      if(id==="briefing")return ["history","statistics"].every(moduleEnabled);
      if(id==="periods"||id==="map")return ["history","statistics","monitor","charts","profile"].every(moduleEnabled);
      return moduleEnabled(id);
    }
    const managed=createLifecycle({allowed:taskAllowed,onError:()=>{try{JournalCore.record("module.lifecycle_error","error");}catch{}}});
    const watched=new Set();
    function watchSection(id){if(watched.has(id))return;const el=document.getElementById(id);if(!el)return;watched.add(id);el.addEventListener("toggle",refreshTasks);}
    function sectionDemand(id,group){const root=document.getElementById(id),parent=document.getElementById(group);if(id==="module-profile"&&(!moduleEnabled("monitor")||!moduleEnabled("charts")))return false;return !!root?.open&&(!root.parentElement?.matches("details")||root.parentElement.open)&&!!parent?.open&&!document.querySelector("main")?.classList.contains("focus-mode")&&(group==="module-statistics"||!document.documentElement.classList.contains("workspace-hide-"+(group==="member-history"?"history":"analytics")));}
    function registerTask(id,{section,group,key,mount,reset}){if(section){watchSection(section);watchSection(group);if(document.getElementById(section)?.parentElement?.id==="activity-insights")watchSection("activity-insights");}managed.register(id,{demand:section?()=>sectionDemand(section,group):()=>true,key,mount,reset});}
    let lastTaskState="";
    function refreshTasks(){managed.refresh();const next=JSON.stringify(managed.snapshot());if(next!==lastTaskState){lastTaskState=next;try{document.dispatchEvent(new Event("module-task-change"));}catch{}}}
    function clearTasks(){managed.clear();}
    function taskSnapshot(){return managed.snapshot();}

const moduleDefinitions=Object.freeze([
      {id:"data",name:"Данные и расчёты",required:true},
      {id:"integrity",name:"Контроль целостности",required:true},
      {id:"roster",name:"Состав, поиск и сортировка",required:true},
      {id:"system",name:"Диагностика и паспорт",required:true},
      {id:"updates",name:"Управление обновлениями",required:true},
      {id:"accounts",name:"Система аккаунтов",required:true},
      {id:"access",name:"Разграничение функций",required:true},
      {id:"statistics",name:"Сводка и отчёты",required:false},
      {id:"monitor",name:"Мониторинг активности",required:false},
      {id:"history",name:"История замеров",required:false},
      {id:"leaders",name:"Рейтинги топ-5",required:false,parent:"statistics"},
      {id:"charts",name:"Графики аналитики",required:false},
      {id:"ratios",name:"Полоски РБ / СБ",required:false},
      {id:"csv",name:"Экспорт CSV",required:false},
      {id:"copy",name:"Копирование отчёта",required:false,parent:"statistics"},
      {id:"journal",name:"Технический журнал",required:false},
      {id:"profile",name:"Карточка участника",required:false},
      {id:"archive",name:"Счётчики по датам",required:false},
      {id:"ranks",name:"Аналитика по званиям",required:false},
      {id:"calendar",name:"Прирост между датами",required:false}
    ]);
    const moduleStorageKey="3bepb-analytics-test-modules-v1";
    function parseModulePreferences(raw){try{const p=JSON.parse(raw||"{}");return Object.fromEntries(moduleDefinitions.filter(m=>!m.required).map(m=>[m.id,p?.[m.id]!==false]));}catch{return Object.fromEntries(moduleDefinitions.filter(m=>!m.required).map(m=>[m.id,true]));}}
    let modulePreferences;try{modulePreferences=parseModulePreferences(typeof AccountsCore!=="undefined"?AccountsCore.getModules():localStorage.getItem(moduleStorageKey));}catch{modulePreferences=parseModulePreferences("");}
    function moduleEnabled(id){const m=modulesById.get(id);return !!m&&(typeof AccessCore==="undefined"||AccessCore.can(id))&&(m.required||modulePreferences[id]!==false&&(!m.parent||moduleEnabled(m.parent)));}
    const modulesById=new Map(moduleDefinitions.map(m=>[m.id,m]));
    function visibleModules(){const owner=typeof AccessCore==="undefined"||AccessCore.getRole()==="owner";return moduleDefinitions.filter(m=>(owner||!m.required&&m.id!=="journal")&&(typeof AccessCore==="undefined"||AccessCore.can(m.id)));}
    function applyModules(){
      for(const m of moduleDefinitions){if(m.required)continue;document.documentElement.classList.toggle("module-off-"+m.id,!moduleEnabled(m.id));}
      const count=moduleDefinitions.filter(m=>moduleEnabled(m.id)).length;
      const visible=visibleModules();document.getElementById("module-count").textContent=visible.filter(m=>moduleEnabled(m.id)).length+" из "+visible.length+" включено";
      document.getElementById("passport-modules").textContent=count+" / "+moduleDefinitions.length;refreshSystemOverview();if(typeof WorkspaceCore!=="undefined")WorkspaceCore.refreshAccess();refreshTasks();if(typeof Event!=="undefined")document.dispatchEvent(new Event("module-policy-change"));
    }
    function saveModules(){if(typeof AccessCore!=="undefined"&&!AccessCore.can("module-settings"))return;try{if(typeof AccountsCore!=="undefined"){if(!AccountsCore.setModules(modulePreferences))throw Error("storage");}else localStorage.setItem(moduleStorageKey,JSON.stringify(modulePreferences));document.getElementById("module-feedback").textContent="Настройки сохранены на этом устройстве.";}catch{document.getElementById("module-feedback").textContent="Настройки действуют в этой сессии: хранилище недоступно.";}applyModules();}
    function renderModuleManager(){
      const container=document.getElementById("module-list");container.replaceChildren();
      if(typeof AccessCore!=="undefined"&&!AccessCore.can("module-settings")){applyModules();return;}
      for(const m of visibleModules()){const label=node("label");label.className="module-row";const check=node("input");check.type="checkbox";check.checked=m.required||modulePreferences[m.id]!==false;check.disabled=!!m.required;check.addEventListener("change",()=>{if(typeof AccessCore!=="undefined"&&!AccessCore.can("module-settings"))return;modulePreferences[m.id]=check.checked;saveModules();});const caption=node("span",m.name);label.append(check,caption);if(m.required)label.append(node("small","Обязательный"));else if(m.parent)label.append(node("small","Зависит от общей статистики"));container.append(label);}
      applyModules();
    }
    function initModules(){renderModuleManager();document.getElementById("module-reset").addEventListener("click",()=>{if(typeof AccessCore!=="undefined"&&!AccessCore.can("module-settings"))return;modulePreferences=parseModulePreferences("");saveModules();renderModuleManager();});}
    
return Object.freeze({VERSION,createLifecycle,registerTask,refreshTasks,clearTasks,taskSnapshot,initModules,moduleEnabled,parseModulePreferences,moduleDefinitions,visibleModules,refreshAccess:renderModuleManager});
})();
const {initModules,moduleEnabled,parseModulePreferences,moduleDefinitions}=ModuleCore;

const ReleaseCore=(()=>{

const INSTALLED_RELEASE=Object.freeze({"version":"1.20.0-alpha.7","core":"3.1.0","date":"2027-01-01","build":"20270101-simple-1.20.0-alpha.7","dataFormat":"Markdown / CSV","changes":["В сводке полка появился короткий вывод. В «Прогрессе игроков» можно сравнить бои в день и открыть статистику по нику.","Рейтинги и отчёты вынесены на главный экран. Карта, даты и архив объединены в истории. Мониторинг доступен в делах полка."],"details":[{"title":"Что изменилось","body":"Сводка показывает изменение темпа полка с поправкой на число дней и размер состава. В «Прогрессе игроков» сравниваются только полные личные периоды."},{"title":"Где искать","body":"Отчёты для Discord доступны в «Рейтингах и отчётах», CSV — в составе участников. В «Истории замеров» откройте карту или выберите месяц и дату. Офицерские фильтры находятся в «Делах полка»."}],"history":[{"version":"1.0.0","title":"Первое приложение","changes":["Выпущен устанавливаемый веб-интерфейс с версией, экспортом CSV и иконками."]},{"version":"1.1.0","title":"Ручные обновления","changes":["Добавлена проверка доступной версии и ручная установка обновлений приложения."]},{"version":"1.1.1","title":"Сайт и приложение","changes":["Разделены актуальная версия сайта и установленный интерфейс приложения."]},{"version":"1.1.2","title":"Подписи","changes":["Упрощены названия состава и участников."]},{"version":"1.1.3","title":"Иконка полка","changes":["Добавлена фирменная иконка «ЗВЕРЬ»."]},{"version":"1.2.0","title":"Состояние системы","changes":["Добавлены диагностика, проверка целостности и сведения о состоянии данных."]},{"version":"1.3.0","title":"Модули","changes":["Добавлены модульное ядро, управление функциями, описание выпуска и паспорт приложения."]},{"version":"1.3.1","title":"Эксперимент StatShark","changes":["Пробный модуль статистики с ручным вводом. Эксперимент прекращён, изменения отменены; в текущей версии модуль отсутствует."]},{"version":"1.4.0","title":"История и аналитика","changes":["Добавлены журнал, история замеров и дополнительные аналитические функции."]},{"version":"1.4.1","title":"Карточки игроков","changes":["Обновлены карточки участников: звание, статус, статистика, график и история."]},{"version":"1.4.2","title":"Компактная карточка","changes":["Убрана лишняя таблица замеров из карточки игрока."]},{"version":"1.6.0","title":"Управление приложением","changes":["Обновлён раздел системы: обзор, данные, модули и версия. Улучшена проверка обновлений."]},{"version":"1.7.0","title":"Тестирование аккаунтов","changes":["Начата тестовая интеграция аккаунтов и локальных личных настроек; сервер ещё не был подключён."]},{"version":"1.7.1","title":"Разграничение доступа","changes":["Добавлены гостевой и зарегистрированный режимы, проверка сессии перед открытием расширенных функций."]},{"version":"1.7.2","title":"Компактный интерфейс","changes":["Состав и поиск доступны гостям; аналитика, история, справка и система сгруппированы в сворачиваемые разделы."]},{"version":"1.7.3","title":"Уникальный ник","changes":["Добавлена понятная ошибка повторной регистрации, защита уникального ника на сервере; подготовлены индивидуальные полномочия."]},{"version":"1.7.4","title":"Аккаунты","changes":["Вход и регистрация по уникальному нику и паролю.","Настройки сохраняются отдельно для каждого аккаунта на устройстве.","Владелец управляет доступными функциями."]},{"version":"1.7.5","title":"Предпросмотр ролей","changes":["Владелец может посмотреть приложение глазами гостя или пользователя."]},{"version":"1.7.6","title":"Настройки профиля","changes":["Управление доступными функциями перенесено в профиль."]},{"version":"1.7.7","title":"Раздел разработчика","changes":["Переключатель ролей перенесён внутрь профиля."]},{"version":"1.7.8","title":"Компактный состав","changes":["Список участников свёрнут при запуске."]},{"version":"1.8.0","title":"Офицерский центр","changes":["Добавлены личные дела, заметки, комментарии, предупреждения, учёт банов и мутов, отпуска, рекомендации и служебные отметки.","Владелец подтверждает личность и назначает офицерские права."]},{"version":"1.8.1","title":"Быстрые действия","changes":["Упрощены вкладки, поиск игроков, выбор действий и сроков наказания."]},{"version":"1.8.2","title":"Вход в аккаунт","changes":["Добавлены понятные сообщения об ошибках и возможность показать пароль."]},{"version":"1.8.3","title":"Всплывающие окна","changes":["Офицерский центр, личные дела и управление правами открываются в отдельных окнах."]},{"version":"1.8.4","title":"Работа с записями","changes":["Формы заметок, комментариев и решений отделены от просмотра личного дела.","Добавлены фильтры истории и предупреждение о несохранённом тексте."]},{"version":"1.8.5","title":"Управление пользователями","changes":["Объединены управление аккаунтами, подтверждение личности и выдача прав."]},{"version":"1.8.6","title":"Работа офицеров","changes":["Добавлены общая лента записей, сводка, поиск по автору и фильтры."]},{"version":"1.8.7","title":"Главный экран","changes":["Офицерский центр расположен сразу после профиля."]},{"version":"1.8.8","title":"Уведомления","changes":["Добавлен отдельный центр служебных уведомлений с персональным счётчиком прочитанных. Требуется подключение серверной части."]},{"version":"1.8.9","title":"Упрощение интерфейса","changes":["Обычные пользователи и офицеры видят необходимые функции. Технические разделы оставлены владельцу."]},{"version":"1.8.10","title":"Отчётность","changes":["Владелец может просматривать последние входы и посещения разделов после подключения серверной части."]},{"version":"1.8.11","title":"Вид офицера","changes":["Владелец может безопасно проверить интерфейс обычного офицера с тестовыми данными."]},{"version":"1.8.12","title":"Действия офицеров","changes":["Общая история: кто, когда, что сделал и в отношении какого игрока.","Снятие наказаний и решения отображаются отдельными событиями. Комментарии связаны с исходной записью. Требуется подключение серверной части.","Сводка и фильтры свёрнуты."]},{"version":"1.8.13","title":"Что нового","changes":["После обновления появляется одноразовое окно «Что нового».","Показываются изменения всех пропущенных версий, а не только последней.","История обновлений доступна вручную. Сайт и установленное приложение запоминают версии отдельно."]},{"version":"1.8.14","title":"Помощь с регистрацией","changes":["Проверка формата ника и длины пароля с подсветкой полей.","Помощь с регистрацией и диагностикой подключения к серверу аккаунтов.","Пароль не очищается при неудачной попытке; ошибки входа и регистрации показываются возле кнопок."]},{"version":"1.8.15","title":"Информативные уведомления","changes":["Полный текст уведомлений и исходной записи без сокращений.","Автор, адресат ответа и участник личного дела указаны отдельно.","Ответ непосредственно из уведомления с сохранением в личном деле; отметка прочтения остаётся отдельной."]},{"version":"1.8.16","title":"Очистка журнала офицеров","changes":["Владелец может очистить общий журнал офицеров с подтверждением.","Исходные служебные события, личные дела, уведомления и наказания сохраняются."]},{"version":"1.8.17","title":"Карточки журнала офицеров","changes":["Журнал офицеров: карточки событий, группировка по датам, поиск и фильтры.","Отдельные поля автора, игрока, текста и причины; переход в личное дело.","Очистка журнала вынесена в отдельный блок управления."]},{"version":"1.8.18","title":"Минималистичный журнал","changes":["Компактный минималистичный журнал: короткие заголовки, время и автор/игрок в отдельных колонках.","Упрощённые фильтры, группировка Сегодня/Вчера, аккуратный блок управления и удобные мобильные кнопки."]},{"version":"1.8.19","title":"Запрет служебных действий над собой","changes":["Запрещены наказания, рассмотрения, заметки, отметки и кадровые решения в собственном личном деле.","Разрешены собственное отсутствие и комментарии к существующим записям; закрыть можно только собственную увольнительную.","Запрет проверяется сервером по подтверждённой личности, а не по нику."]},{"version":"1.9.0","title":"Новая шапка и меню профиля","changes":["Первый этап обновления интерфейса: профиль в верхнем углу, колокольчик уведомлений и компактное пользовательское меню.","Настройки приложения, обновления, история версий и режим разработчика доступны из меню.","Существующие права доступа, авторизация и служебные функции сохранены."]},{"version":"1.9.1","title":"Отдельные окна профиля","changes":["Профиль, настройки и режим разработчика открываются в отдельных окнах без вложенных блоков под меню.","Добавлена кнопка возврата к меню профиля и упрощено оформление списка."]},{"version":"1.9.2","title":"Выравнивание колокольчика","changes":["Исправлено смещение колокольчика: иконка центрируется внутри круглой кнопки независимо от счётчика уведомлений."]},{"version":"1.9.3","title":"Персонализация и собственный аватар","changes":["Персонализация: светлая, тёмная и системная темы, шесть акцентных цветов, размер текста, плотность и скругления.","Изменения применяются сразу, есть предварительный просмотр и сброс оформления.","Локальный собственный аватар с обработкой изображения; настройки оформления раздельны для телефона и ПК и аккаунтов."]},{"version":"1.9.4","title":"Персонализация в шапке","changes":["Персонализация вынесена в отдельную круглую кнопку с палитрой между уведомлениями и профилем.","Сохранены центрирование иконок, мобильные размеры кнопок и отдельное всплывающее окно."]},{"version":"1.9.5","title":"Персональное рабочее пространство","changes":["В персонализации появились вкладки «Оформление» и «Рабочее пространство».","Настройка порядка и видимости основных разделов, запоминание последнего открытого раздела по желанию.","Менеджер дополнительных функций перенесён в рабочее пространство; настройки аккаунта и устройства сохраняются автоматически."]},{"version":"1.9.6","title":"Уведомления и звуки","changes":["Настройки уведомлений: звук, два сигнала с прослушиванием, всплывающие сообщения и счётчик.","Новые события обнаруживаются при существующем обновлении данных; старые события не воспроизводятся повторно.","Настройки сохраняются отдельно для аккаунта и телефона/ПК."]},{"version":"1.9.7","title":"Быстрые уведомления и дела полка","changes":["Колокольчик открывает компактное окно последних пяти непрочитанных уведомлений с переходом к конкретной записи.","Полный список уведомлений и дела полка доступны из мини-окна; кнопка дел на главной стала компактной.","Открытие уведомления не отмечает его прочитанным; права, звуки и серверные данные сохранены."]},{"version":"1.9.8","title":"Финальная проверка интерфейса","changes":["Финальная проверка большого обновления интерфейса, персонализации и уведомлений.","Исправлены приоритет окна «Что нового», гонка загрузки уведомлений, пустые недоступные разделы и обработка ошибок аватара.","Добавлена сквозная браузерная проверка мобильного и настольного интерфейса и ручного обновления PWA.","Отметка «Понятно» сохраняется сразу, даже при мгновенной перезагрузке после закрытия истории обновления."]},{"version":"1.10.0","title":"Technical Upgrade 1.0 — модернизация системы","changes":["System Core 3.0: единый запуск 18 задач, контроль зависимостей, совместимость ядер и ограниченный режим при сбоях.","Module Core 2.0: семь необязательных разделов запускаются по требованию; закрытые разделы освобождают ресурсы. Общий кеш истории и отмена ненужных запросов.","Journal Core 2.0: локальные технические события, длительность операций, фильтры, группировка, экспорт и ротация истории.","Performance Core 1.0: реальные замеры запуска, запросов и вычислений, медиана, P95 и история запусков.","Центр системы перенесён на главный экран под справку. Владелец видит шесть вкладок диагностики, остальные пользователи — обновления.","Улучшено восстановление при ошибках источника отчёта, проверено ручное обновление PWA с 1.9.8 и офлайн-кеш. Права, данные и Daily Engine сохранены."]},{"version":"1.11.0","title":"Technical Upgrade 2.0 — сетевая инфраструктура и оптимизация","changes":["Network Core 1.0 — единая очередь сетевых запросов, приоритеты, тайм-ауты и отмена. Защита критических проверок доступа при перегрузке.","Cache Core 1.0 — проверенный кеш состава и истории, повторное использование истории в течение пяти минут, сохранение офлайн-копии.","Scheduler Core 1.0 — общий планировщик фоновых задач с приостановкой при скрытии вкладки и потере сети.","Recovery Core 1.0 — ограниченное автоматическое восстановление публичного отчёта, резервный источник и защита от бесконечных повторов.","Render Core 1.0 — объединение быстрого ввода, повторное использование строк и карточек, пропуск неизменившихся результатов.","Центр системы: диагностика девяти ядер, показатели сети, кеша, фоновых задач, восстановления и отрисовки, новые фильтры журнала.","Нагрузочные и регрессионные проверки, сохранение прав доступа, совместимость PWA и существующих данных. Daily Engine не изменён."]},{"version":"1.12.0","title":"Roster Core 1.0","changes":["Roster Core 1.0: актуальный серверный состав, ручное добавление и окончательное исключение участников без архива.","Кадровые полномочия: офицеры с разрешением могут назначить сержанта, разработчик управляет старшими званиями и правами.","Автоматический пересчёт статистики и синхронизация состава; ручные замеры независимы от реестра.","Кадровые уведомления и журнал действий: автор, участник, причина и индивидуальное прочтение.","Компактный поиск внутри состава, сворачиваемые фильтры, закрепление панели, отдельные личные дела.","Центр системы для офицеров, обновление отчёта активности и одноразовое обучение после окна «Что нового»."],"releaseType":"feature","tutorial":"roster-v1.12"},{"version":"1.12.1","title":"Исправление счётчиков и таблицы быстродействия","changes":["В шапке показывается только актуальное количество участников из серверного реестра, без старого числа из ручного замера.","В заголовке раздела «Состав участников» отображается актуальное число участников, синхронизируемое при изменении состава.","Исправлена мобильная таблица быстродействия: названия операций переносятся внутри своей ячейки, числовые показатели не перекрываются, все шесть столбцов доступны горизонтальной прокруткой."],"releaseType":"patch","tutorial":null},{"version":"1.12.2","title":"Исправление служебных отметок","changes":["Служебные заметки можно закрывать с сохранением истории; закрытые заметки не формируют активную отметку.","Причина и комментарий при наказаниях, закрытии записей и кадровых действиях необязательны.","Уточнён доступ разработчика к центру системы без переключения роли."],"releaseType":"patch","tutorial":null},{"version":"1.13.0","title":"Порядок состава и значки званий","changes":["Новый порядок состава по умолчанию: новые участники, разработчик, командир, заместитель командира, офицеры, сержанты, рядовые.","Рядом с никами отображаются интерактивные значки званий. Для новых участников сохранён прежний значок 🆕.","Сортировка по алфавиту и прежние ручные сортировки доступны отдельно. Серверный состав, права и замеры не меняются."],"releaseType":"feature","tutorial":null},{"version":"1.14.0","title":"Обращения разработчику","changes":["Разработчик первым в составе, далее новые участники и звания.","Приватные обращения разработчику: двусторонняя переписка, непрочитанные и синхронизация.","Гостям обращения недоступны; требуется установка серверной миграции 016.","Отправка обращений доступна только аккаунтам, вручную подтверждённым разработчиком; доступ можно отозвать."],"releaseType":"feature","tutorial":null},{"version":"1.14.1","title":"Период замера и даты вступления","changes":["В карточках участников и средних значениях итог подписан «За период».","Рядом с 🆕 видна дата вступления в полк. В раскрытой карточке указаны даты замеров."],"releaseType":"patch","tutorial":null},{"version":"1.15.0","title":"Структура активности, динамика и уведомления","changes":["В «Аналитике» появились интерактивное кольцо активности и график распределения боёв. Нажми на категорию или полосу, чтобы увидеть участников.","Во вкладке «Динамика» сравниваются темп игры и переходы между режимами за два периода. Для расчёта нужны три полных замера.","На ПК между строками состава появился небольшой зазор. Наведение подсвечивает строку целиком, а клик закрепляет выделение.","У общей статистики и истории замеров теперь свои значки.","В справке можно посмотреть значки у ников, пометки активности и значения цветов. Офицерам доступна расшифровка отметок на кнопке «Дело».","В окне колокольчика можно прочитать одно уведомление или сразу все, оставаясь в этом окне.","Соревновательный отчёт: золотой ТОП-3 СБ с зелёными флагами, затем нейтральная статистика трёх активных участников РБ с красными восклицательными знаками. Количество боёв, доли и средние по режимам. Добавлена оформленная карточка итогов с экспортом PNG и копированием чистого текста без Markdown-разметки."],"releaseType":"feature","tutorial":null},{"version":"1.15.1","title":"Упрощение отчётности","changes":["В публичных отчётах (PNG и текст) убрана индивидуальная доля боёв участников. Вместо неё указано только количество боёв за период.","Общие доли СБ и РБ сохранены. Индивидуальные доли остались в аналитике приложения."],"releaseType":"patch","tutorial":null},{"version":"1.16.0-alpha.22","title":"Тестовая версия · состав и статистика","releaseType":"feature","tutorial":null,"changes":["Состав открывается по запросу. Сортировка работает без перезагрузки и сохраняет фильтры, подсветку и учебные изменения.","В статистике сразу видны пять лидеров СБ и пять участников с наибольшей активностью в РБ. Полные списки открываются кнопкой под таблицей.","Ускорены поиск в личных делах и подготовка отчёта. В тестовой версии действия офицера действуют до перезагрузки страницы."]},{"version":"1.16.0-alpha.23","title":"Обучение по ролям и итоги работы","changes":["Вверху страницы появилось обучение для гостей, участников и офицеров. Можно сразу выбрать нужную тему.","Открой «Что изменилось», чтобы увидеть результаты оптимизации, примеры работы с отчётами и итоги проверок."],"releaseType":"feature","tutorial":"guide-1.16"},{"version":"1.17.0-alpha.1","title":"График среднего числа боёв в отчёте","changes":["В карточке для Discord появились график среднего числа боёв в СБ и РБ и общий показатель за оба режима.","В расчёт входит весь состав за период, включая участников без боёв. В PNG и тексте используются одни и те же значения."],"releaseType":"feature","tutorial":null},{"version":"1.18.0-alpha.1","title":"Центр ручных замеров · тест","changes":["У офицеров появился тестовый центр ручных замеров. Откройте карточку, скопируйте данные и вставьте их в очередь.","Программа проверяет ник, оба счётчика и интервал в 24 часа. Итоги открываются после проверки всего состава и подтверждения в роли владельца.","Повторный запуск показывает проверенную копию состава, пока загружается обновление. Поиск реагирует быстрее."],"releaseType":"feature","tutorial":null},{"version":"1.18.0-alpha.2","title":"Быстрый ручной ввод на телефоне · тест","changes":["На телефоне сразу открывается ручной ввод. Если РБ и СБ в разных вкладках, перенесите оба счётчика за всё время по очереди.","После открытия профиля можно подтвердить совпадение ника одним нажатием. Под каждым режимом виден прирост или ошибка.","Сохранение блокируется, если любой счётчик снизился или суммарный прирост РБ и СБ превысил 120 боёв в день в среднем за период. Это тестовый порог.","Черновики сохраняются на 15 минут в этой вкладке. На ПК по-прежнему можно вставить карточку целиком."],"releaseType":"feature","tutorial":null},{"version":"1.18.0-alpha.3","changes":["Общий сбор доступен после входа в основной аккаунт. Учебная роль не даёт прав на сервере.","Прогресс, занятые карточки и журнал обновляются у всей команды.","Владелец подтверждает результат после замера всего состава за 24 часа и проверки замечаний. Основная аналитика остаётся без изменений."],"title":"Совместные замеры · тест","releaseType":"feature","tutorial":null},{"version":"1.19.0-alpha.1","changes":["У отчётной картинки два варианта. Обычный сохраняет рейтинги, сравнение показывает два соседних периода.","В сравнении видны даты, состав, бои за период и среднее число боёв на игрока в день. Текст и PNG соответствуют выбранному виду."],"title":"Два варианта отчётной картинки","releaseType":"feature","tutorial":null},{"version":"1.19.0-alpha.2","changes":["Кнопка «Подтвердить аккаунт» под названием полка открывает профиль и показывает код для владельца."],"title":"Подтверждение аккаунта","releaseType":"patch","tutorial":null},{"version":"1.19.0-alpha.3","changes":["«Центр системы» доступен сразу после входа, даже если аккаунт ещё не подтверждён."],"title":"Доступ к центру системы","releaseType":"patch","tutorial":null},{"version":"1.19.0-alpha.4","changes":["Выберите задачу в обучении, потренируйтесь на примере и откройте нужный раздел.","Подсказки зависят от роли. Изученные темы отмечаются на этом устройстве."],"title":"Обучение по задачам","releaseType":"feature","tutorial":null},{"version":"1.19.0-alpha.5","changes":["Подсказки теперь видны прямо в открытом разделе. Кнопки «Далее» и «Назад» переводят подсветку между шагами.","В обучении можно выбрать раздел и найти тему по слову. При возврате сохраняется место в списке."],"title":"Пошаговые подсказки","releaseType":"feature","tutorial":null},{"version":"1.20.0-alpha.1","changes":["Центр системы показывает состояние приложения, дату замера и полноту сравнения. Проверить отчёт можно без перезагрузки страницы.","Время запуска можно сравнить с предыдущими запусками на устройстве. Во вкладке «Скорость» видны самые долгие этапы.","На телефоне показатели помещаются по ширине экрана. Повторные замеры обновляют только изменившиеся значения."],"title":"Центр системы 2.0","releaseType":"feature","tutorial":null},{"version":"1.20.0-alpha.2","changes":["У центра системы новая панель состояния. На компьютере разделы расположены слева, на телефоне вкладки размещены над содержимым.","На обзоре видна доля игроков с двумя замерами. В разделе «Ядра» у каждого компонента своя карточка со статусом и временем запуска."],"title":"Новый вид центра системы","releaseType":"feature","tutorial":null},{"version":"1.20.0-alpha.3","changes":["При открытии состава на телефоне первыми загружаются карточки рядом с экраном. Поиск, фильтры и экспорт сразу работают со всем составом.","Загрузка публичного отчёта начинается во время подготовки интерфейса. Если полученный текст полностью совпадает с проверенной копией в памяти, повторный разбор не нужен."],"title":"Скорость на телефоне","releaseType":"feature","tutorial":null},{"version":"1.20.0-alpha.4","changes":["В профиле сразу видны аватар и роль, а пункты меню получили отдельные кнопки.","У разделов появились цветные значки и указатели раскрытия. Обновили оформление состава, статистики и офицерских окон в обеих темах."],"title":"Оформление приложения","releaseType":"feature","tutorial":null},{"version":"1.20.0-alpha.5","changes":["В сводке полка видны бои за период, темп в день и среднее по всему составу. Нажмите на группу активности, чтобы увидеть участников.","Статистика участника и кнопка отчёта для Discord теперь доступны сразу в аналитике. Обновили эмблемы и пиктограммы."],"title":"Сводка полка и быстрые переходы","releaseType":"feature","tutorial":null},{"version":"1.20.0-alpha.6","changes":["В аналитике появились сравнение темпа полка в процентах и карта активности по периодам. Введите ник или выберите режим.","В статистике участника видна разница со средним по полку. Для офицеров добавлен список причин для проверки активности."],"title":"Сравнение темпа и карта активности","releaseType":"feature","tutorial":null},{"version":"1.20.0-alpha.7","changes":["В сводке полка появился короткий вывод. В «Прогрессе игроков» можно сравнить бои в день и открыть статистику по нику.","Рейтинги и отчёты вынесены на главный экран. Карта, даты и архив объединены в истории. Мониторинг доступен в делах полка."],"title":"Сводка и прогресс игроков","releaseType":"feature","tutorial":null}],"performanceCore":"1.0.0","journalCore":"2.0.0","moduleCore":"2.0.0","networkCore":"1.0.0","cacheCore":"1.1.0","schedulerCore":"1.0.0","recoveryCore":"1.0.0","renderCore":"1.1.0","releaseType":"feature","tutorial":null,"moduleDigest":"a1fe044d964cad9de67212ec9c7ec5f9e82b723fbc9978d667fe8b6960319947","buildChecks":["Метаданные тестовой сборки","Синтаксис JS","HTML и ID","Средние по составу и PNG"]});
const releaseTypeLabel=type=>({patch:"Исправления",feature:"Функциональное обновление",major:"Крупное обновление"})[type]||"";
let missedRosterGuide=false;
    function renderReleaseDescription(container,info){container.replaceChildren();container.append(node("strong","v"+info.version+(releaseTypeLabel(info.releaseType)?" · "+releaseTypeLabel(info.releaseType):"")+(info.date?" · "+info.date:"")));const details=Array.isArray(info.details)?info.details:[];if(details.length){for(const item of details){if(typeof item?.title!=="string"||typeof item?.body!=="string")continue;const div=node("div");div.className="release-entry";div.append(node("strong",item.title),node("p",item.body));container.append(div);}}else if(Array.isArray(info.changes)){const ul=node("ul");for(const item of info.changes)if(typeof item==="string")ul.append(node("li",item));container.append(ul);}}
    
// Version history is embedded in the installed shell, including offline updates.
function versionParts(v){
 if(typeof v!=="string"||v.length>64)return null;
 const match=/^(\d+)\.(\d+)\.(\d+)(?:-(alpha|beta|rc)\.(\d+))?$/.exec(v);
 if(!match)return null;
 const parts=[+match[1],+match[2],+match[3],["alpha","beta","rc","stable"].indexOf(match[4]||"stable"),+(match[5]||0)];
 return parts.every(Number.isSafeInteger)?parts:null;
}
const versionOK=v=>versionParts(v)!==null;
function compare(a,b){
 const x=versionParts(a),y=versionParts(b);
 if(!x||!y)throw Error("Некорректный номер версии");
 for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]<y[i]?-1:1;
 return 0;
}
function notesBetween(info,from){const end=info.version;if(!versionOK(end))return [];return (Array.isArray(info.history)?info.history:[]).filter(x=>versionOK(x?.version)&&compare(x.version,end)<=0&&(!versionOK(from)||compare(x.version,from)>0)&&Array.isArray(x.changes)&&x.changes.every(t=>typeof t==="string")).slice().sort((a,b)=>compare(b.version,a.version));}
function shouldAutoRosterGuide(info,from=null,upgrading=false){return info.tutorial==="roster-v1.12"||(info.version==="1.12.0"&&info.tutorial===undefined)||(upgrading&&notesBetween(info,from).some(n=>n.tutorial==="roster-v1.12"));}
function renderVersionNotes(container,info,from=null){container.replaceChildren();const notes=notesBetween(info,from);for(const n of notes){const div=node("section");div.className="whats-new-entry";div.append(node("h3","v"+n.version+(releaseTypeLabel(n.releaseType)?" · "+releaseTypeLabel(n.releaseType):"")+(n.title?" — "+n.title:"")));const ul=node("ul");for(const change of n.changes)ul.append(node("li",change));div.append(ul);container.append(div);}if(!notes.length)container.append(node("p","Нет новых изменений в доступной истории."));}
function storageKey(path,isApp){return "3bepb-analytics-test-whats-new-v1:"+(path.includes("/account-test/")||path.endsWith("/account-test")?"preview":isApp?"app":"web");}
function readLegacy(storage,current){try{const events=JSON.parse(storage.getItem("3bepb-analytics-test-tech-journal-v1")||"[]");if(!Array.isArray(events))return null;for(let i=events.length-1;i>=0;i--){const match=typeof events[i]?.message==="string"&&events[i].message.match(/^Запуск v(\d+\.\d+\.\d+)$/);if(match&&versionOK(match[1])&&compare(match[1],current)<0)return match[1];}}catch{}return null;}
function initWhatsNew(){
 const $=id=>document.getElementById(id),d=$("whats-new-dialog"),content=$("whats-new-content"),intro=$("whats-new-intro"),version=INSTALLED_RELEASE.version;
 const key=storageKey(location.pathname,appMode);let automatic=false,opened=false;
 function write(state){try{localStorage.setItem(key,JSON.stringify(state));return true;}catch{return false;}}
 function state(){try{const raw=localStorage.getItem(key);if(!raw)return null;const v=JSON.parse(raw);return v&&typeof v==="object"&&(versionOK(v.seen)||v.seen===null&&v.unknown===true)?v:null;}catch{return null;}}
 function open(from,auto,approx=false,unknown=false){if(d.open||typeof d.showModal!=="function")return;automatic=auto;if(auto)missedRosterGuide=shouldAutoRosterGuide(INSTALLED_RELEASE,from,true);
 $("whats-new-title").textContent=auto?"Что нового":"История обновлений";
 intro.textContent=auto?(unknown?"Предыдущую версию определить не удалось. Показаны доступные изменения до v"+version+".":(approx?"По журналу устройства: ":"Обновление с ")+"v"+from+" до v"+version+(approx?". Предыдущая версия определена приблизительно.":".")+(notesBetween(INSTALLED_RELEASE,from).length&&compare(from,INSTALLED_RELEASE.history[0].version)<0?" История более ранних версий неполная.":"")):"Все доступные изменения до v"+version+".";
 renderVersionNotes(content,INSTALLED_RELEASE,from);d.showModal();opened=true;const body=d.querySelector?.(".staff-dialog-body");if(body)body.scrollTop=0;}
 function acknowledge(){if(!opened||!automatic)return;const prior=state();if(!versionOK(prior?.seen)||compare(prior.seen,version)<0)write({seen:version});}
 $("whats-new-close").addEventListener("click",()=>{acknowledge();d.close();});
 d.addEventListener("cancel",acknowledge);
 d.addEventListener("close",()=>{if(!opened)return;acknowledge();opened=false;automatic=false;content.replaceChildren();});
 $("whats-new-history").addEventListener("click",()=>open(null,false));
 let saved=state();
 if(!saved){
 const previous=readLegacy(localStorage,version);
 let evidence=false;try{evidence=!!localStorage.getItem("3bepb-analytics-test-tech-journal-v1")||!!localStorage.getItem("3bepb-analytics-test-report-20261229:main:Состав полка.md");}catch{}
 saved=previous?{seen:previous,approx:true}:evidence?{seen:null,unknown:true}:{seen:version};
 if(!write(saved))return;
 }
 if(saved.unknown||compare(saved.seen,version)<0)open(saved.seen,true,!!saved.approx,!!saved.unknown);
}

function tutorialSteps({staff=false,add=false,member=false,pending=false}={}){
 const topics=[];
 let group;
 const topic=(id,title,sub,icon,path,steps,action,example)=>topics.push({id,title,sub,icon,path,steps,action,example,group});
 const enabled=(...names)=>member&&names.every(moduleEnabled);
 const quiz=(question,choices,answer,why)=>({question,choices,answer,why});
 group="Первые шаги";
 if(!member)topic("login","Войти или создать аккаунт","Регистрация и подтверждение","person","Основная версия → Аватар → Войти / Создать аккаунт",[
  "В основной версии нажмите на аватар справа вверху. Если аккаунт уже есть, введите логин и пароль и нажмите «Войти».",
  "Для регистрации придумайте логин из 3–24 символов. Подойдут латинские буквы, цифры, дефис и подчёркивание. Выберите отдельный пароль из 10–72 символов и нажмите «Создать аккаунт».",
  "Под названием полка нажмите «Подтвердить аккаунт». Назовите код только владельцу полка в голосовом канале Discord."
 ],"Открыть основную версию","В демо вход отключён. Основная версия откроется в новой вкладке.");
 if(pending)topic("confirm","Подтвердить аккаунт","Код для владельца полка","check","Главная → Подтвердить аккаунт",[
  "Войдите в свой аккаунт. Кнопка появится под названием полка, если аккаунт ещё не привязан к игроку.",
  "Нажмите «Подтвердить аккаунт». Код из 12 символов действует 10 минут.",
  "В голосовом канале Discord назовите код только владельцу полка. Он сверит игровой ник. После подтверждения кнопка исчезнет."
 ],"Посмотреть пример кода","Здесь вы увидите учебный код. Для подтверждения откройте основную версию программы.");
 topic("find","Найти себя в составе","Поиск по части ника","search","Состав участников → Поиск участника",[
  "Введите несколько букв игрового ника и нажмите «Найти».",
  "На телефоне раскройте строку стрелкой. Нажатие на сам ник откроет сайт War Thunder.",
  "Если список пуст, раскройте фильтры стрелкой рядом с «Найти» и нажмите «Сбросить». Затем повторите поиск."
 ],"Перейти к поиску","Попробуйте ввести Altair. В списке останутся ники, в которых встречается эта часть имени.");
 topic("period","Посчитать бои за период","Две даты, ноль и прочерк","calendar","Состав участников → За период",[
  "Найдите две даты замеров. Под каждой датой указано число боёв за всё время.",
  "Из нового значения вычтите старое в том же режиме. РБ — реалистичные бои, СБ — симуляторные.",
  "Ноль означает, что счётчик не вырос. Прочерк означает, что прирост определить нельзя."
 ],"Открыть состав",quiz("14 декабря было 2 955 боёв в СБ, а 29 декабря стало 3 030. Сколько боёв сыграно за период?",["3 030","75","15"],1,"3 030 − 2 955 = 75 боёв. Между замерами прошло 15 дней, в среднем по 5 боёв в день."));
 if(enabled("profile","monitor","charts"))topic("profile","Посмотреть свои бои","Личная статистика РБ и СБ","person","Аналитика полка → Статистика участника",[
  "Начните вводить игровой ник в поле «Поиск по нику».",
  "Выберите точный ник в списке «Участник». Сверьте даты и сравните прирост в РБ и СБ."
 ],"Открыть статистику","Если вы недавно вступили в полк, первый замер может быть только отправной точкой. Для прироста нужны два показания.");
 if(staff){
  group="Работа офицера";
  if(!document.getElementById("measurement-center").hidden)topic("measure","Провести замер","Тренировка без записи на сервер","edit","Центр замеров → Локальная тренировка",[
   "Сверьте ник в очереди и на странице War Thunder. Кнопка «Открыть» ведёт в профиль игрока.",
   "Введите полные счётчики РБ и СБ. На телефоне переключайтесь между режимами и вводите числа вручную.",
   "Проверьте прирост и нажмите «Сохранить и далее». Если счётчик уменьшился, перепроверьте ник, режим и цифры."
  ],"Открыть тренировку",quiz("В прошлом замере было 620 РБ. Сейчас в профиле 632. Какое число вписать в поле РБ?",["12","620","632"],2,"Впишите 632. Программа сама посчитает разницу в 12 боёв."));
  topic("team","Завершить общий сбор","Все игроки за 24 часа","check","Основная версия → Центр замеров → Общий сбор",[
   "В основной версии прогресс общий у офицеров. Перед вводом проверьте, свободна ли карточка.",
   "Между первым и последним замерами должно пройти не больше 24 часов. Проверьте пропуски и замечания.",
   "Когда замерен весь состав, владелец подтверждает сбор. До этого в общей аналитике остаётся прошлый период."
  ],"Посмотреть очередь в демо",quiz("Офицеры замерили 86 игроков из 87. Можно обновлять общую аналитику?",["Да","Нет"],1,"Сначала нужен последний игрок в пределах тех же 24 часов, затем подтверждение владельца."));
  topic("dossier","Открыть личное дело","Заметки, отпуск и звание","person","Дела полка → Личные дела",[
   "Введите ник и нажмите «Дело» у нужного игрока. Сверьте звание и действующие отметки.",
   "Выберите действие. Для отпуска укажите дату окончания. Перед сохранением проверьте ник и срок.",
   "Кадровые решения доступны по правам. Исключение из состава требует отдельного подтверждения."
  ],"Перейти к личным делам","Для тренировки выберите «Тестовый игрок 02». Изменения в учебном составе исчезнут после перезагрузки.");
  if(add)topic("add","Добавить участника","Ник, звание и ссылка на профиль","plus","Состав участников → Добавить участника",[
   "Скопируйте игровой ник и ссылку на его профиль War Thunder.",
   "Проверьте звание. По умолчанию выбран рядовой. После сохранения найдите игрока в составе."
  ],"Показать кнопку добавления","У новичка без двух замеров в графе «За период» будут прочерки.");
  topic("inbox","Проверить уведомления","События и действия офицеров","bell","Верхняя панель → Уведомления офицеров",[
   "Откройте колокольчик офицеров и выберите событие. Проверьте, к кому оно относится.",
   "Нажмите «Прочитать» для одного события. «Прочитать все» отметит весь список."
  ],"Открыть уведомления");
 }
 group=member?"Состав и отчёты":"Первые шаги";
 if(enabled("copy"))topic("report","Сделать отчёт для Discord","Обычный отчёт и сравнение периодов","image","Рейтинги и отчёты → Соревновательный отчёт",[
  "Сверьте даты и численность состава. Для рейтинга СБ выберите «Обычный». Для двух соседних периодов выберите «Сравнение».",
  "Если периоды разной длины, сравнивайте бои на игрока в день. В расчёт среднего входит весь состав на конец каждого периода.",
  "Скачайте PNG или скопируйте текст. Обе кнопки используют выбранный вариант."
 ],"Открыть отчёт",quiz("Игроков в составе 90, сыграли только 60. На какое число делятся бои для среднего в отчёте?",["60","90"],1,"В отчёте учитываются все 90 участников, включая игроков с нулём боёв."));
 if(enabled("charts","monitor","history","profile","statistics"))topic("trend","Сравнить активность","Рост и снижение в боях за день","chart","Аналитика полка → Прогресс игроков",[
  "Сверьте границы периодов. Чтобы сравнить два соседних периода, нужны три полных замера.",
  "Выберите режим, затем «Рост» или «Снижение». Нажмите на ник, чтобы открыть личную статистику."
 ],"Открыть прогресс","Замеры 1, 14 и 29 декабря дают два интервала. В первом 13 дней, во втором 15.");
 if(enabled("monitor"))topic("idle","Найти игроков без боёв","Отличить нули от пропусков","search","Аналитика полка → Сводка полка",[
  "Нажмите «Без боёв» в сводке полка. В составе останутся игроки с нулём боёв в обоих режимах.",
  "Проверьте даты. Чтобы вернуться к полному составу, откройте фильтры и нажмите «Сбросить»."
 ],"Открыть сводку",quiz("У игрока 0 РБ и прочерк в СБ. Можно считать, что он не играл?",["Да","Нет"],1,"Для СБ не хватает данных. Нулевую активность подтверждают только два известных нуля."));
 if(enabled("leaders"))topic("leaders","Посмотреть лидеров","Как читать ТОП-5 и знак «!»","chart","Рейтинги и отчёты",[
  "Найдите ТОП-5 по СБ. Для более длинного списка нажмите «Показать всех активных», если кнопка доступна.",
  "Активность в РБ показана отдельно. Красный знак «!» в этой сводке не означает наказание."
 ],"Открыть сводку");
 topic("filters","Настроить список","Фильтры и сортировка","filter","Состав участников → Стрелка рядом с «Найти»",[
  "Выберите звание, активность или только новичков. Проверьте число найденных игроков.",
  "Для сравнения по СБ выберите сортировку по убыванию. «Сбросить» вернёт весь состав."
 ],"Показать фильтры");
 if(enabled("csv"))topic("csv","Скачать таблицу","Весь состав или выбранные игроки","file","Состав участников → Экспорт CSV",[
  "Сначала отфильтруйте состав, если нужна часть игроков. Сверьте число выбранных.",
  "Нажмите «Выбранные участники» для выборки или «Весь состав» для полного файла."
 ],"Открыть экспорт");
 if(enabled("history"))topic("history","Найти прошлый замер","Даты и история показаний","calendar","История замеров → Месяц",[
  "Найдите нужную дату и проверьте, полный ли это замер.",
  "Для сравнения полка используйте полные замеры. Частичная проверка отдельного игрока не заменяет общий сбор."
 ],"Открыть историю");
 group="Приложение";
 topic("system",member?"Проверить работу приложения":"Проверить версию",member?"Скорость, данные и обновления":"Версия и список изменений","settings",member?"Центр системы → Обзор":"Обновление приложения",member?[
  "В «Обзоре» проверьте подключение и источник данных. Если открылась сохранённая копия, сверяйте дату замера.",
  "Если приложение медленно открывается, зайдите в «Скорость». Для обновления перейдите в «Версию» и нажмите «Проверить обновления»."
 ]:["Посмотрите установленную версию и нажмите «Проверить обновления».","Нажмите «История обновлений», чтобы посмотреть изменения."],member?"Открыть центр системы":"Посмотреть версию");
 topic("theme","Настроить внешний вид","Тема, размер текста и плотность","settings","Верхняя панель → Персонализация",[
  "Выберите светлую или тёмную тему и размер текста. Проверьте пример под настройками.",
  "Если на экране мало места, измените плотность интерфейса. В демо оформление сбрасывается при перезагрузке."
 ],"Открыть оформление");
 if(staff)topics.sort((a,b)=>Number(b.group==="Работа офицера")-Number(a.group==="Работа офицера"));
 return topics;
}
function tutorialKey(path,isApp){return "3bepb-analytics-test-guide-2:"+document.getElementById("demo-view").value;}
function initRosterGuide(){
 const $=id=>document.getElementById(id),d=$("roster-guide-dialog"),news=$("whats-new-dialog");
 const key=tutorialKey(location.pathname,appMode),body=d.querySelector(".staff-dialog-body");
 let topics=[],selected=null,autoPending=false,target=null;
 const done=new Set();
 try{const items=JSON.parse(localStorage.getItem(key));if(Array.isArray(items))for(const item of items)if(typeof item==="string")done.add(item);}catch{}
 const icons={
  check:"M12 2 3 6v6q0 6 9 10 9-4 9-10V6Z M8 12l3 3 5-6",
  search:"M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M16 16l6 6",
  calendar:"M3 5h18v16H3z M7 2v6 M17 2v6 M3 11h18 M8 16h1 M14 16h1",
  person:"M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21q0-7 8-7t8 7",
  chart:"M3 3v18h18 M6 16l5-6 4 3 6-8 M16 5h5v5",
  edit:"M15 5l4 4 M3 21l5-1L21 7q1-1 0-2l-2-2q-1-1-2 0L4 16z",
  plus:"M12 4v16 M4 12h16",filter:"M3 5h18l-7 8v6l-4 2v-8z",
  bell:"M4 17h16l-2-4V9a6 6 0 0 0-12 0v4z M10 20q2 3 4 0",
  file:"M5 2h10l4 4v16H5z M12 9v9 M9 15l3 3 3-3",
  image:"M2 4h20v16H2z M2 17l6-6 4 4 3-3 7 7 M16 8h1",
  settings:"M3 7h3m5 0h10 M3 17h10m5 0h3 M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0"
 };
 const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
 function icon(id){
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg"),p=document.createElementNS(svg.namespaceURI,"path");
  for(const [k,v] of Object.entries({viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"1.9","stroke-linejoin":"round","stroke-linecap":"round","aria-hidden":"true"}))svg.setAttribute(k,v);
  p.setAttribute("d",icons[id]);svg.append(p);return svg;
 }
 function available(){
  return tutorialSteps({member:AccessCore.getRole()!=="guest",pending:!$("identity-launch").hidden,staff:!$("staff-center").hidden,add:!$("roster-add-main").hidden});
 }
 // Practice stays local. A step moves the highlight, never edits a player's data.
 const dock=$("guide-return"),coach=$("guide-coach");
 const playerRow="#view .player-extra:not([hidden]) table, #view tr[data-player], #view article:not(.average-card), #filter-toggle";
 const controls={
  confirm:["#staff-code-value","#staff-code-copy","#staff-identity-state"],
  find:["#search",".expand-player, "+playerRow,"#reset-filters, #filter-toggle"],
  period:["#view .expand-player, #view table.wide thead, "+playerRow,playerRow,playerRow],
  filters:["#activity-filter","#sort, #reset-filters"],
  profile:["#profile-search","#profile-select"],
  measure:["#mc-nick","#mc-form .grow, #mc-hand","#mc-submit, #mc-card"],
  team:["#mc-queue","#mc-time, #mc-progress","#mc-count"],
  dossier:["#staff-search","#staff-dossier, #staff-player-results","#staff-dossier"],
  add:["#roster-add-main","#roster-count"],
  inbox:["#staff-quick-list","#staff-quick-all"],
  report:[".report-variants",".competitive-card-image",".competitive-report-tools"],
  leaders:[".competition-sb",".competition-rb"],
  trend:["#module-periods>summary","#periods-body"],
  idle:['.brief-group[data-activity="idle"]',"#filter-toggle, #squad-brief .brief-groups"],
  history:["#archive-month","#analytics-2 .regular, #analytics-2 .archive-day"],
  csv:["#csv-count","#csv-filtered"],
  system:AccessCore.getRole()==="guest"?["#update-check","#whats-new-history"]:["#system-panel-overview summary",'[data-system-tab="speed"]'],
  theme:["#appearance-theme","#appearance-density"]
 };
 const inPlace={
  confirm:["В демо код учебный. В основной версии он появится здесь после входа и нажатия «Подтвердить аккаунт».","В основной версии скопируйте код из 12 символов. Он действует 10 минут.","Назовите код только владельцу полка в голосовом канале Discord. Он сверит ваш ник."],
  measure:["Сверьте ник игрока. Кнопка «Открыть» ведёт на его страницу War Thunder.","Выберите «Вручную». Впишите ник и полные счётчики РБ и СБ из профиля.","Проверьте прирост. «Сохранить и далее» запишет замер только в учебной очереди."],
  team:["Это учебная очередь. В общем сборе офицеры видят, кто уже занят и кто готов.","Проверьте время и пропуски. Все замеры должны уложиться в 24 часа.","Владелец подтверждает сбор, когда замерен весь состав."],
  find:["Введите часть ника, например Altair, и нажмите «Найти».","На телефоне нажмите стрелку у игрока. На ПК найдите строку с его ником.","Если игрока нет, раскройте фильтры рядом с «Найти» и нажмите «Сбросить»."],
  period:["На телефоне раскройте игрока стрелкой. Найдите две даты замеров.","Сравните два значения одного режима. В графе «За период» уже стоит разница.","Ноль означает, что прироста нет. Прочерк означает, что данных недостаточно."],
  add:["Нажмите «Добавить участника». В учебной форме укажите игровой ник и ссылку War Thunder.","Проверьте звание перед сохранением. Затем сверьте число участников."],
  inbox:["Выберите событие, чтобы посмотреть, кого оно касается.","«Прочитать» отмечает одно событие, «Прочитать все» — весь список."],
  report:["Сверьте даты. Выберите «Обычный» или «Сравнение».","Сравнивайте бои на игрока в день. В расчёт входит весь состав на конец периода.","Нажмите кнопку под картинкой, чтобы скачать PNG или скопировать текст."],
  csv:["Сверьте число выбранных участников. Выборка зависит от фильтров состава.","Выберите, что скачать в CSV, — выделенных игроков или весь состав."]
 };
 let current=0,host=null,watch=null,watchTimer=null;
 function stopWatch(){watch?.disconnect();watch=null;clearTimeout(watchTimer);}
 function unmark(){target?.classList.remove("guide-point");target=null;}
 function clearTarget(){
  stopWatch();unmark();
  if(host){host.removeEventListener("close",leaveDialog);host.classList.remove("guide-host");host=null;}
  dock.hidden=true;dock.classList.remove("is-small");document.body.classList.remove("guide-active");
  if(dock.parentElement!==document.body)document.body.append(dock);
 }
 function leaveDialog(){
  if(!host||host.open)return;
  clearTarget();
  if(selected){dock.hidden=false;fold(true);$("guide-fold").hidden=true;}
 }
 function fold(small){
  $("guide-fold").hidden=false;
  dock.classList.toggle("is-small",small);coach.hidden=small;
  $("guide-fold").setAttribute("aria-expanded",String(!small));
  $("guide-fold").textContent=small?"Развернуть":"Свернуть";
  $("guide-resume").hidden=!!host;
  document.body.classList.toggle("guide-active",!host&&!small);
 }
 function mark(){
  unmark();
  const selectors=controls[selected.id]?.[current]||"";
  for(const selector of selectors.split(", ")){
   if(!selector)continue;
   const candidate=[...(host||document).querySelectorAll(selector)].find(e=>e.getClientRects().length);
   if(candidate){target=candidate;break;}
  }
  if(!target&&!host&&["find","period","filters"].includes(selected.id))target=$("table-period");
  if(target){
   target.classList.add("guide-point");
   const tall=target.offsetHeight>innerHeight*.45;
   target.scrollIntoView({block:tall?"start":"center",inline:"nearest"});
  }
 }
 function paintCoach(){
  if(!selected||dock.hidden)return;
  const lines=inPlace[selected.id]||selected.steps;
  $("guide-number").textContent=(current+1)+" / "+lines.length;
  $("guide-instruction").textContent=lines[current];
  $("guide-earlier").disabled=current===0;
  $("guide-forward").textContent=current===lines.length-1?(host?"Свернуть":"К теме"):"Далее →";
  $("guide-fold").hidden=!!host&&current===lines.length-1;
  $("guide-resume").hidden=!!host||current===lines.length-1;
  mark();
 }
 function practice(dialog=null){
  if(!selected||dock.hidden)return;
  stopWatch();host=dialog;current=0;
  if(host){
   host.classList.add("guide-host");
   host.addEventListener("close",leaveDialog);
   host.append(dock);
  }
  fold(false);paintCoach();
  if(selected.id==="period"&&!$("view").querySelector("article:not(.average-card),tr[data-player]")){
   watch=new MutationObserver(()=>{
    if(!$("view").querySelector("article:not(.average-card),tr[data-player]"))return;
    stopWatch();if(!coach.hidden)mark();
   });
   watch.observe($("view"),{childList:true,subtree:true});watchTimer=setTimeout(stopWatch,4000);
  }
 }
 function waitForDialog(id){
  const mount=()=>{const dialog=$(id);if(!dialog?.open)return false;practice(dialog);return true;};
  if(mount())return;
  watch=new MutationObserver(mount);
  watch.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["open"]});
  watchTimer=setTimeout(stopWatch,9000);
 }
 $("guide-fold").onclick=()=>{fold(!coach.hidden);if(!coach.hidden)paintCoach();else unmark();};
 $("guide-earlier").onclick=()=>{if(current>0){current--;paintCoach();}};
 $("guide-forward").onclick=()=>{
  if(current+1<selected.steps.length){current++;paintCoach();}
  else if(host){fold(true);unmark();}
  else $("guide-resume").click();
 };

 function show(detail){
  $("guide-menu").hidden=detail;$("guide-lesson").hidden=$("guide-actions").hidden=!detail;
  if(!d.open)d.showModal();
  body.scrollTop=0;$(detail?"roster-guide-heading":"guide-question").focus({preventScroll:true});
 }
 const normalize=txt=>txt.toLowerCase().replaceAll("ё","е").replaceAll("пнг","png").replaceAll("дискорд","discord");
 function filter(){
  const group=$("guide-group").value;
  const words=normalize($("guide-search").value).trim().split(/\s+/);
  const rows=$("guide-topics").querySelectorAll(".guide-row");
  let found=0;
  rows.forEach((b,i)=>{
   const t=topics[i],haystack=normalize([t.title,t.sub,t.path,...t.steps].join(" "));
   b.hidden=!!(group&&t.group!==group)||!words.every(w=>haystack.includes(w));
   if(!b.hidden)found++;
  });
  for(const list of $("guide-topics").querySelectorAll(".guide-list")){
   list.hidden=!list.querySelector("button:not([hidden])");list.previousElementSibling.hidden=list.hidden;
  }
  $("guide-empty").hidden=found!==0;
 }
 const groupSelect=$("guide-group");
 function applyFilter(){filter();body.scrollTop=0;}
 $("guide-search").addEventListener("input",applyFilter);
 groupSelect.onchange=applyFilter;
 $("guide-reset").onclick=()=>{$("guide-search").value="";groupSelect.value="";applyFilter();$("guide-search").focus();};
 let savedTop=0;

 function menu(focusId){
  clearTarget();selected=null;topics=available();
  $("guide-role").textContent=$("demo-view").selectedOptions[0].textContent;
  const root=$("guide-topics"),count=topics.filter(t=>done.has(t.id)).length;
  root.replaceChildren();
  const prior=focusId?groupSelect.value:"";
  const groups=[...new Set(topics.map(t=>t.group))];
  groupSelect.replaceChildren(new Option("Все темы",""),...groups.map(g=>new Option(({"Работа офицера":"Офицеру","Состав и отчёты":"Состав и отчёты"})[g]||g,g)));
  groupSelect.value=groups.includes(prior)?prior:"";

  const bar=$("guide-progress").querySelector("progress");bar.max=topics.length;bar.value=count;
  $("roster-guide-count").textContent="Изучено "+count+" из "+topics.length;
  let group,list;
  for(const t of topics){
   if(t.group!==group){
    group=t.group;
    const label=make("h4",group),subset=topics.filter(t=>t.group===group);
    label.append(make("small",subset.filter(t=>done.has(t.id)).length+" из "+subset.length));
    list=make("div");list.className="guide-list";root.append(label,list);
   }
   const b=make("button"),label=make("span"),mark=make("span",done.has(t.id)?"✓":"›");
   b.type="button";b.className="guide-row";b.dataset.topic=t.id;b.dataset.done=String(done.has(t.id));
   mark.setAttribute("aria-hidden","true");label.append(make("strong",t.title),make("small",t.sub));
   b.append(icon(t.icon),label,mark);b.onclick=()=>{savedTop=body.scrollTop;lesson(t);};
   if(done.has(t.id))b.setAttribute("aria-label",t.title+" · изучено");
   list.append(b);
  }
  if(!focusId)$("guide-search").value="";
  filter();show(false);
  if(focusId){
   body.scrollTop=savedTop;
   root.querySelector('[data-topic="'+focusId+'"]')?.focus({preventScroll:true});
  }
 }
 function example(data){
  const box=$("guide-example");box.replaceChildren();box.hidden=!data;if(!data)return;
  if(typeof data==="string"){box.append(data);return;}
  const choices=make("div"),result=make("p");choices.className="guide-choices";result.setAttribute("role","status");result.hidden=true;
  box.append(make("strong","Проверьте себя"),make("div",data.question),choices,result);
  data.choices.forEach((value,i)=>{
   const b=make("button",value);b.type="button";b.setAttribute("aria-pressed","false");
   b.onclick=()=>{
    for(const choice of choices.children){choice.setAttribute("aria-pressed",String(choice===b));choice.classList.remove("guide-right");}
    const ok=i===data.answer;result.hidden=false;result.classList.toggle("guide-right",ok);b.classList.toggle("guide-right",ok);
    result.textContent=(ok?"Верно. ":"Разберём пример. ")+data.why;
    result.scrollIntoView({block:"nearest"});
   };choices.append(b);
  });
 }
 function lesson(t){
  if(!t)return menu();
  clearTarget();selected=t;
  $("roster-guide-heading").textContent=t.title;
  const route=$("roster-guide-path");route.replaceChildren();
  t.path.split(" → ").forEach((part,i)=>{if(i)route.append("›");route.append(make("span",part));});
  $("guide-steps").replaceChildren(...t.steps.map(line=>{
    const li=make("li"),label=make("span");
    for(const part of line.split(/(«[^»]+»)/g))label.append(part.startsWith("«")?make("b",part):part);
    li.append(label);return li;
  }));
  $("guide-main").hidden=t.id!=="login";$("guide-launch").hidden=t.id==="login";
  $("guide-launch").textContent=t.action+" →";$("guide-warning").textContent="";
  $("guide-done").textContent=done.has(t.id)?"К темам":"Понятно";
  example(t.example);show(true);
 }
 function open(){if(d.open)return;if(news.open){autoPending=true;return;}autoPending=false;menu();}
 function finish(){clearTarget();autoPending=false;selected=null;$("learn").textContent="Обучение";if(d.open)d.close();}
 function unavailable(){if(!d.open)lesson(selected);$("guide-warning").textContent="Раздел сейчас недоступен. Проверьте настройки и загрузку данных.";}
 function jump(){
  const id=selected?.id;
  if(!available().some(t=>t.id===id))return unavailable();
  const buttons={confirm:"identity-launch",dossier:"staff-center",inbox:"staff-inbox-launch",measure:"measurement-center",team:"measurement-center",theme:"appearance-launch"};
  const button=buttons[id]?$(buttons[id]):null;
  if(button&&(button.hidden||button.disabled))return unavailable();
  d.close();dock.hidden=false;fold(true);
  if(button){
   button.click();if(id==="dossier")$("staff-cases").click();
   waitForDialog({confirm:"account-dialog",measure:"mc",team:"mc",theme:"appearance-dialog",inbox:"staff-quick-dialog",dossier:"staff-dialog"}[id]);return;
  }
  if(id==="system"){SystemCore.openSystem(AccessCore.getRole()==="guest"?"version":"overview");practice();return;}
  const sections={
   find:["players-section"],period:["players-section"],filters:["players-section"],add:["players-section"],
   profile:["member-analytics","module-profile"],trend:["member-analytics","module-periods"],
   report:["module-statistics"],leaders:["module-statistics"],
   idle:["member-analytics"],csv:["players-section","export-tools"],history:["member-history"]
  };
  const path=sections[id];
  if(!path||path.some(k=>!$(k)||$(k).hidden))return unavailable();
  for(const k of path)$(k).open=true;
  if(id==="filters"&&$("filter-options").hidden)$("filter-toggle").click();
  ModuleCore.refreshTasks();
  const anchor={find:"search",filters:"filter-options",profile:"profile-search",report:"competitive-report",add:"roster-add-main",trend:"module-periods",idle:"squad-brief",history:"date-history"};
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if($("guide-return").hidden||selected?.id!==id)return;
   target=$(anchor[id]||path.at(-1));
   if(!target||target.getClientRects().length===0)return unavailable();
   practice();
  }));
 }
 $("guide-launch").onclick=jump;
 $("guide-resume").onclick=()=>{
  const t=available().find(t=>t.id===selected?.id);
  if(!t)return menu();
  clearTarget();show(true);
 };
 $("guide-dismiss").onclick=finish;
 $("roster-guide-prev").onclick=()=>menu(selected.id);
 $("guide-done").onclick=()=>{
  done.add(selected.id);try{localStorage.setItem(key,JSON.stringify([...done]));}catch{}
  menu(selected.id);
 };
 $("roster-guide-skip").onclick=finish;
 d.addEventListener("cancel",e=>{e.preventDefault();finish();});
 $("roster-guide-open").hidden=false;$("profile-menu-guide").hidden=false;
 $("roster-guide-open").addEventListener("click",open);
 $("learn").onclick=open;
 if(!done.size)$("learn").textContent="Начать обучение";
 const report=$("work-report");
 $("work-open").onclick=()=>{report.showModal();report.querySelector(".staff-dialog-body").scrollTop=0;};
 $("work-close").onclick=()=>report.close();
 $("work-learn").onclick=()=>{report.close();open();};
 $("news-learn").onclick=()=>{autoPending=true;$("whats-new-close").click();};
 news.addEventListener("close",()=>{if(autoPending)open();});
 const byLink=()=>{if(location.hash==="#guide")open();};
 window.addEventListener("hashchange",byLink);byLink();
}
return Object.freeze({INSTALLED_RELEASE,versionOK,compare,renderReleaseDescription,renderVersionNotes,notesBetween,storageKey,readLegacy,initWhatsNew,initRosterGuide,tutorialSteps,tutorialKey,releaseTypeLabel,shouldAutoRosterGuide});
})();
const {INSTALLED_RELEASE,renderReleaseDescription}=ReleaseCore;

// Journal Core 2.0.0 — local structured technical events, no raw messages or payloads.
const JournalCore=(()=>{
 const VERSION="2.0.0",KEY="3bepb-analytics-test-tech-journal-v2",OLD="3bepb-analytics-test-tech-journal-v1",MAX=1000,BYTES=524288,AGE=7*86400000;
 const levels=["info","ok","warning","error"],systems=["system","network","account","access","officer","data","integrity","roster","workspace","release","history","module","cache","scheduler","recovery","render"];
 const catalog=Object.freeze({
  "system.start":["system","Запуск приложения"],"system.lifecycle_error":["system","Сбой запуска компонента"],"system.lifecycle_blocked":["system","Зависимость недоступна"],"system.lifecycle_limited":["system","Компонент ограничен"],"system.error":["system","Ошибка выполнения интерфейса"],"system.rejection":["system","Необработанная ошибка операции"],"system.legacy":["system","Событие прежнего журнала"],
  "cache.invalid":["cache","Копия отклонена"],"cache.storage":["cache","Хранилище недоступно"],"cache.oversized":["cache","Превышен лимит копии"],"cache.read":["cache","Чтение кеша"],"cache.write":["cache","Запись кеша"],"render.failure":["render","Ошибка отрисовки"],"render.commit":["render","Обновление интерфейса"],"recovery.waiting":["recovery","Запланировано восстановление отчёта"],"recovery.attempt":["recovery","Попытка восстановления отчёта"],"recovery.blocked":["recovery","Источники временно приостановлены"],"recovery.success":["recovery","Отчёт восстановлен"],"recovery.available":["recovery","Новый проверенный отчёт доступен"],"recovery.failure":["recovery","Восстановление отчёта не удалось"],"recovery.exhausted":["recovery","Лимит восстановления исчерпан"],"recovery.run":["recovery","Проверка восстановления"],"scheduler.failure":["scheduler","Сбой фоновой задачи"],"scheduler.wait":["scheduler","Ожидание фоновой задачи"],"scheduler.run":["scheduler","Выполнение фоновой задачи"],"network.timeout":["network","Истекло время запроса"],"network.failure":["network","Сетевая операция не выполнена"],"network.retry":["network","Повтор публичного запроса"],"network.queue":["network","Ожидание в очереди"],"network.transport":["network","Сетевой обмен"],"network.online":["network","Подключение восстановлено"],"network.offline":["network","Подключение потеряно"],"history.loaded":["history","История загружена"],"history.cache":["history","История из кеша"],"history.failed":["history","История недоступна"],"history.render":["history","Ошибка архива"],
  "data.http":["data","Ошибка источника отчёта"],"data.loaded":["data","Отчёт проверен"],"data.cache":["data","Отчёт из кеша"],"data.failed":["data","Нет проверенного отчёта"],"integrity.rejected":["integrity","Отчёт отклонён"],"module.features":["module","Ошибка дополнительных разделов"],"module.lifecycle_error":["module","Ошибка запуска или остановки модуля"],
  "release.checked":["release","Версия проверена"],"release.check_failed":["release","Проверка обновлений не удалась"],"release.installed":["release","Интерфейс установлен"],"release.install_failed":["release","Установка не удалась"],
  "startup.bootstrap":["system","Запуск систем"],"startup.accounts":["account","Инициализация аккаунтов"],"startup.access":["access","Проверка доступа"],"startup.interface":["system","Инициализация интерфейса"],"startup.staff":["officer","Инициализация офицерской системы"],"startup.report":["data","Подготовка отчёта"],"startup.workspace":["workspace","Восстановление пространства"],"startup.navigation":["system","Готовность приложения"],
  "report.fetch":["network","Запрос отчёта"],"report.body":["data","Получение тела отчёта"],"report.parse":["data","Разбор отчёта"],"report.audit":["integrity","Проверка целостности"],"report.render":["roster","Построение состава"],"report.features":["module","Дополнительные разделы"],"report.cache":["data","Чтение кеша"],"network.account":["account","Запрос аккаунтов"],"network.rpc":["network","Серверный запрос"],"release.check":["release","Запрос версии"],"release.install":["release","Установка обновления"],"roster.draw":["roster","Перерисовка состава"]
 });
 const safeId=x=>typeof x==="string"&&/^[a-zA-Z0-9._-]{1,80}$/.test(x);
 const build=()=>{try{return safeId(INSTALLED_RELEASE.build)?INSTALLED_RELEASE.build:"unknown";}catch{return "unknown";}};
 const now=()=>Date.now(),session=now().toString(36)+"-"+Math.random().toString(36).slice(2,12);
 let seq=0,events=[],pending=new Map(),cutoff=0,loaded=false,capture=false,ready=false,timer=null,storageOK=true;
 let filter={system:"",level:""},unsubscribe=null;
 const finite=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
 function sanitize(e,t=now()){if(!e||!Object.hasOwn(catalog,e.code)||!levels.includes(e.level)||!safeId(e.id)||!safeId(e.session)||!safeId(e.build)||!finite(e.time)||e.time<t-AGE||e.time>t+60000)return null;
  const count=Number.isSafeInteger(e.count)&&e.count>0?Math.min(e.count,1000000):1;
  const durationMs=finite(e.durationMs)?Math.min(86400000,Math.round(e.durationMs*1000)/1000):null;
  const category=["http","exception","slow","legacy","event"].includes(e.category)?e.category:"event";
  return {id:e.id,session:e.session,build:e.build,time:e.time,code:e.code,level:e.level,category,count,durationMs};}
 function trim(items,after=0){const t=now(),unique=new Map();for(const raw of items){const e=sanitize(raw,t);if(e&&e.time>after)unique.set(e.id,e);}
  const next=[...unique.values()].sort((a,b)=>a.time-b.time).slice(-MAX);
  // All stored keys and values are ASCII; JS length therefore equals UTF-8 bytes.
  while(JSON.stringify({schema:2,cutoff:after,events:next}).length>BYTES&&next.length)next.shift();
  return next;}
 function legacyCode(message){if(typeof message!=="string")return "system.legacy";
  const patterns=[[/^Запуск v\d+\.\d+\.\d+$/,"system.start"],[/^Сетевое подключение восстановлено$/,"network.online"],[/^Сетевое подключение потеряно$/,"network.offline"],[/^Ошибка выполнения интерфейса$/,"system.error"],[/^Необработанная ошибка операции$/,"system.rejection"],[/^История CSV: \d+ записей$/,"history.loaded"],[/^История: локальная копия$/,"history.cache"],[/^История замеров недоступна$/,"history.failed"],[/^Не удалось отобразить архив$/,"history.render"],[/^Источник отчёта: HTTP \d{3}$/,"data.http"],[/^Отчёт отклонён проверкой целостности$/,"integrity.rejected"],[/^Основной отчёт проверен: \d+ строк$/,"data.loaded"],[/^Ошибка дополнительных разделов$/,"module.features"],[/^Основной отчёт: локальная копия$/,"data.cache"],[/^Нет проверенного отчёта$/,"data.failed"],[/^Проверка обновлений: v\d+\.\d+\.\d+$/,"release.checked"],[/^Не удалось проверить обновления$/,"release.check_failed"],[/^Установлен интерфейс v\d+\.\d+\.\d+$/,"release.installed"],[/^Не удалось установить обновление$/,"release.install_failed"]];
  return patterns.find(([p])=>p.test(message))?.[1]||"system.legacy";}
 function readDisk(){try{const raw=localStorage.getItem(KEY);if(raw===null)return null;if(raw.length>BYTES*2)return {cutoff:0,events:[]};const x=JSON.parse(raw);return {cutoff:finite(x?.cutoff)?Math.min(x.cutoff,now()):0,events:Array.isArray(x?.events)?x.events:[]};}catch{storageOK=false;return null;}}
 function load(){if(loaded)return;loaded=true;const disk=readDisk();if(disk){cutoff=disk.cutoff;events=trim(disk.events,cutoff);return;}
  try{const raw=localStorage.getItem(OLD);if(!raw||raw.length>262144)return;const x=JSON.parse(raw);if(!Array.isArray(x))return;
   events=trim(x.slice(-100).map((e,i)=>({id:"legacy-"+i+"-"+Date.parse(e?.time),session:"legacy",build:"legacy",time:Date.parse(e?.time),code:legacyCode(e?.message),level:levels.includes(e?.level)?e.level:"info",category:"legacy",count:1,durationMs:null})));
   for(const e of events)pending.set(e.id,e);
  }catch{storageOK=false;}}
 function schedule(){if(timer!==null)return;try{timer=setTimeout(()=>{timer=null;flush();drawJournal();},1000);}catch{}}
 function flush(){load();if(timer!==null){try{clearTimeout(timer);}catch{}timer=null;}try{const disk=readDisk();if(disk)cutoff=Math.max(cutoff,disk.cutoff);
   // Merge only pending writes with latest disk state; retain an in-memory copy if storage is unavailable.
   const next=trim([...(disk?disk.events:events),...pending.values()],cutoff);
   localStorage.setItem(KEY,JSON.stringify({schema:2,cutoff,events:next}));events=next;pending.clear();storageOK=true;return true;
  }catch{storageOK=false;events=trim(events,cutoff);return false;}}
 function record(code,level="info",durationMs=null,category="event"){load();const t=now();const e=sanitize({id:session+"-"+(++seq),session,build:build(),time:t,code,level,category,count:1,durationMs},t);if(!e)return false;
  const last=events.at(-1);if(last&&pending.has(last.id)&&last.session===session&&last.code===code&&last.level===level&&last.category===category&&t-last.time<=10000){
   const merged={...last,time:t,count:Math.min(1000000,last.count+1),durationMs:e.durationMs};events[events.length-1]=merged;pending.set(merged.id,merged);
  }else{events.push(e);pending.set(e.id,e);}
  if(events.length>MAX){events=events.slice(-MAX);const keep=new Set(events.map(x=>x.id));for(const id of pending.keys())if(!keep.has(id))pending.delete(id);}
  schedule();return true;}
 function logEvent(level,message){return record(legacyCode(message),levels.includes(level)?level:"info");}
 function observe(m){if(!m||!Object.hasOwn(catalog,m.name))return;const failed=m.status!=="ok",slow=m.ms>=1000,important=m.name.startsWith("startup.")||["report.fetch","report.parse","report.audit","report.render","report.cache","release.install"].includes(m.name);
  if(failed||slow||important)record(m.name,failed?"error":slow?"warning":"ok",m.ms,failed?(m.status==="http-error"?"http":"exception"):slow?"slow":"event");}
 function canView(){try{return typeof AccessCore!=="undefined"&&AccessCore.getRole()==="owner";}catch{return false;}}
 function selected(){return trim(events,cutoff).filter(e=>(!filter.system||catalog[e.code][0]===filter.system)&&(!filter.level||e.level===filter.level));}
 function snapshot(){if(!canView())return null;load();const all=trim(events,cutoff),counts={info:0,ok:0,warning:0,error:0};for(const e of all)counts[e.level]+=e.count;return {version:VERSION,entries:all.length,counts,storageOK,sessions:new Set(all.map(e=>e.session)).size,events:selected().map(e=>({...e,system:catalog[e.code][0],operation:catalog[e.code][1]}))};}
 function clear(){if(!canView())return false;load();cutoff=now();events=[];pending.clear();const ok=flush();drawJournal();return ok;}
 function format(e){return new Date(e.time).toISOString()+" ["+e.level+"] "+catalog[e.code][0]+" · "+catalog[e.code][1]+(e.durationMs===null?"":" · "+e.durationMs+" мс")+(e.count>1?" ×"+e.count:"")+" · "+e.build+" · "+e.session;}
 function exportText(){if(!canView())return null;load();return "Journal Core "+VERSION+"\n"+selected().map(format).join("\n");}
 function drawJournal(){if(!ready)return;const list=document.getElementById("journal-list"),count=document.getElementById("journal-count");if(!list||!count)return;if(!canView()){if(list.firstChild)list.replaceChildren();if(count.textContent)count.textContent="";const field=document.getElementById("journal-fallback");if(field.value)field.value="";if(!field.hidden)field.hidden=true;return;}
  if(!document.getElementById("module-journal").open||!document.getElementById("system-core").open||document.getElementById("system-panel-journal").hidden)return;
  if(typeof ModuleCore!=="undefined"&&!ModuleCore.moduleEnabled("journal")){list.replaceChildren();count.textContent="";return;}
  const snap=snapshot();count.textContent=snap.entries+" / "+MAX+" · Ошибок: "+snap.counts.error+" · Предупр.: "+snap.counts.warning+(snap.storageOK?"":" · Хранилище недоступно");
  
  list.replaceChildren();for(const e of [...snap.events].reverse().slice(0,100)){const li=node("li");li.dataset.state=e.level;li.append(node("small",new Date(e.time).toLocaleString("ru-RU")+" · "+e.system),node("span",e.operation+(e.durationMs===null?"":" · "+e.durationMs+" мс")+(e.count>1?" ×"+e.count:"")));list.append(li);}
  if(!snap.events.length)list.append(node("li","Нет событий."));}
 function startCapture(){if(capture)return;capture=true;load();try{if(typeof PerformanceCore!=="undefined")unsubscribe=PerformanceCore.subscribe(observe);}catch{}
  window.addEventListener("online",()=>record("network.online","info"));window.addEventListener("offline",()=>record("network.offline","warning"));window.addEventListener("error",()=>record("system.error","error",null,"exception"));window.addEventListener("unhandledrejection",()=>record("system.rejection","error",null,"exception"));window.addEventListener("pagehide",flush);
  window.addEventListener("storage",e=>{if(e.key!==KEY)return;const disk=readDisk();if(!disk)return;cutoff=Math.max(cutoff,disk.cutoff);for(const [id,p] of pending)if(p.time<=cutoff)pending.delete(id);events=trim([...disk.events,...pending.values()],cutoff);drawJournal();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)flush();else drawJournal();});record("system.start");}
 function initJournal(){startCapture();if(ready)return;ready=true;const root=document.getElementById("module-journal");root.addEventListener("toggle",drawJournal);document.getElementById("journal-system").addEventListener("change",e=>{filter.system=systems.includes(e.target.value)?e.target.value:"";drawJournal();});document.getElementById("journal-level").addEventListener("change",e=>{filter.level=levels.includes(e.target.value)?e.target.value:"";drawJournal();});
  document.getElementById("journal-clear").addEventListener("click",()=>{if(!canView()||!window.confirm("Очистить локальный технический журнал?"))return;const ok=clear();document.getElementById("journal-feedback").textContent=ok?"Журнал очищен.":"Очищен в памяти; хранилище недоступно.";});
  document.getElementById("journal-copy").addEventListener("click",async()=>{const text=exportText();if(text===null)return;const feedback=document.getElementById("journal-feedback");try{await navigator.clipboard.writeText(text);if(canView())feedback.textContent="Отчёт скопирован.";}catch{if(!canView())return;const field=document.getElementById("journal-fallback");field.hidden=false;field.value=text;field.select();feedback.textContent="Скопируйте выделенный текст.";}});drawJournal();}
 return Object.freeze({VERSION,record,logEvent,startCapture,initJournal,flush,snapshot,exportText,clear,refreshAccess:drawJournal});
})();const {initJournal,logEvent}=JournalCore;

const HistoryCore=(()=>{
  const cacheKey="3bepb-analytics-test-history-20261229";
  const historyUrl=encodeURI("./measurements/2026-12-29/Рабочие файлы/История замеров.csv");
  function csvRows(text){const rows=[];let row=[],field="",quoted=false;const push=()=>{row.push(field);field="";};for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else if(quoted||field==="")quoted=!quoted;else throw Error("CSV: кавычки");}else if(!quoted&&c===",")push();else if(!quoted&&(c==="\n"||c==="\r")){if(c==="\r"&&text[i+1]==="\n")i++;push();if(row.some(Boolean))rows.push(row);row=[];}else field+=c;}if(quoted)throw Error("CSV: незакрытая кавычка");if(field||row.length){push();rows.push(row);}return rows;}
  function parseHistory(text){const [header,...rows]=csvRows(text.replace(/^\uFEFF/,""));const names=["месяц","дата","игрок","РБ_бои","СБ_бои","проверка_от","звание"];if(!header||names.some(n=>!header.includes(n)))throw Error("Неизвестный формат истории");const seen=new Set();const dateOK=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;const num=s=>{if(s==="")return null;if(!/^\d+$/.test(s)||!Number.isSafeInteger(Number(s)))throw Error("Некорректный счётчик");return Number(s);};return rows.map(row=>{if(row.length!==header.length)throw Error("Неполная строка истории");const x=Object.fromEntries(header.map((k,i)=>[k,row[i]]));const nick=x["игрок"],date=x["дата"],month=x["месяц"],trial=x["проверка_от"],id=nick.toLocaleLowerCase("ru")+"\0"+date;if(!nick||!dateOK(date)||month!==date.slice(0,7)||seen.has(id)||trial&&(!dateOK(trial)||trial>=date))throw Error("Некорректная запись истории");seen.add(id);return {nick,date,month,trial,rank:x["звание"],rb:num(x["РБ_бои"]),sb:num(x["СБ_бои"])};});}
  function snapshots(records){const map=new Map();for(const e of records){if(!map.has(e.date))map.set(e.date,{date:e.date,normal:[],trial:[]});map.get(e.date)[e.trial?"trial":"normal"].push(e);}return [...map.values()].sort((a,b)=>a.date.localeCompare(b.date));}
  function intervals(records){const days=snapshots(records).filter(d=>d.normal.length);return days.slice(1).map((day,i)=>{const prev=days[i],before=new Map(prev.normal.map(e=>[e.nick.toLocaleLowerCase("ru"),e]));let rb=0,sb=0,nrb=0,nsb=0,pairs=0;for(const e of day.normal){const a=before.get(e.nick.toLocaleLowerCase("ru"));if(!a)continue;const dr=a.rb!==null&&e.rb!==null&&e.rb>=a.rb?e.rb-a.rb:null,ds=a.sb!==null&&e.sb!==null&&e.sb>=a.sb?e.sb-a.sb:null;if(dr!==null){rb+=dr;nrb++;}if(ds!==null){sb+=ds;nsb++;}if(dr!==null&&ds!==null)pairs++;}return {from:prev.date,to:day.date,rb:nrb?rb:null,sb:nsb?sb:null,nrb,nsb,pairs};});}
  async function loadHistory(signal,{force=false}={}){
    const c=typeof CacheCore!=="undefined"?CacheCore:null;
    const cancelled=()=>{if(signal?.aborted)throw Object.assign(Error("Aborted"),{name:"AbortError"});};
    cancelled();
    if(!force&&c&&navigator.onLine!==false){const fresh=c.get("history",{freshOnly:true});if(fresh){cancelled();return {records:fresh.value,saved:fresh.saved,source:"Кеш · проверено "+new Date(fresh.saved).toLocaleString("ru-RU")};}}
    try{const response=typeof NetworkCore!=="undefined"?await NetworkCore.request(historyUrl,{cache:"no-cache",credentials:"omit",signal},{kind:"history",priority:2,timeoutMs:8000,retry:true}):await fetch(historyUrl,{cache:"no-cache",signal});if(!response.ok)throw Error("HTTP "+response.status);const text=await response.text();cancelled();let records,saved;
      if(c){const t=c.prepare("history",text);records=t.value;saved=c.store(t).saved;}else{records=parseHistory(text);saved=new Date().toISOString();try{localStorage.setItem(cacheKey,JSON.stringify({text,saved}));}catch{}}
      logEvent("ok","История CSV: "+records.length+" записей");return {records,saved,source:"GitHub · актуальная история"};
    }catch(error){cancelled();try{if(c){const old=c.get("history");if(old){logEvent("warning","История: локальная копия");return {records:old.value,saved:old.saved,source:"Локальная копия · "+new Date(old.saved).toLocaleString("ru-RU")};}}else{const old=JSON.parse(localStorage.getItem(cacheKey)||"null");if(old?.text){const records=parseHistory(old.text);logEvent("warning","История: локальная копия");return {records,saved:old.saved,source:"Локальная копия · "+new Date(old.saved).toLocaleString("ru-RU")};}}}catch{}
      logEvent("warning","История замеров недоступна");return {records:[],saved:null,source:"История недоступна"};}
  }
  return Object.freeze({parseHistory,snapshots,intervals,loadHistory});
})();const {parseHistory,snapshots,intervals,loadHistory}=HistoryCore;

// Read-only views of the projected roster. No stored selections or changes to badges.
const InsightsCore=(()=>{
  const modes=[["sb","Только СБ"],["both","Оба режима"],["rb","Только РБ"],["idle","Без боёв"]];
  const directions=[["up","Стали играть больше"],["down","Стали играть меньше"],["back","Вернулись в игру"],
    ["stop","Перестали играть"],["level","Тот же темп"],["idle","Без боёв оба периода"]];
  const bands=[0,1,10,30,50,100,200];
  const key=s=>s.trim().normalize("NFC").toLowerCase();
  const valid=n=>Number.isSafeInteger(n)&&n>=0;
  const num=(n,d=0)=>n==null?"—":n.toLocaleString("ru-RU",{maximumFractionDigits:d});
  const percent=(n,total)=>total?num(n*100/total,1)+"%":"—";
  const iso=s=>{
    const d=String(s).split(".").reverse().join("-");
    return /^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d?d:null;
  };
  const display=d=>d?d.split("-").reverse().join("."):"—";
  const short=d=>d?display(d).slice(0,5):"—";
  const range=(a,b)=>a&&b?(a.slice(0,4)===b.slice(0,4)?short(a)+" – "+short(b):display(a)+" – "+display(b)):"Даты не указаны";
  const days=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
  const category=(rb,sb)=>!valid(rb)||!valid(sb)?"unknown":rb?(sb?"both":"rb"):(sb?"sb":"idle");
  const lead=(rb,sb)=>rb===sb?(rb?"tie":"idle"):(rb>sb?"rb":"sb");
  const labelBand=(lo,i)=>i===0?"0":i===bands.length-1?lo+"+":lo+"–"+(bands[i+1]-1);
  function structure(report){
    const date=i=>iso((report.headings[i]?.label||"").split(" ")[0]);
    const start=date(2),end=date(4),rows=report.players.map(row=>{
      const nick=decode((row[0].match(/\[([^\]]+)\]/)||[])[1]||row[0]);
      const [rb0,sb0,rb1,sb1,rb,sb]=row.slice(2).map(battleNumber);
      const from=iso(DataCore.measurementStart(report,row))||start;
      return {nick,from,rb0,sb0,rb1,sb1,rb,sb,group:category(rb,sb)};
    });
    const groups=Object.fromEntries([...modes,["unknown"]].map(([id])=>[id,[]]));
    const known=[],bins=bands.map((lo,i)=>({label:labelBand(lo,i),sb:[],rb:[]}));
    const bin=n=>{let i=bands.length-1;while(i>0&&n<bands[i])i--;return i;};
    let late=0;
    for(const r of rows){groups[r.group].push(r);if(r.group==="unknown")continue;known.push(r);bins[bin(r.sb)].sb.push(r);bins[bin(r.rb)].rb.push(r);if(r.from&&r.from!==start)late++;}
    return {start,end,rows,known,groups,bins,active:known.length-groups.idle.length,late};
  }

  // Only the report can certify a full measurement. Do not equate a large
  // partial sample with a full one, or infer periods from adjacent CSV dates.
  function fullDates(report){
    const dates=new Map();
    for(const line of report.sections?.[2]||[]){
      const m=line.match(/^📅\s+\*\*(\d\d\.\d\d\.\d{4})\*\*\s+—\s+(\d+)\b.*·\s*основной\s*$/u);
      if(m&&iso(m[1]))dates.set(iso(m[1]),Number(m[2]));
    }
    return dates;
  }
  // The competition card measures the whole roster, independent of filters or
  // the matched-player sample used by the pace comparison below.
  function reportAverages({count,sb,rb}){
    const mean=(n,known)=>count&&known?n/count:null;
    return {count,sb:mean(sb.total,sb.known),rb:mean(rb.total,rb.known),
      total:mean(sb.total+rb.total,sb.known&&rb.known),
      partial:sb.known<count||rb.known<count};
  }
  function reportWindows(report){
    const date=i=>iso(report.headings[i].label.split(" ")[0]);
    const start=date(2),end=date(4),sizes=fullDates(report);
    if(!start||!end||start>=end||!sizes.get(start)||!sizes.get(end))return [];
    // At most four preceding periods and the live report fit in the PNG.
    // A month-to-date report may keep the same start after the next full reading.
    const dates=[...sizes.keys()].filter(d=>d<end).sort().slice(-5);
    return dates.slice(1).map((to,i)=>({from:dates[i],to,before:sizes.get(dates[i]),count:sizes.get(to)}));
  }
  function reportHistory(windows,records,withRows=false){
    if(!windows.length||!records?.length)return [];
    const days=HistoryCore.snapshots(records).filter(d=>d.normal.length);
    const previous=[];
    for(const {from,to,before,count} of windows.slice().reverse()){
      const start=days.find(d=>d.date===from),end=days.find(d=>d.date===to);
      // Never bridge an incomplete snapshot or use a partial day as an endpoint.
      if(!start||!end||start.normal.length!==before||end.normal.length!==count)break;
      const first=new Map(start.normal.map(r=>[key(r.nick),r]));
      if(first.size!==before||new Set(end.normal.map(r=>key(r.nick))).size!==count)break;
      // A late joiner's first personal reading can be inside the full period.
      for(const day of days){
        if(day.date<=from||day.date>=to)continue;
        for(const row of day.normal)if(!first.has(key(row.nick)))first.set(key(row.nick),row);
      }
      const sums={count,sb:{total:0,known:0},rb:{total:0,known:0}};
      const values=withRows?new Map():null;
      for(const row of end.normal){
        const base=first.get(key(row.nick));
        if(!base)continue;
        for(const mode of ["sb","rb"]){
          if(!valid(base[mode])||!valid(row[mode])||row[mode]<base[mode])continue;
          if(values){
            const name=key(row.nick),entry=values.get(name)||{sb:null,rb:null};
            entry[mode]=row[mode]-base[mode];values.set(name,entry);
          }
          sums[mode].total+=row[mode]-base[mode];
          sums[mode].known++;
        }
      }
      previous.unshift({from:display(from),to:display(to),sums,...reportAverages(sums),...(values?{values}:{})});
    }
    return previous;
  }
  function windows(report,model){
    const dates=fullDates(report),all=[...dates.keys()].filter(d=>d<=model.end).sort();
    const [a,b,c]=all.slice(-3);
    if(!model.start||!model.end||model.start>=model.end||all.at(-1)!==model.end||
       all.at(-2)!==model.start)return {state:"unmatched",dates:all};
    if(!c)return {state:"first",dates:all};
    return {state:"ready",dates:[a,b,c],sizes:[a,b,c].map(d=>dates.get(d))};
  }
  function change(before,now,d1,d2){
    if(!before&&!now)return "idle";
    if(!before)return "back";
    if(!now)return "stop";
    const diff=now*d1-before*d2;
    return diff===0?"level":diff>0?"up":"down";
  }
  function rollup(dates,pairs){
    const [a,b,c]=dates,d1=days(a,b),d2=days(b,c);
    const rows=pairs.map(p=>{
      const prev=p.oldRB+p.oldSB,next=p.rb+p.sb;
      return {...p,prev,next,prior:lead(p.oldRB,p.oldSB),current:lead(p.rb,p.sb),
        pace:change(prev,next,d1,d2),delta:next/d2-prev/d1};
    });
    const totals={};
    for(const k of ["rb","sb","oldRB","oldSB"])totals[k]=rows.reduce((n,r)=>n+r[k],0);
    return {dates,d1,d2,rows,totals,state:rows.length?"ready":"empty"};
  }
  function compare(model,window,records,metadata){
    if(window.state!=="ready")return window;
    const [a,b,c]=window.dates;
    const snapshots=window.dates.map(d=>new Map());
    for(const r of records){
      const i=window.dates.indexOf(r.date);
      if(i<0||r.trial)continue;
      const k=key(r.nick);
      if(snapshots[i].has(k))return {state:"stale"};
      snapshots[i].set(k,r);
    }
    if(snapshots.some((s,i)=>s.size!==window.sizes[i]))return {state:"stale"};
    // Some original CSV counters were entered under the squadron's nominal
    // date. Check the per-player interval overrides for both windows.
    if(!metadata||typeof metadata!=="object"||Array.isArray(metadata))return {state:"stale"};
    const shorter=new Set();
    for(const [from,to] of [[a,b],[b,c]]){
      const spec=metadata[to];
      if(!spec)continue;
      if(spec["начало"]!==from)return {state:"unmatched"};
      const starts=spec["фактические_даты_старта"]||{};
      for(const [name,day] of Object.entries(starts))if(day!==from)shorter.add(key(name));
    }
    const pairs=[];
    for(const p of model.known){
      const id=key(p.nick);
      if(p.from!==b||shorter.has(id))continue;
      const [x,y,z]=snapshots.map(s=>s.get(id));
      if(!x||!y||!z||![x.rb,x.sb,y.rb,y.sb,z.rb,z.sb].every(valid))continue;
      if(x.rb>y.rb||x.sb>y.sb||y.rb>z.rb||y.sb>z.sb)continue;
      if(y.rb!==p.rb0||y.sb!==p.sb0||z.rb!==p.rb1||z.sb!==p.sb1||
         z.rb-y.rb!==p.rb||z.sb-y.sb!==p.sb)return {state:"stale"};
      pairs.push({nick:p.nick,oldRB:y.rb-x.rb,oldSB:y.sb-x.sb,rb:p.rb,sb:p.sb});
    }
    const result=rollup(window.dates,pairs);
    result.excluded=model.rows.length-pairs.length;
    return result;
  }

  // A teaching example exists only in the isolated web build.
  const example=()=>rollup(["2026-09-01","2026-09-15","2026-09-29"],[
      [1,47,2,63],[4,24,1,39],[3,12,6,9],[0,38,1,24],[3,21,24,6],[1,14,9,2],
      [18,2,2,32],[25,0,4,35],[35,12,2,19],[15,2,7,0],[12,0,23,1],[9,9,1,14],
      [0,0,3,14],[0,0,1,12],[0,0,19,4],[12,3,0,0],[6,9,0,0],[0,0,0,0],
      [4,9,6,6],[11,2,5,5],[0,14,0,14],[8,2,9,1],[8,8,7,7],[0,0,0,0]
    ].map(([oldRB,oldSB,rb,sb],i)=>({nick:"Демо "+String(i+1).padStart(2,"0"),oldRB,oldSB,rb,sb})));
  const el=(tag,cls,value)=>{const e=node(tag,value);if(cls)e.className=cls;return e;};
  const button=(cls,label,fn)=>{
    const e=el("button",cls,label);e.type="button";e.addEventListener("click",fn);return e;
  };
  const svg=(tag,attrs={})=>{
    const e=document.createElementNS("http://www.w3.org/2000/svg",tag);
    for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
    return e;
  };
  const dot=id=>el("i","ix-dot ix-"+id);
  function title(text,training=false){
    const heading=el("h3","ix-heading",text);
    if(training)heading.append(el("span","ix-tag","Пример"));
    return heading;
  }
  const note=text=>el("p","ix-note",text);
  const moveFocus=e=>{e.tabIndex=-1;e.focus({preventScroll:true});e.scrollIntoView({block:"nearest"});};
  function ring(model,choose){
    const n=model.known.length,hero=el("div","ix-hero"),dial=el("div","ix-dial");
    const graph=svg("svg",{viewBox:"0 0 168 168","aria-hidden":true});
    const ticks=svg("g",{stroke:"#acccdf","stroke-opacity":.42});
    for(let i=0;i<60;i++)ticks.append(svg("line",{x1:84,y1:2,x2:84,y2:i%5?4:7,transform:"rotate("+6*i+" 84 84)"}));
    graph.append(ticks,svg("circle",{cx:84,cy:84,r:64,fill:"none",stroke:"#304355","stroke-width":16}));
    let cursor=0;
    for(const [id] of modes){
      const count=model.groups[id].length;
      if(!count)continue;
      const fraction=count/n,len=fraction*2*Math.PI*64;
      const gap=fraction===1?0:Math.min(len*.28,5);
      const part=svg("circle",{class:"ix-sector ix-"+id,cx:84,cy:84,r:64,fill:"none",
        "stroke-width":16,"stroke-dasharray":(len-gap)+" 500",transform:"rotate("+(cursor*360-90+gap*90/(Math.PI*64))+" 84 84)"});
      part.addEventListener("click",()=>choose(id));
      graph.append(part);cursor+=fraction;
    }
    const caption=el("div","ix-center");
    caption.append(el("strong","",percent(model.active,n)),el("span","","играли"),el("small","",model.active+" из "+n));
    dial.append(graph,caption);
    const side=el("div","ix-side");
    for(const [id,label] of [["sb","Играли в СБ"],["rb","Играли в РБ"]]){
      const group=el("div","ix-score ix-"+id),count=model.groups[id].length+model.groups.both.length;
      const name=el("span");name.append(dot(id),label);
      group.append(name,el("strong","",num(count)));side.append(group);
    }
    hero.append(dial,side);
    return hero;
  }

  // The drill-down stays in the chart, separate from search and filters in the roster.
  function picker(root,id,trend=null){
    const detail=el("section","ix-result");
    detail.id="ix-list-"+id;detail.hidden=true;root.append(detail);
    const triggers=new Map();let selected=null,returnTo=null;
    function close(){
      if(selected)triggers.get(selected)?.setAttribute("aria-expanded","false");
      detail.replaceChildren();detail.hidden=true;selected=null;
    }
    function restore(){
      close();
      const target=returnTo?.closest?.("details:not([open])")?.querySelector("summary")||returnTo;
      target?.focus({preventScroll:true});target?.scrollIntoView({block:"nearest"});
    }
    function select(code){
      const trigger=triggers.get(code);
      if(trigger&&!trigger.disabled)trigger.click();
    }
    function choice(code,label,items,cls){
      const b=button(cls,undefined,()=>{
        const same=selected===code;close();if(same)return;
        selected=code;returnTo=b;b.setAttribute("aria-expanded","true");
        const head=el("div","ix-list-head");
        const heading=el("h4","",label+" · "+items.length);
        const back=button("ix-close","×",restore);
        back.setAttribute("aria-label","Закрыть список участников");
        head.append(heading,back);
        const list=el("ol","ix-list");list.tabIndex=0;
        list.setAttribute("aria-label",label);
        const ordered=items.slice().sort((x,y)=>trend?Math.abs(y.delta)-Math.abs(x.delta)||x.nick.localeCompare(y.nick,"ru"):
          (y.sb||0)+(y.rb||0)-(x.sb||0)-(x.rb||0)||x.nick.localeCompare(y.nick,"ru"));
        const max=Math.max(1,...ordered.map(p=>(p.sb||0)+(p.rb||0)));
        for(const p of ordered){
          const li=el("li","ix-person");
          const name=el("b","",p.nick);name.dir="auto";
          li.append(name);
          if(trend){
            const d=el("div","ix-pair");
            d.append(el("span","","СБ "+p.oldSB+" → "+p.sb),el("span","","РБ "+p.oldRB+" → "+p.rb));
            const metric=el("small","","В день · "+num(p.prev/trend.d1,2)+" → "+num(p.next/trend.d2,2));
            li.append(d,metric);
          }else{
            const pair=el("div","ix-pair");
            for(const [mode,tag] of [["sb","СБ"],["rb","РБ"]]){
              const part=el("span");part.append(dot(mode),tag+" "+num(p[mode]));pair.append(part);
            }
            li.append(pair);
            if(p.from)li.append(el("small","","С "+display(p.from)));
            if(p.group!=="unknown"&&p.sb+p.rb){
              const strip=el("div","ix-strip");strip.setAttribute("aria-hidden","true");
              for(const m of ["sb","rb"]){const seg=el("i","ix-"+m);seg.style.width=p[m]*100/max+"%";strip.append(seg);}
              li.append(strip);
            }
          }
          list.append(li);
        }
        detail.replaceChildren(head,list);
        detail.hidden=false;
        moveFocus(heading);detail.scrollIntoView({block:"nearest"});
      });
      b.disabled=!items.length;
      b.setAttribute("aria-controls",detail.id);b.setAttribute("aria-expanded","false");
      b.setAttribute("aria-label",label+" · "+items.length);
      b.dataset.ixChoice=code;triggers.set(code,b);
      return b;
    }
    detail.addEventListener("keydown",ev=>{if(ev.key==="Escape")restore();});
    return {choice,select,detail};
  }
  function legendRow(select,id,label,rows,total,color=id){
    const b=select.choice(id,label,rows,"ix-row");
    b.append(dot(color),el("span","ix-category",label),el("strong","",num(rows.length)),
      el("span","ix-share",percent(rows.length,total)),el("span","ix-arrow","›"));
    return b;
  }
  function paintStructure(root,model){
    const {rows,groups,known,bins,late}=model;
    const main=el("section","ix-box"),graph=el("section","ix-box");
    const hdr=el("div","ix-top");
    hdr.append(title("Участие в боях"),el("span","ix-date",range(model.start,model.end)));
    main.append(hdr);
    if(!rows.length){root.append(note("В составе пока нет участников."));return;}
    const legend=el("div","ix-legend"),p=picker(main,"group");
    if(known.length){
      main.insertBefore(ring(model,id=>p.select(id)),p.detail);
      for(const [id,label] of modes)legend.append(legendRow(p,id,label,groups[id],known.length));
    }
    if(groups.unknown.length){
      const b=p.choice("unknown","Нет полного замера",groups.unknown,"ix-missing");
      b.append(el("span","","Нет полного замера"),el("strong","",groups.unknown.length),el("span","ix-arrow","›"));legend.append(b);
    }
    main.insertBefore(legend,p.detail);
    if(known.length)main.append(note("Нажми на сектор или строку, чтобы увидеть участников.")); 
    if(groups.unknown.length)main.append(note("Здесь доли считаем по игрокам с двумя замерами в обоих режимах. На карточке для Discord учитываем весь состав."));
    if(late)main.append(note("Участников с более поздним первым замером — "+late+". В списках указаны их даты."));
    root.append(main);
    if(!known.length)return;

    const chart=el("div","ix-pyramid"),axis=el("div","ix-axis");
    for(const [mode,label] of [["sb","СБ"],["","Бои"],["rb","РБ"]]){
      const head=el("b");if(mode)head.append(dot(mode));head.append(label);axis.append(head);
    }
    graph.append(title("Бои на игрока · "+range(model.start,model.end)),note("В центре — число боёв за период. По краям — сколько игроков попало в этот диапазон в каждом режиме."),axis,chart);
    const peak=Math.max(1,...bins.flatMap(v=>[v.sb.length,v.rb.length]));
    const binPicker=picker(graph,"bin");
    for(const [i,bin] of bins.entries()){
      const line=el("div","ix-band");
      for(const m of ["sb","rb"]){
        if(m==="rb")line.append(el("span","ix-bin",bin.label));
        const values=bin[m],label=m==="sb"?"СБ":"РБ";
        const b=binPicker.choice(m+i,label+" · "+bin.label+" боёв",values,"ix-bar ix-"+m);
        const track=el("span","ix-track"),bar=el("i");
        bar.style.width=values.length*100/peak+"%";track.append(bar);
        b.append(el("strong","",num(values.length)),track);
        line.append(b);
      }
      chart.append(line);
    }
    graph.append(note("Нажми на полосу, чтобы раскрыть список. В каждом режиме учтены все участники с полным замером."));
    root.append(graph);
  }

  function flowPanel(result,training){
    const panel=el("section","ix-box");
    const {rows,dates:[a,b,c]}=result;
    const types=[["sb","СБ"],["rb","РБ"],["tie","Поровну"],["idle","Без боёв"]];
    const flow=el("div","ix-flow");
    panel.append(title("Смена режима",training),note("Слева — предыдущий период, справа — текущий. Для каждого из "+rows.length+" игроков показан режим с большим числом боёв."),flow);
    const head=el("div","ix-top");head.append(el("span","",range(a,b)),el("span","",range(b,c)));
    const matrix=types.map(([first])=>types.map(([second])=>rows.filter(r=>r.prior===first&&r.current===second)));
    const ns=types.map((_,i)=>[matrix[i].flat().length,matrix.reduce((sum,row)=>sum+row[i].length,0)]);
    const scale=142/rows.length;
    const positions=[0,1].map(side=>{
      let acc=0;
      return ns.map(([left,right],i)=>{
        const n=side?right:left;
        const height=n*scale;
        const pos=acc+22*(i+.5)+3;
        acc+=height;return {top:pos,center:pos+height/2,height,offset:pos};
      });
    });
    const graph=svg("svg",{viewBox:"0 0 310 236","aria-hidden":"true"});
    const gradients=svg("defs");graph.append(gradients);
    const chartKey="ix-flow-";
    const choices=el("div","ix-flows");
    flow.append(head,graph);
    panel.append(choices);
    const pick=picker(panel,"flow",result);
    const buttons=[];
    types.forEach(([from,source],i)=>types.forEach(([to,target],j)=>{
      const people=matrix[i][j];if(!people.length)return;
      const l=positions[0][i],r=positions[1][j],a=l.offset,b=r.offset,h=people.length*scale,code=from+"-"+to;
      l.offset+=h;r.offset+=h;
      const g=svg("linearGradient",{id:chartKey+code,x1:"0%",x2:"100%"});
      for(const [k,id] of [[0,from],[1,to]])g.append(svg("stop",{offset:k,class:"ix-"+id}));
      gradients.append(g);
      const path=svg("path",{d:"M68 "+a+" C153 "+a+" 157 "+b+" 242 "+b+" v"+h+
        " C157 "+(b+h)+" 153 "+(a+h)+" 68 "+(a+h)+"Z",fill:"url(#"+chartKey+code+")",class:"ix-ribbon"});
      path.addEventListener("click",()=>pick.select(code));graph.append(path);
      const link=pick.choice(code,source+" → "+target,people,"ix-route");
      link.append(dot(from),el("span","",source+" → "+target),el("strong","",people.length),el("span","ix-arrow","›"));
      const active=()=>{graph.classList.add("ix-emphasis");path.classList.add("ix-focus");};
      const off=()=>{graph.classList.remove("ix-emphasis");path.classList.remove("ix-focus");};
      for(const [event,fn] of [["pointerenter",active],["pointerleave",off],["focus",active],["blur",off]])link.addEventListener(event,fn);
      buttons.push({link,from,to});
    }));
    for(const side of [0,1])types.forEach(([id,label],i)=>{
      const {top,center,height}=positions[side][i];
      if(height)graph.append(svg("rect",{x:side?242:62,y:top,width:6,height,rx:Math.min(height/2,2),class:"ix-"+id}));
      const line=svg("text",{x:side?252:58,y:center-3,"text-anchor":side?"start":"end"});
      line.textContent=label;graph.append(line);
      const value=svg("text",{x:side?252:58,y:center+11,"text-anchor":side?"start":"end",class:"ix-value"});
      value.textContent=ns[i][side];graph.append(value);
    });
    const main=["sb-rb","rb-sb"];
    for(const code of main){
      const link=buttons.find(b=>b.from+"-"+b.to===code)?.link;
      if(link)choices.append(link);
      else{
        const [from,to]=code.split("-");
        const label=k=>types.find(t=>t[0]===k)[1];
        choices.append(legendRow(pick,code,label(from)+" → "+label(to),[],rows.length,from));
      }
    }
    const more=el("details","ix-rest");
    more.append(el("summary","","Остальные переходы"));
    for(const {link,from,to} of buttons)if(!main.includes(from+"-"+to))more.append(link);
    if(more.children.length>1)choices.append(more);
    panel.append(note("Нажми на ленту или название перехода, чтобы увидеть участников. Чем шире лента, тем их больше."));
    return panel;
  }

  function pending(root,model,state,onRetry){
    const first=state==="first";
    const panel=el("section","ix-box ix-pending");
    panel.append(title(first?"Первый период записан":"Сравнение пока недоступно"));
    if(first){
      const timeline=el("div","ix-timeline");
      for(const date of [model.start,model.end,null]){
        const point=el("span",date?"":"ix-future");
        point.append(el("i"),date?short(date):"Далее");timeline.append(point);
      }
      panel.append(timeline,note("Для сравнения нужен следующий полный замер. Частичные и тестовые замеры пропускаем."));
    }else{
      const msg={unmatched:"Нет двух соседних полных периодов с общей датой. Когда они появятся в отчёте, здесь будет сравнение.",
        empty:"Никто в текущем составе пока не имеет трёх сопоставимых замеров по обоим режимам.",
        stale:"История расходится с отчётом. Обнови замеры и повтори попытку.",
        error:"Не удалось загрузить историю и даты. Проверь подключение."};
      panel.append(note(msg[state]||msg.error));
      if(state==="error"||state==="stale")panel.append(button("ix-try","Повторить",onRetry));
    }
    if(model.known.length){
      const baseline=el("div","ix-pace"),totals=["sb","rb"].map(m=>model.known.reduce((sum,p)=>sum+p[m],0));
      const total=totals[0]+totals[1],strip=el("div","ix-strip"),legend=el("div","ix-pair");
      const head=el("div","ix-top");head.append(el("span","",range(model.start,model.end)),el("strong","","Всего · "+num(total)));
      totals.forEach((v,i)=>{
        const m=i?"rb":"sb",part=el("span");
        const seg=el("i","ix-"+m);seg.style.width=(total?v*100/total:0)+"%";strip.append(seg);
        part.append(dot(m),(i?"РБ ":"СБ ")+num(v));legend.append(part);
      });
      baseline.append(head,strip,legend);
      panel.append(baseline,note("Итоги по участникам с известными результатами в обоих режимах. У новичков отсчёт с первого замера."));
    }
    root.append(panel);
  }
  async function starts(signal){
    const url=encodeURI("./measurements/2026-12-29/Рабочие файлы/Интервалы замеров.json");
    const response=await NetworkCore.request(url,{cache:"no-cache",credentials:"omit",signal},{kind:"history",priority:2,timeoutMs:8000});
    if(!response.ok)throw Error("intervals");
    return response.json();
  }
  function mountProgress(report,root,useHistory){
    const model=structure(report),win=windows(report,model);
    let release,controller,retired=false,mode="total",side="gain";
    const draw=result=>{
      root.replaceChildren();
      if(result.state!=="ready"){
        root.append(note(result.state==="error"?"История недоступна.":result.state==="stale"?"Замеры расходятся с историей. Прогресс временно скрыт.":"Для сравнения нужны три полных замера и игроки с результатами за оба периода."));
        if(["stale","error"].includes(result.state))root.append(button("change-more","Повторить",()=>load(true)));
        return;
      }
      const [a,b,c]=result.dates;
      const header=el("div","change-head");
      header.append(el("strong","","Изменение боёв в день"),el("span","",range(a,b)+" → "+range(b,c)));
      const modes=el("div","change-switch"),directions=el("div","change-switch"),body=el("div","change-body");
      for(const [group,label] of [[modes,"Режимы боя"],[directions,"Направление изменения"]]){
        group.setAttribute("role","group");group.setAttribute("aria-label",label);
      }
      body.setAttribute("aria-live","polite");
      for(const [id,title] of [["total","РБ + СБ"],["sb","СБ"],["rb","РБ"]]){
        const b=button("",title,()=>{mode=id;update();});b.dataset.mode=id;modes.append(b);
      }
      for(const [id,title] of [["gain","Рост"],["drop","Снижение"]]){
        const b=button("",title,()=>{side=id;update();});b.dataset.side=id;b.dataset.label=title;directions.append(b);
      }
      const foot=note("");
      root.append(header,modes,directions,body,foot);
      function update(){
        const data=playerProgress(result,mode);
        for(const b of modes.children)b.setAttribute("aria-pressed",String(mode===b.dataset.mode));
        for(const b of directions.children){
          b.setAttribute("aria-pressed",String(side===b.dataset.side));
          b.textContent=b.dataset.label+" · "+data[b.dataset.side].length;
        }
        const entries=data[side];
        foot.textContent="Сравнили "+result.rows.length+" из "+model.rows.length+". Без изменений — "+data.flat+". Учитываем только полные личные периоды без пропусков и сбросов.";
        body.replaceChildren();
        if(!entries.length){body.append(note("В этой группе нет участников."));return;}
        const list=el("ol","change-list");body.append(list);
        let offset=0;
        const more=button("change-more","Показать ещё",()=>append(12));
        body.append(more);
        function append(batch){
          for(const row of entries.slice(offset,offset+batch)){
            const li=el("li"),name=button("change-player",row.nick,()=>openProfile(row.nick));
            name.title="Статистика участника "+row.nick;
            const delta=(row.change>0?"+":"−")+(Math.abs(row.change)<.005?"<0,01":num(Math.abs(row.change),2));
            const diff=el("strong","ops-change",delta);diff.dataset.trend=side;
            li.append(name,el("span","change-counts",num(row.old,2)+" → "+num(row.now,2)),diff);
            list.append(li);offset++;
          }
          more.hidden=offset>=entries.length;
        }
        append(5);
      }
      function openProfile(nick){
        if(!["profile","charts","monitor"].every(moduleEnabled))return;
        const target=document.getElementById("module-profile");
        target.open=true;ModuleCore.refreshTasks();
        const search=document.getElementById("profile-search");
        search.value=nick;search.dispatchEvent(new Event("input"));
        target.querySelector("summary").focus({preventScroll:true});
        target.scrollIntoView({block:"start"});
      }
      update();
    };
    function load(force=false){
      if(win.state!=="ready"){draw(win);return;}
      release?.();controller?.abort();
      controller=new AbortController();
      const {signal}=controller;
      root.replaceChildren(note("Сверяем полные замеры…"));
      const specs=starts(signal).catch(()=>null);
      release=useHistory(async ({records})=>{
        const data=await specs;
        if(retired||signal.aborted)return;
        if(!records?.length||!data){draw({state:"error"});return;}
        try{draw(compare(model,win,records,data));}catch{draw({state:"error"});}
      },force);
    }
    load();
    return ()=>{retired=true;controller?.abort();release?.();root.replaceChildren();};
  }
  function mount(report,root,useHistory,prefs){
    if(!moduleEnabled("monitor"))return ()=>root.replaceChildren();
    const allowed=moduleEnabled("history");
    const model=structure(report);
    const tabs=el("div","ix-tabs"),body=el("div","ix-body");
    tabs.setAttribute("role","group");tabs.setAttribute("aria-label","Вид аналитики");
    let last=null,stop=null,revision=0,controller=null;
    const structureBtn=button("","Структура",()=>switchTo("structure"));
    const trendBtn=button("","Смена режима",()=>switchTo("trend"));
    function cancel(){
      ++revision;stop?.();stop=null;controller?.abort();controller=null;
    }
    function displayResult(result,training=false,source=""){
      if(!allowed||!moduleEnabled("history")||!moduleEnabled("monitor"))return;
      body.replaceChildren();
      if(training){
        const cue=el("div","ix-example");
        cue.append(el("strong","","Учебный пример"),el("span","","Все имена и результаты условные."),
          button("ix-try","К замерам полка",()=>displayResult(last.result,false,last.source)));
        body.append(cue);
      }else last={result,source};
      if(result.state==="ready"){
        body.append(flowPanel(result,training));
        if(!training){
          if(result.excluded)body.append(note("Вне сравнения — "+result.excluded+". Для каждого участника нужны три полных замера без пропусков и уменьшения счётчиков."));
          if(source)body.append(note(source));
        }
      }else{
        pending(body,model,result.state,()=>switchTo("trend",true));
        if(example){
          const sample=el("div","ix-demo-cta");
          sample.append(button("ix-try","Посмотреть учебный пример",()=>displayResult(example(),true)),
            note("Покажем переходы между режимами на вымышленных данных."));
          body.append(sample);
        }
      }
    }
    function switchTo(tab,force=false){
      if(!moduleEnabled("monitor")||!moduleEnabled("charts"))return;
      if(tab==="trend"&&(!allowed||!moduleEnabled("history")))tab="structure";
      if(!force&&prefs.tab===tab&&body.childElementCount)return;
      cancel();prefs.tab=tab;
      structureBtn.setAttribute("aria-pressed",String(tab==="structure"));
      trendBtn.setAttribute("aria-pressed",String(tab==="trend"));
      body.replaceChildren();
      if(tab==="structure"){
        const grid=el("div","ix-grid");
        paintStructure(grid,model);body.append(grid);return;
      }
      const win=windows(report,model);
      if(win.state!=="ready"){displayResult(win);return;}
      const epoch=revision;
      controller=new AbortController();
      const {signal}=controller;
      const loading=note("Сверяем три замера…");loading.setAttribute("role","status");body.append(loading);
      const intervals=starts(signal).catch(()=>null);
      stop=useHistory(async result=>{
        const specs=await intervals;
        if(epoch!==revision||signal.aborted||!moduleEnabled("charts")||!moduleEnabled("monitor")||!moduleEnabled("history"))return;
        if(!specs||!result.records?.length){displayResult({state:"error"});return;}
        try{displayResult(compare(model,win,result.records,specs),false,result.source);}
        catch{displayResult({state:"error"});}
      },force);
    }
    if(allowed){tabs.append(structureBtn,trendBtn);root.append(tabs);}
    root.append(body);switchTo(prefs.tab||"structure");
    return ()=>{cancel();root.replaceChildren();};
  }
  return Object.freeze({structure,windows,compare,rollup,mount,mountProgress,reportAverages,reportWindows,reportHistory});
})();

const FeaturesCore=(()=>{
  const fmt=n=>n===null||n===undefined?"—":Number(n).toLocaleString("ru-RU",{maximumFractionDigits:2});
  const nickOf=r=>decode((r[0].match(/\[([^\]]+)\]/)||[])[1]||r[0]);
  const rankOf=r=>r[1].replace(/^\$\\color\{#[0-9a-f]{6}\}\\text\{([^}]+)\}\$/i,"$1").replace(/^(Зам\. ком\.|Заместитель командира)$/,"Заместитель");
  function rankStats(rows){const groups=new Map();for(const r of rows){const rank=rankOf(r),a=battleNumber(r[6]),b=battleNumber(r[7]);if(!groups.has(rank))groups.set(rank,{rank,count:0,rb:0,sb:0,nrb:0,nsb:0,complete:0,active:0});const g=groups.get(rank);g.count++;if(a!==null){g.rb+=a;g.nrb++;}if(b!==null){g.sb+=b;g.nsb++;}if(a!==null&&b!==null){g.complete++;if(a+b>0)g.active++;}}const order=["Командир","Заместитель","Офицер","Сержант","Рядовой"];return [...groups.values()].sort((a,b)=>(order.indexOf(a.rank)<0?99:order.indexOf(a.rank))-(order.indexOf(b.rank)<0?99:order.indexOf(b.rank)));}
  function pairList(pairs){const dl=node("dl");for(const [k,v] of pairs)dl.append(node("dt",k),node("dd",v));return dl;}
  function renderRanks(report){const root=document.getElementById("ranks-content");root.replaceChildren();const groups=rankStats(report.players),filter=node("select");filter.setAttribute("aria-label","Звание");filter.add(new Option("Все звания",""));for(const g of groups)filter.add(new Option(g.rank,g.rank));root.append(filter);const content=node("div");content.className="feature-grid";root.append(content);function draw(){content.replaceChildren();for(const g of groups.filter(g=>!filter.value||g.rank===filter.value)){const box=node("div");box.className="feature-card";box.append(node("h3",g.rank),pairList([["Игроков в звании",String(g.count)],["РБ · всего / среднее",fmt(g.nrb?g.rb:null)+" / "+fmt(g.nrb?g.rb/g.nrb:null)],["СБ · всего / среднее",fmt(g.nsb?g.sb:null)+" / "+fmt(g.nsb?g.sb/g.nsb:null)],["Играли среди тех, у кого есть оба замера",g.active+" из "+g.complete],["Учтено игроков в РБ / СБ",g.nrb+" / "+g.nsb]]));content.append(box);}}filter.addEventListener("change",draw);draw();}
  function profileSeries(past){const sorted=[...past].sort((a,b)=>a.date.localeCompare(b.date));const series={};for(const mode of ["rb","sb"]){let baseline=null,previous=null,broken=false;series[mode]=sorted.map(e=>{const n=e[mode];if(n===null||n===undefined)return {date:e.date,value:null,trial:!!e.trial};if(baseline===null)baseline=n;if(previous!==null&&n<previous)broken=true;previous=n;return {date:e.date,value:broken?null:n-baseline,trial:!!e.trial};});}return series;}
  function profileShare(a,b){if(a===null||b===null||a+b===0)return null;return {total:a+b,rb:100*a/(a+b),sb:100*b/(a+b)};}
  function historyChart(past){const series=profileSeries(past),points=[...series.rb,...series.sb].filter(p=>p.value!==null);if(new Set(points.map(p=>p.date)).size<2)return node("p","Недостаточно замеров для графика.");const wrap=node("div");wrap.className="profile-chart";const ns="http://www.w3.org/2000/svg";function svg(tag,attrs={},text){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e;}
    const chart=svg("svg",{viewBox:"0 0 360 170",role:"img","aria-label":"Накопленный прирост РБ и СБ по датам замеров"}),dates=[...new Set(points.map(p=>p.date))].sort(),first=Date.parse(dates[0]),last=Date.parse(dates.at(-1)),max=Math.max(1,...points.map(p=>p.value)),step=Math.max(1,Math.ceil(max/4)),top=step*4,x=d=>48+284*(Date.parse(d)-first)/(last-first),y=v=>128-104*v/top;
    for(let i=0;i<=4;i++){const n=step*i;chart.append(svg("line",{x1:48,y1:y(n),x2:332,y2:y(n),class:"profile-gridline"}),svg("text",{x:42,y:y(n)+3,"text-anchor":"end",class:"profile-axis"},fmt(n)));}
    const labelDates=dates.filter((_,i)=>i===0||i===dates.length-1||dates.length<=4||i%Math.ceil(dates.length/3)===0);let lastLabel=-100;for(const d of labelDates){const px=x(d);if(d!==dates.at(-1)&&(px-lastLabel<48||x(dates.at(-1))-px<48)&&d!==dates[0])continue;chart.append(svg("text",{x:px,y:147,"text-anchor":"middle",class:"profile-axis"},d.slice(5).split("-").reverse().join(".")));lastLabel=px;}
    for(const mode of ["rb","sb"]){let path="",started=false;for(const p of series[mode]){if(p.value===null){started=false;continue;}path+=(started?" L":" M")+x(p.date)+" "+y(p.value);started=true;}chart.append(svg("path",{d:path,fill:"none",class:"profile-line "+mode}));for(const p of series[mode])if(p.value!==null){const dot=svg("circle",{cx:x(p.date),cy:y(p.value),r:p.trial?4:3,class:"profile-dot "+mode+(p.trial?" trial":"")});dot.append(svg("title",{},p.date+(p.trial?" · тест":"")+" · "+mode.toUpperCase()+" +"+fmt(p.value)));chart.append(dot);}}
    wrap.append(chart,node("p","🟠 РБ · 🔵 СБ · ○ тестовый замер"),node("small","Накопленный прирост от первого доступного замера каждого режима. Пропуск оставляет разрыв. После снижения счётчика линия прекращается."));return wrap;}
  function renderProfile(out,r,report,records,historySource){const nick=nickOf(r),rank=rankOf(r),a=battleNumber(r[6]),b=battleNumber(r[7]),share=profileShare(a,b),status=activityMatch(r,"new")?"Новый участник":activityMatch(r,"review")?"На рассмотрении":activityMatch(r,"warning")?"Предупреждение":activityMatch(r,"unknown")?"Нет полного сравнения":activityMatch(r,"active")?"Активен за интервал":"Без боёв за интервал";
    const header=node("div");header.className="profile-header";const avatar=node("div");avatar.className="profile-avatar";
    const pilotIcon=document.querySelector("#module-profile>summary .ui-icon");
    if(pilotIcon)avatar.append(pilotIcon.cloneNode(true));
    const identity=node("div");identity.className="profile-identity";const rankText=node("p",rank);rankText.className="profile-rank";rankText.dataset.rank=rank;const state=node("p","● "+status);state.className="profile-state";state.dataset.kind=activityMatch(r,"review")||activityMatch(r,"warning")?"warning":activityMatch(r,"active")?"active":"neutral";identity.append(node("h3",nick),rankText,state);const link=node("a","↗ Профиль War Thunder");link.className="profile-link";link.href="https://warthunder.com/ru/community/userinfo/?nick="+encodeURIComponent(nick);link.target="_blank";link.rel="noopener noreferrer";header.append(avatar,identity,link);out.append(header);
    const start=DataCore.measurementStart(report,r)||report.headings[2].label.replace(/ РБ$/,""),end=report.headings[4].label.replace(/ РБ$/,"");
    const caption=node("p",a===null&&b===null?"Период "+start+" – "+end+" · Недостаточно данных для сравнения.":"Прирост за период "+start+" – "+end);caption.className="profile-caption";out.append(caption);const stats=node("div");stats.className="profile-stats";for(const [mode,label,delta,total,prev] of [["rb","Реалистичные бои",a,battleNumber(r[4]),battleNumber(r[2])],["sb","Симуляторные бои",b,battleNumber(r[5]),battleNumber(r[3])]]){const box=node("div");box.className="profile-stat "+mode;const amount=node("strong",delta===null?"—":(delta>0?"+":"")+fmt(delta));amount.className="profile-amount";if(delta===0)amount.classList.add("zero");if(mode==="sb"&&share&&a>b)amount.classList.add("behind");box.append(node("span",label),amount,node("small",start+" · "+fmt(prev)),node("small",end+" · "+fmt(total)));stats.append(box);}out.append(stats);
    const balance=node("div");balance.className="profile-balance";const headline=node("div");headline.className="profile-balance-head";headline.append(node("span","Всего боёв за период"),node("strong",a===null||b===null?"—":fmt(a+b)));balance.append(headline);if(share){const legend=node("div");legend.className="profile-share-label";const ra=node("span","РБ · "+fmt(share.rb)+"%"),sa=node("span","СБ · "+fmt(share.sb)+"%");ra.className="rb";sa.className="sb";legend.append(ra,sa);const bar=node("div");bar.className="profile-share";bar.setAttribute("role","img");bar.setAttribute("aria-label",ra.textContent+"; "+sa.textContent);for(const [mode,val] of [["rb",share.rb],["sb",share.sb]]){const part=node("span");part.className=mode;part.style.width=val+"%";bar.append(part);}balance.append(legend,bar,node("small",a===b?"РБ и СБ поровну":b>a?"Преимущественно симуляторные бои":"Преимущественно реалистичные бои"));}else balance.append(node("small",a===null||b===null?"Недостаточно данных для соотношения.":"За интервал боёв нет."));out.append(balance);
    personalComparison(out,r,report,start);
    const past=records.filter(e=>e.nick.toLocaleLowerCase("ru")===nick.toLocaleLowerCase("ru")).sort((a,b)=>b.date.localeCompare(a.date));out.append(node("h4","Прирост с первого замера"+(past.length?" · "+past.at(-1).date.split("-").reverse().join(".")+" – "+past[0].date.split("-").reverse().join("."):"")));if(historySource)out.append(node("small",historySource));if(!past.length){out.append(node("p","Исторические записи отсутствуют или ещё не загружены."));return;}out.append(historyChart(past));
  }
  function block(tag,cls,text){const x=node(tag,text);x.className=cls;return x;}
  function smallNote(text){return block("p","ops-note",text);}
  function changeCell(text,diff){
    const value=block("b","ops-change",text);
    if(diff!==null)value.dataset.trend=diff>0?"gain":diff<0?"drop":"flat";
    return value;
  }
  function personalComparison(out,row,report,start){
    if(!moduleEnabled("statistics"))return;
    const {averages:a,modes}=squadBrief(report.players,null);
    const rb=battleNumber(row[6]),sb=battleNumber(row[7]);
    const box=block("section","ops-panel personal-benchmark");
    box.append(node("h4","Сравнение с полком"));
    const grid=block("table","ops-values");
    const tr=grid.createTHead().insertRow();
    for(const text of ["Режим","Игрок","Среднее","Разница"])tr.append(node("th",text));
    const body=grid.createTBody();
    for(const [label,n,mean] of [["Всего",rb===null||sb===null?null:rb+sb,a.total],["СБ",sb,a.sb],["РБ",rb,a.rb]]){
      const diff=n===null||mean===null?null:n-mean;
      const delta=diff===null?"—":Math.abs(diff)<.005?"0":(diff>0?"+":"−")+fmt(Math.abs(diff));
      const line=body.insertRow();
      line.append(node("th",label),node("td",fmt(n)),node("td",fmt(mean)));
      line.insertCell().append(changeCell(delta,diff));
    }
    const p=reportPeriod(report);
    box.append(grid,smallNote("Среднее за "+p.range+" по всему составу ("+a.count+"). Разница в боях."+
      (a.partial?" Учтено в СБ "+modes.sb.known+"/"+a.count+", в РБ "+modes.rb.known+"/"+a.count+".":"")));
    if(start!==report.headings[2].label.split(" ")[0])box.append(smallNote("Личный период короче. Первый замер игрока — "+start+"."));
    if(rb===null||sb===null)box.append(smallNote("Для прочерка нет двух сопоставимых показаний."));
    out.append(box);
  }
  function mountSummary(report,root,useHistory){
    const windows=InsightsCore.reportWindows(report);
    if(!windows.length){
      root.replaceChildren(smallNote("Для сравнения темпа нужен предыдущий полный период."));
      return ()=>root.replaceChildren();
    }
    const p=reportPeriod(report),current=squadBrief(report.players,p.days);
    let stop,retired=false;
    function load(force=false){
      stop?.();
      root.replaceChildren(smallNote("Сравниваем с прошлым периодом…"));
      stop=useHistory(({records,source})=>{
        if(retired)return;
        const base=InsightsCore.reportHistory(windows,records);
        const pair=comparisonModel(report,{...current.modes,count:report.players.length},base);
        root.replaceChildren();
        if(!pair){
          const retry=block("button","change-more","Повторить");
          retry.type="button";retry.onclick=()=>load(true);
          root.append(smallNote("Нет сопоставимого предыдущего замера. Текущие показатели доступны."),retry);
          return;
        }
        const [before,now]=pair.pair;
        const conclusion=paceConclusion(pair);
        const detail=block("details","brief-breakdown");
        const summary=node("summary","По режимам · "+before.short+" → "+now.short);
        detail.append(summary);
        for(const row of pair.pace){
          const line=block("div","pace-row");
          line.append(node("strong",row.title),node("span",fmt(row.old)+" → "+fmt(row.now)),changeCell(row.change,row.diff));
          detail.append(line);
        }
        detail.append(smallNote("Боёв на игрока в день. "+before.range+" · "+before.duration+" · состав "+before.count+". "+now.range+" · "+now.duration+" · состав "+now.count+". "+pair.note+"."));
        const text=block("p","summary-finding",conclusion.text);
        root.append(text,detail);
        if(conclusion.partial)detail.append(smallNote("В сумме только известные результаты. Делим на весь состав каждого периода."));
        if(source.startsWith("Локальная копия"))root.append(smallNote(source));
      },force);
    }
    load();
    return ()=>{retired=true;stop?.();root.replaceChildren();};
  }
  function heatPanel(report,root,useHistory){
    const windows=InsightsCore.reportWindows(report),period=reportPeriod(report);
    let cancel=null,closed=false,mode="total",needle="",limit=12;
    const key=s=>s.trim().normalize("NFC").toLowerCase();
    const rows=report.players.map(row=>({nick:nickOf(row),rb:battleNumber(row[6]),sb:battleNumber(row[7])}))
      .sort((a,b)=>a.nick.localeCompare(b.nick,"ru"));
    function draw(previous,source){
      if(closed)return;
      root.replaceChildren();
      if(source)root.append(smallNote(source));
      if(!period.days)return;
      const periods=[...previous.map(p=>({p:periodInfo(p.from,p.to),values:p.values})),{p:period,values:null}];
      const box=block("div","ops-panel heat-panel");
      box.append(smallNote("Текущий состав · боёв в день за весь интервал. У новичков период может быть неполным."));
      const tools=block("div","heat-tools"),choice=node("select"),search=node("input");
      choice.setAttribute("aria-label","Режим на карте");
      for(const [value,name] of [["total","РБ + СБ"],["sb","СБ"],["rb","РБ"]])choice.add(new Option(name,value));
      choice.value=mode;
      search.type="search";search.placeholder="Найти по нику";search.value=needle;search.setAttribute("aria-label","Найти игрока на карте");
      tools.append(search,choice);
      const legend=block("div","heat-key");
      for(const [label,level] of [["— нет данных","missing"],["0","zero"],["< 1","low"],["1–4,99","mid"],["5–9,99","high"],["10+","peak"]]){
        const chip=node("span",label);chip.dataset.level=level;legend.append(chip);
      }
      const wrap=block("div","heat-scroll"),table=block("table","heat-table");
      table.setAttribute("aria-label","Бои в день по периодам");
      const head=table.createTHead().insertRow();head.append(node("th","Игрок"));
      for(const {p} of periods){
        const col=node("th");col.append(node("span",p.short),node("small",p.duration));col.title=p.range;head.append(col);
      }
      const tbody=table.createTBody(),more=block("button","heat-more","Показать ещё"),count=block("small","heat-count");
      count.setAttribute("role","status");more.type="button";wrap.append(table);
      function fill(reset){
        const matches=rows.filter(r=>key(r.nick).includes(key(needle)));
        if(reset){limit=12;tbody.replaceChildren();wrap.scrollTop=0;}
        for(const r of matches.slice(tbody.rows.length,limit)){
          const line=tbody.insertRow();line.append(node("th",r.nick));
          for(const {p,values} of periods){
            const entry=values?values.get(key(r.nick)):r;
            const n=!entry?null:mode==="total"?(entry.rb==null||entry.sb==null?null:entry.rb+entry.sb):entry[mode];
            const rate=n==null?null:n/p.days;
            const cell=line.insertCell();
            cell.dataset.level=rate===null?"missing":rate===0?"zero":rate<1?"low":rate<5?"mid":rate<10?"high":"peak";
            cell.textContent=rate===null?"—":(rate>0&&rate<.01?"<0,01":fmt(rate));
            cell.title=p.range+" · "+(rate===null?"Нет сравнения":"Боёв за период "+n);
          }
        }
        count.textContent=matches.length?"Показано "+tbody.rows.length+" из "+matches.length:"Ник не найден";
        more.hidden=limit>=matches.length;
      }
      choice.onchange=()=>{mode=choice.value;fill(true);};
      search.oninput=()=>{needle=search.value;fill(true);};
      more.onclick=()=>{limit+=24;fill(false);};
      fill(true);
      box.append(tools,legend,wrap,count,more,smallNote("Прочерк — нет сравнения. Для суммы нужны оба режима. Цвет показывает темп по указанной шкале."));
      root.append(box);
    }
    function load(force=false){
      cancel?.();
      if(!windows.length){draw([],"");return;}
      root.replaceChildren(smallNote("Загружаем предыдущие замеры…"));
      cancel=useHistory(({records,source})=>{
        if(closed)return;
        let old=[];
        try{old=InsightsCore.reportHistory(windows,records,true);}catch{}
        if(old.at(-1)?.to!==report.headings[2].label.split(" ")[0])old=[];
        draw(old,source);
        if(!old.length||source.startsWith("Локальная копия")){
          const retry=block("button","heat-more","Обновить историю");
          retry.type="button";retry.onclick=()=>load(true);root.prepend(retry);
        }
      },force);
    }
    load();
    return ()=>{closed=true;cancel?.();root.replaceChildren();};
  }
  function initFeatures(report){
    const $=id=>document.getElementById(id),profile=$("profile-select"),search=$("profile-search"),out=$("profile-content"),month=$("archive-month");
    let records=[],historySource="",rows=[],profileRows=new Map(),historyResult=null,flight=null,historyRevision=0,forceHistory=false;const consumers=new Set();
    function useHistory(callback,force=false){
      const revision=report.measurementRevision||0;
      if(force||revision!==historyRevision){
        historyRevision=revision;forceHistory=true;historyResult=null;records=[];historySource="Обновление истории";
        if(flight){const old=flight;flight=null;old.controller.abort();}
      }
      consumers.add(callback);
      if(historyResult&&(typeof CacheCore==="undefined"||navigator.onLine!==false&&CacheCore.isFresh("history",historyResult.saved)&&!historyResult.source.startsWith("Локальная копия"))){callback(historyResult);}
      else if(!flight){const controller=new AbortController(),job={controller};flight=job;
        loadHistory(controller.signal,{force:forceHistory}).then(result=>{if(flight!==job||controller.signal.aborted)return;flight=null;
          historyResult=result.source!=="История недоступна"?result:null;if(result.source==="GitHub · актуальная история")forceHistory=false;
          records=result.records;historySource=result.source;for(const fn of [...consumers])try{fn(result);}catch{logEvent("error","Не удалось отобразить архив");}
        }).catch(()=>{if(flight===job)flight=null;});
      }
      return ()=>{consumers.delete(callback);if(!consumers.size&&flight){const job=flight;flight=null;job.controller.abort();}};
    }
    function timed(fn){return PerformanceCore.measure("report.features",fn);}
    function fill(){
      const old=profile.value,raw=search.value.trim(),needle=raw.toLocaleLowerCase("ru");
      const options=document.createDocumentFragment();options.append(new Option("Выберите участника",""));
      let exact="",prior="",single="",count=0;
      for(const entry of rows){
        if(!entry.needle.includes(needle))continue;
        options.append(entry.option);count++;single=entry.nick;
        if(entry.nick===raw)exact=entry.nick;
        if(entry.nick===old)prior=entry.nick;
      }
      profile.replaceChildren(options);
      profile.value=exact||prior||(count===1?single:"");drawProfile();
    }
    function drawProfile(){
      out.replaceChildren();const r=profileRows.get(profile.value);
      if(!r){out.append(node("p","Выберите участника или введите никнейм."));return;}
      renderProfile(out,r,report,records,historySource);
    }

    // One timeline. The history, archived rows and interval totals retain
    // separate permissions even though they share a date picker.
    function mountTimeline(){
      const timeline=$("analytics-2"),label=$("archive-source");
      const history=moduleEnabled("history"),archive=moduleEnabled("archive"),totals=moduleEnabled("calendar");
      const dates=new Map();
      const local=date=>date.split("-").reverse().join(".");
      if(history)for(const text of report.sections[2]){
        const match=text.match(/(\d\d)\.(\d\d)\.(\d{4})/);
        if(!match)continue;
        const date=match[3]+"-"+match[2]+"-"+match[1];
        const day=dates.get(date)||{date,labels:[]};
        day.labels.push(text.replace(/\*\*/g,"").replace(/^[^\d]+/,""));
        dates.set(date,day);
      }
      let days=[],changes=[];
      function update(){
        const prior=month.value;
        const joined=new Map(dates);
        for(const day of days)joined.set(day.date,{...joined.get(day.date),...day});
        const months=[...new Set([...joined.keys()].map(date=>date.slice(0,7)))].sort().reverse();
        month.replaceChildren(...months.map(m=>{
          const [y,n]=m.split("-");
          return new Option(new Date(+y,+n-1,1).toLocaleDateString("ru-RU",{year:"numeric",month:"long"}),m);
        }));
        if(months.includes(prior))month.value=prior;
        month.disabled=!months.length;
        month.onchange=()=>{
          timeline.replaceChildren();
          const list=[...joined.values()].filter(d=>d.date.startsWith(month.value)).sort((a,b)=>b.date.localeCompare(a.date));
          for(const d of list){
            const full=d.labels?.some(t=>t.includes("основной")&&!t.includes("частичный"));
            const type=full?"Полный":d.labels?.some(t=>t.includes("частичный"))?"Частичный":d.labels?.some(t=>t.includes("тестовый"))?"Тестовый":"Замер";
            const change=totals?changes.find(c=>c.to===d.date):null;
            const canOpen=!!change||!!(archive&&d.normal);
            const section=block(canOpen?"details":"div","archive-day "+(full?"regular":"partial"));
            const head=node(canOpen?"summary":"div");
            head.append(node("strong",local(d.date)),node("span",type));
            const total=d.labels?.[0]?.match(/—\s*(\d+)/)?.[1]??d.normal?.length;
            if(total!=null)head.append(node("small","Игроков "+total));
            section.append(head);
            if(canOpen)section.addEventListener("toggle",()=>{
              if(!section.open||section.childElementCount>1)return;
              const body=block("div","archive-records");
              if(change)body.append(smallNote("Прирост с "+local(change.from)+" · РБ "+(change.nrb?fmt(change.rb):"—")+" · СБ "+(change.nsb?fmt(change.sb):"—")+". В обоих режимах учтено "+change.pairs+" из "+d.normal.length+". Соседние замеры могут быть частичными."));
              if(archive&&d.normal){
                body.append(smallNote("Счётчики на дату замера · обычных "+d.normal.length+" · тестовых "+d.trial.length));
                const search=node("input");search.type="search";search.placeholder="Найти по нику";search.setAttribute("aria-label","Найти игрока за "+local(d.date));
                const entries=[...d.normal,...d.trial].sort((a,b)=>a.nick.localeCompare(b.nick,"ru"));
                const results=block("div","archive-results");
                search.oninput=()=>{
                  const q=search.value.trim().toLowerCase();
                  results.replaceChildren();
                  for(const e of entries){
                    if(!e.nick.toLowerCase().includes(q))continue;
                    const item=node("p");item.append(node("strong",e.nick),node("span","РБ "+fmt(e.rb)+" · СБ "+fmt(e.sb)),node("small",(e.rank||"Звание не записано")+(e.trial?" · тест от "+e.trial:"")));
                    results.append(item);
                  }
                  if(!results.childElementCount)results.append(smallNote("Ник не найден."));
                };
                search.oninput();body.append(search,results);
              }
              section.append(body);
            });
            timeline.append(section);
          }
          if(!list.length)timeline.append(smallNote("Нет доступных замеров."));
        };
        month.onchange();
      }
      label.textContent=archive||totals?"Загружаем архив…":"";
      update();
      const stop=archive||totals?useHistory(result=>{
        days=snapshots(result.records);changes=totals?intervals(result.records):[];
        label.textContent=result.source;update();
      }):null;
      return ()=>{stop?.();month.onchange=null;month.replaceChildren();timeline.replaceChildren();label.textContent="";};
    }
    function mountProfile(){rows=report.players.map(r=>{
        const nick=nickOf(r);profileRows.set(nick,r);
        return {nick,needle:nick.toLocaleLowerCase("ru"),option:new Option(nick,nick)};
      }).sort((a,b)=>a.nick.localeCompare(b.nick,"ru"));
      const onInput=()=>timed(fill),onChange=()=>timed(drawProfile);search.addEventListener("input",onInput);profile.addEventListener("change",onChange);onInput();const release=useHistory(()=>onChange());
      return ()=>{release();rows=[];profileRows.clear();search.removeEventListener("input",onInput);profile.removeEventListener("change",onChange);profile.replaceChildren();out.replaceChildren();};}
    const clear=id=>()=>$(id).replaceChildren();
    const insightPrefs={};
    ModuleCore.registerTask("charts",{
      section:"activity-insights",group:"member-analytics",
      key:()=>[report.rosterRevision||0,report.measurementRevision||0,moduleEnabled("monitor"),moduleEnabled("history")].join(":"),
      mount:()=>timed(()=>InsightsCore.mount(report,$("ix-root"),useHistory,insightPrefs)),reset:clear("ix-root")
    });
    ModuleCore.registerTask("briefing",{
      section:"member-analytics",group:"member-analytics",
      key:()=>[report.rosterRevision||0,report.measurementRevision||0].join(":"),
      mount:()=>mountSummary(report,$("brief-conclusion"),useHistory),
      reset:clear("brief-conclusion")
    });
    ModuleCore.registerTask("map",{
      section:"module-map",group:"member-history",
      key:()=>[report.rosterRevision||0,report.measurementRevision||0].join(":"),
      mount:()=>heatPanel(report,$("map-body"),useHistory),
      reset:clear("map-body")
    });
    ModuleCore.registerTask("periods",{
      section:"module-periods",group:"member-analytics",
      key:()=>[report.rosterRevision||0,report.measurementRevision||0].join(":"),
      mount:()=>timed(()=>InsightsCore.mountProgress(report,$("periods-body"),useHistory)),
      reset:clear("periods-body")
    });
    ModuleCore.registerTask("profile",{section:"module-profile",group:"member-analytics",key:()=>[report.rosterRevision||0,moduleEnabled("statistics")].join(":"),mount:mountProfile,reset:clear("profile-content")});
    ModuleCore.registerTask("ranks",{section:"module-ranks",group:"member-analytics",key:()=>report.rosterRevision||0,mount:()=>{timed(()=>renderRanks(report));return clear("ranks-content");},reset:clear("ranks-content")});
    ModuleCore.registerTask("timeline",{
      section:"member-history",group:"member-history",
      key:()=>[report.measurementRevision||0,...["history","calendar","archive"].map(moduleEnabled)].join(":"),
      mount:mountTimeline,reset:clear("analytics-2")
    });
    return useHistory;
  }
  return Object.freeze({initFeatures,rankStats,profileSeries,profileShare});
})();const {initFeatures,rankStats}=FeaturesCore;

const SystemCore=(()=>{

// System Core 3.1.0: overlap public report I/O with interface setup.
const VERSION="3.1.0";
function createRegistry({onChange=()=>{},clock=()=>typeof performance!=="undefined"?performance.now():null}={}){
 const entries=new Map(),states=new Map();let sealed=false,job=null;
 const validId=id=>typeof id==="string"&&/^[a-z][a-z0-9-]{0,39}$/.test(id);
 const safeClock=()=>{try{const t=clock();return typeof t==="number"&&Number.isFinite(t)?t:null;}catch{return null;}};
 const emit=(id,state,extra={})=>{const prev=states.get(id);const next={...prev,...extra,state};states.set(id,next);try{onChange({...next,depends:[...next.depends]});}catch{}return next;};
 function register(def){if(sealed)throw Error("Registry sealed");if(!def||!validId(def.id)||entries.has(def.id)||typeof def.start!=="function")throw Error("Invalid or duplicate system");
  const deps=Array.isArray(def.depends)?[...new Set(def.depends)]:[];if(deps.some(d=>!validId(d)||d===def.id))throw Error("Invalid dependency");
  const version=typeof def.version==="string"&&/^\d+\.\d+\.\d+$/.test(def.version)?def.version:null;
  entries.set(def.id,{...def,depends:deps,version,required:!!def.required});states.set(def.id,{id:def.id,version,required:!!def.required,depends:deps,state:"waiting",durationMs:null,reason:null});}
 function order(){const sorted=[],visiting=new Set(),done=new Set();function visit(id){if(done.has(id))return;if(visiting.has(id))throw Error("Dependency cycle");const d=entries.get(id);if(!d)throw Error("Missing dependency");visiting.add(id);for(const dep of d.depends)visit(dep);visiting.delete(id);done.add(id);sorted.push(id);}for(const id of entries.keys())visit(id);return sorted;}
 function snapshot(){return [...states.values()].map(s=>({...s,depends:[...s.depends]}));}
 function health(){const a=snapshot(),critical=a.some(s=>s.required&&["error","blocked"].includes(s.state)),limited=a.some(s=>["error","blocked","limited"].includes(s.state));return {state:critical?"error":limited?"limited":a.length&&a.every(s=>["running","paused","disabled"].includes(s.state))?"running":"waiting",ready:a.filter(s=>["running","limited"].includes(s.state)).length,total:a.length,errors:a.filter(s=>s.state==="error").length,blocked:a.filter(s=>s.state==="blocked").length,safeMode:critical||limited};}
 async function execute(id){const d=entries.get(id),s=states.get(id);if(s.state!=="waiting")return;
  if(d.depends.some(dep=>!["running","limited"].includes(states.get(dep).state))){emit(id,"blocked",{reason:"dependency"});return;}
  if(typeof d.compatible==="function"){let ok=false;try{ok=d.compatible()===true;}catch{}if(!ok){emit(id,"error",{reason:"compatibility"});return;}}
  if(typeof d.enabled==="function"){let ok=false;try{ok=d.enabled()===true;}catch{}if(!ok){emit(id,d.required?"error":"disabled",{reason:"disabled"});return;}}
  const begin=safeClock();emit(id,"starting");try{const result=await d.start();const end=safeClock();const durationMs=begin===null||end===null?null:Math.max(0,Math.round((end-begin)*1000)/1000);
   if(result==="error")throw Error("System reported failure");emit(id,result==="limited"?"limited":"running",{durationMs,reason:result==="limited"?"degraded":null});
  }catch{const end=safeClock();emit(id,"error",{reason:"startup",durationMs:begin===null||end===null?null:Math.max(0,Math.round((end-begin)*1000)/1000)});try{await d.onFailure?.();}catch{}}
 }
 function startAll(){if(job)return job;const ids=order();sealed=true;job=Promise.resolve().then(async()=>{for(const id of ids)await execute(id);return health();});return job;}
 async function pause(id){const d=entries.get(id),s=states.get(id);if(!d||d.required||typeof d.stop!=="function"||!["running","limited"].includes(s.state)||[...entries.values()].some(x=>x.depends.includes(id)&&["running","limited","starting"].includes(states.get(x.id).state)))return false;try{await d.stop();emit(id,"paused");return true;}catch{emit(id,"error",{reason:"stop"});return false;}}
 async function confirmRecovery(id){const d=entries.get(id),s=states.get(id);if(!d?.recoverable||!s||!["error","limited"].includes(s.state)||d.depends.some(x=>!["running","limited"].includes(states.get(x).state)))return false;let result;try{result=d.confirmRecovery?.();}catch{return false;}if(!["running","limited"].includes(result))return false;emit(id,result,{reason:result==="limited"?"degraded":null});for(const child of entries.values())if(child.resumeAfterRecovery===id&&states.get(child.id).state==="blocked"&&child.depends.every(x=>["running","limited"].includes(states.get(x).state))){emit(child.id,"waiting",{reason:null});await execute(child.id);}return true;}
 return Object.freeze({register,startAll,snapshot,health,pause,confirmRecovery});
}
let runtime=null,bootJob=null,interfaceToken=null;
const registryLabels={render:"Render Core",recovery:"Recovery Core",scheduler:"Scheduler Core",cache:"Cache Core",network:"Network Core",compat:"Совместимость",performance:"Performance Core",journal:"Journal Core",release:"Обновления",accounts:"Аккаунты",access:"Доступ",owner:"Владелец",appearance:"Оформление",profile:"Профиль",system:"System Core",modules:"Модули",workspace:"Рабочее пространство",notice:"Уведомления",journalui:"Интерфейс журнала",activity:"Активность",staff:"Офицерский центр",report:"Отчёт и состав",restore:"Восстановление разделов"};
const stateLabels={waiting:"Ожидает",starting:"Запуск",running:"Работает",limited:"Ограничен",disabled:"Отключён",paused:"Приостановлен",blocked:"Заблокирован",error:"Ошибка"};
function lifecycleChanged(s){try{if(["error","blocked","limited"].includes(s.state))JournalCore.record(s.state==="error"?"system.lifecycle_error":s.state==="blocked"?"system.lifecycle_blocked":"system.lifecycle_limited",s.state==="error"?"error":"warning",s.durationMs);
 if(s.id==="owner"&&s.state==="starting")interfaceToken=PerformanceCore.begin("startup.interface");
 if(s.id==="activity"&&s.state!=="starting"&&interfaceToken){PerformanceCore.end(interfaceToken);interfaceToken=null;}
 }catch{}}
function runtimeSnapshot(){return runtime?runtime.snapshot():[];}
function runtimeHealth(){return runtime?runtime.health():{state:"waiting",ready:0,total:0,errors:0,blocked:0,safeMode:false};}
function drawRuntime(){const summary=document.getElementById("system-runtime-summary"),list=document.getElementById("system-runtime-list");if(!summary||!list)return;
 if(typeof AccessCore==="undefined"||AccessCore.getRole()!=="owner"){summary.textContent="";list.replaceChildren();listSignatures.delete(list);return;}
 const h=runtimeHealth();summary.textContent=(h.state==="error"?"Критический сбой":h.state==="limited"?"Ограниченный режим":h.state==="running"?"Системы готовы":"Запуск систем")+" · "+h.ready+" / "+h.total+" · Ошибок: "+h.errors;
 if(!document.getElementById("system-core").open||centerTab!=="cores"||!document.getElementById("system-runtime").open)return;
 refreshList(list,runtimeSnapshot(),(list,items)=>{for(const s of items){const li=node("li");li.dataset.state=s.state==="error"?"error":s.state==="limited"||s.state==="blocked"?"warning":s.state==="running"?"ok":"info";li.append(node("strong",(registryLabels[s.id]||s.id)+(s.version?" v"+s.version:"")),node("small",stateLabels[s.state]+(s.durationMs===null?"":" · "+s.durationMs+" мс")+(s.reason==="compatibility"?" · несовместимость":s.reason==="dependency"?" · зависимость": "")));list.append(li);}});}
function safeStartupFailure(){try{AccessCore.lockGuest();}catch{}try{StaffCore.disable();}catch{}try{const status=document.getElementById("message");if(status){status.textContent="Не удалось безопасно запустить приложение. ";const retry=node("button","Перезагрузить");retry.type="button";retry.addEventListener("click",()=>location.reload());const update=node("button","Обновления");update.type="button";update.addEventListener("click",()=>{openSystem("version",true);});status.append(retry,update);}showSystemState();}catch{}}
function boot({loadReport,checkRelease,mode,probeReport,applyRecovery,prefetchReport}){
 if(bootJob)return bootJob;
 runtime=createRegistry({onChange:lifecycleChanged});
 const add=(id,start,opts={})=>runtime.register({id,start,...opts});
 const pm=(name,fn)=>PerformanceCore.measure(name,fn),pa=(name,fn)=>PerformanceCore.measureAsync(name,fn);
 add("compat",()=>{}, {required:true,compatible:()=>INSTALLED_RELEASE.core===VERSION&&INSTALLED_RELEASE.performanceCore===PerformanceCore.VERSION&&INSTALLED_RELEASE.journalCore===JournalCore.VERSION&&INSTALLED_RELEASE.moduleCore===ModuleCore.VERSION&&INSTALLED_RELEASE.networkCore===NetworkCore.VERSION&&INSTALLED_RELEASE.cacheCore===CacheCore.VERSION&&INSTALLED_RELEASE.schedulerCore===SchedulerCore.VERSION&&INSTALLED_RELEASE.recoveryCore===RecoveryCore.VERSION&&INSTALLED_RELEASE.renderCore===RenderCore.VERSION});
 add("performance",()=>PerformanceCore.init(),{version:"1.0.0",depends:["compat"]});
 add("journal",()=>JournalCore.startCapture(),{version:"2.0.0",depends:["compat","performance"]});
 add("network",()=>NetworkCore.init(),{version:NetworkCore.VERSION,required:true});
 add("cache",()=>CacheCore.init(),{version:CacheCore.VERSION,depends:["compat"]});
 add("scheduler",()=>SchedulerCore.init(),{version:SchedulerCore.VERSION,required:true,depends:["network"]});
 add("recovery",()=>{
   RecoveryCore.init({probe:probeReport,apply:applyRecovery});
   // Only the public file is requested here. Rendering still depends on access and modules.
   prefetchReport?.();
 },{version:RecoveryCore.VERSION,depends:["compat","cache","scheduler"]});
 add("render",()=>RenderCore.init(),{version:RenderCore.VERSION,required:true,depends:["compat"]});
 add("release",()=>{try{ReleaseCore.initWhatsNew();}finally{checkRelease();}},{depends:["network"]});
 add("accounts",()=>pm("startup.accounts",()=>AccountsCore.init()),{required:true,depends:["compat","network"]});
 add("access",()=>pa("startup.access",()=>AccessCore.init()),{required:true,depends:["accounts","scheduler"],onFailure:()=>AccessCore.lockGuest()});
 add("owner",()=>OwnerCore.init(),{depends:["access"]});
 add("appearance",()=>AppearanceCore.init(),{depends:["access"]});
 add("profile",()=>ProfileShell.init(),{required:true,depends:["access"]});
 add("system",()=>{initSystemCenter();renderReleaseDescription(document.getElementById("installed-release"),INSTALLED_RELEASE);showSystemState();},{version:VERSION,required:true,depends:["profile"]});
 add("modules",()=>initModules(),{version:ModuleCore.VERSION,required:true,depends:["system","access"]});
 add("workspace",()=>WorkspaceCore.init(),{depends:["modules","appearance"]});
 add("notice",()=>NoticeCore.init(),{depends:["appearance","access"]});
 add("journalui",()=>initJournal(),{depends:["system","journal"]});
 add("activity",()=>ActivityCore.init(),{depends:["access"]});
 add("support",()=>SupportCore.init(),{depends:["access","profile","scheduler"]});
 add("staff",()=>pa("startup.staff",()=>StaffCore.init()),{depends:["access","modules"],onFailure:()=>StaffCore.disable()});
 add("report",async()=>{await pa("startup.report",loadReport);return systemState.sourceType==="failed"?"error":systemState.sourceType==="cache"||systemState.audit?.warnings?"limited":undefined;},{required:true,depends:["access","modules","cache","render"],recoverable:true,confirmRecovery:()=>systemState.sourceType==="online"&&systemState.audit&&!systemState.audit.errors?(systemState.audit.warnings?"limited":"running"):false});
 add("restore",()=>pm("startup.workspace",()=>WorkspaceCore.restore()),{depends:["workspace","report"],resumeAfterRecovery:"report"});
 // Best-effort early capture; it makes no authorization decisions.
 try{JournalCore.startCapture();}catch{}try{PerformanceCore.init();}catch{}
 const token=PerformanceCore.begin("startup.bootstrap");
 bootJob=(async()=>{let h;try{h=await runtime.startAll();if(h.state==="error"){if(runtimeSnapshot().some(s=>s.required&&s.id!=="report"&&["error","blocked"].includes(s.state)))safeStartupFailure();}else PerformanceCore.navigationReady();return h;}
 catch{safeStartupFailure();return {state:"error",safeMode:true};}
 finally{if(["cache","failed"].includes(systemState.sourceType)&&runtimeSnapshot().some(s=>s.id==="report"&&["error","limited"].includes(s.state)))try{RecoveryCore.degrade(systemState.sourceType);}catch{}const failed=!h||h.state==="error";PerformanceCore.end(token,failed?"error":"ok");PerformanceCore.saveStartup(INSTALLED_RELEASE.build,mode,["online","cache","failed"].includes(systemState.sourceType)?systemState.sourceType:"unknown");try{drawRuntime();drawCenter();}catch{}try{ReleaseCore.initRosterGuide();}catch{}}})();return bootJob;
}
function systemField(id,text){const el=document.getElementById(id);if(el&&el.textContent!==String(text))el.textContent=String(text);}
const listSignatures=new WeakMap();
function refreshList(el,data,build){const sig=JSON.stringify(data);if(listSignatures.get(el)===sig)return false;el.replaceChildren();build(el,data);listSignatures.set(el,sig);return true;}

let centerTab="overview",centerTimer=null;
const operationLabels={"cache.read":"Чтение кеша","cache.write":"Запись кеша","render.commit":"Обновление интерфейса","recovery.run":"Восстановление отчёта","scheduler.wait":"Ожидание фоновой задачи","scheduler.run":"Фоновая задача","network.queue":"Сетевая очередь","network.transport":"Сетевой обмен","startup.navigation":"Готовность приложения","startup.bootstrap":"Запуск систем","startup.accounts":"Аккаунты","startup.access":"Доступ","startup.interface":"Интерфейс","startup.staff":"Офицерский центр","startup.report":"Подготовка отчёта","startup.workspace":"Восстановление разделов","report.fetch":"Запрос отчёта","report.body":"Получение отчёта","report.parse":"Разбор отчёта","report.audit":"Проверка данных","report.render":"Построение состава","report.features":"Дополнительные разделы","report.cache":"Чтение кеша","network.account":"Запрос аккаунтов","network.rpc":"Серверный запрос","release.check":"Проверка версии","release.install":"Установка обновления","roster.draw":"Перерисовка состава"};
const fmtMs=n=>typeof n==="number"&&Number.isFinite(n)?Number(n.toFixed(2)).toLocaleString("ru-RU")+" мс":"—";
const ownerView=()=>typeof AccessCore!=="undefined"&&AccessCore.getRole()==="owner";
// App diagnostics follow the signed-in role. Officer tools keep their separate staff checks.
const diagnosticView=()=>typeof AccessCore!=="undefined"&&["member","owner"].includes(AccessCore.getRole());
const sc=id=>document.getElementById(id);
let startSeries=null,lastFailure=false,lastChecked=null;
const put=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
function resetPanel(){
 sc("sc-arc").setAttribute("stroke-dasharray","0 100");
 startSeries=null;lastFailure=false;
 for(const id of ["sc-chart","sc-first","sc-stages","sc-compare","sc-caption","sc-conditions","sc-delta","sc-result","sc-alert","sc-period","sc-gap","sc-report","sc-roster","sc-coverage","sc-percent"])sc(id).replaceChildren();
}
function drawStatus(h,tasks){
 const {audit,sourceType}=systemState;
 if(lastFailure&&systemState.loadedAt!==lastChecked&&sourceType==="online"){lastFailure=false;systemField("sc-result","");}
 const offline=navigator.onLine===false,broken=sourceType==="failed"||audit?.errors>0||h.state==="error";
 const roster=sc("roster-sync-state").dataset.state;
 const info=broken?"Откройте «Данные» и «Ядра», чтобы найти причину.":offline?"Доступна последняя загруженная статистика.":lastFailure?"Последняя проверка не удалась. Сохранены прежние данные.":sourceType==="cache"?"Дата отчёта могла измениться. Проверьте его повторно.":roster==="stale"?"Состав давно не обновлялся.":h.state==="limited"?"Часть функций недоступна. Подробности во вкладке «Ядра».":audit?.warnings?"Откройте «Данные» и проверьте замечания.":tasks.some(t=>t.state==="error")?"В работе модулей есть ошибки. Откройте «Ядра».":"";
 const state=broken?"error":info?"warning":h.state==="running"&&audit?"ok":"loading";
 const top=sc("sc-top");
 if(top.dataset.state!==state)top.dataset.state=state;
 systemField("core-health",broken?"Проверьте диагностику":offline?"Обновление приостановлено":lastFailure?"Отчёт не обновлён":sourceType==="cache"?"Сохранённая копия":audit?.warnings?"Проверьте данные":audit?"Отчёт прошёл проверку":"Проверяем данные…");
 systemField("sc-title",({error:"Обнаружена ошибка",warning:offline?"Нет сети":"Есть замечания",ok:"Системы работают",loading:"Идёт запуск"})[state]);
 const alert=sc("sc-alert");
 if(alert.hidden!==!info)alert.hidden=!info;
 systemField("sc-alert",info);
}
function drawOverview(){
 const {audit,sourceType,loadedAt}=systemState;
 const rows=audit?.rows||0,complete=audit?.complete||0;
 const progress=sc("sc-progress");
 if(progress.max!==Math.max(1,rows))progress.max=Math.max(1,rows);
 if(progress.value!==complete)progress.value=complete;
 const stamp=sc("passport-snapshot").textContent;
 const from=measurementSnapshot?.headings?.[2]?.label?.split(" ")[0];
 systemField("sc-period",rows?(from&&from!==stamp?from+" — "+stamp:"Замер за "+stamp):"Нет проверенного отчёта");
 systemField("sc-coverage",rows?complete+" из "+rows:"Нет данных");
 const pct=rows?100*complete/rows:0;
 const arc=sc("sc-arc"),dash=pct+" 100";
 if(arc.getAttribute("stroke-dasharray")!==dash)arc.setAttribute("stroke-dasharray",dash);
 systemField("sc-percent",rows?pct.toLocaleString("ru-RU",{maximumFractionDigits:1})+"%":"—");
 systemField("sc-gap",!rows?"Проверьте доступность отчёта.":complete===rows?"Есть данные по всему составу.":"Без пары замеров — "+(rows-complete)+". Пропуски не считаются нулями.");
 const via=sourceType==="online"?"Получен":sourceType==="cache"?"Копия":"Нет данных";
 systemField("sc-report",via+(loadedAt?" · "+new Date(loadedAt).toLocaleTimeString("ru-RU"):""));
 const roster=sc("roster-sync-state").dataset.state;
 systemField("sc-roster",roster==="live"?"Тестовая копия · "+sc("roster-count").textContent:roster==="stale"?"Сохранённая копия":"Не получен");
 drawStarts();
}
function drawStarts(){
 const ms=PerformanceCore.latest("startup.navigation");
 if(ms==null){systemField("sc-delta","Ожидаем замер запуска");return;}
 if(startSeries===null){
  const all=PerformanceCore.history();
  const last=all.at(-1);
  // Only compare this device, mode and source. Never manufacture a baseline.
  const current=last?.mode===(appMode?"app":"web")&&last?.build===INSTALLED_RELEASE.build&&last?.operations["startup.navigation"]?.lastMs===ms;
  const mode=appMode?"app":"web",source=current?last.source:systemState.sourceType;
  const group=all.filter(x=>x.mode===mode&&x.source===source&&Number.isFinite(x.operations["startup.navigation"]?.lastMs));
  const arr=group.map(x=>({value:x.operations["startup.navigation"].lastMs,at:x.at,build:x.build}));
  if(!current)arr.push({value:ms,at:new Date().toISOString(),build:INSTALLED_RELEASE.build});
  startSeries={arr,mode,source};
 }
 const {arr,mode,source}=startSeries,points=arr.slice(-7),prev=arr.at(-2);
 const diff=prev?ms-prev.value:0;
 systemField("sc-delta",!prev?fmtMs(ms):Math.abs(diff)<.01?"Без изменений":"На "+fmtMs(Math.abs(diff))+(diff>0?" дольше":" быстрее"));
 systemField("sc-conditions",(prev?"К прошлому запуску · ":"Первый замер · ")+(mode==="app"?"приложение":"сайт")+" · "+({online:"из сети",cache:"из кеша",failed:"без отчёта",unknown:"источник неизвестен",loading:"загрузка"})[source]);
 const delta=sc("sc-delta"),trend=!prev||Math.abs(diff)<.01?"flat":diff>0?"up":"down";
 if(delta.dataset.trend!==trend)delta.dataset.trend=trend;
 const chart=sc("sc-chart");
 if(chart.hidden!==!prev)chart.hidden=!prev;
 if(sc("sc-first").hidden!==!!prev)sc("sc-first").hidden=!!prev;
 if(!prev){
  if(!sc("sc-first").childElementCount){
   drawStages(sc("sc-first"),PerformanceCore.snapshot().operations);
   systemField("sc-caption","Самые долгие этапы запуска");
   systemField("sc-compare","После следующего запуска здесь появится график.");
  }
  return;
 }
 if(chart.childElementCount)return;
 const max=Math.max(1,...points.map(x=>x.value));
 const caption=i=>{
   const pt=points[i],date=new Date(pt.at);
   systemField("sc-caption",date.toLocaleDateString("ru-RU",{day:"2-digit",month:"2-digit"})+" · "+date.toLocaleTimeString("ru-RU")+" · "+fmtMs(pt.value)+" · "+pt.build.split("-").slice(2).join("-"));
   [...chart.children].forEach((el,j)=>el.setAttribute("aria-pressed",String(i===j)));
 };
 for(const [i,p] of points.entries()){
   const b=node("button");b.type="button";const bar=node("span");
   b.setAttribute("aria-label",new Date(p.at).toLocaleString("ru-RU")+" · "+fmtMs(p.value));
   bar.style.height=Math.max(3,Math.round(p.value/max*88))+"px";
   b.append(bar,node("small",i===points.length-1?"Сейчас":String(i+1)));
   b.onclick=()=>caption(i);chart.append(b);
 }
 caption(points.length-1);
 const current=arr.filter(x=>x.build===INSTALLED_RELEASE.build);
 const old=arr.slice().reverse().find(x=>x.build!==INSTALLED_RELEASE.build);
 const median=list=>{const values=list.map(x=>x.value).sort((a,b)=>a-b);return (values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2;};
 const other=old?arr.filter(x=>x.build===old.build):[];
 if(current.length>=2&&other.length>=2){
   const label=old.build.split("-").slice(2).join("-")||old.build;
   systemField("sc-compare","Медиана · "+label+" ("+other.length+") — "+fmtMs(median(other))+" → "+INSTALLED_RELEASE.version+" ("+current.length+") — "+fmtMs(median(current)));
 }else systemField("sc-compare",!prev?"После следующего запуска здесь появится сравнение.":"Для сравнения версий нужно по два запуска каждой в одном режиме с тем же источником.");
}
function drawTimings(op){
 const table=sc("system-speed-rows");
 const labels=["Операция","Последний замер","Медиана","P95","Замеров","Ошибок"];

 // Stable rows keep focus and reading position even when a timing changes.
 for(const [id,m] of Object.entries(op)){
  let tr=sc("sc-op-"+id);
  if(!tr){
    sc("sc-empty")?.remove();
    tr=node("tr");tr.id="sc-op-"+id;
    for(const label of labels){const cell=node("td");cell.dataset.label=label;tr.append(cell);}
    table.append(tr);
  }
  if(tr.dataset.count===String(m.count))continue;
  tr.dataset.count=String(m.count);
  const values=[operationLabels[id]||id,fmtMs(m.lastMs),fmtMs(m.medianMs),fmtMs(m.p95Ms),String(m.samples),String(m.errors)];
  values.forEach((v,i)=>put(tr.cells[i],v));
  tr.classList.toggle("sc-errors",m.errors>0);
 }
 if(!table.rows.length){const tr=table.insertRow();tr.id="sc-empty";const td=tr.insertCell();td.colSpan=6;td.textContent="Нет измерений";}
 drawStages(sc("sc-stages"),op);
}
function drawStages(el,op){
 const stages=[];
 for(const id of ["startup.accounts","startup.access","startup.interface","startup.staff","startup.report","startup.workspace"]){
   if(op[id])stages.push([operationLabels[id],op[id].lastMs]);
 }
 const top=stages.sort((a,b)=>b[1]-a[1]).slice(0,3);
 refreshList(el,top,(el,items)=>{
  for(const [name,value] of items){
   const line=node("div"),bar=node("progress");bar.max=Math.max(1,items[0][1]);bar.value=value;bar.setAttribute("aria-label",name);
   line.append(node("span",name),node("strong",fmtMs(value)),bar);el.append(line);
  }
  if(!items.length)el.append(node("span","Время этапов пока недоступно."));
 });
}
function initPanel(){
 document.addEventListener("roster-view-change",scheduleCenter);
 for(const b of document.querySelectorAll("[data-sc-go]"))b.onclick=()=>{
  const id=b.dataset.scGo;selectSystemTab(id);
  const tab=document.querySelector('[data-system-tab="'+id+'"]');
  tab.focus({preventScroll:true});tab.parentElement.scrollIntoView({block:"start"});
 };
 const check=sc("core-recheck");
 check.onclick=async()=>{
  if(check.disabled||!diagnosticView())return;
  if(measurementBusy){systemField("sc-result","Проверка уже идёт.");return;}
  if(navigator.onLine===false){systemField("sc-result","Для проверки подключитесь к сети.");return;}
  measurementBusy=true;check.disabled=true;sc("measurement-refresh").disabled=true;
  systemField("sc-result","Сверяем отчёт…");
  try{
   const result=await fetchReport();
   if(!result)throw Error();
   const outcome=await applyRecoveredReport(result);
   lastFailure=false;
   systemField("sc-result",outcome==="available"?"Новый отчёт доступен после перезапуска.":"Отчёт проверен · "+new Date().toLocaleTimeString("ru-RU"));
  }catch{
   lastFailure=true;lastChecked=systemState.loadedAt;
   systemField("sc-result",systemState.audit?"Проверка не удалась. Прежние данные сохранены.":"Не удалось получить отчёт.");
  }finally{
   measurementBusy=false;check.disabled=false;sc("measurement-refresh").disabled=false;
   showSystemState();cancelCenter();drawCenter();
  }
 };
}

function drawCenter(){
 const root=document.getElementById("system-core");if(!root?.open||document.hidden||!diagnosticView())return;
 const h=runtimeHealth(),tasks=ModuleCore.taskSnapshot();
 drawStatus(h,tasks);
 const state=h.state==="error"?"Ошибка":h.state==="limited"?"Ограничен":h.state==="running"?"Готов":"Запуск";
 systemField("system-run-state",state);
 systemField("system-ready-count",h.ready+" / "+h.total);systemField("system-start-ms",fmtMs(typeof PerformanceCore!=="undefined"?PerformanceCore.latest("startup.navigation"):null));systemField("system-task-count",tasks.filter(x=>x.state==="running").length+" / "+tasks.length);
 systemField("system-error-count",String(h.errors+tasks.reduce((n,t)=>n+t.errors,0))+" · запуск / модули");
 const recovery=RecoveryCore.snapshot();const recoveryLabels={idle:"Не требуется",waiting:"Ожидание",running:"Проверка источников",recovered:"Восстановлено",available:"Новые данные готовы",exhausted:"Лимит попыток"};systemField("system-recovery-state",(recoveryLabels[recovery.state]||"—")+" · "+recovery.attempts+" / "+recovery.maxAttempts);
 if(centerTab==="overview"){drawOverview();const n=NetworkCore.snapshot(),c=CacheCore.snapshot(),s=SchedulerCore.snapshot(),r=RenderCore.snapshot(),total=c.hits+c.misses;systemField("system-overview-network",n.active+" активных · "+n.queued+" в очереди · "+(n.failed+n.timeouts)+" сбоев");systemField("system-overview-cache",total?Math.round(c.hits*100/total)+"% · "+c.hits+" / "+total:"Нет чтений");systemField("system-overview-scheduler",s.running+" активных · "+s.waiting+" ожидают · "+s.paused+" пауза");systemField("system-overview-render",r.drawn+" обновлений · "+r.coalesced+" объединено · "+r.skipped+" пропущено");}
 else if(centerTab==="cores"){
  const list=document.getElementById("system-core-versions"),cores=runtimeSnapshot().filter(x=>["system","modules","journal","performance","network","cache","scheduler","recovery","render"].includes(x.id));refreshList(list,cores,(list,items)=>{for(const s of items){const id=s.id;const li=node("li");li.dataset.state=s?.state==="running"?"ok":s?.state==="error"?"error":"info";const names={system:"Система",modules:"Модули",journal:"Журнал",performance:"Скорость",network:"Сеть",cache:"Кеш",scheduler:"Задачи",recovery:"Восстановление",render:"Отрисовка"};
   li.append(node("strong",names[id]||registryLabels[id]),node("b",stateLabels[s?.state]||"Ожидает"),node("small",registryLabels[id]+" v"+(s?.version||"—")),node("span",fmtMs(s?.durationMs)));list.append(li);}});
  const taskList=document.getElementById("system-task-list");refreshList(taskList,tasks,(taskList,items)=>{for(const t of items){const li=node("li");li.dataset.state=t.state==="running"?"ok":t.state==="error"?"error":"info";li.append(node("strong",moduleDefinitions.find(m=>m.id===t.id)?.name||(({periods:"Прогресс игроков",briefing:"Выводы по полку",map:"Карта активности",timeline:"История замеров"})[t.id]||t.id)),node("small",(stateLabels[t.state]||t.state)+" · запусков: "+t.starts+" · ошибок: "+t.errors));taskList.append(li);}});drawRuntime();
 }else if(centerTab==="speed"){
  const p=PerformanceCore.snapshot(),op=p.operations;
  systemField("system-longtasks",p.longTasks?String(p.longTasks.count):"Недоступно");
  const render=RenderCore.snapshot();systemField("system-render-state",render.drawn+" · пропущено "+render.skipped+" · объединено "+render.coalesced+" · повторно использовано "+render.reused);
  const sched=SchedulerCore.snapshot();systemField("system-scheduler-state",sched.running+" / "+sched.waiting+" · пауза "+sched.paused+" · запусков "+sched.started+" · объединено "+sched.coalesced);
  const net=NetworkCore.snapshot();systemField("system-request-count",String(net.attempts));systemField("system-network-state",net.active+" / "+net.queued+" · объединено "+net.joined+" · повторов "+net.retries+" · тайм-аутов "+net.timeouts);
  drawTimings(op);
  const history=document.getElementById("system-speed-history");if(history.parentElement?.open)refreshList(history,PerformanceCore.history().slice(-5).reverse(),(history,items)=>{for(const e of items){const li=node("li");li.append(node("strong",fmtMs(e.operations["startup.navigation"]?.lastMs)+" · "+(e.mode==="app"?"PWA":"Сайт")+" · "+e.source),node("small",new Date(e.at).toLocaleString("ru-RU")+" · "+e.build));history.append(li);}if(!history.children.length)history.append(node("li","Нет сохранённых запусков."));});
 }else if(centerTab==="data"){const c=CacheCore.snapshot(),total=c.hits+c.misses;systemField("system-cache-hits",c.hits+" / "+total+(total?" · "+Math.round(c.hits*100/total)+"%":""));systemField("system-cache-size",Math.round(c.estimatedBytes/1024)+" / "+Math.round(c.budgetBytes/1024)+" КиБ · загружено");systemField("system-cache-status",(c.storageOK?"Хранилище доступно":"Только память")+" · отказов "+c.writeFailures+" · отклонено "+c.invalid);}
 else if(centerTab==="journal"){document.getElementById("system-journal-disabled").hidden=moduleEnabled("journal");try{JournalCore.refreshAccess();}catch{}}
}
function cancelCenter(){if(centerTimer!==null){clearTimeout(centerTimer);centerTimer=null;}}
function scheduleCenter(){if(centerTimer!==null||document.hidden||centerTab==="version"||!document.getElementById("system-core")?.open||!diagnosticView()||typeof setTimeout!=="function")return;centerTimer=setTimeout(()=>{centerTimer=null;drawCenter();},500);}
function refreshCenterAccess(){if(typeof document.documentElement!=="undefined")document.documentElement.dataset.systemAccess=diagnosticView()?"diagnostics":"updates";systemField("system-label",diagnosticView()?"Центр системы":"Обновление приложения");if(!diagnosticView()){cancelCenter();resetPanel();for(const id of ["system-core-versions","system-task-list","system-runtime-list","system-speed-rows","system-speed-history"]){const el=document.getElementById(id);if(el){el.replaceChildren();listSignatures.delete(el);}}for(const id of ["system-run-state","system-ready-count","system-start-ms","system-task-count","system-error-count","system-longtasks","system-request-count","system-network-state","system-cache-hits","system-cache-size","system-cache-status","system-scheduler-state","system-recovery-state","system-render-state","system-overview-network","system-overview-cache","system-overview-scheduler","system-overview-render"])systemField(id,"—");}selectSystemTab(diagnosticView()?(centerTab==="version"?"overview":centerTab):"version");}

    function showSystemState(){
      if(!sc("system-core")?.open)return;
      const state=systemState,audit=state.audit;
      systemField("core-source",state.source||"Проверяется…");systemField("passport-source",state.source||"—");
      systemField("core-connection",navigator.onLine?"Сеть доступна (по браузеру)":"Нет подключения");
      systemField("core-loaded",state.loadedAt?new Date(state.loadedAt).toLocaleString("ru-RU"):"—");
      systemField("core-worker",!("serviceWorker" in navigator)?"Не поддерживается":navigator.serviceWorker.controller?"Активен":"Не управляет страницей");
      systemField("core-rows",audit?audit.rows+" / "+audit.complete+" полных":"—");
      const summary=document.getElementById("core-health");
      const bad=state.sourceType==="failed"||audit?.errors>0;
      summary.dataset.state=bad?"error":state.sourceType==="cache"||audit?.warnings?"warning":state.sourceType==="online"&&audit?"ok":"";
      summary.textContent=bad?"Обнаружена проблема":state.sourceType==="cache"?"Используется сохранённый отчёт":audit?.warnings?"Есть замечания":state.sourceType==="online"&&audit?"Проверки пройдены":"Проверяем состояние…";
      refreshList(sc("core-checks"),audit?.checks||[],(list,checks)=>{
        for(const check of checks){
          const li=node("li");li.dataset.state=check.state;
          li.append(node("strong",({ok:"✓ ",warning:"! ",error:"× ",info:"ℹ "})[check.state]+check.name));
          if(check.detail)li.append(node("small",check.detail));list.append(li);
        }
      });
      systemField("core-audit-count",audit?audit.checks.filter(c=>c.state==="ok").length+" пройдено · "+audit.warnings+" замечаний · "+audit.errors+" ошибок":"Нет загруженных данных");
      refreshList(sc("core-attempts"),state.attempts,(list,items)=>list.append(...items.map(t=>node("li",t))));
      refreshSystemOverview();
    }
function refreshSystemOverview(){
  if(!sc("system-core")?.open)return;
  const audit=systemState.audit;
  systemField("system-version","v"+INSTALLED_RELEASE.version);systemField("simple-system-version","Версия приложения: v"+INSTALLED_RELEASE.version);
  systemField("system-mode",appMode?"Приложение":"Сайт");
  systemField("system-modules",moduleDefinitions.filter(m=>moduleEnabled(m.id)).length+" / "+moduleDefinitions.length);
  const checks=audit?.checks?.filter(c=>c.state!=="info")||[];
  systemField("system-audit",checks.length?checks.filter(c=>c.state==="ok").length+" / "+checks.length:"—");
  systemField("system-data-snapshot",document.getElementById("passport-snapshot").textContent);
  systemField("system-data-rows",audit?audit.complete+" из "+audit.rows:"—");
  systemField("system-data-source",systemState.source||"—");
  const cache=CacheCore.snapshot();
  const local=cache.entries.report?.persisted?"Есть сохранённая копия":cache.storageOK?"Нет сохранённой копии":"Хранилище недоступно";
  systemField("system-local",local);drawRuntime();scheduleCenter();
}
function selectSystemTab(id){
  const valid=["overview","cores","speed","journal","data","version"];
  if(!valid.includes(id))id="overview";
  if(!diagnosticView())id="version";else if(id==="journal"&&!ownerView())id="overview";
  cancelCenter();centerTab=id;
  for(const button of document.querySelectorAll("[data-system-tab]")){button.hidden=!diagnosticView()?button.dataset.systemTab!=="version":button.dataset.systemTab==="journal"&&!ownerView();button.setAttribute("aria-pressed",String(button.dataset.systemTab===id));}
  for(const panel of document.querySelectorAll("[data-system-panel]"))panel.hidden=panel.dataset.systemPanel!==id;
  if(id==="journal"){document.getElementById("module-journal").open=true;}drawCenter();
}
function openSystem(id,scroll=false){
  if(typeof ProfileShell!=="undefined")ProfileShell.openSettings();
  const root=document.getElementById("system-core");root.open=true;selectSystemTab(id);
  root.scrollIntoView({block:"start"});
}
function initSystemCenter(){
  initPanel();
  for(const button of document.querySelectorAll("[data-system-tab]"))button.addEventListener("click",()=>{
    selectSystemTab(button.dataset.systemTab);
    const layout=button.closest(".sc-layout");
    if(layout.getBoundingClientRect().top<0)layout.scrollIntoView({block:"start"});
  });
  document.getElementById("system-open-link").addEventListener("click",()=>openSystem("overview"));
  document.getElementById("update-notice").addEventListener("click",()=>openSystem("version"));
  let deferredHash=false;const handleHash=()=>{if(!["#system-update","#system-core"].includes(location.hash))return;const news=document.getElementById("whats-new-dialog");if(news.open){if(!deferredHash){deferredHash=true;news.addEventListener("close",()=>{deferredHash=false;handleHash();},{once:true});}return;}if(location.hash==="#system-update")openSystem("version",true);else openSystem("overview");};
  window.addEventListener("hashchange",handleHash);handleHash();
  document.getElementById("system-core").addEventListener("toggle",()=>{if(!document.getElementById("system-core").open){cancelCenter();return;}showSystemState();drawCenter();});
  document.getElementById("system-refresh-metrics").addEventListener("click",()=>{cancelCenter();drawCenter();});
  if(typeof PerformanceCore!=="undefined")PerformanceCore.subscribe(scheduleCenter);
  document.addEventListener?.("access-state-change",refreshCenterAccess);
  document.addEventListener?.("module-policy-change",scheduleCenter);
  document.addEventListener?.("module-task-change",scheduleCenter);
  document.addEventListener?.("scheduler-change",scheduleCenter);
  document.addEventListener?.("recovery-change",scheduleCenter);
  document.addEventListener?.("render-change",scheduleCenter);
  document.addEventListener?.("cache-change",scheduleCenter);
  document.addEventListener?.("network-change",scheduleCenter);
  document.getElementById("system-speed-history").parentElement?.addEventListener("toggle",drawCenter);
  document.addEventListener?.("visibilitychange",()=>{if(document.hidden)cancelCenter();else drawCenter();});
  document.getElementById("system-runtime").addEventListener("toggle",drawRuntime);
  const meta=INSTALLED_RELEASE;
  systemField("sc-version","v"+meta.version);
  systemField("passport-digest",meta.moduleDigest||"—");
  systemField("passport-build-checks",meta.buildChecks?.join(" · ")||"Не указаны");
  if(typeof document.documentElement!=="undefined")document.documentElement.dataset.systemAccess=diagnosticView()?"diagnostics":"updates";if(location.hash!=="#system-update")selectSystemTab("overview");refreshSystemOverview();
}
return Object.freeze({VERSION,createRegistry,boot,runtimeSnapshot,runtimeHealth,confirmReportRecovery:async()=>{const result=await runtime?.confirmRecovery("report");drawRuntime();scheduleCenter();return result;},refreshCenterAccess,showSystemState,refreshSystemOverview,selectSystemTab,initSystemCenter,openSystem});
})();
const {showSystemState,refreshSystemOverview,selectSystemTab,initSystemCenter}=SystemCore;

// Profile shell 1.1: separate dialogs, one modal at a time; reuse existing protected controls.
const ProfileShell=(()=>{
 const $=id=>document.getElementById(id);
 const ids=["profile","account","preferences","developer","appearance","notifications"];
 function close(id){const d=$(id+"-dialog");if(d.open)d.close();}
 function show(id){for(const other of ids)if(other!==id)close(other);const d=$(id+"-dialog");if(!d.open)d.showModal();const body=d.querySelector?.(".staff-dialog-body");if(body)body.scrollTop=0;}
 let guestIcon;
 function sync(){const role=AccessCore.getRole(),preview=AccountsCore.previewRole(),name=role==="guest"?"Гость":AccountsCore.profileName()||"Пользователь";$("profile-name").textContent=name;$("profile-role").textContent=$("access-level").textContent;const owner=AccessCore.getRealRole()==="owner";$("profile-menu-developer").hidden=!owner;if(!owner&&$("developer-dialog").open)close("developer");const avatar=$("profile-avatar");if(role!=="guest"||preview)avatar.textContent=name.slice(0,1).toUpperCase();else avatar.replaceChildren(guestIcon.cloneNode(true));if(typeof AppearanceCore!=="undefined")AppearanceCore.syncAvatar();const label=role==="guest"?"Войти / Создать аккаунт":"Мой профиль";$("profile-menu-account").querySelector(".ui-choice").textContent=label;$("account-title").textContent=label;}
 function menu(){
   sync();
   const portrait=$("profile-portrait");
   portrait.replaceChildren(...Array.from($("profile-avatar").childNodes,child=>child.cloneNode(true)));
   show("profile");
 }
 function openSettings(){for(const id of ids)close(id);}
 function init(){guestIcon=$("profile-avatar").firstElementChild.cloneNode(true);$("profile-version").textContent=".3BEPb. · v"+INSTALLED_RELEASE.version;
 $("profile-launch").addEventListener("click",menu);
 for(const id of ids){$(id+"-close").addEventListener("click",()=>close(id));if(id!=="profile"&&id!=="appearance")$(id+"-back").addEventListener("click",id==="notifications"?()=>show("preferences"):menu);}
 $("profile-menu-account").addEventListener("click",()=>{$("account-panel").open=true;show("account");});
 $("appearance-launch").addEventListener("click",()=>{if(typeof AppearanceCore!=="undefined")AppearanceCore.refresh();if(typeof WorkspaceCore!=="undefined")WorkspaceCore.openTab("style");show("appearance");});
 $("preferences-workspace").addEventListener("click",()=>{if(typeof WorkspaceCore!=="undefined")WorkspaceCore.openTab("workspace");show("appearance");});
 $("profile-menu-settings").addEventListener("click",()=>show("preferences"));
 $("preferences-notifications").addEventListener("click",()=>show("notifications"));
 $("preferences-system").addEventListener("click",()=>SystemCore.openSystem("overview"));
 $("profile-menu-updates").addEventListener("click",()=>SystemCore.openSystem("version"));
 $("profile-menu-history").addEventListener("click",()=>{close("profile");$("whats-new-history").click();});
 $("profile-menu-guide").addEventListener("click",()=>{close("profile");$("roster-guide-open").click();});
 $("profile-menu-developer").addEventListener("click",()=>{if(AccessCore.getRealRole()!=="owner")return;$("role-preview-bar").open=true;show("developer");});
 $("account-dialog").addEventListener("close",()=>{if(!$("account-dialog").open)$("account-panel").open=false;});
 $("developer-dialog").addEventListener("close",()=>{if(!$("developer-dialog").open)$("role-preview-bar").open=false;});
 document.addEventListener("staff-refresh-view",sync);document.addEventListener("visibilitychange",()=>{if(!document.hidden)sync();});sync();}
 return Object.freeze({init,openSettings,sync});
})();

// Appearance Core 1.0: local, account and device scoped. No server writes.
const AppearanceCore=(()=>{
 const defaults=Object.freeze({theme:"auto",accent:"red",font:"normal",density:"normal",radius:"normal"});
 const options={theme:["auto","light","dark"],accent:["red","blue","green","amber","purple","neutral"],font:["small","normal","large"],density:["compact","normal","roomy"],radius:["sharp","normal","round"]};
 const colors={red:["#b91c1c","#a71919","#ff7777"],blue:["#2563b8","#1853a0","#8bbdff"],green:["#18734d","#14633f","#70d8a1"],amber:["#98600a","#855000","#ffc56b"],purple:["#7248b5","#60379e","#c5a5ff"],neutral:["#55565d","#44454c","#c5c6cf"]};
 function normalize(value){return Object.fromEntries(Object.keys(defaults).map(k=>[k,options[k].includes(value?.[k])?value[k]:defaults[k]]));}
 function deviceClass(w,h){return Math.min(w,h)<=600?"phone":"pc";}
 const $=id=>document.getElementById(id);
 let device="pc",prefs={...defaults},media,avatarBusy=false;
 function apply(){const root=document.documentElement,dark=prefs.theme==="dark"||(prefs.theme==="auto"&&media.matches);root.dataset.theme=dark?"dark":"light";root.dataset.font=prefs.font;root.dataset.spacing=prefs.density;root.dataset.radius=prefs.radius;const c=colors[prefs.accent];root.style.setProperty("--accent",c[0]);root.style.setProperty("--accent-text",c[dark?2:1]);document.querySelector('meta[name="theme-color"]')?.setAttribute("content",dark?"#09090b":"#f6f8fa");for(const k of Object.keys(defaults))$("appearance-"+k).value=prefs[k];for(const b of document.querySelectorAll("#appearance-swatches button"))b.setAttribute("aria-pressed",String(b.dataset.color===prefs.accent));}
 function refresh(){prefs=normalize(AccountsCore.getAppearance(device));apply();$("appearance-device").textContent="Настройки для "+(device==="phone"?"телефона":"ПК")+" сохраняются автоматически на этом устройстве.";}
 function save(next){prefs=normalize(next);apply();$("appearance-feedback").textContent=AccountsCore.setAppearance(device,prefs)?"":"Не удалось сохранить настройки на устройстве.";}
 function avatarAllowed(){return AccessCore.getRole()!=="guest"&&AccountsCore.hasSession()&&!AccountsCore.previewRole();}
 function validAvatar(v){return typeof v==="string"&&v.length<=100000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v);}
 function drawAvatar(target,value,fallback){if(!validAvatar(value)){target.textContent=fallback;return;}const img=document.createElement("img");img.alt="";img.src=value;img.addEventListener("error",()=>{if(target.firstChild===img)target.textContent=fallback;},{once:true});target.replaceChildren(img);}
 function syncAvatar(){const allowed=avatarAllowed();$("avatar-settings").hidden=!allowed;if(!allowed)return;const value=AccountsCore.getAvatar(),letter=(AccountsCore.profileName()||"?").slice(0,1).toUpperCase();drawAvatar($("avatar-preview"),value,letter);drawAvatar($("profile-avatar"),value,letter);$("avatar-remove").hidden=!validAvatar(value);}
 async function readAvatar(file){if(!file||!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024)throw Error("Выберите JPG, PNG или WebP до 5 МБ.");const url=URL.createObjectURL(file);try{const img=new Image();await new Promise((ok,fail)=>{img.onload=ok;img.onerror=()=>fail(Error("Не удалось открыть изображение."));img.src=url;});const w=img.naturalWidth,h=img.naturalHeight;if(!w||!h||w*h>20000000)throw Error("Слишком большое изображение (максимум 20 Мп).");const canvas=document.createElement("canvas");canvas.width=canvas.height=128;const ctx=canvas.getContext("2d");if(!ctx)throw Error("Обработка изображений недоступна.");const side=Math.min(w,h);ctx.fillStyle="#ffffff";ctx.fillRect(0,0,128,128);ctx.drawImage(img,(w-side)/2,(h-side)/2,side,side,0,0,128,128);const value=canvas.toDataURL("image/jpeg",.85);if(!validAvatar(value))throw Error("Не удалось обработать изображение.");return value;}finally{URL.revokeObjectURL(url);}}
 function init(){device=deviceClass(screen.width,screen.height);media=matchMedia("(prefers-color-scheme: dark)");refresh();if(media.addEventListener)media.addEventListener("change",apply);else media.addListener?.(apply);
 for(const k of Object.keys(defaults))$("appearance-"+k).addEventListener("change",()=>save({...prefs,[k]:$("appearance-"+k).value}));for(const b of document.querySelectorAll("#appearance-swatches button"))b.addEventListener("click",()=>save({...prefs,accent:b.dataset.color}));$("appearance-reset").addEventListener("click",()=>save(defaults));
 $("avatar-file").addEventListener("change",async()=>{if(!avatarAllowed()||avatarBusy)return;const input=$("avatar-file"),file=input.files?.[0];if(!file)return;avatarBusy=true;input.disabled=true;$("avatar-remove").disabled=true;$("avatar-feedback").textContent="Обрабатываем изображение…";try{const value=await readAvatar(file);if(!avatarAllowed()||!AccountsCore.setAvatar(value))throw Error("Не удалось сохранить аватар.");syncAvatar();$("avatar-feedback").textContent="Аватар сохранён на этом устройстве.";}catch(err){$("avatar-feedback").textContent=err.message||"Не удалось сохранить изображение.";}finally{input.value="";input.disabled=false;$("avatar-remove").disabled=false;avatarBusy=false;}});
 $("avatar-remove").addEventListener("click",()=>{if(avatarAllowed()&&AccountsCore.setAvatar(null)){syncAvatar();$("avatar-feedback").textContent="Аватар удалён.";}});}
 return Object.freeze({normalize,deviceClass,validAvatar,init,refresh,syncAvatar});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=AppearanceCore;

// Workspace Core 1.0: local account/device view preferences, never grants.
const WorkspaceCore=(()=>{
 const defs=[{id:"roster",name:"Состав участников",nodes:["players-section"],detail:"players-section",required:true},{id:"analytics",name:"Аналитика полка",nodes:["member-analytics"],detail:"member-analytics",permissions:["statistics","monitor","profile","ranks"]},{id:"reports",name:"Рейтинги и отчёты",nodes:["module-statistics"],detail:"module-statistics",permissions:["statistics"]},{id:"history",name:"История замеров",nodes:["member-history"],detail:"member-history",permissions:["history","archive","calendar"]},{id:"help",name:"Справка",nodes:["app-help"],detail:"app-help"}];
 const keys=defs.map(d=>d.id),$=id=>document.getElementById(id);
 function normalize(v){const order=Array.isArray(v?.order)?[...new Set(v.order.filter(x=>keys.includes(x)))]:[];for(const k of keys)if(!order.includes(k)){if(k==="reports"&&order.includes("analytics"))order.splice(order.indexOf("analytics")+1,0,k);else order.push(k);}return {order,hidden:[...new Set(Array.isArray(v?.hidden)?v.hidden.filter(x=>keys.includes(x)&&x!=="roster"):[])],remember:v?.remember===true,last:keys.includes(v?.last)?v.last:null};}
 function move(order,id,step,allowed=keys){const out=[...order],visible=out.filter(x=>allowed.includes(x)),i=visible.indexOf(id),j=i+step;if(i<0||j<0||j>=visible.length)return out;const a=out.indexOf(id),b=out.indexOf(visible[j]);[out[a],out[b]]=[out[b],out[a]];return out;}
 function available(d){return !d.permissions||d.permissions.some(p=>AccessCore.can(p));}
 let device="pc",prefs=normalize(null),ready=false,restored=false;
 function visible(d){return available(d)&&!prefs.hidden.includes(d.id);}
 function apply(){const root=document.documentElement;for(const d of defs)if(!d.required)root.classList.toggle("workspace-hide-"+d.id,prefs.hidden.includes(d.id));const anchor=$("system-core"),parent=anchor.parentNode;for(const id of prefs.order){const d=defs.find(x=>x.id===id);for(const n of d.nodes)parent.insertBefore($(n),anchor);} parent.insertBefore(anchor,$("app-help").nextSibling||null); $("workspace-remember").checked=prefs.remember;}
 function save(next,{layout=true}={}){prefs=normalize(next);if(layout){apply();draw();if(typeof ModuleCore!=="undefined")ModuleCore.refreshTasks();}$("workspace-feedback").textContent=AccountsCore.setWorkspace(device,prefs)?"":"Настройки действуют в этой сессии: не удалось сохранить.";}
 function draw(){const list=$("workspace-list");list.replaceChildren();const allowed=prefs.order.filter(id=>available(defs.find(d=>d.id===id)));for(const [i,id] of allowed.entries()){const d=defs.find(x=>x.id===id),row=document.createElement("div"),label=document.createElement("label"),check=document.createElement("input"),title=document.createElement("span");row.className="workspace-row";check.type="checkbox";check.checked=!prefs.hidden.includes(id);check.disabled=!!d.required;title.textContent=d.name+(d.required?" · обязательно":"");label.append(check,title);row.append(label);check.addEventListener("change",()=>{if(!available(d)||d.required)return;const hidden=prefs.hidden.filter(x=>x!==id);if(!check.checked){hidden.push(id);if(d.id==="reports")$(d.detail).open=false;}save({...prefs,hidden,last:hidden.includes(prefs.last)?null:prefs.last});});for(const [step,txt,desc] of [[-1,"↑","Выше"],[1,"↓","Ниже"]]){const b=document.createElement("button");b.type="button";b.textContent=txt;b.setAttribute("aria-label",desc+": "+d.name);b.disabled=step<0?i===0:i===allowed.length-1;b.addEventListener("click",()=>save({...prefs,order:move(prefs.order,id,step,allowed)}));row.append(b);}list.append(row);}}
 function openTab(tab){if(!ready)return;const workspace=tab==="workspace";$("appearance-style-panel").hidden=workspace;$("appearance-workspace-panel").hidden=!workspace;$("appearance-tab-style").setAttribute("aria-pressed",String(!workspace));$("appearance-tab-workspace").setAttribute("aria-pressed",String(workspace));if(workspace)draw();}
 function refreshAccess(){if(ready){for(const d of defs)if(d.permissions)document.documentElement.classList.toggle("workspace-unavailable-"+d.id,!available(d));draw();}}
 function restore(){if(!ready||restored)return;restored=true;if(location.hash||new URL(location.href).searchParams.has("q"))return;const d=defs.find(x=>x.id===prefs.last);if(prefs.remember&&d&&visible(d))$(d.detail).open=true;}
 function init(){device=AppearanceCore.deviceClass(screen.width,screen.height);prefs=normalize(AccountsCore.getWorkspace(device));ready=true;apply();refreshAccess();$("appearance-tab-style").addEventListener("click",()=>openTab("style"));$("appearance-tab-workspace").addEventListener("click",()=>openTab("workspace"));$("workspace-remember").addEventListener("change",()=>save({...prefs,remember:$("workspace-remember").checked,last:$("workspace-remember").checked?prefs.order.find(id=>{const d=defs.find(x=>x.id===id);return visible(d)&&$(d.detail).open;})||null:null}));$("workspace-reset").addEventListener("click",()=>save(normalize(null)));for(const d of defs)$(d.detail).addEventListener("toggle",()=>{if(restored&&prefs.remember&&visible(d)&&$(d.detail).open&&prefs.last!==d.id)save({...prefs,last:d.id},{layout:false});});}
 return Object.freeze({normalize,move,init,restore,openTab,refreshAccess});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=WorkspaceCore;

// Notice Core 1.0: foreground only; no modification of server read state.
const NoticeCore=(()=>{
 const defaults=Object.freeze({popup:true,sound:false,tone:"soft",badge:true});
 function normalize(v){return {popup:typeof v?.popup==="boolean"?v.popup:defaults.popup,sound:typeof v?.sound==="boolean"?v.sound:defaults.sound,tone:v?.tone==="standard"?"standard":"soft",badge:typeof v?.badge==="boolean"?v.badge:defaults.badge};}
 function tracker(){let seen=new Set(),initialized={expiry:false,inbox:false};return {observe(expiry,inbox){let n=0;for(const [kind,items] of [["expiry",expiry],["inbox",inbox?.items]]){if(!Array.isArray(items))continue;for(const x of items){if(x?.id==null||x.read_at)continue;const key=kind+":"+x.id;if(!seen.has(key)){seen.add(key);if(initialized[kind])n++;}}initialized[kind]=true;}return n;},clear(){seen.clear();initialized={expiry:false,inbox:false};}};}
 const $=id=>document.getElementById(id);let prefs=normalize(null),device="pc",ready=false,ctx,timer,pending=0;const tracked=tracker();
 function apply(){$("notice-popup").checked=prefs.popup;$("notice-sound").checked=prefs.sound;$("notice-tone").value=prefs.tone;$("notice-badge").checked=prefs.badge;document.documentElement.classList.toggle("notice-badge-off",!prefs.badge);if(!prefs.popup)dismiss();}
 function save(next){prefs=normalize(next);apply();$("notice-feedback").textContent=AccountsCore.setNotificationPrefs(device,prefs)?"":"Не удалось сохранить настройки на устройстве.";}
 async function unlock(){try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return false;if(!ctx||ctx.state==="closed")ctx=new Audio();if(ctx.state!=="running")await ctx.resume();return ctx.state==="running";}catch{return false;}}
 function signal(){if(!ctx||ctx.state!=="running")return false;try{const t=ctx.currentTime,tones=prefs.tone==="standard"?[740,988]:[523,659];for(const [i,hz] of tones.entries()){const o=ctx.createOscillator(),g=ctx.createGain(),start=t+i*.13;o.type="sine";o.frequency.value=hz;g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(.075,start+.015);g.gain.exponentialRampToValueAtTime(.0001,start+.19);o.connect(g);g.connect(ctx.destination);o.start(start);o.stop(start+.2);}return true;}catch{return false;}}
 function dismiss(){pending=0;clearTimeout(timer);$("notice-toast").hidden=true;}
 function show(n){pending+=n;$("notice-toast-text").textContent="Новых служебных событий: "+pending+". Подробности в уведомлениях.";$("notice-toast").hidden=false;clearTimeout(timer);timer=setTimeout(dismiss,9000);}
 function clear(){tracked.clear();if(ready)dismiss();}
 function observe(expiry,inbox){if(!ready)return;const n=tracked.observe(expiry,inbox);if(!n||document.hidden||$("staff-inbox-launch").hidden)return;if(prefs.popup&&!document.querySelector("dialog[open]"))show(n);if(prefs.sound)signal();}
 function init(){device=AppearanceCore.deviceClass(screen.width,screen.height);prefs=normalize(AccountsCore.getNotificationPrefs(device));ready=true;apply();
 for(const k of ["popup","sound","badge"])$("notice-"+k).addEventListener("change",()=>{save({...prefs,[k]:$("notice-"+k).checked});if(k==="sound"&&prefs.sound)unlock().then(ok=>{if(prefs.sound&&!ok)$("notice-feedback").textContent="Браузер пока не разрешил звук. Нажмите «Прослушать сигнал»."});});
 $("notice-tone").addEventListener("change",()=>save({...prefs,tone:$("notice-tone").value}));$("notice-reset").addEventListener("click",()=>save(defaults));
 $("notice-test").addEventListener("click",async()=>{$("notice-feedback").textContent=await unlock()&&signal()?"Сигнал воспроизведён.":"Звук недоступен или заблокирован браузером.";});
 $("notice-toast-close").addEventListener("click",dismiss);$("notice-toast-open").addEventListener("click",()=>{dismiss();if(!$("staff-inbox-launch").hidden)$("staff-inbox-launch").click();});
 for(const type of ["pointerdown","touchend","keydown"])document.addEventListener(type,()=>{if(prefs.sound&&ctx?.state!=="running")void unlock();},{passive:true});
 document.addEventListener("visibilitychange",()=>{if(document.hidden)dismiss();});}
 return Object.freeze({normalize,tracker,init,observe,clear});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=NoticeCore;

// Support Core: private developer correspondence, no local storage and no staff grants.
const SupportCore=(()=>{
 const $=id=>document.getElementById(id);
 const allowed=()=>AccessCore.getRole()!=="guest"&&!AccountsCore.previewRole()&&AccountsCore.hasSession();
 const owner=()=>AccessCore.getRole()==="owner"&&!AccountsCore.previewRole();
 const rpc=(name,args={})=>AccountsCore.rpc("support_"+name,args);
 const el=(tag,txt)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n;};
 let selected=null,epoch=0,busy=false,available=false,approved=false,offset=0,flight=null,accountOffset=0,accountEpoch=0;
 const status=t=>{$("support-status").textContent=t;};
 function visible(){return $("support-dialog").open;}
 function reset(){epoch++;accountEpoch++;$("support-accounts-list").replaceChildren();selected=null;offset=0;$("support-list").replaceChildren();$("support-messages").replaceChildren();delete $("support-messages").dataset.signature;$("support-title-input").value="";$("support-body-input").value="";$("support-reply-input").value="";$("support-thread-title").textContent="";$("support-thread").hidden=true;}
 function close(){if(visible())$("support-dialog").close();reset();}
 function gate(){const ok=allowed();$("support-launch").hidden=!ok;$("support-module").hidden=false;$("support-module-member").hidden=!ok;$("support-module-guest").hidden=ok;$("support-new").hidden=!ok||owner()||!approved;$("support-approval-panel").hidden=!ok||!owner();if(!ok){close();badge(0);available=false;approved=false;accountEpoch++;$("support-accounts-list").replaceChildren();}return ok;}
 function badge(n){const count=Number(n);for(const id of ["support-badge","support-header-badge","support-module-badge"]){const b=$(id);b.hidden=!(count>0);b.textContent=count>99?"99+":String(count||0);}$("profile-launch").setAttribute("aria-label",count>0?"Профиль и настройки · новых обращений "+count:"Профиль и настройки");}
 function date(x){return new Date(x).toLocaleString("ru-RU");}
 function drawThreads(data){const root=$("support-list"),items=data.threads||[];root.replaceChildren();for(const t of items){const b=el("button");b.type="button";b.className="support-item";b.append(el("strong",t.subject+(t.unread?" · "+t.unread+" новых":"")),el("small",(owner()?t.author+" · ":"")+date(t.updated_at)));b.addEventListener("click",()=>{selected=t.id;offset=0;epoch++;$("support-reply-input").value="";$("support-thread").hidden=false;$("support-messages").replaceChildren();delete $("support-messages").dataset.signature;void refresh();});root.append(b);}if(!items.length)root.append(el("p","Обращений пока нет."));$("support-prev").disabled=offset===0;$("support-next").disabled=!data.has_more;}
 async function refresh(){if(!gate())return;if(flight)return flight;const g=epoch;flight=(async()=>{try{const data=await rpc("list",{p_offset:offset});if(g!==epoch||!allowed())return;available=true;approved=data.approved===true;badge(data.unread);$("support-new").hidden=!approved||owner();if(!visible())return;if(!approved){selected=null;$("support-thread").hidden=true;$("support-list").replaceChildren();$("support-messages").replaceChildren();delete $("support-messages").dataset.signature;status("Доступ к обращениям ожидает подтверждения разработчиком.");return;}drawThreads(data);status("");if(selected){const id=selected,detail=await rpc("read",{p_thread:id});if(g!==epoch||!allowed()||selected!==id||!visible())return;$("support-thread-title").textContent=detail.subject+(detail.app_version?" · v"+detail.app_version:"");$("support-thread").hidden=false;const root=$("support-messages"),sig=JSON.stringify(detail.messages);if(root.dataset.signature!==sig){root.replaceChildren();for(const m of detail.messages){const card=el("div");card.className="support-message";card.append(el("strong",m.author),el("small",date(m.created_at)),el("p",m.body));root.append(card);}root.dataset.signature=sig;}const ids=detail.messages.filter(m=>m.incoming&&!m.read_at).map(m=>m.id);if(ids.length){await rpc("ack",{p_thread:id,p_ids:ids});if(g===epoch&&allowed())badge(Math.max(0,Number(data.unread)-ids.length));}}}catch{if(g===epoch&&allowed()){available=false;if(visible())status("Нет связи с разделом обращений или серверный модуль ещё не установлен.");}}})().finally(()=>{flight=null;if(g!==epoch&&allowed()&&visible())void refresh();});return flight;}
 async function send(kind){if(!allowed()||!approved||busy)return;const create=kind==="create",input=$(create?"support-body-input":"support-reply-input"),body=input.value.trim(),subject=$("support-title-input").value.trim();if(!body||body.length>4000||(create&&(!subject||subject.length>120))||(!create&&!selected)){status("Заполните сообщение и тему.");return;}const g=epoch;busy=true;$("support-send").disabled=$("support-reply").disabled=true;try{const args=create?{p_subject:subject,p_body:body,p_version:INSTALLED_RELEASE.version}:{p_thread:selected,p_body:body};const result=await rpc(kind,args);if(g!==epoch||!allowed())return;input.value="";if(create){$("support-title-input").value="";selected=result.id;offset=0;$("support-thread").hidden=false;}status("Отправлено.");if(flight)await flight;if(g===epoch)await refresh();}catch(e){if(g===epoch)status(e.message||"Не удалось отправить. Текст сохранён в поле.");}finally{busy=false;$("support-send").disabled=$("support-reply").disabled=false;}}
 async function loadAccounts(){if(!owner()||!visible())return;const g=++accountEpoch,root=$("support-accounts-list");$("support-approval-status").textContent="Загрузка…";try{const data=await rpc("accounts",{p_query:$("support-account-search").value.trim(),p_offset:accountOffset});if(g!==accountEpoch||!owner()||!visible())return;root.replaceChildren();for(const a of data.accounts){const row=el("div");row.className="support-item";const b=el("button",a.approved?"Отозвать доступ":"Подтвердить");b.type="button";b.addEventListener("click",async()=>{if(!owner())return;b.disabled=true;try{await rpc("set_approval",{p_user:a.user_id,p_approved:!a.approved});await loadAccounts();}catch(e){$("support-approval-status").textContent=e.message;}finally{b.disabled=false;}});row.append(el("strong",a.nickname),el("small",a.approved?"Подтверждён":"Не подтверждён"),b);root.append(row);}if(!data.accounts.length)root.append(el("p","Аккаунты не найдены."));$("support-accounts-prev").disabled=accountOffset===0;$("support-accounts-next").disabled=!data.has_more;$("support-approval-status").textContent="";}catch(e){if(g===accountEpoch)$("support-approval-status").textContent=e.message||"Нет связи.";}}
 function init(){const open=()=>{if(!gate())return;ProfileShell.openSettings();if(!$("support-dialog").open)$("support-dialog").showModal();void refresh();if(owner()){accountOffset=0;void loadAccounts();}};$("support-launch").addEventListener("click",open);$("support-module-open").addEventListener("click",open);$("support-module").addEventListener("toggle",()=>{if($("support-module").open&&gate())void refresh();});$("support-close").addEventListener("click",close);$("support-dialog").addEventListener("close",reset);$("support-create-form").addEventListener("submit",e=>{e.preventDefault();void send("create");});$("support-reply-form").addEventListener("submit",e=>{e.preventDefault();void send("reply");});$("support-refresh").addEventListener("click",()=>void refresh());$("support-accounts-form").addEventListener("submit",e=>{e.preventDefault();accountOffset=0;void loadAccounts();});for(const [id,delta] of [["support-accounts-prev",-50],["support-accounts-next",50]])$(id).addEventListener("click",()=>{accountOffset=Math.max(0,accountOffset+delta);void loadAccounts();});for(const [id,delta] of [["support-prev",-25],["support-next",25]])$(id).addEventListener("click",()=>{offset=Math.max(0,offset+delta);epoch++;void refresh();});document.addEventListener("access-state-change",()=>{if(gate())void refresh();});SchedulerCore.register("support.refresh",{run:refresh,interval:30000,priority:2,allowed,resume:true});gate();void refresh();}
 return Object.freeze({init});
})();
/* END BUNDLED MODULES */
    CacheCore.configureReport(branch,path);
    function value(raw) {
      if(typeof raw==="string"&&/^[1-9]\d*$/.test(raw))return document.createTextNode(raw);
      const content = document.createDocumentFragment();
      const mean = /^\$\\color\{#3196A0\}\\text\{([\d\s,]+)\}\$/.exec(raw);
      if (mean) { const span = node("strong", mean[1]); span.className = "mean-value"; content.append(span); return content; }
      const rankMath = /^\$\\color\{#[0-9A-Fa-f]{6}\}\\text\{([^}]+)\}\$/.exec(raw);
      const rankText = rankMath ? rankMath[1] : raw;
      const rankClasses = {"Командир":"rank-command","Заместитель командира":"rank-deputy","Заместитель":"rank-deputy","Зам. ком.":"rank-deputy","Офицер":"rank-officer","Сержант":"rank-sergeant"};
      if (Object.hasOwn(rankClasses, rankText)) {
        const rankSpan = node("span", rankText);
        rankSpan.className = rankClasses[rankText];
        content.append(rankSpan);
        return content;
      }

      const player = /^(.*?)\[([^\]]+)\]\((https:\/\/warthunder\.com\/ru\/community\/userinfo\/\?nick=[^)]*)\)$/.exec(raw);
      if (player) {
        const link = node("a", decode(player[2]));
        link.href = player[3];
        content.append(player[1], link);
        return content;
      }
      const text = raw.replace(/^\*\*(.*)\*\*$/, "$1");
      if (text === "0" || text === "$\\color{gray}0$") { const zero = node("span", "0"); zero.className = "zero"; content.append(zero); return content; }
      // Оба варианта формулы берутся из отчёта: итог СБ и знаковая разница в аналитике.
      const color = /\$\\color\{(red|green)\}(?:\{([+-]?\d+)\}|([+-]?\d+))\$/g;
      let start = 0;
      for (const match of text.matchAll(color)) {
        const number = node("span", match[2] ?? match[3]);
        number.className = match[1];
        content.append(decode(text.slice(start, match.index)), number);
        start = match.index + match[0].length;
      }
      content.append(decode(text.slice(start)));
      if (/^\*\*.*\*\*$/.test(raw)) { const strong = node("strong"); strong.append(content); content.append(strong); }
      return content;
    }

    // Build the legend from the same public badges, activity labels and
    // permission-checked mark definitions used by the roster.
    function initRosterHelp(){
      const get=id=>document.getElementById(id);
      const help=get("app-help"),staff=get("help-staff");
      function entry(symbol,label,description="",kind=""){
        const li=node("li"),sign=node("span",symbol),body=node("div");
        sign.setAttribute("aria-hidden","true");
        if(kind){sign.className="help-rank";sign.dataset.kind=kind;}
        body.append(node("b",label));
        if(description)body.append(". "+description);
        li.append(sign,body);
        return li;
      }
      const filters={
        active:"Есть хотя бы один бой в РБ или СБ.",
        idle:"Оба счётчика остались без изменений.",
        sb:"В СБ сыграно больше боёв, чем в РБ.",
        rb:"В РБ сыграно больше боёв, чем в СБ.",
        noSB:"В СБ ноль боёв, в РБ может быть любой результат.",
        new:"Участники со значком новичка.",
        unknown:"Не удалось посчитать прирост хотя бы в одном режиме.",
        warning:"Участники с предупреждением за месяц без боёв.",
        review:"Участники на рассмотрении за два месяца без боёв."
      };
      const staffLabels={promote:"Рекомендация повысить",demote:"Рекомендация понизить",exclude:"Рекомендация исключить",tag:"Служебная отметка"};
      function sync(){
        const marks=StaffCore.markLegend();
        staff.hidden=!marks.length;
        if(staff.hidden)staff.open=false;
        get("help-staff-list").replaceChildren(...marks.map(m=>entry(m.symbol,staffLabels[m.key]||m.label)));
        get("help-replies").hidden=AccessCore.getRole()==="guest"||get("support-launch").hidden;
        get("help-balance").hidden=!AccessCore.can("monitor");
        get("help-insights").hidden=!AccessCore.can("monitor")||!AccessCore.can("charts");
        get("help-insights-trends").hidden=!AccessCore.can("history");
        const sections=[["help-history-list","history"],["help-archive","archive"],["help-calendar","calendar"],["help-chart","profile"]];
        for(const [id,permission] of sections)get(id).hidden=!AccessCore.can(permission);
        get("help-history").hidden=sections.every(([id])=>get(id).hidden);
      }
      let ready=false;
      function populate(){
        if(!help.open)return;
        if(!ready){
          get("help-rank-list").replaceChildren(...RosterCore.rankIcons.map(m=>entry(m.symbol,m.label,"",m.key)));
          get("help-filter-list").replaceChildren(...Object.entries(DataCore.activityLabels).filter(([key])=>key).map(([key,title])=>{
            const split=title.indexOf(" ");
            return entry(title.slice(0,split),title.slice(split+1),filters[key]);
          }));
          ready=true;
        }
        sync();
      }
      help.addEventListener("toggle",populate);
      for(const event of ["access-state-change","staff-refresh-view"])document.addEventListener(event,()=>{if(ready)sync();});
      populate();
    }

    function createRosterIcon(mark){
      const icon=node("button",mark.symbol);icon.type="button";icon.className="roster-nick-icon";icon.dataset.kind=mark.key;icon.title=mark.label;icon.setAttribute("aria-label",mark.label);icon.setAttribute("aria-expanded","false");
      const label=node("span",mark.label);label.className="roster-icon-label";label.hidden=true;
      icon.addEventListener("click",()=>{label.hidden=!label.hidden;icon.setAttribute("aria-expanded",String(!label.hidden));});
      icon.addEventListener("keydown",event=>{if(event.key==="Escape"){label.hidden=true;icon.setAttribute("aria-expanded","false");}});
      return {icon,label};
    }
    function renderRosterIdentity(root,row){
      const identity=RosterCore.rowIdentity(row),mark=RosterCore.rankIcon(row),{icon,label}=createRosterIcon(mark);
      const source=String(row[0]),joined=mark.key==="new"?DataCore.membershipDate(row):null;
      const display=source.replace(/^🆕\s*(?:с \d{2}\.\d{2}\.\d{4} )?/u,"");
      if(joined){
        const date=node("time","с "+joined);
        date.className="roster-joined";
        date.dateTime=joined.split(".").reverse().join("-");
        date.title="В полку с "+joined;
        date.setAttribute("aria-label",date.title);
        root.replaceChildren(icon,date," ",value(display),label);
      }else root.replaceChildren(icon,value(display),label);
      StaffCore.decorate(root,identity.nick,identity.rank==="Зам. ком."?"Заместитель командира":identity.rank);
      return identity.nick;
    }

    function cell(row, tag, raw) {
      const result = node(tag);
      result.append(value(raw));
      row.append(result);
      return result;
    }

    function benchmark(row) {
      const p = node("p");
      p.className = "average";
      const numbers = node("strong");
      if (row[6]) numbers.append("РБ\u00a0", value(row[6]), " · СБ\u00a0");
      numbers.append(value(row[7]));
      p.append(value(row[0]), numbers);
      return p;
    }

    function averageCard(row, headings) {
      const article = node("article"); article.className = "average average-card"; article.id = "itogi";
      article.append(node("h2", neutralText(row[0].replace(/^\*\*(.*)\*\*$/, "$1"))));
      const table = node("table"); table.className = "small";
      const head = table.createTHead().insertRow();
      const dates = headings.slice(2, 6).map(h => h.label.replace(/ (?:РБ|СБ)$/, ""));
      for (const title of ["Режим", dates[0] === dates[1] ? dates[0] : "Первый замер", dates[2] === dates[3] ? dates[2] : "Второй замер", "За период"]) cell(head, "th", title).scope = "col";
      const body = table.createTBody();
      for (const [i, mode] of ["РБ", "СБ"].entries()) {
        const tr = body.insertRow(); cell(tr, "th", mode).scope = "row";
        for (const j of [2+i, 4+i, 6+i]) cell(tr, "td", row[j]);
      }
      article.append(table); return article;
    }

    function shortCard(cells, report, expanded) {
      const article = node("article"); article.className = "short-card";
      const identity = node("div"); identity.className = "short-identity";
      const nick = node("h2"); renderRosterIdentity(nick,cells);
      const rank = node("div"); rank.className = "rank"; rank.append(value(cells[1]));
      identity.append(nick, rank); article.append(identity);
      for (const [index, mode] of [[6,"РБ"],[7,"СБ"]]) {
        const item = node("div"); item.className = "short-stat "+(index===6?"stat-rb":"stat-sb");
        const caption = node("small", mode); caption.className = mode === "РБ" ? "mode-rb" : "mode-sb";
        const number = node("strong"); number.append(value(cells[index]));
        item.append(caption, number); article.append(item);
      }
      const toggle = node("button", "⌄"); toggle.type = "button"; toggle.className = "expand-player";
      toggle.setAttribute("aria-label","Показать замеры участника");
      toggle.setAttribute("aria-expanded","false");
      const key = cells[0]; const panel = node("div"); panel.className = "player-extra"; panel.hidden = true;
      function setOpen(open) {
        panel.hidden = !open; toggle.textContent = open ? "⌃" : "⌄";
        toggle.setAttribute("aria-expanded",String(open)); toggle.setAttribute("aria-label",open?"Скрыть замеры участника":"Показать замеры участника");
        if (open) { expanded.add(key); if (!panel.hasChildNodes()) { const full = card(cells,report,true); panel.append(...full.children); } }
        else expanded.delete(key);
      }
      toggle.addEventListener("click",()=>setOpen(panel.hidden));
      article.append(toggle); const ratio=playerBar(cells); if(ratio)article.append(ratio); article.append(panel); setOpen(expanded.has(key));
      return article;
    }

    function card(cells,report,detailsOnly=false) {
      const {headings}=report;
      const article = node("article");
      if(!detailsOnly){
      const heading = node("div");
      heading.className = "player-heading";
      const nick = node("h2"); renderRosterIdentity(nick,cells);
      const rank = node("span"); rank.className = "rank"; rank.append(value(cells[1]));
      heading.append(nick, rank);
        article.append(heading);
      }
      const table = node("table"); table.className = "small";
      const head = table.createTHead().insertRow();
      const dates = headings.slice(2, 6).map(h => h.label.replace(/ (?:РБ|СБ)$/, ""));
      const sameDates = [dates[0] === dates[1], dates[2] === dates[3]];
      const first = DataCore.measurementStart(report,cells) || (sameDates[0] ? dates[0] : "Первый замер");
      const second = sameDates[1] ? dates[2] : "Второй замер";
      for (const title of ["Режим", first, second, "За период"]) cell(head, "th", title).scope = "col";
      const body = table.createTBody();
      for (const [i, mode] of ["РБ", "СБ"].entries()) {
        const row = body.insertRow();
        const modeCell = cell(row, "th", mode); modeCell.scope = "row"; modeCell.className = mode === "РБ" ? "mode-rb" : "mode-sb";
        for (const [period, index] of [2 + i, 4 + i].entries()) {
          const td = cell(row, "td", cells[index]);
          if (!sameDates[period]) {
            const date = node("small", dates[index - 2]); date.className = "date";
            td.prepend(date);
          }
        }
        cell(row, "td", cells[6 + i]);
      }
      article.append(table); if(document.documentElement.dataset.access==="member"&&moduleEnabled("profile")&&moduleEnabled("charts")&&moduleEnabled("monitor")){const b=node("button","Статистика участника");b.type="button";b.className="refine-player-link";b.addEventListener("click",()=>{const group=document.getElementById("member-analytics"),section=document.getElementById("module-profile");if(!group||!section||!moduleEnabled("profile")||!moduleEnabled("charts")||!moduleEnabled("monitor")||document.documentElement.dataset.access!=="member")return;group.open=true;section.open=true;ModuleCore.refreshTasks();const select=document.getElementById("profile-select"),search=document.getElementById("profile-search");const nick=decode((cells[0].match(/\[([^\]]+)\]/)||[])[1]||cells[0]);if(!search||!select)return;search.value=nick;const choose=()=>{if(document.documentElement.dataset.access!=="member"||!section.open)return;search.dispatchEvent(new Event("input"));if(select.value!==nick&&[...select.options].some(o=>o.value===nick)){select.value=nick;select.dispatchEvent(new Event("change"));}};choose();section.scrollIntoView({block:"start"});});article.append(b);} const ratio=!detailsOnly&&playerBar(cells); if(ratio)article.append(ratio);
      if (headings.length > 8) {
        const more = node("details");
        more.append(node("summary", "Показатели активности"));
        const list = node("dl");
        for (let i = 8; i < headings.length; i++) {
          const field = node("dd"); field.append(value(cells[i]));
          list.append(node("dt", headings[i].label), field);
        }
        more.append(list); article.append(more);
      }
      return article;
    }

    function rankGroup(row) {
      if(!order)return RosterCore.defaultGroup(row);
      const rank = RosterCore.rowIdentity(row).rank;
      return /^(Командир|Заместитель|Зам\. ком\.)/.test(rank) ? "Командование" : ({"Офицер":"Офицеры","Сержант":"Сержанты","Рядовой":"Рядовые"}[rank] || rank);
    }
    function groupRanks(){return !order||order.startsWith("звание-");}
    function headerOrder(heading,index){
      if(index===0)return "alphabet";
      return heading.field+(order===heading.field+"-убывание"?"-возрастание":"-убывание");
    }
    function syncHeaders(table,headings){
      if(!table?.tHead)return;
      Array.from(table.tHead.rows[0].cells).forEach((th,i)=>{
        const h=headings[i],a=th.firstElementChild,next=headerOrder(h,i);
        const active=i===0?order==="alphabet":order===h.field+"-убывание"||order===h.field+"-возрастание";
        if(active)th.setAttribute("aria-sort",order.endsWith("-убывание")?"descending":"ascending");
        else th.removeAttribute("aria-sort");
        const href=viewLink(next);
        if(a.href!==href)a.href=href;
        if(a.dataset.order!==next)a.dataset.order=next;
        const label=h.label+" · "+(i===0?"по алфавиту":next.endsWith("-убывание")?"по убыванию":"по возрастанию");
        if(a.title!==label)a.title=label;
      });
    }

    function playerBar(row,part="both") {
      if(!moduleEnabled("ratios"))return null;
      const a=battleNumber(row[6]),b=battleNumber(row[7]);if(a===null||b===null)return null;
      const bar=node("div");bar.className="player-ratio";bar.setAttribute("role","img");bar.setAttribute("aria-label","РБ: "+a+", СБ: "+b);
      if(a+b>0)for(const [n,c] of [[a,"rb"],[b,"sb"]]) {
        if(part!=="both"&&part!==c)continue;
        const span=node("span");span.className=c;span.style.width=100*n/(a+b)+"%";if(part==="sb")span.style.marginLeft="auto";bar.append(span);
      }
      return bar;
    }
    function contribution(rows,index,limit=3) {
      const known=rows.map(row=>({row,n:battleNumber(row[index])})).filter(entry=>entry.n!==null);
      const total=known.reduce((sum,entry)=>sum+entry.n,0);
      const nick=row=>decode((row[0].match(/\[([^\]]+)\]/)||[])[1]||row[0]);
      const leaders=known.filter(entry=>entry.n>0).map(entry=>({...entry,nick:nick(entry.row)}))
        .sort((a,b)=>b.n-a.n||a.nick.localeCompare(b.nick,"ru")||(a.nick<b.nick?-1:a.nick>b.nick?1:0))
        .slice(0,limit);
      return {total,known:known.length,leaders:leaders.map(entry=>({...entry,percent:100*entry.n/total}))};
    }
    // Distances between dates, consistent with the pace comparison (no inclusive +1).
    function periodInfo(from,to){
      const iso=d=>String(d||"").split(".").reverse().join("-");
      const a=iso(from),b=iso(to);
      const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
      if(!valid(a)||!valid(b)||b<=a)return {range:"Даты не указаны",short:"—",days:null,duration:""};
      const days=(Date.parse(b)-Date.parse(a))/86400000;
      const word=days%100>=11&&days%100<=14?"дней":days%10===1?"день":[2,3,4].includes(days%10)?"дня":"дней";
      const full=a.slice(0,4)!==b.slice(0,4);
      const short=(full?from:from.slice(0,5))+"–"+(full?to:to.slice(0,5));
      return {range:from+" – "+to,short,days,duration:days+" "+word};
    }
    function reportPeriod(report){
      const date=i=>report.headings[i].label.replace(/ РБ$/,"");
      return periodInfo(date(2),date(4));
    }
    function reportCoverage(rows){
      let rb=0,sb=0,both=0;
      for(const row of rows){
        const r=battleNumber(row[6])!==null,s=battleNumber(row[7])!==null;
        if(r)rb++;if(s)sb++;if(r&&s)both++;
      }
      return {rb,sb,both,count:rows.length};
    }
    function averageBasis({rb,sb,both,count}){
      return rb===both&&sb===both
        ?"Среднее за период рассчитано по игрокам с двумя замерами ("+both+" из "+count+")."
        :"Для среднего учтены игроки с двумя замерами в каждом режиме. РБ — "+rb+" из "+count+", СБ — "+sb+" из "+count+".";
    }
    // Same population and missing-data convention as the Discord card, without sorting leaders.
    function attentionReason(row,rank,marks=[]){
      const rb=battleNumber(row[6]),sb=battleNumber(row[7]);
      if(rb===null||sb===null){
        const label=rb===null&&sb===null?"РБ и СБ":rb===null?"РБ":"СБ";
        return {kind:"missing",text:"Нет пары замеров "+label+". Сверить счётчики."};
      }
      if(rank!=="Рядовой"||marks.some(m=>m==="leave"||m==="exemption")||sb>0)return null;
      const note=activityMatch(row,"new")?" Новый участник. Уточнить дату вступления.":"";
      return rb===0?{kind:"idle",text:"РБ 0 · СБ 0. Уточнить причину отсутствия."+note}:
        {kind:"sim",text:"РБ "+rb+" · СБ 0. Уточнить планы по СБ."+note};
    }
    // Compare the same players over both complete intervals. Rank by
    // change in battles/day, so a return from zero never produces infinity.
    function playerProgress(result,mode="total"){
      if(result?.state!=="ready"||!(result.d1>0&&result.d2>0))return null;
      const gain=[],drop=[];let flat=0;
      for(const row of result.rows){
        const prev=mode==="sb"?row.oldSB:mode==="rb"?row.oldRB:row.prev;
        const next=mode==="sb"?row.sb:mode==="rb"?row.rb:row.next;
        const shift=next*result.d1-prev*result.d2;
        if(!shift){flat++;continue;}
        const change=shift/result.d1/result.d2;
        (shift>0?gain:drop).push({nick:row.nick,old:prev/result.d1,now:next/result.d2,change});
      }
      const sort=(a,b)=>Math.abs(b.change)-Math.abs(a.change)||a.nick.localeCompare(b.nick,"ru");
      return {gain:gain.sort(sort),drop:drop.sort(sort),flat};
    }
    function paceConclusion(comparison){
      if(!comparison)return "";
      const [all,sb,rb]=comparison.pace;
      const [before,now]=comparison.pair;
      const zero=all.old===0;
      const phrase=zero?(all.now===0?"За оба периода нет боёв.":"В прошлом периоде боёв не было."):
        all.change==="0%"?"Темп полка почти не изменился.":
        "Темп полка "+(all.diff>0?"вырос":"снизился")+" на "+all.change.replace(/^[+−]/,"")+".";
      const move=all.diff>0?" Больше всего прибавили в ":" Сильнее всего упал темп в ";
      const leader=all.diff>0?(sb.diff>rb.diff?"СБ":"РБ"):(sb.diff<rb.diff?"СБ":"РБ");
      const why=!zero&&all.change!=="0%"&&Math.abs(sb.diff-rb.diff)>.005?move+leader+".":"";
      const basis=" Боёв в день на игрока — "+reportNumber(all.old,2)+" → "+reportNumber(all.now,2)+".";
      const old=before.knownSB<before.count||before.knownRB<before.count;
      const current=now.knownSB<now.count||now.knownRB<now.count;
      return {text:phrase+why+basis,partial:old||current};
    }
    function squadBrief(rows,days){
      const modes={rb:{known:0,total:0},sb:{known:0,total:0}};
      const activity={active:0,idle:0,unknown:0};
      for(const row of rows){
        const rb=battleNumber(row[6]),sb=battleNumber(row[7]);
        if(rb!==null){modes.rb.known++;modes.rb.total+=rb;}
        if(sb!==null){modes.sb.known++;modes.sb.total+=sb;}
        if(rb===null||sb===null)activity.unknown++;
        else if(rb+sb>0)activity.active++;
        else activity.idle++;
      }
      const averages=InsightsCore.reportAverages({...modes,count:rows.length});
      const total=averages.total===null?null:modes.rb.total+modes.sb.total;
      return {total,averages,activity,modes,perDay:total!==null&&days>0?total/days:null};
    }
    function renderSquadBrief(report,p){
      const root=document.getElementById("squad-brief");
      root.replaceChildren();
      root.hidden=true;
      if(document.documentElement.dataset.access!=="member")return;
      const stats=moduleEnabled("statistics"),monitor=moduleEnabled("monitor");
      if(!stats&&!monitor)return;
      const {total,averages,activity,modes,perDay}=squadBrief(report.players,p.days);
      const make=(tag,cls,text)=>{const e=node(tag,text);e.className=cls;return e;};
      const header=make("div","brief-head");
      header.append(node("strong","Сводка полка"));
      if(stats&&moduleEnabled("copy")){
        const button=make("button","brief-report","Отчёт для Discord");
        button.type="button";
        button.addEventListener("click",()=>{
          if(!moduleEnabled("copy")||document.documentElement.dataset.access!=="member")return;
          document.getElementById("module-statistics").open=true;
          ModuleCore.refreshTasks();
          const item=document.getElementById("competitive-report");
          if(!item)return;
          const heading=item.querySelector("h3");
          heading.tabIndex=-1;
          heading.focus({preventScroll:true});
          item.scrollIntoView({block:"start"});
        });
        header.append(button);
      }
      root.append(header);
      if(stats){
        const metrics=make("div","brief-metrics");
        for(const [key,label,value,digits] of [
          ["total","Боёв за период",total,0],["pace","В день по полку",perDay,1],["mean","На игрока",averages.total,2]
        ]){
          const box=make("div","brief-"+key);
          box.append(node("small",label),node("strong",reportNumber(value,digits)));
          metrics.append(box);
        }
        root.append(metrics);
        const modesBox=make("div","brief-modes");
        for(const [mode,label] of [["sb","СБ"],["rb","РБ"]]){
          const m=modes[mode],side=make("div","brief-mode-"+mode);
          side.append(node("b",label+"  "+reportNumber(m.known?m.total:null)));
          if(total>0&&moduleEnabled("charts"))side.append(node("span",reportNumber(m.total*100/total,1)+"%"));
          modesBox.append(side);
        }
        root.append(modesBox);
        if(total>0&&moduleEnabled("charts")){
          const strip=make("div","brief-split"),part=node("span");
          strip.setAttribute("aria-hidden","true");
          part.style.width=(100*modes.sb.total/total)+"%";strip.append(part);root.append(strip);
        }
        const note=total===null?"Для общего итога нужны данные по обоим режимам.":
          "На игрока — за период по всему составу ("+averages.count+"), как в отчёте.";
        const partial=averages.partial?" Учтены доступные результаты. СБ "+modes.sb.known+"/"+averages.count+", РБ "+modes.rb.known+"/"+averages.count+".":"";
        root.append(make("p","brief-note",note+partial));
      }
      if(monitor){
        const group=make("div","brief-groups");
        group.setAttribute("role","group");
        group.setAttribute("aria-label","Показать участников по активности за период");
        for(const [key,label] of [["active","Играли"],["idle","Без боёв"],["unknown","Нет сравнения"]]){
          const n=activity[key],b=make("button","brief-group");
          b.type="button";b.dataset.activity=key;
          b.setAttribute("aria-label",label+" — "+n+(n?". Показать участников":""));
          b.disabled=n===0;
          b.append(node("strong",String(n)),node("span",label));
          group.append(b);
        }
        root.append(group);
        if(activity.unknown)root.append(make("p","brief-note","Без сравнения — нет пары замеров хотя бы в одном режиме. Это не ноль боёв."));
      }
      root.hidden=false;
    }
    function showPeriod(report){
      const p=reportPeriod(report),coverage=reportCoverage(report.players);
      const brief=document.getElementById("analytics-period"),title=node("div");
      title.className="period-top";
      title.append(node("strong",p.range),node("span",p.duration?p.duration+" между замерами":""));
      brief.replaceChildren(title,node("p","Бои за период — разница счётчиков на эти даты. РБ — реалистичные бои, СБ — симуляторные."));
      brief.hidden=false;
      renderSquadBrief(report,p);
      document.getElementById("table-period").replaceChildren(node("b",p.range+" · "),node("span","Под датами — все бои к дате замера. В графе «За период» — прирост. 0 — боёв не было, прочерк — нет сравнения. "+averageBasis(coverage)));
      document.getElementById("rank-period").textContent=p.range+".";
    }
    function competitiveModel(rows){
      const sb=contribution(rows,7,Infinity),rb=contribution(rows,6,Infinity);
      const top=m=>({...m,leaders:m.leaders.slice(0,5)});
      return {sb,rb,summary:{sb:top(sb),rb:top(rb),count:rows.length}};
    }
    const percentFormat=new Intl.NumberFormat("ru-RU",{minimumFractionDigits:1,maximumFractionDigits:1});
    const reportFormats=[0,1,2].map(maximumFractionDigits=>new Intl.NumberFormat("ru-RU",{maximumFractionDigits}));
    const reportNumber=(n,d=0)=>n===null?"—":reportFormats[d].format(n);
    function contributionPanel(rows,model=competitiveModel(rows),dates="") {
      const li=node("li");li.className="analytics-visual leaders-panel";
      li.append(node("h3","Лидеры СБ и активность РБ"+(dates?" · "+dates:"")));
      const layout=node("div");layout.className="leaders-layout";
      for(const [label,cls] of [["🟡 ТОП-5 СБ","sb"],["🔴 Активность РБ","rb"]]) {
        const {total,known,leaders}=model[cls];
        const group=node("section");group.className="leader-group competition-"+cls;
        const heading=node("div");heading.className="leader-heading";
        heading.append(node("h4",label),node("small","Всего: "+(known?total.toLocaleString("ru-RU"):"—")));group.append(heading);
        if(!leaders.length)group.append(node("p","Нет известных боёв за период."));
        else {
          const table=node("table");table.className="leaders-table";
          const head=table.createTHead().insertRow();
          for(const label of [cls==="rb"?"":"№","Участник","Бои","Доля боёв"]) {const th=node("th",label);th.scope="col";head.append(th);}
          const body=table.createTBody();
          function appendLeader(entry,i){
            const tr=body.insertRow();const mark=node("td",i<5?(cls==="rb"?"❗":"⚑ "+String(i+1)):String(i+1));mark.className=cls==="rb"?"competition-mark-rb":"competition-mark-sb";tr.append(mark);
            const player=node("td");const link=value(entry.row[0]).querySelector("a");if(link)player.append(link);else player.textContent=entry.nick;tr.append(player);
            tr.append(node("td",entry.n.toLocaleString("ru-RU")));
            const share=node("td",percentFormat.format(entry.percent)+"%");share.className="mode-"+cls;tr.append(share);
          }
          leaders.slice(0,5).forEach(appendLeader);
          group.append(table);
          if(leaders.length>5){
            const toggle=node("button");toggle.type="button";toggle.className="leaders-expand";
            const update=expanded=>{
              toggle.setAttribute("aria-expanded",String(expanded));
              toggle.textContent=expanded?"Свернуть до 5":"Показать всех активных ("+leaders.length+")";
              if(expanded&&body.rows.length===5){
                for(let i=5;i<leaders.length;i++)appendLeader(leaders[i],i);
              }else for(let i=5;i<body.rows.length;i++)body.rows[i].hidden=!expanded;
            };
            toggle.addEventListener("click",()=>update(toggle.getAttribute("aria-expanded")!=="true"));
            update(false);group.append(toggle);
          }
        }
        layout.append(group);
      }
      li.append(layout,node("small","В списке только те, кто сыграл хотя бы один бой в режиме. Доля показывает вклад игрока в общее число боёв режима. В рейтинг идёт только СБ."));return li;
    }
    function periodComparison(report,summary,previous){
      const group=node("div");group.className="period-compare";
      const grid=node("div");grid.className="period-grid";
      group.append(node("h4","Среднее на игрока за весь период"),grid);
      const current=InsightsCore.reportAverages(summary),now=reportPeriod(report);
      const points=previous.slice(-1).map(p=>[p,periodInfo(p.from,p.to),"Предыдущий"]);
      points.push([current,now,"Текущий"]);
      for(const [p,period,label] of points){
        const section=node("section");
        const average=node("div");
        average.append(node("strong",reportNumber(p.total,2)),node("span","на игрока"));
        section.append(node("small",label+" период"+(period.duration?" · "+period.duration:"")),
          node("b",period.range),average,node("small","СБ "+reportNumber(p.sb,2)+" · РБ "+reportNumber(p.rb,2)+" · Состав "+p.count));
        grid.append(section);
      }
      const total=current.total===null?null:summary.sb.total+summary.rb.total;
      const explanation=total===null?"Для итога нужны данные обоих режимов.":
        "Делим бои на весь состав · "+reportNumber(total)+" ÷ "+current.count+" = "+reportNumber(current.total,2)+".";
      const covered=reportCoverage(report.players);
      group.append(node("p",explanation+(current.partial?" Без полного сравнения — "+(covered.count-covered.both)+". Эти игроки входят в расчёт среднего.":" Учитываем и тех, кто не играл.")));
      if(points.length===2&&points.every(([p,period])=>p.total!==null&&period.days)){
        const daily=points.map(([p,period])=>reportNumber(p.total/period.days,2));
        group.append(node("p","В среднем за день на игрока · "+daily[0]+" → "+daily[1]+". На графике каждая точка показывает весь период."));
      }
      return group;
    }
    // Keep the entire end-of-period roster in the denominator, even with partial coverage.
    function comparisonModel(report,summary,previous){
      const last=previous.at(-1),start=report.headings[2]?.label?.split(" ")[0];
      if(!last?.sums||last.to!==start)return null;
      const periods=[periodInfo(last.from,last.to),reportPeriod(report)];
      if(periods.some(p=>!p.days))return null;
      const pair=[last.sums,summary].map(({rb,sb,count},i)=>{
        if(!count||!rb.known||!sb.known)return null;
        const total=rb.total+sb.total,days=periods[i].days;
        return {...periods[i],count,total,sb:sb.total,rb:rb.total,knownSB:sb.known,knownRB:rb.known,
          mean:total/count,share:total?100*sb.total/total:null,
          daily:{total:total/count/days,sb:sb.total/count/days,rb:rb.total/count/days}};
      });
      if(pair.includes(null))return null;
      const [a,b]=pair;
      const signed=(v,d=0)=>Math.abs(v)<.5*10**(-d)?"0":(v>0?"+":"−")+reportNumber(Math.abs(v),d);
      const pace=[["total","Все бои"],["sb","СБ"],["rb","РБ"]].map(([key,title])=>{
        const old=a.daily[key],now=b.daily[key],diff=now-old;
        const change=old?signed(100*diff/old,1)+"%":now?"с нуля":"0%";
        return {key,title,old,now,diff,change};
      });
      const totals=[["total","Всего боёв"],["sb","Бои в СБ"],["rb","Бои в РБ"],["mean","На игрока"],["share","Доля СБ"]].map(([key,title])=>{
        const share=key==="share",d=share?1:key==="mean"?2:0;
        const format=n=>n===null?"—":reportNumber(n,d)+(share?"%":"");
        const diff=a[key]===null||b[key]===null?null:b[key]-a[key];
        return {key,title,old:format(a[key]),now:format(b[key]),diff,change:diff===null?"—":signed(diff,d)+(share?" п. п.":"")};
      });
      const coverage=p=>p.knownRB===p.knownSB?p.knownRB+"/"+p.count:"СБ "+p.knownSB+"/"+p.count+", РБ "+p.knownRB+"/"+p.count;
      const note="Известен прирост боёв · "+coverage(a)+" → "+coverage(b);
      const basis="Среднее рассчитано на весь состав каждого периода.";
      const text=[".3BEPb. · Сравнение активности",...pair.map((p,i)=>(i?"Сейчас":"Раньше")+" · "+p.range+" · "+p.duration+" · состав "+p.count),
        "","Боёв на игрока в день",...pace.map(r=>r.title+" · "+reportNumber(r.old,2)+" → "+reportNumber(r.now,2)+" ("+r.change+")"),
        "","За весь период",...totals.map(r=>r.title+" · "+r.old+" → "+r.now+" ("+r.change+")"),"",note,basis].join("\n");
      return {pair,pace,totals,note,basis,text};
    }
    function competitiveReport(report,summary=competitiveModel(report.players).summary,previous=[]) {
      const {sb,rb,count}=summary,fmt=reportNumber;
      const averages=InsightsCore.reportAverages(summary);
      const comparable=rb.known>0&&sb.known>0,total=comparable?rb.total+sb.total:null;
      const pct=(n,den)=>den>0?fmt(100*n/den,1)+"%":"—";
      const from=report.headings[2].label.replace(/ РБ$/,""),to=report.headings[4].label.replace(/ РБ$/,"");
      const nick=s=>String(s).replace(/[\r\n]/g," ").replace(/@/g,"@\u200b");
      const lines=["🏆 .3BEPb. — ИТОГИ ПЕРИОДА",from+" — "+to,"👥 Участников: "+count,"","⚔️ БОЕВАЯ АКТИВНОСТЬ","Всего сыграно боёв: "+fmt(total)];
      if(total>0){const gold=Math.round(10*sb.total/total);lines.push("🟨".repeat(gold)+"🟥".repeat(10-gold));}
      for(const [label,color,m,average] of [["СБ","🟡",sb,averages.sb],["РБ","🔴",rb,averages.rb]]){
        lines.push("",color+" "+label+" — "+fmt(m.known?m.total:null)+" боёв ("+pct(m.total,total)+")",
          "Среднее число боёв на игрока: "+fmt(average,2));
      }
      lines.push("","Оба режима в среднем на игрока: "+fmt(averages.total,2));
      if(previous.length){
        lines.push("","Динамика среднего на игрока · весь состав","В скобках — число игроков. Первая строка — за период, вторая — за день.");
        for(const p of [...previous,{from,to,...averages}]){
          lines.push(p.from+" – "+p.to+" ("+p.count+"): всего "+fmt(p.total,2)+" · СБ "+fmt(p.sb,2)+" · РБ "+fmt(p.rb,2)+(p.partial?" (неполные данные)":""));
          const period=periodInfo(p.from,p.to);
          if(period.days&&p.total!==null)lines.push("   "+period.duration+" между замерами · на игрока в день "+fmt(p.total/period.days,2));
        }
      }
      if(comparable&&sb.total!==rb.total)lines.push("", "📈 Разница: "+(sb.total>rb.total?"СБ":"РБ")+" +"+fmt(Math.abs(sb.total-rb.total))+" боёв");
      for(const [label,m] of [["СБ",sb],["РБ",rb]]){
        lines.push("","━━━━━━━━━━━━━━━━━━━━",label==="СБ"?"🏆 ТОП-5 СБ":"🔴 АКТИВНОСТЬ РБ");
        if(!m.leaders.length)lines.push("Нет известных боёв за период.");
        m.leaders.forEach((p,i)=>lines.push((label==="СБ"?"🟩⚑ "+(i+1)+". ":"❗ ")+nick(p.nick)+" — "+fmt(p.n)+" боёв за период"));
      }
      lines.push("","━━━━━━━━━━━━━━━━━━━━","Замеры: СБ "+sb.known+"/"+count+" · РБ "+rb.known+"/"+count,
        "Замеры показывают, у скольких игроков известен прирост в каждом режиме. Проценты — доля боёв.",
        "ТОП — только СБ. РБ — статистика активности, не рейтинг. Знак ❗ не является наказанием.",
        "Сумму известных боёв делим на весь состав, включая участников без боёв. У новичков период может быть короче.");
      return lines.join("\n");
    }
    // One self-contained, locally generated image for the visible report and Discord export.
    function competitiveCard(report,summary=competitiveModel(report.players).summary,description=competitiveReport(report,summary),canvas=node("canvas"),previous=[],charts=true,comparison=null) {
      const {sb,rb,count}=summary;
      const total=sb.known&&rb.known?sb.total+rb.total:null;
      const fmt=reportNumber;
      const pct=(n,den)=>den>0?fmt(n*100/den,1)+"%":"—";
      const averages=InsightsCore.reportAverages(summary);
      const W=800,H=comparison?1152:1330,scale=2;
      canvas.width=W*scale;canvas.height=H*scale;canvas.className="competitive-card-image";
      canvas.setAttribute("role","img");canvas.setAttribute("aria-label",description);
      const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas unavailable");
      ctx.scale(scale,scale);
      const c={bg:"#10151e",panel:"#1b2431",line:"#344153",text:"#f5f7fb",muted:"#b9c3d2",gold:"#f3ca69",red:"#ff8589",green:"#56db86"};
      const face='system-ui, "Segoe UI", "Noto Sans CJK KR", sans-serif';
      function box(x,y,w,h,fill,stroke=null,r=14){
        ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
        ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}
      }
      function text(s,x,y,size=23,color=c.text,weight=500,align="left",limit=0){
        s=String(s);ctx.textAlign=align;ctx.textBaseline="alphabetic";
        ctx.font=weight+" "+size+"px "+face;
        while(limit&&ctx.measureText(s).width>limit&&size>12){size--;ctx.font=weight+" "+size+"px "+face;}
        ctx.fillStyle=color; if(limit)ctx.fillText(s,x,y,limit);else ctx.fillText(s,x,y);
      }
      if(comparison){
        const {pair,pace,totals,note,basis}=comparison;
        const teal="#64e1c5",sub="#96abc2",neg="#ff999b";
        const tint=(r)=>!r.diff||r.change.startsWith("0")?c.muted:r.diff>0?teal:neg;
        const ink=k=>k==="sb"?c.gold:k==="rb"?c.red:c.text;
        ctx.fillStyle=c.bg;ctx.fillRect(0,0,W,H);
        ctx.fillStyle=c.gold;ctx.fillRect(0,0,W,5);
        text(".3BEPb.",32,54,30,c.gold,800);
        text("СВОДКА ПОЛКА",768,52,19,c.muted,700,"right");
        text("Сравнение активности",32,103,39,c.text,800);
        pair.forEach((p,i)=>{
          const x=i?408:32;
          box(x,129,360,122,i?"#16312f":c.panel,i?"#347467":c.line);
          text(i?"ТЕКУЩИЙ ПЕРИОД":"ПРОШЛЫЙ ПЕРИОД",x+19,161,18,i?teal:c.muted,750);
          text(p.range,x+19,199,26,c.text,740,"left",322);
          text(p.duration+"   ·   Состав "+fmt(p.count),x+19,232,22,i?"#bcdbd9":c.muted,520,"left",322);
        });
        box(32,272,736,369,c.panel,c.line);
        text("Боёв на игрока в день",54,316,29,c.text,780);
        text("ИЗМЕНЕНИЕ",744,314,17,c.muted,700,"right");
        const max=Math.max(...pace.flatMap(r=>[r.old,r.now]),.01);
        for(const [i,r] of pace.entries()){
          const y=350+92*i;
          if(i){ctx.fillStyle=c.line;ctx.fillRect(54,y-19,690,1)}
          text(r.title,54,y+32,i?27:23,ink(r.key),760,"left",117);
          for(const [j,n] of [r.old,r.now].entries()){
            const cy=y+j*32;
            box(188,cy,293,14,"#111925",null,6);
            const width=293*n/max;
            if(width>0)box(188,cy,width,14,j?(i?ink(r.key):teal):sub,null,Math.min(width/2,6));
            text(fmt(n,2),574,cy+15,24,j?c.text:c.muted,j?770:500,"right",84);
          }
          text(r.change,744,y+32,29,tint(r),760,"right",150);
        }
        text("Верхняя полоса — прошлый период, нижняя — текущий.",54,619,20,c.muted,500,"left",692);
        box(32,661,736,376,c.panel,c.line);
        text("Итоги за весь период",54,707,29,c.text,780);
        const cols=[387,554,744];
        ["РАНЬШЕ","СЕЙЧАС","РАЗНИЦА"].forEach((t,i)=>text(t,cols[i],751,18,i===1?teal:c.muted,700,"right"));
        totals.forEach((r,i)=>{
          const y=802+i*53;
          if(!i)box(45,y-35,710,47,"#253445",null,8);
          if(i>1){ctx.fillStyle=c.line;ctx.fillRect(55,y-36,688,1)}
          text(r.title,55,y,24,ink(r.key),i?620:770,"left",189);
          text(r.old,cols[0],y,24,c.muted,560,"right",136);
          text(r.now,cols[1],y,25,c.text,760,"right",153);
          text(r.change,cols[2],y,24,tint(r),700,"right",174);
        });
        text(note,33,1080,22,c.text,620,"left",734);
        text(basis,33,1116,21,c.muted,520,"left",734);
        return canvas;
      }
      function flag(x,y){
        ctx.strokeStyle=c.green;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y+21);ctx.lineTo(x,y-3);ctx.stroke();
        ctx.fillStyle=c.green;ctx.beginPath();ctx.moveTo(x+2,y-2);ctx.lineTo(x+21,y-2);ctx.lineTo(x+16,y+5);ctx.lineTo(x+21,y+12);ctx.lineTo(x+2,y+12);ctx.closePath();ctx.fill();
      }
      function averageChart(from,to){
        const series=[["total","Всего",c.text],["sb","СБ",c.gold],["rb","РБ",c.red]];
        const points=[...previous,{from,to,...averages}];
        const trend=charts&&points.length>1;
        const peak=Math.max(0,...points.flatMap(p=>series.map(([k])=>p[k]??0)));
        const unit=10**Math.floor(Math.log10((peak||1)/4));
        const step=unit*([1,2,2.5,5,10].find(v=>v*unit*4>=(peak||1))||10);
        const max=4*step;
        box(32,383,736,248,c.panel,c.line);
        text(trend?"Боёв на игрока за каждый период":"Среднее число боёв на игрока",52,419,25,c.text,800,"left",trend?530:470);
        text(trend?(points.length>2?"Последний ↓":"Весь состав"):"Весь состав · "+fmt(count),748,419,20,c.muted,600,"right",trend?155:201);
        if(!trend){
          // A single measured period has no intervening daily observations.
          const left=153,width=474;
          if(charts&&peak>0)for(let i=0;i<=4;i++){
            const x=left+width*i/4;
            ctx.fillStyle=c.line;ctx.fillRect(x,441,1,145);
            text(fmt(i*step,2),x,612,18,c.muted,500,"center",99);
          }
          series.forEach(([key,label,color],i)=>{
            const y=460+53*i,v=averages[key];
            text(label,52,y+8,22,color,700);
            if(charts&&v!==null){
              box(left,y-10,width,20,"#2b3748",null,6);
              const w=width*v/max;
              if(w>0)box(left,y-10,w,20,color,null,Math.min(w/2,6));
            }else{
              const sum=key==="total"?total:summary[key].total;
              text(v===null?"Нет замеров":fmt(sum)+" ÷ "+fmt(count),left,y+8,21,c.muted);
            }
            text(fmt(v,2),748,y+9,26,color,800,"right",108);
          });
          return;
        }
        if(points.length===2){
          // Keep the marks on one scale. Offset the labels independently when the modes almost tie.
          const ceiling=Math.max(peak,1),y=v=>599-88*v/ceiling;
          const xs=[247,553];
          for(let i=0;i<2;i++){
            const p=points[i],period=periodInfo(p.from,p.to),right=i===1;
            const x=right?748:52,anchor=right?"right":"left";
            text((right?"Текущий":"Предыдущий")+" · "+period.short+(p.partial?"*":""),x,456,21,right?c.text:c.muted,700,anchor,336);
            text([period.duration,"Состав "+p.count].filter(Boolean).join(" · "),x,482,18,c.muted,500,anchor,336);
          }
          for(const [key,,color] of series){
            const values=points.map(p=>p[key]);
            if(values.some(v=>v===null))continue;
            ctx.beginPath();ctx.moveTo(xs[0],y(values[0]));ctx.lineTo(xs[1],y(values[1]));
            ctx.lineWidth=3.5;ctx.strokeStyle=color;ctx.stroke();
          }
          for(const [i,p] of points.entries()){
            const x=xs[i],dir=i?1:-1;
            const labels=series.map(([key,label,color])=>({label,color,v:p[key],target:p[key]===null?599:y(p[key])})).sort((a,b)=>a.target-b.target);
            let ceilingY=512;
            for(const l of labels){l.pos=Math.max(ceilingY,l.target);ceilingY=l.pos+34;}
            let floorY=601;
            for(const l of labels.slice().reverse()){l.pos=Math.min(l.pos,floorY);floorY=l.pos-34;}
            for(const {label,color,v,pos,target} of labels){
              if(v!==null){
                ctx.beginPath();ctx.moveTo(x,target);ctx.lineTo(x+dir*27,pos);ctx.lineWidth=1.6;ctx.strokeStyle=color;ctx.stroke();
                ctx.beginPath();ctx.arc(x,target,5,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=c.panel;ctx.lineWidth=1.2;ctx.stroke();
              }
              text(label+" "+fmt(v,2),x+dir*36,pos+7,22,color,700,i?"left":"right",161);
            }
          }
          return;
        }
        const x=i=>130+546*i/(points.length-1),y=v=>558-88*v/max;
        for(let i=0;i<=4;i+=2){
          const v=i*step;
          ctx.fillStyle=c.line;ctx.fillRect(108,y(v),637,1);
          text(fmt(v,2),96,y(v)+6,17,c.muted,500,"right",58);
        }
        points.forEach((p,i)=>{
          const label=periodInfo(p.from,p.to).short+(p.partial?"*":"");
          text(label,x(i),588,18,i===points.length-1?c.text:c.muted,600,"center",127);
          text("Состав "+p.count,x(i),612,16,c.muted,500,"center",126);
        });
        ctx.save();ctx.lineJoin="round";
        series.forEach(([key,label,color],j)=>{
          const lx=[52,325,554][j];
          ctx.fillStyle=color;ctx.fillRect(lx,447,21,5);
          text(label+" "+fmt(averages[key],2),lx+30,455,21,color,700,"left",j?165:225);
          ctx.strokeStyle=color;ctx.lineWidth=3.5;ctx.beginPath();
          let connected=false;
          points.forEach((p,i)=>{
            if(p[key]===null){connected=false;return;}
            if(connected)ctx.lineTo(x(i),y(p[key]));else ctx.moveTo(x(i),y(p[key]));
            connected=true;
          });
          ctx.stroke();
          points.forEach((p,i)=>{
            if(p[key]===null)return;
            ctx.beginPath();ctx.arc(x(i),y(p[key]),i===points.length-1?6:5,0,Math.PI*2);
            ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=c.panel;ctx.lineWidth=1.5;ctx.stroke();
          });
        });
        ctx.restore();
      }
      ctx.fillStyle=c.bg;ctx.fillRect(0,0,W,H);
      ctx.fillStyle=c.gold;ctx.fillRect(0,0,W,5);
      text(".3BEPb.",32,54,30,c.gold,800);
      text("СВОДКА ПОЛКА",768,52,19,c.muted,700,"right");
      text("Итоги боевой активности",32,101,36,c.text,800);
      const from=report.headings[2].label.replace(/ РБ$/,""),to=report.headings[4].label.replace(/ РБ$/,"");
      text(from+" — "+to,32,137,23,c.muted,500);
      text(fmt(count)+" участников",768,137,23,c.muted,600,"right");
      box(32,154,736,108,c.panel,c.line);
      const duration=periodInfo(from,to).duration;
      text("ВСЕГО БОЁВ ЗА ПЕРИОД",52,181,17,c.muted,700);
      if(duration)text(duration+" между замерами",748,181,17,c.muted,600,"right",360);
      text(fmt(total),52,228,47,c.text,800,"left",230);
      text(total===null?"Нет полного итога":sb.total===rb.total?"Равное количество боёв":(sb.total>rb.total?"СБ":"РБ")+" больше на "+fmt(Math.abs(sb.total-rb.total)),748,213,23,c.muted,600,"right",455);
      box(52,240,696,9,c.line,null,4);
      if(total>0){
        const w=696*sb.total/total;
        ctx.fillStyle=c.gold;ctx.fillRect(52,240,w,9);
        ctx.fillStyle=c.red;ctx.fillRect(52+w,240,696-w,9);
      }
      for(const [x,m,label,color] of [[32,sb,"СБ",c.gold],[408,rb,"РБ",c.red]]){
        box(x,276,360,93,c.panel,c.line);
        text(label==="СБ"?"СБ · Симуляторные":"РБ · Реалистичные",x+20,309,21,color,800,"left",225);
        text(pct(m.total,total),x+340,309,22,color,700,"right");
        text(fmt(m.known?m.total:null),x+20,352,36,c.text,800,"left",242);
        text("боёв",x+340,350,18,c.muted,500,"right");
      }
      averageChart(from,to);
      for(const [y,m,label,color,isSB] of [[645,sb,"ТОП-5  /  СБ",c.gold,true],[939,rb,"АКТИВНОСТЬ  /  РБ",c.red,false]]){
        box(32,y,736,280,c.panel,c.line);
        ctx.fillStyle=color;ctx.fillRect(32,y+14,4,28);
        text(label,54,y+37,26,color,800);
        text("Бои · "+periodInfo(from,to).short+(isSB?"":" · вне рейтинга"),746,y+36,18,c.muted,600,"right",362);
        if(!m.leaders.length)text(m.known?"За период боёв нет":"Нет данных за период",400,y+153,23,c.muted,500,"center");
        for(let i=0;i<m.leaders.length;i++){
          const p=m.leaders[i],top=y+52+i*44;
          box(48,top,704,39,i===0&&isSB?"#2d2b28":"#202b39",null,8);
          if(isSB){flag(60,top+10);text(String(i+1),87,top+27,20,c.green,800);}
          else{text("!",65,top+30,29,c.red,800);}
          text(p.nick,isSB?116:92,top+28,24,color,700,"left",isSB?480:504);
          text(fmt(p.n),734,top+28,26,c.text,800,"right",126);
        }
      }
      text("Известен прирост · СБ "+sb.known+"/"+count+" · РБ "+rb.known+"/"+count,32,1249,19,c.muted,600,"left",465);
      const partialTrend=charts&&previous.length&&(averages.partial||previous.some(p=>p.partial));
      text("Проценты — доли боёв",768,1249,17,c.muted,500,"right",253);
      text("Среднее = известные бои ÷ весь состав на конец каждого периода.",32,1276,18,c.muted,500,"left",736);
      text((partialTrend?"* Часть приростов неизвестна. ":"")+"У новичков период может быть короче. Знак ! в РБ — для справки.",32,1302,17,c.muted,500,"left",736);
      return canvas;
    }
    // Keep a single selection by nickname, including when filtered rows are recycled.
    function rosterHighlight(view) {
      let pinned=null;
      function sync(row) {
        if(row.dataset.player===pinned)row.setAttribute("aria-current","true");
        else row.removeAttribute("aria-current");
      }
      function change(row) {
        pinned=row&&row.dataset.player!==pinned?row.dataset.player:null;
        const old=view.querySelector('table.wide tr[data-player][aria-current="true"]');
        if(old)sync(old);
        if(row&&row!==old)sync(row);
      }
      view.addEventListener("click",event=>{
        if(event.defaultPrevented||event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
        const row=event.target.closest("table.wide tr[data-player]");
        if(!row||event.target.closest('a,button,input,label,select,textarea,[role="button"],[contenteditable]'))return;
        const selection=window.getSelection?.();
        if(selection&&!selection.isCollapsed&&selection.containsNode(row,true))return;
        change(row);
      });
      view.addEventListener("keydown",event=>{
        if(event.defaultPrevented||event.repeat||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
        if(!event.target.matches("table.wide tr[data-player]"))return;
        if(event.key==="Escape")change(null);
        else if(event.key==="Enter"||event.key===" "){event.preventDefault();change(event.target);}
      });
      return {sync};
    }

    function wideTable(report,reuse=null) {
      const table = reuse?reuse.table:node("table"); table.className = "wide";
      if(!table.tHead){const head = table.createTHead().insertRow();
      for (const heading of report.headings) {
        const th = node("th"); th.scope = "col";
        const a = node("a");
        const mode = heading.name.match(/^(.*?)(РБ|СБ)(\s*[↓↑])?$/);
        if (mode) { const span = node("span", mode[2]); span.className = mode[2] === "РБ" ? "mode-rb" : "mode-sb"; a.append(mode[1].replace(/^Итог\s*/,"За период "), span, mode[3] || ""); }
        else a.textContent = heading.name;
        th.append(a); head.append(th);
      }}
      // Header links depend on URL preferences and must remain current.
      if(!reuse?.headersReady)syncHeaders(table,report.headings);
      const body = table.tBodies[0]||table.createTBody(),items=[];
      let lastGroup = null; let playerIndex = 0;
      for (const record of [report.target, ...report.players, report.average]) {
        const isPlayer = record !== report.target && record !== report.average;
        if (isPlayer && groupRanks()) {
          const group = rankGroup(record);
          if (group !== lastGroup) { const divider = node("tr");items.push(divider); divider.className = "rank-divider"; const th = node("th",group); th.colSpan = report.headings.length; divider.append(th); lastGroup = group; }
        }
        const create=()=>{
          const row=node("tr"),first=isPlayer&&DataCore.measurementStart(report,record);
          for(const [index,datum] of record.entries()){
            const td=isPlayer&&index===0?row.insertCell():cell(row,"td",datum);
            if(isPlayer&&index===0){
              row.dataset.player=RosterCore.nickKey(renderRosterIdentity(td,record));
              row.tabIndex=0;
              row.setAttribute("aria-keyshortcuts","Enter Space Escape");
            }
            if(first&&(index===2||index===3))td.title="Стартовый замер "+first;
            if(isPlayer&&(index===6||index===7)){const ratio=playerBar(record,index===6?"rb":"sb");if(ratio)td.append(ratio);}
          }
          return row;
        };
        const row=reuse?RenderCore.reuse(record,create):create();const cls=isPlayer?(playerIndex++%2?"stripe":""):"summary-row";if(row.className!==cls)row.className=cls;
        if(isPlayer)reuse?.highlight?.sync(row);
        if(record===report.average&&!row.id)row.id="itogi";items.push(row);
      }
      body.replaceChildren(...items);return table;
    }

    const systemState={source:"",loadedAt:null,audit:null,attempts:[],sourceType:"loading"};
    function render(report) {
      report.players=RosterCore.sortDisplayRows(report.players,order);StaffCore.rememberRoster(report.players);
      ModuleCore.clearTasks();
      document.getElementById("system-snapshot").textContent="Последний замер: "+report.headings[4].label.replace(/ РБ$/,"");document.getElementById("passport-snapshot").textContent=report.headings[4].label.replace(/ РБ$/,"");
      const meta = document.getElementById("report-meta"),rosterCount=document.getElementById("roster-count");
      function updateRosterCount(){
        showPeriod(report);
        const count=report.rosterSummary?.active,known=Number.isInteger(count)&&count>=0;
        const metaText=RosterCore.formatRosterMeta(report.meta,known?count:null);
        meta.replaceChildren();
        for(const field of metaText.split(" · ")){
          if(meta.childElementCount)meta.append(" · ");
          meta.append(node("span",field));
        }
        meta.hidden=!metaText;
        rosterCount.textContent=known?String(count):"—";
        rosterCount.setAttribute("aria-label",known?"Количество участников: "+count:"Количество участников: уточняется");
        rosterCount.title=known?"Последний подтверждённый состав":"Актуальный состав ещё не получен";
      }
      updateRosterCount();
      const select = document.getElementById("sort");
      select.add(new Option("По умолчанию: новые и звания", ""));
      select.add(new Option("По алфавиту", "alphabet"));
      for (const [field, desc, asc] of [
        ["звание","🎖️ Звание: от командира","🎖️ Звание: от рядового"],
        ["рб-за-месяц","🟠 РБ: больше → меньше","🟠 РБ: меньше → больше"],
        ["сб-за-месяц","🔵 СБ: больше → меньше","🔵 СБ: меньше → больше"]
      ]) {
        select.add(new Option(desc,field+"-убывание"));
        select.add(new Option(asc,field+"-возрастание"));
      }
      function syncSort(){
        const custom=select.querySelector("option[data-column]");
        if(custom&&custom.value!==order)custom.remove();
        if(order&&![...select.options].some(o=>o.value===order)){
          const option=new Option("По столбцу таблицы",order);
          option.disabled=true;option.dataset.column="true";select.add(option);
        }
        select.value=order;
      }
      function changeOrder(next){
        if(!next)next="";
        if(next===order)return;
        order=next;syncSort();
        query.delete("sort");query.delete("dir");
        query.set("order",order||"default");query.set("show","1");
        report.players=RosterCore.sortDisplayRows(report.players,order);
        rowIndex=report.players.map(row=>indexByRow.get(row));
        changeFilters();
      }
      syncSort();
      select.addEventListener("change",()=>changeOrder(select.value));
      const bar = document.getElementById("sort-bar");
      const view = document.getElementById("view");
      const highlight = rosterHighlight(view);
      view.addEventListener("click",event=>{
        if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
        const link=event.target.closest("table.wide thead a[data-order]");
        if(!link)return;
        event.preventDefault();changeOrder(link.dataset.order);
      });
      const playersSection = document.getElementById("players-section");
      // Always start with the roster collapsed, for every effective role.
      playersSection.open = query.get("show")==="1"||location.hash==="#itogi";
      for(const link of document.querySelectorAll('a[href="#itogi"]'))link.addEventListener("click",()=>{playersSection.open=true;draw();});
      window.addEventListener("hashchange", () => { if (location.hash === "#itogi") { playersSection.open = true; draw(); document.getElementById("itogi")?.scrollIntoView(); } });
      const small = matchMedia(analytics ? "(max-width: 74rem)" : "(max-width: 51rem)");
      const search = document.getElementById("search");
      const rankFilter = document.getElementById("rank-filter");
      const newOnly = document.getElementById("new-only");
      const reset = document.getElementById("reset-filters");
      const activity=document.getElementById("activity-filter");
      const requestedActivity=query.get("activity")||"";
      // Remove legacy focus preference; no standalone focus mode.
      if(query.has("focus")){query.delete("focus");const u=new URL(location.href);u.searchParams.delete("focus");history.replaceState(null,"",u);AccountsCore.saveUrl(u);updateViewNav();}
      const toolbar=document.getElementById("roster-toolbar");
      const pin=document.getElementById("roster-pin"),pinKey="analytics-test-pin-v1:"+location.pathname;
      try{pin.checked=localStorage.getItem(pinKey)!=="false";}catch{}
      let toolbarFrame=null,lastToolbarHeight="";const updateToolbarSize=()=>{if(toolbarFrame!==null)return;toolbarFrame=requestAnimationFrame(()=>{toolbarFrame=null;const height=(pin.checked?toolbar.getBoundingClientRect().height:0)+"px";if(height!==lastToolbarHeight){lastToolbarHeight=height;playersSection.style.setProperty("--roster-toolbar-height",height);}});};
      const applyPin=()=>{toolbar.dataset.pinned=String(pin.checked);updateToolbarSize();};
      pin.addEventListener("change",()=>{try{localStorage.setItem(pinKey,String(pin.checked));}catch{}applyPin();});
      applyPin();
      if(typeof ResizeObserver!=="undefined")new ResizeObserver(updateToolbarSize).observe(toolbar);
      playersSection.addEventListener("toggle",updateToolbarSize);
      function renderStatsExtras(){
      const stats=document.getElementById("analytics-0");
      if(!moduleEnabled("leaders")&&!moduleEnabled("copy")){stats.append(node("li","Включите рейтинги или отчёт в настройках функций."));return;}
      const model=competitiveModel(report.players);
      if(moduleEnabled("leaders")){const leaders=contributionPanel(report.players,model,reportPeriod(report).short);leaders.classList.add("module-leaders");stats.append(leaders);}
      if(!moduleEnabled("copy"))return;
      const reportItem=node("li");reportItem.id="competitive-report";reportItem.className="analytics-visual module-copy competitive-report";
      const header=node("div");header.className="competitive-report-head";
      const title=node("h3","Соревновательный отчёт");
      header.append(title,node("small","Карточка для Discord · "+reportPeriod(report).range));
      const feedback=node("p");feedback.setAttribute("role","status");feedback.setAttribute("aria-live","polite");
      const charts=moduleEnabled("charts");
      const windows=moduleEnabled("history")&&useHistory?InsightsCore.reportWindows(report):[];
      let previous=[],reportText=competitiveReport(report,model.summary);
      const tools=node("div");tools.className="competitive-report-tools";
      const copy=node("button","📋 Скопировать чистый текст");copy.type="button";copy.className="report-copy";
      const save=node("button","↓ Скачать PNG");save.type="button";save.className="report-copy";
      tools.append(copy,save);reportItem.append(header);
      const comparison=node("div");header.append(comparison);
      const selector=node("div");selector.className="report-variants";
      selector.setAttribute("role","group");selector.setAttribute("aria-label","Вариант отчётной картинки");
      const normal=node("button","Обычный"),compare=node("button","Сравнение");
      for(const b of [normal,compare]){b.type="button";selector.append(b)}
      compare.disabled=true;
      const hint=node("small");hint.className="report-variant-note";hint.setAttribute("role","status");
      hint.textContent=!moduleEnabled("history")?"Для сравнения включите историю замеров.":windows.length?"Загружаем прошлый период…":"Для сравнения нужны два соседних периода.";
      header.append(selector,hint);
      let comparisonData=null,comparing=false,downloading=false;
      function chooseVariant(want,remember=false){
        comparing=!!(want&&comparisonData);
        if(remember){
          if(comparing)query.set("card","compare");else query.delete("card");
          const u=new URL(location.href);
          if(comparing)u.searchParams.set("card","compare");else u.searchParams.delete("card");
          history.replaceState(null,"",u);
        }
        normal.setAttribute("aria-pressed",String(!comparing));
        compare.setAttribute("aria-pressed",String(comparing));
        reportText=comparing?comparisonData.text:competitiveReport(report,model.summary,charts?previous:[]);
        card.setAttribute("aria-label",reportText);
        reportItem.querySelector("textarea")?.remove();
        if(comparisonData)hint.textContent=comparing?"Сравниваем с прошлым периодом. Темп учитывает разную длительность.":"Итоги текущего периода, ТОП-5 СБ и активность РБ.";
        save.textContent=comparing?"↓ Скачать сравнение PNG":"↓ Скачать PNG";
        card.hidden=false;save.disabled=copy.disabled=false;
        if(!painted)card.height=comparing?2304:2660;
        if(painted||remember){painted=false;paint()}
      }
      normal.onclick=()=>{if(!downloading){feedback.textContent="";chooseVariant(false,true)}};
      compare.onclick=()=>{if(comparisonData&&!downloading){feedback.textContent="";chooseVariant(true,true)}};
      function exporting(active){
        downloading=active;
        normal.disabled=active;compare.disabled=active||!comparisonData;
        save.disabled=active||card.hidden;
      }
      function explainPeriods(){
        comparison.replaceChildren(periodComparison(report,model.summary,previous));
      }
      explainPeriods();
      // Reserve the exact aspect ratio. The full bitmap is needed only near the viewport or on download.
      const card=node("canvas");card.className="competitive-card-image";card.width=1600;card.height=2660;
      card.setAttribute("role","img");card.setAttribute("aria-label",reportText);reportItem.append(card);
      let observer=null,painted=false,closed=false,releaseHistory=null;
      chooseVariant(false);
      function paint(){
        if(closed||!moduleEnabled("copy"))return false;
        if(painted)return true;
        observer?.disconnect();
        try{competitiveCard(report,model.summary,reportText,card,charts?previous:[],charts,comparing?comparisonData:null);painted=true;return true;}
        catch{card.hidden=true;save.disabled=true;feedback.textContent="Предпросмотр недоступен. Текст отчёта можно скопировать.";return false;}
      }
      copy.addEventListener("click",async()=>{if(!moduleEnabled("copy"))return;try{await navigator.clipboard.writeText(reportText);feedback.textContent="Текст отчёта скопирован.";}catch{let field=reportItem.querySelector("textarea");if(!field){field=node("textarea");field.readOnly=true;field.value=reportText;reportItem.append(field);}field.focus();field.select();feedback.textContent="Автокопирование недоступно. Скопируйте выделенный текст.";}});
      save.addEventListener("click",()=>{
        if(save.disabled||!paint())return;
        exporting(true);
        const filename="3BEPb-"+(comparing?"сравнение-":"отчёт-")+report.headings[4].label.replace(/ РБ$/,"")+".png";
        try{
          card.toBlob(blob=>{
            if(closed||!moduleEnabled("copy"))return;
            exporting(false);
            if(!blob){feedback.textContent="Не удалось создать PNG.";return;}
            const url=URL.createObjectURL(blob),a=node("a");a.href=url;
            a.download=filename;
            document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);
            feedback.textContent="Изображение отчёта сформировано.";
          },"image/png");
        }catch{exporting(false);feedback.textContent="Не удалось сохранить PNG. Можно скопировать текст.";}
      });
      reportItem.append(tools,feedback);stats.append(reportItem);
      if(windows.length){
        releaseHistory=useHistory(({records})=>{
          if(closed||!moduleEnabled("copy")||!moduleEnabled("history"))return;
          try{previous=InsightsCore.reportHistory(windows,records);}catch{previous=[];}
          explainPeriods();
          comparisonData=comparisonModel(report,model.summary,previous);
          if(!comparisonData)hint.textContent="Нет данных за соседний период. Доступен обычный отчёт.";
          const saving=downloading;
          chooseVariant(query.get("card")==="compare");
          exporting(saving);
        });
      }
      if(typeof IntersectionObserver==="function"){
        observer=new IntersectionObserver(entries=>{
          if(entries.some(entry=>entry.isIntersecting))paint();
        },{rootMargin:"600px 0px"});
        observer.observe(card);
      }else paint();
      return ()=>{closed=true;releaseHistory?.();observer?.disconnect();card.width=card.height=0;};
      }

      search.value = query.get("q") || "";
      rankFilter.value = query.get("rank-filter") || "";
      newOnly.checked = query.get("new-only") === "1";
      document.getElementById("filters").hidden = false;
      const filterToggle = document.getElementById("filter-toggle"), filterOptions = document.getElementById("filter-options");
      function showFilters(open) { filterOptions.hidden = !open; filterToggle.setAttribute("aria-expanded",String(open));const label=open?"Свернуть фильтры":"Развернуть фильтры";filterToggle.setAttribute("aria-label",label);filterToggle.title=label;updateToolbarSize(); }
      function filterLabel() { const n = Number(!!rankFilter.value)+Number(newOnly.checked)+Number(!!activity.value)+Number(!!document.getElementById("staff-filter").value);const badge=document.getElementById("filter-badge");badge.hidden=!n;badge.textContent=n||""; }
      showFilters(false); filterLabel();
      filterToggle.addEventListener("click",()=>showFilters(filterOptions.hidden));
      const expanded = new Set(),cardList=RenderCore.createCardList(view);
      let rosterRevision=0,lastCardOrder=null;
      // Search, activity counts and filters share the same index until the data changes.
      let rowIndex,indexByRow,layoutKey=null,table=null;
      function buildRowIndex(previous){
        const keys=Object.keys(activityLabels),counts=new Map(keys.map(k=>[k,0]));
        indexByRow=new Map();
        rowIndex=report.players.map((row,index)=>{
          const p=RosterCore.rowIdentity(row),nick=p.nick,rank=p.rank.replace(/^(Заместитель командира|Зам\. ком\.)$/,"Заместитель");
          const rb=battleNumber(row[6]),sb=battleNumber(row[7]),prefix=row[0].split("[")[0],match=new Set();
          for(const k of keys)if(activityMatch(row,k,rb,sb,prefix)){
            match.add(k);counts.set(k,counts.get(k)+1);
          }
          const entry={row,index,nick,rb,sb,needle:RosterCore.lowerName(p),rank,isNew:match.has("new"),match};
          indexByRow.set(row,entry);return entry;
        });
        activity.replaceChildren(...keys.map(k=>new Option(activityLabels[k]+" ("+counts.get(k)+")",k)));
        activity.value=counts.has(previous)?previous:"";
      }
      buildRowIndex(requestedActivity);filterLabel();
      function filteredPlayers(){
        const needle=search.value.trim().toLocaleLowerCase("ru"),wanted=rankFilter.value,onlyNew=newOnly.checked,mode=activity.value;
        const staff=!!document.getElementById("staff-filter").value;
        return rowIndex.filter(r=>(!needle||r.needle.includes(needle))&&(!wanted||r.rank===wanted)&&
          (!onlyNew||r.isNew)&&(!mode||r.match.has(mode))&&(!staff||StaffCore.matches(r.nick))).map(r=>r.row);
      }
      function changeFilters() {
        playersSection.open = true;
        RenderCore.cancel("search");
        for (const [key, val] of [["q", search.value], ["rank-filter", rankFilter.value], ["new-only", newOnly.checked ? "1" : ""], ["activity",activity.value]]) {
          if (val) query.set(key, val); else query.delete(key);
        }
        const url = new URL(location.href);
        url.search = query.toString();
        if(url.href!==location.href){history.replaceState(null,"",url);AccountsCore.saveUrl(url);updateViewNav();}
        filterLabel();draw();
        syncHeaders(table,report.headings);
      }
      document.getElementById("staff-filter").addEventListener("change",()=>{playersSection.open=true;filterLabel();draw();});
      function invalidateRoster(){
        cardList.stop();RenderCore.invalidate();table=null;layoutKey=null;
        if(!playersSection.open)view.replaceChildren();
        draw();
      }
      document.addEventListener("staff-refresh-view",invalidateRoster);
      document.addEventListener("access-state-change",invalidateRoster);
      let composing=false;
      search.addEventListener("compositionstart",()=>{composing=true;RenderCore.cancel("search");});
      search.addEventListener("compositionend",()=>{composing=false;RenderCore.request("search",changeFilters,32);});
      search.addEventListener("input",event=>{playersSection.open=true;if(!composing&&!event.isComposing)RenderCore.request("search",changeFilters,32);});
      window.addEventListener("pagehide",()=>{try{RenderCore.flush("search");}catch{}});
      document.getElementById("search-form").addEventListener("submit", event => {
        event.preventDefault();
        changeFilters();
        search.blur();showFilters(false);
        requestAnimationFrame(() => {
          const result = view.querySelector(".search-empty, article:not(.average-card), tbody tr:not(.summary-row):not(.rank-divider)") || view;
          result.scrollIntoView({block:"start",behavior:"auto"});
        });
      });
      rankFilter.addEventListener("change", changeFilters);
      newOnly.addEventListener("change", changeFilters);
      activity.addEventListener("change",changeFilters);
      function openActivityGroup(code){
        if(!code||!Object.hasOwn(activityLabels,code)||!moduleEnabled("monitor")||document.documentElement.dataset.access!=="member")return;
        search.value="";rankFilter.value="";newOnly.checked=false;
        document.getElementById("staff-filter").value="";
        activity.value=code;
        showFilters(true);changeFilters();
        activity.focus({preventScroll:true});
        playersSection.scrollIntoView({block:"start"});
      }
      document.getElementById("squad-brief").addEventListener("click",e=>openActivityGroup(e.target.closest("[data-activity]")?.dataset.activity));
      document.addEventListener("staff-activity-filter",e=>openActivityGroup(e.detail));
      reset.addEventListener("click", () => { document.getElementById("staff-filter").value="";search.value = ""; rankFilter.value = ""; newOnly.checked = false; activity.value=""; changeFilters(); });
      document.getElementById("export-tools").hidden=!AccessCore.can("csv");
      document.getElementById("csv-all").addEventListener("click",()=>{if(moduleEnabled("csv"))downloadCSV(report,report.players,"all");});
      document.getElementById("csv-filtered").addEventListener("click",()=>{if(moduleEnabled("csv"))downloadCSV(report,filteredPlayers(),"filtered");});
      const density = document.getElementById("density");
      let displayMode = query.get("density") === "full" ? "full" : "short";
      for (const radio of density.querySelectorAll("input")) {
        radio.checked = radio.value === displayMode;
        radio.addEventListener("change", () => { if (!radio.checked) return; playersSection.open = true; displayMode = radio.value; query.set("density", displayMode); const url = new URL(location.href); url.search = query.toString(); history.replaceState(null, "", url);AccountsCore.saveUrl(url); updateViewNav(); draw(); });
      }
      function draw() {
        const cards=compact||small.matches,nextLayout=cards?"cards:"+displayMode:"table";
        const players=(!search.value&&!rankFilter.value&&!newOnly.checked&&!activity.value&&!document.getElementById("staff-filter").value)?report.players:filteredPlayers();
        if(!playersSection.open){
          syncCounters(players.length,cards);
          return false;
        }
        if(nextLayout!==layoutKey){if(layoutKey!==null)RenderCore.invalidate();table=null;layoutKey=nextLayout;}
        const key=rosterRevision+"|"+nextLayout+"|"+order+"|"+players.map(row=>indexByRow.get(row).index).join(",");
        return RenderCore.draw("roster",key,()=>PerformanceCore.measure("roster.draw",()=>drawRoster(players,cards)));
      }
      function syncCounters(count,cards){
        const total=count+" из "+report.players.length;
        const selected=document.getElementById("csv-count"),found=document.getElementById("found");
        if(selected.textContent!=="Выбрано: "+total)selected.textContent="Выбрано: "+total;
        document.getElementById("csv-filtered").disabled=!count;
        if(found.textContent!=="Найдено: "+total)found.textContent="Найдено: "+total;
        bar.hidden=false;density.hidden=!cards;
      }
      function drawRoster(players,cards){
        syncCounters(players.length,cards);
        cardList.stop();
        if (!players.length) {
          const empty = node("p","Участники не найдены. Проверьте ник или сбросьте фильтры.");
          empty.className = "search-empty"; empty.setAttribute("role","status"); view.replaceChildren(empty); return;
        }
        if (cards) {
          cardList.begin();
          const items=[RenderCore.reuse(report.target,()=>benchmark(report.target))];
          const full=displayMode!=="short",grouped=groupRanks();
          let lastGroup=null,position=0;
          for(const row of players){
            if(grouped){
              const group=rankGroup(row);
              if(group!==lastGroup){items.push(cardList.group(group));lastGroup=group;}
            }
            const entry=indexByRow.get(row);
            const label=entry.nick+" · "+entry.rank+" · РБ "+(entry.rb??"—")+" · СБ "+(entry.sb??"—");
            items.push(cardList.item(row,()=>full?card(row,report):shortCard(row,report,expanded),label,position++<(full?5:9)||expanded.has(row[0]),full));
          }
          items.push(RenderCore.reuse(report.average,()=>averageCard(report.average,report.headings)));
          cardList.commit(items,lastCardOrder!==order);lastCardOrder=order;
        } else {
          table=wideTable({...report,players},{table:table||node("table"),highlight,headersReady:!!table});if(view.firstElementChild!==table)view.replaceChildren(table);
        }
      }
      small.addEventListener("change", draw);
      playersSection.addEventListener("toggle",()=>{if(playersSection.open)draw();});
      const rosterPolicy=()=>["ratios","profile","charts","monitor"].map(moduleEnabled).join("|");
      let lastPolicy=rosterPolicy();
      // Share the archive subscription with the rest of the analytics views.
      let useHistory;
      try{useHistory=initFeatures(report);}catch{logEvent("error","Ошибка дополнительных разделов");}
      // Optional view tasks start only when their own section and parent are open.
      const clearReports=()=>document.getElementById("analytics-0").replaceChildren();
      ModuleCore.registerTask("statistics",{
        section:"module-statistics",group:"module-statistics",
        key:()=>[rosterRevision,...["charts","leaders","copy","history"].map(moduleEnabled)].join(":"),
        mount:()=>{
          const dispose=PerformanceCore.measure("report.features",renderStatsExtras);
          return ()=>{dispose?.();clearReports();};
        },reset:clearReports
      });
      document.addEventListener("module-policy-change",()=>{
        renderSquadBrief(report,reportPeriod(report));
        const next=rosterPolicy();if(next!==lastPolicy){lastPolicy=next;invalidateRoster();}
      });
      draw();
      if (location.hash === "#itogi") document.getElementById("itogi")?.scrollIntoView();
      ModuleCore.refreshTasks();
      return (next,measurementChanged=false)=>{
        Object.assign(report,next);report.players=RosterCore.sortDisplayRows(report.players,order);StaffCore.rememberRoster(report.players);report.rosterRevision=++rosterRevision;
        if(measurementChanged){
          report.measurementRevision=(report.measurementRevision||0)+1;
          document.getElementById("system-snapshot").textContent="Последний замер: "+report.headings[4].label.replace(/ РБ$/,"");
          document.getElementById("passport-snapshot").textContent=report.headings[4].label.replace(/ РБ$/,"");
        }
        updateRosterCount();
        buildRowIndex(activity.value);expanded.clear();
        invalidateRoster();filterLabel();ModuleCore.refreshTasks();
      };
    }

    function projectPreview(source,payload){
      const members=RosterSyncCore.decodePublicRoster(payload,RosterCore);
      // Projection order is stable. The UI applies the current sort only once.
      const next=RosterCore.projectReport(source,StaffCore.previewRoster(members),null);
      next.rosterSummary.archived=null;
      return next;
    }
    function mountRosterSync(initialSnapshot,apply,initial){
      let snapshot=initialSnapshot;
      const label=document.getElementById("roster-sync-state"),button=document.getElementById("roster-sync-refresh");
      label.hidden=false;button.hidden=false;
      const sync=RosterSyncCore.createRosterSync({
        initial,load:()=>AccountsCore.publicRoster(snapshot),
        project:payload=>projectPreview(snapshot,payload),
        apply,
        onState:({state,at})=>{
          label.dataset.state=state;
          document.dispatchEvent(new Event("roster-view-change"));
          document.getElementById("roster-count").title="Тестовая копия состава из открытого отчёта";
          label.textContent=state==="live"?"Тестовая копия состава · "+new Date(at).toLocaleTimeString("ru-RU"):"Показан последний доступный состав.";
        }
      });
      button.addEventListener("click",()=>sync.refresh({invalidate:true}));
      document.addEventListener("roster-server-change",()=>sync.refresh({invalidate:true}));
      const localProjection=()=>{try{sync.reproject(payload=>projectPreview(snapshot,payload),undefined,false);}catch{void sync.refresh({invalidate:true});}};
      document.addEventListener("roster-demo-change",localProjection);
      document.addEventListener("access-state-change",localProjection);
      window.addEventListener("offline",sync.offline);
      // No server registry is connected in this preview. Refresh only on changes.
      window.addEventListener("online",()=>sync.refresh());
      return next=>{
        if(snapshot===next||RosterCore.measurementTransition(snapshot,next)==="same")return false;
        // A new measurement may also contain new members or removals.
        const payload=AccountsCore.publicRoster(next);
        if(!sync.reproject(p=>projectPreview(next,p),payload))apply(projectPreview(next,payload),true);
        snapshot=next;return true;
      };
    }
    let firstFetch=null,reportRenderAttempted=false,activeReportSignature=null,measurementSnapshot=null,replaceMeasurement=null,measurementBusy=false,measurementRequest=0,lastMeasurementRequest=0;
    function reportAttempt(text){systemState.attempts.push(text);if(systemState.attempts.length>16)systemState.attempts.shift();}
    async function fetchReport(){
      const request=++measurementRequest;
      const id="raw",source="Тестовый замер · 29.12.2026";
      if(navigator.onLine===false||!RecoveryCore.canAttempt(id))return null;
      try{
        const response=await NetworkCore.request(testReportUrl,{cache:request===1?"default":"no-cache",credentials:"same-origin"},{kind:"report",priority:1,timeoutMs:8000,metric:"report.fetch",bodyMetric:"report.body"});
        if(!response.ok){RecoveryCore.note(id,response.status===429?"rate-limit":response.status===401||response.status===403?"denied":response.status>=500?"server":"http");reportAttempt(source+": HTTP "+response.status);logEvent("warning","Источник отчёта: HTTP "+response.status);return null;}
        const ticket=CacheCore.prepare("report",await response.text());RecoveryCore.note(id,"ok");reportAttempt(source+": отчёт принят");return {ticket,source,request};
      }catch(error){const invalid=!!error.audit;RecoveryCore.note(id,invalid?"invalid":error.code==="timeout"?"timeout":error.code==="offline"||navigator.onLine===false?"offline":"transport");reportAttempt(source+(invalid?": ошибки целостности":": не удалось загрузить или разобрать отчёт"));if(invalid)logEvent("error","Отчёт отклонён проверкой целостности");}
      return null;
    }
    function setupMeasurementCenter(view){
      const button=document.getElementById("measurement-center"),hint=document.getElementById("measurement-load");
      const allowed=()=>AccountsCore.previewRole()==="officer"&&AccessCore.getRole()==="member"&&AccessCore.getRealRole()==="owner";
      function sync(){button.hidden=!allowed();}
      sync();document.addEventListener("access-state-change",sync);
      if(button.hidden)return;
      button.addEventListener("click",async()=>{
        if(!allowed()||button.disabled)return;
        button.disabled=true;hint.hidden=false;hint.textContent="Открываем центр замеров…";
        try{
          const module=await import("./manual.js?v=118a3");
          if(!allowed())return;
          const players=view.players.map(r=>{
            const {nick,rank,profile_url}=RosterCore.rowIdentity(r);
            return {n:nick,role:rank,url:profile_url,base:r.slice(4,6).map(battleNumber)};
          });
          const fingerprint=()=>JSON.stringify(view.players.map(r=>[RosterCore.rowIdentity(r).nick,r[1],r[4],r[5]]).sort());
          const stamp=fingerprint();
          await module.openCenter({players,day:RosterCore.measurementDate(view),allowed:()=>allowed()&&stamp===fingerprint(),
            preview(records,day){
              const data=new Map(records.map(r=>[r.n,r]));
              const headers=view.headings.map(h=>({...h}));
              const display=day.split("-").reverse().join(".");
              for(const i of [2,3]){headers[i].label=view.headings[i+2].label;headers[i+2].label=display+(i===2?" РБ":" СБ");}
              const rows=view.players.map(r=>{
                const record=data.get(RosterCore.rowIdentity(r).nick);
                return [...r.slice(0,2),...r.slice(4,6),...record.values.map(String),...record.delta.map(v=>v==null?"—":String(v))];
              });
              const draft={...view,players:rows,headings:headers},summary=competitiveModel(rows).summary;
              const old=InsightsCore.reportAverages(competitiveModel(view.players).summary);
              const previous=[{...old,from:view.headings[2].label.split(" ")[0],to:headers[2].label.split(" ")[0]}];
              const canvas=competitiveCard(draft,summary,competitiveReport(draft,summary,previous),undefined,previous);
              // This image is for internal preview only.
              const ctx=canvas.getContext("2d");ctx.fillStyle="#10151e";ctx.fillRect(452,9,338,62);
              ctx.fillStyle="#f3ca69";ctx.font="bold 20px system-ui";ctx.textAlign="right";ctx.fillText("ТЕСТ · ЛОКАЛЬНЫЙ ЗАМЕР",768,52);
              return canvas;
            }});
          hint.hidden=true;
        }catch(e){hint.textContent="Не удалось открыть центр. Проверьте соединение и доступ к хранилищу браузера. "+(e.message||"");}
        finally{button.disabled=false;}
      });
    }
    function presentReport(value,source,type,saved){
      if(reportRenderAttempted)throw Error("Report already mounted");reportRenderAttempted=true;
      const {report,audit}=value;activeReportSignature=type==="cache"?JSON.stringify(report):null;systemState.audit=audit;
      // The public report is the only roster source in this sandbox. Build the final view before drawing.
      const payload=branch==="main"?AccountsCore.publicRoster(report):null;
      const projected=payload?projectPreview(report,payload):report;
      const viewReport={...projected,rosterRevision:0};
      const applyRoster=PerformanceCore.measure("report.render",()=>render(viewReport));
      measurementSnapshot=report;
      if(branch==="main"){
        replaceMeasurement=mountRosterSync(report,applyRoster,{payload,projected});
        setupMeasurementCenter(viewReport);
        const button=document.getElementById("measurement-refresh"),label=document.getElementById("measurement-state");
        button.hidden=false;label.hidden=false;
        label.textContent="Основа для тестов · 14–29 декабря 2026 года. Ручные замеры хранятся отдельно.";
        button.addEventListener("click",async()=>{
          if(measurementBusy)return;measurementBusy=true;button.disabled=true;label.textContent="Проверяем опубликованный отчёт…";
          try{
            const result=await fetchReport();if(!result)throw Error("Новый отчёт недоступен. Текущий замер сохранён.");
            const changed=acceptMeasurement(result);
            label.textContent=changed?"Замеры обновлены: "+RosterCore.measurementDate(measurementSnapshot):"Новых замеров нет. Текущая статистика актуальна по опубликованному отчёту.";
          }catch(e){label.textContent=e.message||"Не удалось обновить замеры. Текущие данные сохранены.";}
          finally{measurementBusy=false;button.disabled=false;}
        });
      }
      systemState.source=source;systemState.sourceType=type;systemState.loadedAt=saved;
      const status=document.getElementById("message");
      if(type==="online"){status?.remove();document.getElementById("offline-state").textContent="";logEvent("ok","Основной отчёт проверен: "+audit.rows+" строк");}
      else{logEvent("warning","Основной отчёт: локальная копия");status.textContent="Офлайн-копия: "+new Date(saved).toLocaleString("ru-RU")+". Данные могут быть устаревшими.";document.getElementById("offline-state").textContent="Офлайн-копия";}
      showSystemState();
    }
    function acceptMeasurement(result){
      if(!replaceMeasurement||!measurementSnapshot)throw Error("Обновление замеров недоступно.");
      if(result.request<lastMeasurementRequest)throw Error("Получен устаревший ответ. Текущие данные сохранены.");
      const {ticket,source,request}=result,{report,audit}=ticket.value;
      const changed=replaceMeasurement(report);
      const saved=CacheCore.store(ticket).saved;
      lastMeasurementRequest=request;measurementSnapshot=report;activeReportSignature=null;
      systemState.audit=audit;systemState.source=source;systemState.sourceType="online";systemState.loadedAt=saved;
      document.getElementById("message")?.remove();document.getElementById("offline-state").textContent="";
      showSystemState();return changed;
    }
    async function start(){
      // Only a validated snapshot for this dated sandbox can be shown while revalidating.
      const pending=firstFetch||fetchReport();firstFetch=null;
      if(navigator.onLine!==false&&branch==="main"){
        try{
          const cached=PerformanceCore.measure("report.cache",()=>CacheCore.get("report"));
          if(cached&&RosterCore.measurementDate(cached.value.report)==="2026-12-29"){
            presentReport(cached.value,"Локальная копия","cache",cached.saved);
            document.getElementById("message").textContent="Состав из сохранённой копии · сверяем с источником…";
          }
        }catch(e){logEvent("warning","Сохранённая копия не прошла проверку");}
      }
      const result=await pending;
      if(reportRenderAttempted&&replaceMeasurement&&systemState.sourceType==="cache"){
        if(result)try{acceptMeasurement(result);refreshSystemOverview();return;}catch{}
        const msg=document.getElementById("message");
        if(msg)msg.textContent="Не удалось обновить отчёт. Показана последняя проверенная копия.";
        return;
      }
      if(result){try{const saved=CacheCore.store(result.ticket).saved;presentReport(result.ticket.value,result.source,"online",saved);lastMeasurementRequest=result.request;refreshSystemOverview();return;}catch{}}
      if(!reportRenderAttempted)try{const saved=PerformanceCore.measure("report.cache",()=>CacheCore.get("report"));if(saved){reportAttempt("Локальная копия: отчёт принят");presentReport(saved.value,"Локальная копия","cache",saved.saved);return;}}catch{}
      logEvent("error","Нет проверенного отчёта");systemState.source="Нет проверенного отчёта";systemState.sourceType="failed";showSystemState();const status=document.getElementById("message");if(status)status.textContent="Не удалось загрузить проверенный состав. Система повторит проверку источников при доступной сети.";
    }
    async function applyRecoveredReport(result){
      const {ticket,source}=result;
      if(!reportRenderAttempted){
        const saved=CacheCore.store(ticket).saved;
        presentReport(ticket.value,source,"online",saved);lastMeasurementRequest=result.request;await SystemCore.confirmReportRecovery();return "recovered";
      }
      if(replaceMeasurement){
        try{acceptMeasurement(result);await SystemCore.confirmReportRecovery();return "recovered";}
        catch{return "available";}
      }
      if(systemState.sourceType==="cache"&&activeReportSignature===JSON.stringify(ticket.value.report)){
        const saved=CacheCore.store(ticket).saved;systemState.audit=ticket.value.audit;systemState.source=source;systemState.sourceType="online";systemState.loadedAt=saved;document.getElementById("message")?.remove();document.getElementById("offline-state").textContent="";activeReportSignature=null;showSystemState();await SystemCore.confirmReportRecovery();return "recovered";
      }
      CacheCore.store(ticket);return "available";
    }
    function drawRecoveryNotice(){
      const state=RecoveryCore.snapshot().state,root=document.getElementById("report-recovery"),label=document.getElementById("report-recovery-text"),button=document.getElementById("report-recovery-reload");
      root.hidden=["idle","recovered"].includes(state);button.hidden=!["available","exhausted"].includes(state);
      label.textContent=({waiting:"Ожидание восстановления источника отчёта.",running:"Проверяем доступность отчёта…",available:"Проверенный отчёт получен. Обновите страницу, когда завершите работу.",exhausted:"Автоматические попытки исчерпаны. Можно повторить вручную."})[state]||"";
    }
    document.addEventListener("recovery-change",drawRecoveryNotice);
    document.getElementById("report-recovery-reload").addEventListener("click",()=>location.reload());
    let installPrompt=null;
    const installButton=document.getElementById("install-app"),installHelp=document.getElementById("install-help");
    if(appMode||matchMedia("(display-mode: standalone)").matches||navigator.standalone)installButton.hidden=true;
    window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();installPrompt=event;});
    window.addEventListener("appinstalled",()=>{installPrompt=null;installButton.hidden=true;});
    installButton.addEventListener("click",async()=>{
      if(installPrompt){const prompt=installPrompt;installPrompt=null;await prompt.prompt();await prompt.userChoice;return;}
      installHelp.hidden=!installHelp.hidden;
      installHelp.textContent=/iPhone|iPad|iPod/.test(navigator.userAgent)?"Safari: «Поделиться» → «На экран Домой».":"Откройте меню браузера и выберите «Установить приложение» или «Добавить на главный экран», если доступно.";
    });
    const APP_VERSION=document.querySelector('meta[name="app-version"]').content;
    const updateCheck=document.getElementById("update-check"), updateApply=document.getElementById("update-apply");
    const updateStatus=document.getElementById("update-status"), updateLatest=document.getElementById("update-latest");
    const updateChanges=document.getElementById("update-changes"), updateNotice=document.getElementById("update-notice");
    let lastReleaseCheck=null,availableVersion=null,checkingUpdate=false,applyingUpdate=false;
    const validVersion=ReleaseCore.versionOK;
    const compareVersions=ReleaseCore.compare;
    function setUpdateStatus(text,state="") { updateStatus.textContent=text;updateStatus.dataset.state=state; }
    async function checkUpdates(manual=false) {
      if(checkingUpdate||applyingUpdate)return;
      if(!manual&&lastReleaseCheck!==null&&performance.now()-lastReleaseCheck<60000)return;
      checkingUpdate=true;updateCheck.disabled=true;
      if(manual)setUpdateStatus("Проверяем обновления…");
      try {
        const url=new URL("./version.json",location.href);if(manual)url.searchParams.set("_",Date.now());
        const response=await NetworkCore.request(url,{cache:manual?"no-store":"no-cache",credentials:"omit"},{kind:"release",priority:manual?1:2,timeoutMs:8000,metric:"release.check"});
        if(!response.ok)throw Error("HTTP "+response.status);
        const info=await response.json();
        if(!validVersion(info.version))throw Error("Некорректная версия");
        lastReleaseCheck=performance.now();
        updateLatest.textContent="v"+info.version;if(manual)logEvent("ok","Проверка обновлений: v"+info.version);
        const comparison=compareVersions(info.version,APP_VERSION);
        availableVersion=comparison>0?info.version:null;
        updateApply.hidden=!availableVersion;updateNotice.hidden=!availableVersion;
        document.getElementById("update-description").hidden=!availableVersion;
        if(availableVersion&&Array.isArray(info.history))ReleaseCore.renderVersionNotes(updateChanges,info,APP_VERSION);else if(availableVersion)renderReleaseDescription(updateChanges,info);else updateChanges.replaceChildren();
        if(availableVersion) {
          updateApply.textContent=appMode?"⬇ Обновить до v"+availableVersion:"↻ Открыть последнюю тестовую версию";
          updateNotice.textContent="↑ Доступна версия v"+availableVersion+" — перейти к обновлению";
          setUpdateStatus(appMode?"Доступно обновление. Установка только по кнопке.":"Доступна новая тестовая версия. Обновите страницу.","available");
        } else if(comparison===0)setUpdateStatus(appMode?"Установлена последняя версия.":"Открыта последняя тестовая версия.","ok");
        else setUpdateStatus("Сервер пока сообщает более раннюю версию. Обновление не требуется.","");
      } catch {
        updateLatest.textContent="Не удалось проверить";
        availableVersion=null;updateApply.hidden=true;updateNotice.hidden=true;document.getElementById("update-description").hidden=true;
        logEvent("warning","Не удалось проверить обновления");setUpdateStatus("Не удалось проверить обновления. Проверьте подключение и повторите.","error");
      } finally {checkingUpdate=false;updateCheck.disabled=false;}
    }
    function requestShellUpdate(worker,version) {
      return new Promise((resolve,reject)=>{
        const channel=new MessageChannel();
        const timer=setTimeout(()=>{channel.port1.close();reject(Error("Нет ответа от службы обновления"));},30000);
        channel.port1.onmessage=event=>{clearTimeout(timer);channel.port1.close();event.data?.ok&&event.data.version===version?resolve():reject(Error(event.data?.error||"Обновление не подтверждено"));};
        try {worker.postMessage({type:"INSTALL_APP_VERSION",version},[channel.port2]);}
        catch(error){clearTimeout(timer);channel.port1.close();reject(error);}
      });
    }
    async function applyUpdate() {
      if(!availableVersion||applyingUpdate||checkingUpdate)return;
      const target=availableVersion;
      if(!appMode){const url=new URL(location.href);url.searchParams.set("mode","web");url.searchParams.set("v",target);location.replace(url.href);return;}
      applyingUpdate=true;updateCheck.disabled=true;updateApply.disabled=true;
      setUpdateStatus("Загружаем и проверяем v"+target+"…");
      try {
        if(!("serviceWorker" in navigator)||!workerRegistration)throw Error("Служба обновления недоступна. Закройте и снова откройте приложение онлайн.");
        const registration=await workerRegistration;
        if(!registration)throw Error("Служба обновления не установлена. Откройте приложение заново онлайн.");
        const worker=registration.active;
        if(!worker||worker.state!=="activated")throw Error("Служба обновления ещё запускается. Повторите попытку.");
        await PerformanceCore.measureAsync("release.install",()=>requestShellUpdate(worker,target));logEvent("ok","Установлен интерфейс v"+target);
        setUpdateStatus("Обновление проверено. Перезапускаем приложение…","ok");
        const url=new URL(location.href);url.searchParams.set("mode","app");url.searchParams.set("v",target);location.replace(url.href);
      } catch(error) {
        logEvent("error","Не удалось установить обновление");setUpdateStatus((error.message||"Не удалось установить обновление")+". Текущая версия сохранена.","error");
        applyingUpdate=false;updateCheck.disabled=false;updateApply.disabled=false;
      }
    }
    updateCheck.addEventListener("click",()=>checkUpdates(true));
    updateApply.addEventListener("click",applyUpdate);
    let workerRegistration=null;
    
    SchedulerCore.register("release.check",{run:()=>checkUpdates(),priority:2,resume:true});
    
    

    window.addEventListener("online",showSystemState);window.addEventListener("offline",showSystemState);
    if("serviceWorker" in navigator)navigator.serviceWorker.addEventListener("controllerchange",showSystemState);
    document.getElementById("passport-mode").textContent=appMode?"Приложение · ручное обновление":"Тестовая сборка";
    initRosterHelp();
    SystemCore.boot({loadReport:start,prefetchReport:()=>{firstFetch=fetchReport();},checkRelease:()=>SchedulerCore.trigger("release.check",800),mode:appMode?"app":"web",probeReport:fetchReport,applyRecovery:applyRecoveredReport}).then(()=>{
      if(["#system-core","#system-update"].includes(location.hash)&&!document.querySelector("dialog[open]"))document.getElementById("system-core").scrollIntoView();
      if(location.hash==="#app-help")document.getElementById("app-help").scrollIntoView();
      if(location.hash==="#measurement-center"){
        const b=document.getElementById("measurement-center");
        function launch(){
          if(b.hidden||location.hash!=="#measurement-center")return;
          const popup=document.querySelector("dialog[open]");
          if(popup)popup.addEventListener("close",launch,{once:true});
          else b.click();
        }
        launch();
      }
      if(["#module-map","#module-history","#module-calendar","#module-archive"].includes(location.hash)){
        const box=document.getElementById("member-history");box.open=true;
        const section=location.hash==="#module-map"?document.getElementById("module-map"):box;
        section.open=true;ModuleCore.refreshTasks();
        requestAnimationFrame(()=>section.scrollIntoView({block:"start"}));
      }
      if(["#module-periods","#dynamics"].includes(location.hash)&&["history","statistics","monitor","charts","profile"].every(moduleEnabled)){
        document.getElementById("member-analytics").open=true;
        const periods=document.getElementById("module-periods");
        periods.open=true;ModuleCore.refreshTasks();
        requestAnimationFrame(()=>periods.scrollIntoView({block:"start"}));
      }
      if(location.hash==="#competitive-report"&&moduleEnabled("copy")){
        document.getElementById("member-analytics").open=true;
        document.getElementById("module-statistics").open=true;
        ModuleCore.refreshTasks();
        requestAnimationFrame(()=>document.querySelector(".competitive-report")?.scrollIntoView({block:"start"}));
      }
      if(location.hash==="#activity-insights"&&moduleEnabled("charts")&&moduleEnabled("monitor")){
        const section=document.getElementById("activity-insights");
        section.open=true;
        ModuleCore.refreshTasks();
        section.scrollIntoView({block:"start"});
      }
    if(location.hash==="#notifications"&&AccountsCore.previewRole()==="officer"&&!document.getElementById("staff-inbox-launch").hidden)document.getElementById("staff-inbox-launch").click();});
  