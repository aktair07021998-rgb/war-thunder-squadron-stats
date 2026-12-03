// Network Core 1.0.0: bounded foreground transport; no persisted requests or credentials.
const NetworkCore=(()=>{
 const VERSION="1.0.0",ROOT="aktair07021998-rgb/war-thunder-squadron-stats";
 const err=(code)=>Object.assign(Error(code),{name:code==="cancelled"||code==="timeout"?"AbortError":"NetworkError",code});
 const defaultClock=()=>typeof performance!=="undefined"?performance.now():Date.now();
 function createManager({fetcher=(...a)=>fetch(...a),clock=defaultClock,limit=4,maxPending=64,observe=()=>{},event=()=>{},change=()=>{},online=()=>typeof navigator==="undefined"||navigator.onLine!==false}={}){
  const queue=[],jobs=new Set(),flights=new Map(),sources={};let active=0,noncritical=0,seq=0;
  const stats={submitted:0,attempts:0,joined:0,completed:0,failed:0,cancelled:0,timeouts:0,retries:0,rejected:0,peakActive:0,peakQueued:0};
  const notify=(name,ms,status="ok")=>{try{observe(name,Math.max(0,ms),status);}catch{}};
  const signalEvent=code=>{try{event(code);}catch{}};const changed=()=>{try{change();}catch{}};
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
