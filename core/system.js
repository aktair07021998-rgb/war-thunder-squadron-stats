const SystemCore=(()=>{

// System Core 3.0.0: deterministic, dependency-aware startup orchestration.
const VERSION="3.0.0";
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
function boot({loadReport,checkRelease,mode,probeReport,applyRecovery}){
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
 add("recovery",()=>RecoveryCore.init({probe:probeReport,apply:applyRecovery}),{version:RecoveryCore.VERSION,depends:["compat","cache","scheduler"]});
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
const diagnosticView=()=>ownerView()||(typeof AccessCore!=="undefined"&&AccessCore.getRole()!=="guest"&&typeof StaffCore!=="undefined"&&StaffCore.canViewSystem?.()===true);
function drawCenter(){
 const root=document.getElementById("system-core");if(!root?.open||!diagnosticView())return;
 const h=runtimeHealth(),tasks=ModuleCore.taskSnapshot();
 const state=h.state==="error"?"Ошибка":h.state==="limited"?"Ограничен":h.state==="running"?"Готов":"Запуск";
 systemField("system-run-state",state);document.getElementById("system-run-state").dataset.state=h.state==="error"?"error":h.state==="limited"?"warning":h.state==="running"?"ok":"info";
 systemField("system-ready-count",h.ready+" / "+h.total);systemField("system-start-ms",fmtMs(typeof PerformanceCore!=="undefined"?PerformanceCore.latest("startup.navigation"):null));systemField("system-task-count",tasks.filter(x=>x.state==="running").length+" / "+tasks.length);
 systemField("system-error-count",String(h.errors+tasks.reduce((n,t)=>n+t.errors,0))+" · запуск / модули");
 const recovery=RecoveryCore.snapshot();const recoveryLabels={idle:"Не требуется",waiting:"Ожидание",running:"Проверка источников",recovered:"Восстановлено",available:"Новые данные готовы",exhausted:"Лимит попыток"};systemField("system-recovery-state",(recoveryLabels[recovery.state]||"—")+" · "+recovery.attempts+" / "+recovery.maxAttempts);
 if(centerTab==="overview"){const n=NetworkCore.snapshot(),c=CacheCore.snapshot(),s=SchedulerCore.snapshot(),r=RenderCore.snapshot(),total=c.hits+c.misses;systemField("system-overview-network",n.active+" активных · "+n.queued+" в очереди · "+(n.failed+n.timeouts)+" сбоев");systemField("system-overview-cache",total?Math.round(c.hits*100/total)+"% · "+c.hits+" / "+total:"Нет чтений");systemField("system-overview-scheduler",s.running+" активных · "+s.waiting+" ожидают · "+s.paused+" пауза");systemField("system-overview-render",r.drawn+" обновлений · "+r.coalesced+" объединено · "+r.skipped+" пропущено");}
 else if(centerTab==="cores"){
  const list=document.getElementById("system-core-versions"),cores=runtimeSnapshot().filter(x=>["system","modules","journal","performance","network","cache","scheduler","recovery","render"].includes(x.id));refreshList(list,cores,(list,items)=>{for(const s of items){const id=s.id;const li=node("li");li.dataset.state=s?.state==="running"?"ok":s?.state==="error"?"error":"info";li.append(node("strong",registryLabels[id]+" v"+(s?.version||"—")),node("small",(stateLabels[s?.state]||"Ожидает")+" · "+fmtMs(s?.durationMs)));list.append(li);}});
  const taskList=document.getElementById("system-task-list");refreshList(taskList,tasks,(taskList,items)=>{for(const t of items){const li=node("li");li.dataset.state=t.state==="running"?"ok":t.state==="error"?"error":"info";li.append(node("strong",moduleDefinitions.find(m=>m.id===t.id)?.name||t.id),node("small",(stateLabels[t.state]||t.state)+" · запусков: "+t.starts+" · ошибок: "+t.errors));taskList.append(li);}});drawRuntime();
 }else if(centerTab==="speed"){
  const p=PerformanceCore.snapshot(),op=p.operations;
  systemField("system-longtasks",p.longTasks?String(p.longTasks.count):"Недоступно");
  const render=RenderCore.snapshot();systemField("system-render-state",render.drawn+" · пропущено "+render.skipped+" · объединено "+render.coalesced+" · повторно использовано "+render.reused);
  const sched=SchedulerCore.snapshot();systemField("system-scheduler-state",sched.running+" / "+sched.waiting+" · пауза "+sched.paused+" · запусков "+sched.started+" · объединено "+sched.coalesced);
  const net=NetworkCore.snapshot();systemField("system-request-count",String(net.attempts));systemField("system-network-state",net.active+" / "+net.queued+" · объединено "+net.joined+" · повторов "+net.retries+" · тайм-аутов "+net.timeouts);
  const body=document.getElementById("system-speed-rows");refreshList(body,op,(body,op)=>{for(const [id,m] of Object.entries(op)){const tr=node("tr");for(const v of [operationLabels[id]||id,fmtMs(m.lastMs),fmtMs(m.medianMs),fmtMs(m.p95Ms),String(m.samples),String(m.errors)])tr.append(node("td",v));body.append(tr);}
  if(!Object.keys(op).length){const tr=node("tr"),td=node("td","Нет измерений");td.colSpan=6;tr.append(td);body.append(tr);}});
  const history=document.getElementById("system-speed-history");if(history.parentElement?.open)refreshList(history,PerformanceCore.history().slice(-5).reverse(),(history,items)=>{for(const e of items){const li=node("li");li.append(node("strong",fmtMs(e.operations["startup.navigation"]?.lastMs)+" · "+(e.mode==="app"?"PWA":"Сайт")+" · "+e.source),node("small",new Date(e.at).toLocaleString("ru-RU")+" · "+e.build));history.append(li);}if(!history.children.length)history.append(node("li","Нет сохранённых запусков."));});
 }else if(centerTab==="data"){const c=CacheCore.snapshot(),total=c.hits+c.misses;systemField("system-cache-hits",c.hits+" / "+total+(total?" · "+Math.round(c.hits*100/total)+"%":""));systemField("system-cache-size",Math.round(c.estimatedBytes/1024)+" / "+Math.round(c.budgetBytes/1024)+" КиБ · загружено");systemField("system-cache-status",(c.storageOK?"Хранилище доступно":"Только память")+" · отказов "+c.writeFailures+" · отклонено "+c.invalid);}
 else if(centerTab==="journal"){document.getElementById("system-journal-disabled").hidden=moduleEnabled("journal");try{JournalCore.refreshAccess();}catch{}}
}
function cancelCenter(){if(centerTimer!==null){clearTimeout(centerTimer);centerTimer=null;}}
function scheduleCenter(){if(centerTimer!==null||document.hidden||centerTab==="version"||!document.getElementById("system-core")?.open||!diagnosticView()||typeof setTimeout!=="function")return;centerTimer=setTimeout(()=>{centerTimer=null;drawCenter();},500);}
function refreshCenterAccess(){if(typeof document.documentElement!=="undefined")document.documentElement.dataset.systemAccess=diagnosticView()?"diagnostics":"updates";systemField("system-summary",diagnosticView()?"⚙️ Центр системы":"↻ Обновление приложения");if(!diagnosticView()){cancelCenter();for(const id of ["system-core-versions","system-task-list","system-runtime-list","system-speed-rows","system-speed-history"]){const el=document.getElementById(id);if(el){el.replaceChildren();listSignatures.delete(el);}}for(const id of ["system-run-state","system-ready-count","system-start-ms","system-task-count","system-error-count","system-longtasks","system-request-count","system-network-state","system-cache-hits","system-cache-size","system-cache-status","system-scheduler-state","system-recovery-state","system-render-state","system-overview-network","system-overview-cache","system-overview-scheduler","system-overview-render"])systemField(id,"—");}selectSystemTab(diagnosticView()?(centerTab==="version"?"overview":centerTab):"version");}

    function showSystemState(){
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
      const list=document.getElementById("core-checks");list.replaceChildren();
      if(audit)for(const check of audit.checks){const li=node("li");li.dataset.state=check.state;li.append(node("strong",({ok:"✓ ",warning:"! ",error:"× ",info:"ℹ "})[check.state]+check.name));if(check.detail)li.append(node("small",check.detail));list.append(li);}
      systemField("core-audit-count",audit?audit.checks.filter(c=>c.state==="ok").length+" пройдено · "+audit.warnings+" замечаний · "+audit.errors+" ошибок":"Нет загруженных данных");
      document.getElementById("core-attempts").replaceChildren(...state.attempts.map(t=>node("li",t)));
      refreshSystemOverview();
    }
function refreshSystemOverview(){
  const audit=systemState.audit;
  systemField("system-version","v"+INSTALLED_RELEASE.version);systemField("simple-system-version","Версия приложения: v"+INSTALLED_RELEASE.version);
  systemField("system-mode",appMode?"Приложение":"Сайт");
  systemField("system-modules",moduleDefinitions.filter(m=>moduleEnabled(m.id)).length+" / "+moduleDefinitions.length);
  const checks=audit?.checks?.filter(c=>c.state!=="info")||[];
  systemField("system-audit",checks.length?checks.filter(c=>c.state==="ok").length+" / "+checks.length:"—");
  systemField("system-data-snapshot",document.getElementById("passport-snapshot").textContent);
  systemField("system-data-rows",audit?audit.rows+" / "+audit.complete+" полных":"—");
  systemField("system-data-source",systemState.source||"—");
  let local="Недоступно";
  try{const item=localStorage.getItem("3bepb-report:"+branch+":"+path);local=item?"Есть сохранённая копия":"Нет сохранённой копии";}catch{}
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
  for(const button of document.querySelectorAll("[data-system-tab]"))button.addEventListener("click",()=>selectSystemTab(button.dataset.systemTab));
  document.getElementById("system-open-link").addEventListener("click",()=>openSystem("overview"));
  document.getElementById("update-notice").addEventListener("click",()=>openSystem("version"));
  let deferredHash=false;const handleHash=()=>{if(!["#system-update","#system-core"].includes(location.hash))return;const news=document.getElementById("whats-new-dialog");if(news.open){if(!deferredHash){deferredHash=true;news.addEventListener("close",()=>{deferredHash=false;handleHash();},{once:true});}return;}if(location.hash==="#system-update")openSystem("version",true);else openSystem("overview");};
  window.addEventListener("hashchange",handleHash);handleHash();
  document.getElementById("system-core").addEventListener("toggle",()=>{if(!document.getElementById("system-core").open){cancelCenter();return;}refreshSystemOverview();drawCenter();});
  document.getElementById("system-refresh-metrics").addEventListener("click",drawCenter);
  if(typeof PerformanceCore!=="undefined")PerformanceCore.subscribe(scheduleCenter);
  document.addEventListener?.("staff-refresh-view",refreshCenterAccess);
  document.addEventListener?.("access-state-change",refreshCenterAccess);
  document.addEventListener?.("module-policy-change",scheduleCenter);
  document.addEventListener?.("module-task-change",scheduleCenter);
  document.addEventListener?.("scheduler-change",scheduleCenter);
  document.addEventListener?.("recovery-change",scheduleCenter);
  document.addEventListener?.("render-change",scheduleCenter);
  document.addEventListener?.("cache-change",scheduleCenter);
  document.addEventListener?.("network-change",scheduleCenter);
  document.getElementById("system-speed-history").parentElement?.addEventListener("toggle",drawCenter);
  document.addEventListener?.("visibilitychange",()=>{if(document.hidden)cancelCenter();else scheduleCenter();});
  document.getElementById("system-runtime").addEventListener("toggle",drawRuntime);
  const meta=INSTALLED_RELEASE;
  systemField("passport-digest",meta.moduleDigest||"—");
  systemField("passport-build-checks",meta.buildChecks?.join(" · ")||"Не указаны");
  if(typeof document.documentElement!=="undefined")document.documentElement.dataset.systemAccess=diagnosticView()?"diagnostics":"updates";if(location.hash!=="#system-update")selectSystemTab("overview");refreshSystemOverview();
}
return Object.freeze({VERSION,createRegistry,boot,runtimeSnapshot,runtimeHealth,confirmReportRecovery:async()=>{const result=await runtime?.confirmRecovery("report");drawRuntime();scheduleCenter();return result;},refreshCenterAccess,showSystemState,refreshSystemOverview,selectSystemTab,initSystemCenter,openSystem});
})();
const {showSystemState,refreshSystemOverview,selectSystemTab,initSystemCenter}=SystemCore;
