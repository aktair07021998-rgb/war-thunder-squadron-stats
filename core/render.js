// Render Core 1.0.0 — bounded keyed node reuse and coalesced search input.
const RenderCore=(()=>{
 const VERSION="1.0.0";
 function createRenderer({setTimer=(fn,ms)=>setTimeout(fn,ms),clearTimer=t=>clearTimeout(t),clock=()=>typeof performance!=="undefined"?performance.now():Date.now(),observe=()=>{},event=()=>{},change=()=>{},limit=256}={}){
  const pending=new Map(),pool=new Map(),keys=new Map();const stats={requested:0,coalesced:0,cancelled:0,drawn:0,skipped:0,created:0,reused:0,invalidations:0,errors:0};
  const notify=()=>{try{change();}catch{}};
  function cancel(id){const p=pending.get(id);if(!p)return false;clearTimer(p.timer);pending.delete(id);stats.cancelled++;notify();return true;}
  function run(p){try{p.fn();}catch(e){stats.errors++;try{event("render.failure");}catch{}throw e;}finally{notify();}}
  function request(id,fn,delay=80){stats.requested++;if(pending.has(id)){cancel(id);stats.coalesced++;}if(pending.size>=16)throw Error("Render queue full");const p={fn,timer:null};p.timer=setTimer(()=>{if(pending.get(id)!==p)return;pending.delete(id);try{run(p);}catch{}},Math.max(0,delay));pending.set(id,p);notify();}
  function flush(id){const p=pending.get(id);if(!p)return false;clearTimer(p.timer);pending.delete(id);run(p);return true;}
  function draw(id,key,fn){if(keys.get(id)===key){stats.skipped++;notify();return false;}const t=clock();try{fn();keys.set(id,key);stats.drawn++;try{observe("render.commit",Math.max(0,clock()-t),"ok");}catch{}return true;}catch(e){keys.delete(id);stats.errors++;try{observe("render.commit",Math.max(0,clock()-t),"error");event("render.failure");}catch{}throw e;}finally{notify();}}
  function reuse(key,make){if(pool.has(key)){const n=pool.get(key);pool.delete(key);pool.set(key,n);stats.reused++;return n;}const n=make();stats.created++;pool.set(key,n);while(pool.size>limit)pool.delete(pool.keys().next().value);return n;}
  function invalidate(){keys.clear();pool.clear();stats.invalidations++;notify();}
  function snapshot(){return {...stats,pending:pending.size,retained:pool.size,limit};}
  return Object.freeze({request,cancel,flush,draw,reuse,invalidate,snapshot});
 }
 const engine=createRenderer({observe:(n,t,s)=>{try{PerformanceCore.record(n,t,s);}catch{}},event:code=>{try{JournalCore.record(code,"error");}catch{}},change:()=>{try{document.dispatchEvent(new Event("render-change"));}catch{}}});
 return Object.freeze({VERSION,createRenderer,init:()=>{},...engine});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=RenderCore;
