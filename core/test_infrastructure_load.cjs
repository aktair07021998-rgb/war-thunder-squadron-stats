// Stress deterministic clocks and controlled transport; never reaches a real server.
const assert=require("node:assert/strict");
const {createManager}=require("./network.js"),{createScheduler}=require("./scheduler.js"),{createRenderer}=require("./render.js");
(async()=>{
 let role=true,starts=[],releases=[],active=0,peak=0;
 const manager=createManager({fetcher:(url,{signal})=>{starts.push(url);active++;peak=Math.max(peak,active);return new Promise((resolve,reject)=>{let done=false;const settle=(ok)=>{if(done)return;done=true;active--;ok?resolve(new Response("{}",{status:200})):reject(Error("abort"));};signal.addEventListener("abort",()=>settle(false),{once:true});releases.push(()=>settle(true));});}});
 const controllers=Array.from({length:63},()=>new AbortController());
 const jobs=controllers.map((c,i)=>manager.request("https://fixture.invalid/"+i,{signal:c.signal,method:"POST",body:"private"},{kind:"rpc",priority:3,timeoutMs:10000,guard:()=>role}).catch(e=>e.code));
 assert.equal(manager.snapshot().active,3);assert.equal(manager.snapshot().queued,60);
 await assert.rejects(manager.request("https://fixture.invalid/overflow",{},{priority:1}),e=>e.code==="queue-full");
 const urgent=manager.request("https://fixture.invalid/auth",{},{priority:0,kind:"account",timeoutMs:10000});
 assert.equal(starts.at(-1),"https://fixture.invalid/auth");assert.equal(manager.snapshot().active,4);
 role=false;for(const f of releases.slice())f();await urgent;const outcomes=await Promise.all(jobs);
 assert(outcomes.every(x=>x==="stale"));assert.equal(starts.length,4);assert.equal(active,0);assert.equal(peak,4);assert.equal(manager.snapshot().queued,0);assert.equal(manager.snapshot().active,0);
 assert(!JSON.stringify(manager.snapshot()).includes("fixture.invalid"));
 let now=0,visible=true,online=true,seq=0;const timers=new Map(),counts={access:0,staff:0,activity:0},maxTimers={n:0};
 const scheduler=createScheduler({clock:()=>now,visible:()=>visible,online:()=>online,setTimer:(fn,ms)=>{timers.set(++seq,{fn,at:now+ms});maxTimers.n=Math.max(maxTimers.n,timers.size);return seq;},clearTimer:id=>timers.delete(id)});
 const tick=async ms=>{now+=ms;for(let i=0;i<24;i++){for(const [id,t] of [...timers])if(t.at<=now&&timers.delete(id))t.fn();await Promise.resolve();}};
 scheduler.register("access.verify",{interval:60000,priority:0,resume:true,run:()=>counts.access++});
 scheduler.register("staff.refresh",{interval:30000,priority:1,resume:true,run:()=>counts.staff++});
 scheduler.register("activity.heartbeat",{interval:60000,priority:3,run:()=>counts.activity++});scheduler.start();
 for(let i=0;i<960;i++)await tick(30000);
 assert.deepEqual(counts,{access:480,staff:960,activity:480});
 const before={...counts};visible=false;scheduler.wake();await tick(8*3600000);assert.deepEqual(counts,before);assert.equal(timers.size,0);
 visible=true;online=false;scheduler.wake();await tick(3600000);assert.deepEqual(counts,before);
 online=true;scheduler.wake();await tick(0);assert.deepEqual(counts,{access:481,staff:961,activity:481});assert.equal(maxTimers.n,1);scheduler.stop();assert.equal(timers.size,0);
 let rendered=0;const renderer=createRenderer({setTimer:(fn,ms)=>{timers.set(++seq,{fn,at:now+ms});return seq;},clearTimer:id=>timers.delete(id),clock:()=>now});
 for(let burst=0;burst<100;burst++){for(let i=0;i<20;i++)renderer.request("search",()=>rendered++);assert.equal(renderer.snapshot().pending,1);await tick(80);for(let i=0;i<20;i++)renderer.reuse(burst*20+i,()=>({}));assert(renderer.snapshot().retained<=256);}
 assert.equal(rendered,100);assert.equal(renderer.snapshot().coalesced,1900);assert.equal(renderer.snapshot().pending,0);renderer.invalidate();assert.equal(renderer.snapshot().retained,0);
 console.log("Integrated load regression OK: 63 normal jobs + reserved critical admission, no stale dispatch/results, 8h active + 8h hidden + 1h offline simulated, 2000 inputs -> 100 renders, bounded pool");
})().catch(e=>{console.error(e);process.exitCode=1;});
