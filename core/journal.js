// Journal Core 2.0.0 — local structured technical events, no raw messages or payloads.
const JournalCore=(()=>{
 const VERSION="2.0.0",KEY="3bepb-tech-journal-v2",OLD="3bepb-tech-journal-v1",MAX=1000,BYTES=524288,AGE=7*86400000;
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
 function drawJournal(){if(!ready)return;const list=document.getElementById("journal-list"),count=document.getElementById("journal-count");if(!list||!count)return;if(!canView()){list.replaceChildren();count.textContent="";const field=document.getElementById("journal-fallback");field.value="";field.hidden=true;return;}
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
