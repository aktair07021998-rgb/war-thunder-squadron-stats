// Performance Core 1.0.0 — local, bounded, allowlisted measurements only.
const PerformanceCore=(()=>{
  const VERSION="1.0.0", LIMIT=128, HISTORY=20, KEY="3bepb-performance-v1";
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
  function percentile(values,p){const a=[...values].sort((x,y)=>x-y);return a[Math.max(0,Math.ceil(a.length*p)-1)]??null;}
  const round=n=>n===null?null:Math.round(n*1000)/1000;
  function latest(name){return round(buckets.get(name)?.last??null);}
  function snapshot(){const operations={};for(const [name,b] of buckets){operations[name]={count:b.count,errors:b.errors,samples:b.values.length,lastMs:round(b.last),medianMs:round(percentile(b.values,.5)),p95Ms:round(percentile(b.values,.95))};}
    return {version:VERSION,clockAvailable:!!clock,longTasks:longTasks?{...longTasks}:null,operations};}
  function init(){if(started)return;started=true;try{if(typeof PerformanceObserver==="undefined"||!PerformanceObserver.supportedEntryTypes?.includes("longtask"))return;longTasks={count:0,totalMs:0,maxMs:0};observer=new PerformanceObserver(list=>{for(const e of list.getEntries()){if(!finite(e.duration))continue;longTasks.count++;longTasks.totalMs+=e.duration;longTasks.maxMs=Math.max(longTasks.maxMs,e.duration);}});observer.observe({type:"longtask",buffered:true});}catch{longTasks=null;observer=null;}}
  function stop(){try{observer?.disconnect();}catch{}observer=null;}
  function navigationReady(){const t=now();try{if(t!==null&&performance.getEntriesByType("navigation").length)record("startup.navigation",t);}catch{}}
  function cleanEntry(x){if(!x||typeof x.build!=="string"||!/^[A-Za-z0-9._-]{1,64}$/.test(x.build)||!["app","web"].includes(x.mode)||!["online","cache","failed","unknown"].includes(x.source)||typeof x.at!=="string"||!Number.isFinite(Date.parse(x.at)))return null;const operations={};for(const name of names){const m=x.operations?.[name];if(m&&Number.isSafeInteger(m.count)&&m.count>0&&Number.isSafeInteger(m.errors)&&m.errors>=0&&m.errors<=m.count&&Number.isSafeInteger(m.samples)&&m.samples>0&&m.samples<=LIMIT&&m.samples<=m.count&&[m.lastMs,m.medianMs,m.p95Ms].every(finite))operations[name]={count:m.count,errors:m.errors,samples:m.samples,lastMs:m.lastMs,medianMs:m.medianMs,p95Ms:m.p95Ms};}return {build:x.build,mode:x.mode,source:x.source,at:x.at,operations};}
  function history(){try{const raw=localStorage.getItem(KEY);if(!raw||raw.length>262144)return [];const entries=JSON.parse(raw);return Array.isArray(entries)?entries.slice(-HISTORY).map(cleanEntry).filter(Boolean):[];}catch{return [];}}
  function saveStartup(build,mode,source){if(historySaved)return false;const item=cleanEntry({build,mode,source,at:new Date().toISOString(),operations:snapshot().operations});if(!item)return false;try{const next=[...history(),item].slice(-HISTORY);localStorage.setItem(KEY,JSON.stringify(next));historySaved=true;return true;}catch{return false;}}
  return Object.freeze({VERSION,init,stop,record,subscribe,begin,end,measure,measureAsync,latest,snapshot,navigationReady,history,saveStartup});
})();
