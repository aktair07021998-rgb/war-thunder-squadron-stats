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
