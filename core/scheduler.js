// Scheduler Core 1.0.0 — one foreground timer, bounded lanes, no background catch-up storm.
const SchedulerCore=(()=>{
 const VERSION="1.0.0";
 function createScheduler({clock=()=>Date.now(),setTimer=(fn,ms)=>setTimeout(fn,ms),clearTimer=t=>clearTimeout(t),visible=()=>!document.hidden,online=()=>navigator.onLine!==false,observe=()=>{},event=()=>{},onChange=()=>{}}={}){
  const tasks=new Map(),stats={started:0,completed:0,errors:0,coalesced:0,cancelled:0,wakes:0,peakRunning:0};let timer=null,enabled=false,pumping=false;
  const changed=()=>{try{onChange();}catch{}},metric=(n,t,s="ok")=>{try{observe(n,Math.max(0,t),s);}catch{}};
  const notify=code=>{try{event(code);}catch{}};
  const eligible=t=>{try{return enabled&&visible()&&online()&&t.allowed();}catch{return false;}};
  function disarm(){if(timer!==null){clearTimer(timer);timer=null;}}
  function arm(){disarm();if(!enabled||!visible()||!online())return;const running=[...tasks.values()].filter(t=>t.running),critical=running.some(t=>t.priority===0),normal=running.some(t=>t.priority!==0);
   const times=[...tasks.values()].filter(t=>!t.running&&eligible(t)&&t.due!==null&&(t.priority===0?!critical:!normal)).map(t=>t.due);
   if(times.length)timer=setTimer(()=>{timer=null;pump();},Math.max(0,Math.min(...times)-clock()));}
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
