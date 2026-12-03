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
 return Object.freeze({register,startAll,snapshot,health,pause});
}
let runtime=null,bootJob=null,interfaceToken=null;
const registryLabels={compat:"Совместимость",performance:"Performance Core",journal:"Journal Core",release:"Обновления",accounts:"Аккаунты",access:"Доступ",owner:"Владелец",appearance:"Оформление",profile:"Профиль",system:"System Core",modules:"Модули",workspace:"Рабочее пространство",notice:"Уведомления",journalui:"Интерфейс журнала",activity:"Активность",staff:"Офицерский центр",report:"Отчёт и состав",restore:"Восстановление разделов"};
const stateLabels={waiting:"Ожидает",starting:"Запуск",running:"Работает",limited:"Ограничен",disabled:"Отключён",paused:"Приостановлен",blocked:"Заблокирован",error:"Ошибка"};
function lifecycleChanged(s){try{if(["error","blocked","limited"].includes(s.state))JournalCore.record(s.state==="error"?"system.lifecycle_error":s.state==="blocked"?"system.lifecycle_blocked":"system.lifecycle_limited",s.state==="error"?"error":"warning",s.durationMs);
 if(s.id==="owner"&&s.state==="starting")interfaceToken=PerformanceCore.begin("startup.interface");
 if(s.id==="activity"&&s.state!=="starting"&&interfaceToken){PerformanceCore.end(interfaceToken);interfaceToken=null;}
 }catch{}}
function runtimeSnapshot(){return runtime?runtime.snapshot():[];}
function runtimeHealth(){return runtime?runtime.health():{state:"waiting",ready:0,total:0,errors:0,blocked:0,safeMode:false};}
function drawRuntime(){const summary=document.getElementById("system-runtime-summary"),list=document.getElementById("system-runtime-list");if(!summary||!list)return;
 if(typeof AccessCore==="undefined"||AccessCore.getRole()!=="owner"){summary.textContent="";list.replaceChildren();return;}
 const h=runtimeHealth();summary.textContent=(h.state==="error"?"Критический сбой":h.state==="limited"?"Ограниченный режим":h.state==="running"?"Системы готовы":"Запуск систем")+" · "+h.ready+" / "+h.total+" · Ошибок: "+h.errors;
 if(!document.getElementById("system-runtime").open)return;
 list.replaceChildren();for(const s of runtimeSnapshot()){const li=node("li");li.dataset.state=s.state==="error"?"error":s.state==="limited"||s.state==="blocked"?"warning":s.state==="running"?"ok":"info";li.append(node("strong",(registryLabels[s.id]||s.id)+(s.version?" v"+s.version:"")),node("small",stateLabels[s.state]+(s.durationMs===null?"":" · "+s.durationMs+" мс")+(s.reason==="compatibility"?" · несовместимость":s.reason==="dependency"?" · зависимость": "")));list.append(li);}}
function safeStartupFailure(){try{AccessCore.lockGuest();}catch{}try{StaffCore.disable();}catch{}try{const status=document.getElementById("message");if(status){status.textContent="Не удалось безопасно запустить приложение. ";const retry=node("button","Перезагрузить");retry.type="button";retry.addEventListener("click",()=>location.reload());const update=node("button","Обновления");update.type="button";update.addEventListener("click",()=>{const dialog=document.getElementById("settings-dialog");if(!dialog.open)dialog.showModal();document.getElementById("system-core").open=true;selectSystemTab("version");});status.append(retry,update);}showSystemState();}catch{}}
function boot({loadReport,checkRelease,mode}){
 if(bootJob)return bootJob;
 runtime=createRegistry({onChange:lifecycleChanged});
 const add=(id,start,opts={})=>runtime.register({id,start,...opts});
 const pm=(name,fn)=>PerformanceCore.measure(name,fn),pa=(name,fn)=>PerformanceCore.measureAsync(name,fn);
 add("compat",()=>{}, {required:true,compatible:()=>INSTALLED_RELEASE.core===VERSION&&INSTALLED_RELEASE.performanceCore===PerformanceCore.VERSION&&INSTALLED_RELEASE.journalCore===JournalCore.VERSION&&INSTALLED_RELEASE.moduleCore===ModuleCore.VERSION});
 add("performance",()=>PerformanceCore.init(),{version:"1.0.0",depends:["compat"]});
 add("journal",()=>JournalCore.startCapture(),{version:"2.0.0",depends:["compat","performance"]});
 add("release",()=>{try{ReleaseCore.initWhatsNew();}finally{checkRelease();}});
 add("accounts",()=>pm("startup.accounts",()=>AccountsCore.init()),{required:true,depends:["compat"]});
 add("access",()=>pa("startup.access",()=>AccessCore.init()),{required:true,depends:["accounts"],onFailure:()=>AccessCore.lockGuest()});
 add("owner",()=>OwnerCore.init(),{depends:["access"]});
 add("appearance",()=>AppearanceCore.init(),{depends:["access"]});
 add("profile",()=>ProfileShell.init(),{required:true,depends:["access"]});
 add("system",()=>{initSystemCenter();renderReleaseDescription(document.getElementById("installed-release"),INSTALLED_RELEASE);showSystemState();},{version:VERSION,required:true,depends:["profile"]});
 add("modules",()=>initModules(),{version:ModuleCore.VERSION,required:true,depends:["system","access"]});
 add("workspace",()=>WorkspaceCore.init(),{depends:["modules","appearance"]});
 add("notice",()=>NoticeCore.init(),{depends:["appearance","access"]});
 add("journalui",()=>initJournal(),{depends:["system","journal"]});
 add("activity",()=>ActivityCore.init(),{depends:["access"]});
 add("staff",()=>pa("startup.staff",()=>StaffCore.init()),{depends:["access","modules"],onFailure:()=>StaffCore.disable()});
 add("report",async()=>{await pa("startup.report",loadReport);return systemState.sourceType==="failed"?"error":systemState.sourceType==="cache"||systemState.audit?.warnings?"limited":undefined;},{required:true,depends:["access","modules"]});
 add("restore",()=>pm("startup.workspace",()=>WorkspaceCore.restore()),{depends:["workspace","report"]});
 // Best-effort early capture; it makes no authorization decisions.
 try{JournalCore.startCapture();}catch{}try{PerformanceCore.init();}catch{}
 const token=PerformanceCore.begin("startup.bootstrap");
 bootJob=(async()=>{let h;try{h=await runtime.startAll();if(h.state==="error"){if(runtimeSnapshot().some(s=>s.required&&s.id!=="report"&&["error","blocked"].includes(s.state)))safeStartupFailure();}else PerformanceCore.navigationReady();return h;}
 catch{safeStartupFailure();return {state:"error",safeMode:true};}
 finally{const failed=!h||h.state==="error";PerformanceCore.end(token,failed?"error":"ok");PerformanceCore.saveStartup(INSTALLED_RELEASE.build,mode,["online","cache","failed"].includes(systemState.sourceType)?systemState.sourceType:"unknown");try{drawRuntime();}catch{}}})();return bootJob;
}
function systemField(id,text){document.getElementById(id).textContent=text;}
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
  systemField("system-local",local);drawRuntime();
}
function selectSystemTab(id){
  const valid=["overview","data","version"];
  if(!valid.includes(id))id="overview";
  if(typeof AccessCore!=="undefined"&&AccessCore.getRole()!=="owner")id="version";
  for(const button of document.querySelectorAll("[data-system-tab]"))button.setAttribute("aria-pressed",String(button.dataset.systemTab===id));
  for(const panel of document.querySelectorAll("[data-system-panel]"))panel.hidden=panel.dataset.systemPanel!==id;
}
function openSystem(id,scroll=false){
  if(typeof ProfileShell!=="undefined")ProfileShell.openSettings();
  const root=document.getElementById("system-core");root.open=true;selectSystemTab(id);
  if(scroll)root.scrollIntoView({block:"start"});
}
function initSystemCenter(){
  for(const button of document.querySelectorAll("[data-system-tab]"))button.addEventListener("click",()=>selectSystemTab(button.dataset.systemTab));
  document.getElementById("system-open-link").addEventListener("click",()=>openSystem("overview"));
  document.getElementById("update-notice").addEventListener("click",()=>openSystem("version"));
  let deferredHash=false;const handleHash=()=>{if(!["#system-update","#system-core"].includes(location.hash))return;const news=document.getElementById("whats-new-dialog");if(news.open){if(!deferredHash){deferredHash=true;news.addEventListener("close",()=>{deferredHash=false;handleHash();},{once:true});}return;}if(location.hash==="#system-update")openSystem("version",true);else openSystem("overview");};
  window.addEventListener("hashchange",handleHash);handleHash();
  document.getElementById("system-core").addEventListener("toggle",refreshSystemOverview);
  document.getElementById("system-runtime").addEventListener("toggle",drawRuntime);
  const meta=INSTALLED_RELEASE;
  systemField("passport-digest",meta.moduleDigest||"—");
  systemField("passport-build-checks",meta.buildChecks?.join(" · ")||"Не указаны");
  if(location.hash!=="#system-update")selectSystemTab("overview");refreshSystemOverview();
}
return Object.freeze({VERSION,createRegistry,boot,runtimeSnapshot,runtimeHealth,showSystemState,refreshSystemOverview,selectSystemTab,initSystemCenter,openSystem});
})();
const {showSystemState,refreshSystemOverview,selectSystemTab,initSystemCenter}=SystemCore;
