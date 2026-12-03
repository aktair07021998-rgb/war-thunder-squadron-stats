// Diagnostic Core: read-only, session-local, bounded and sanitized. No extra network requests.
const DiagnosticCore=(()=>{
 const defs=[
 ["release-ui","Release Core","Метаданные установленной версии"],
 ["accounts","Account Core","Локальная сессия"],
 ["access","Access Control","Account Core · Supabase"],
 ["owner","Owner Core","Access Control"],
 ["appearance","Appearance Core","Account Core · устройство"],
 ["profile","Profile Core","Account Core · Access Control"],
 ["system","System Core","Access Control · метаданные"],
 ["modules","Module Core","Access Control · настройки"],
 ["workspace","Workspace Core","Module Core · Appearance Core"],
 ["notice","Notice Core","Appearance Core · настройки"],
 ["journal","Journal Core","Локальное хранилище"],
 ["activity","Activity Core","Account Core · Access Control"],
 ["staff","Staff Core","Account Core · Access Control · Supabase"],
 ["report","Data / Integrity Core","GitHub · проверка и отрисовка состава"],
 ["history","History Core","GitHub · CSV"],
 ["restore","Рабочее пространство: восстановление","Готовность отчёта"],["staff-refresh","Обновление офицерских данных","Staff Core · Supabase"],["access-refresh","Повторная проверка доступа","Access Control · Supabase"],["activity-ping","Регистрация активности","Activity Core · Supabase"]];
 const kinds={auth:"Supabase · авторизация",rpc:"Supabase · RPC",report:"GitHub · состав",history:"GitHub · история",release:"GitHub Pages · версия",other:"Прочие"};
 function createMonitor(clock,transport,notify=()=>{}){
  const phases=Object.fromEntries(defs.map(([k])=>[k,{state:"waiting",ms:null,end:null,count:0}]));
  const network=Object.fromEntries(Object.keys(kinds).map(k=>[k,{total:0,ok:0,failed:0,pending:0,sum:0,max:0,last:null}]));
  const errors=[],events=[];const record=(type,key,state,ms)=>{events.push({type,key,state,ms,at:Math.max(0,Math.round(clock()))});if(events.length>100)events.shift();};const emit=()=>{try{notify();}catch{}};
  function run(key,fn){if(!Object.hasOwn(phases,key))return fn();const p=phases[key],t=clock(),count=++p.count;p.state="running";p.ms=null;emit();
   const finish=state=>{if(p.count!==count)return;p.state=state;p.end=Math.round(clock());p.ms=Math.max(0,Math.round(clock()-t));record("phase",key,state,p.ms);emit();};
   try{const value=fn();if(value&&typeof value.then==="function")return Promise.resolve(value).then(v=>{finish("done");return v;},e=>{finish("error");throw e;});finish("done");return value;}catch(e){finish("error");throw e;}}
  async function fetchMeasured(key,...args){const k=Object.hasOwn(network,key)?key:"other",n=network[k],t=clock();n.total++;n.pending++;emit();
   let failure=null;try{const r=await transport(...args);if(!r.ok)failure=Number.isInteger(r.status)&&r.status>=100&&r.status<=599?"HTTP "+r.status:"HTTP ошибка";return r;}catch(e){failure=e?.name==="AbortError"?"Отменён / тайм-аут":"Сетевая ошибка";throw e;}finally{const ms=Math.max(0,Math.round(clock()-t));n.pending--;n.last=ms;n.sum+=ms;n.max=Math.max(n.max,ms);if(failure){n.failed++;errors.push({kind:k,status:failure,ms});if(errors.length>40)errors.shift();}else n.ok++;record("http",k,failure||"ok",ms);emit();}}
  function snapshot(){return {phases:Object.fromEntries(Object.entries(phases).map(([k,p])=>[k,{...p}])),network:Object.fromEntries(Object.entries(network).map(([k,n])=>[k,{...n}])),errors:errors.map(e=>({...e})),events:events.map(e=>({...e}))};}
  return Object.freeze({run,fetch:fetchMeasured,snapshot});
 }
 const monitor=createMonitor(()=>performance.now(),(...args)=>fetch(...args),()=>{renderIfOpen();if(typeof PerformanceJournal!=="undefined")PerformanceJournal.changed();});
 const $=id=>document.getElementById(id);let ready=false,scheduled=false,wasOwner=false;
 const allowed=()=>typeof AccessCore!=="undefined"&&AccessCore.getRole()==="owner";
 const states={waiting:"Не запускался",running:"Выполняется",done:"Завершён",error:"Ошибка"};
 function totals(s){const values=Object.values(s.network);return {total:values.reduce((a,n)=>a+n.total,0),failed:values.reduce((a,n)=>a+n.failed,0),pending:values.reduce((a,n)=>a+n.pending,0),done:Object.values(s.phases).filter(p=>p.state==="done").length};}
 function status(s){const source=["online","cache","failed","loading"].includes(systemState.sourceType)?systemState.sourceType:"loading",p=s.phases.report;return {source,reportReady:(source==="online"||source==="cache")&&p.state==="done"?p.end:null,rows:Number.isSafeInteger(systemState.audit?.rows)?systemState.audit.rows:null,errors:Number.isSafeInteger(systemState.audit?.errors)?systemState.audit.errors:null};}
 function checkLocal(s){const st=status(s);let storage=false;try{localStorage.getItem("3bepb-history-v1");storage=true;}catch{}const ver=/^\d+\.\d+\.\d+$/;return [
 ["Метаданные версии",ver.test(INSTALLED_RELEASE.version)&&ver.test(INSTALLED_RELEASE.core)&&/^[a-f0-9]{64}$/i.test(INSTALLED_RELEASE.moduleDigest||"")?"Формат корректен (не проверка кеша)":"Требуется проверка"],
 ["Локальное хранилище",storage?"Чтение доступно":"Чтение недоступно"],
 ["Основной отчёт",st.source==="failed"?"Недоступен":st.errors===null?"Ещё не проверен":st.errors===0?(st.source==="cache"?"Кеш: ошибок нет":"Ошибок целостности нет"):"Обнаружены ошибки"],
 ["Подключение",navigator.onLine?"Сеть доступна по браузеру":"Офлайн"],
 ["Service worker",!("serviceWorker" in navigator)?"Не поддерживается":navigator.serviceWorker.controller?"Управляет страницей":"Не управляет страницей"],
 ["Этапы запуска",Object.values(s.phases).some(p=>p.state==="error")?"Зафиксирован сбой": "Нет зарегистрированных исключений"],
 ["Сетевые запросы",totals(s).failed?"Ошибок HTTP / сети: "+totals(s).failed:"Ошибок HTTP / сети не зафиксировано"]];}
 function reportText(s){const st=status(s),t=totals(s);return ["Технический отчёт .3BEPb.","Версия: "+INSTALLED_RELEASE.version+" · Ядро: "+INSTALLED_RELEASE.core,"Сборка: "+INSTALLED_RELEASE.build,"Источник отчёта: "+st.source,"Строк: "+(st.rows??"—")+" · Ошибок данных: "+(st.errors??"—"),"Состав готов от начала навигации: "+(st.reportReady===null?"—":st.reportReady+" мс"),"HTTP-запросы текущей вкладки: "+t.total+" · Ошибки: "+t.failed+" · В процессе: "+t.pending,"Этапы:",...defs.map(([k,n])=>n+": "+states[s.phases[k].state]+(s.phases[k].ms===null?"":" · "+s.phases[k].ms+" мс")),"Сеть (до HTTP-ответа):",...Object.entries(s.network).filter(([,n])=>n.total).map(([k,n])=>kinds[k]+": "+n.total+" · ошибок "+n.failed+" · среднее "+(n.ok+n.failed?Math.round(n.sum/(n.ok+n.failed))+" мс":"—")),"Самопроверка:",...checkLocal(s).map(([k,v])=>k+": "+v),"Локальные измерения. Не проверяет работу серверов в целом, не включает service worker и содержимое запросов."].join("\n");}
 function node(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
 function row(title,state,detail,key){const d=node("div"),h=node("div"),label=node("strong",title),s=node("span",state);d.className="diag-row";h.className="diag-row-head";s.className="diag-state";if(key)s.dataset.state=key;h.append(label,s);d.append(h,node("small",detail));return d;}
 function clearPanel(){for(const id of ["diag-core-list","diag-network-list","diag-network-errors","diag-checks"])$(id).replaceChildren();$("diag-report-text").value="";$("diag-report-text").hidden=true;$("diag-feedback").textContent="";}
 function draw(){if(!ready||!allowed()||!$("system-core").open)return;const s=monitor.snapshot(),t=totals(s),st=status(s);$("diag-ready").textContent=st.reportReady===null?(st.source==="failed"?"Недоступен":"—"):(st.reportReady>=1000?(st.reportReady/1000).toFixed(2)+" с":st.reportReady+" мс")+(st.source==="cache"?" · кеш":"");$("diag-total").textContent=String(t.total);$("diag-failures").textContent=String(t.failed);$("diag-phases").textContent=defs.filter(([k])=>!["staff-refresh","access-refresh","activity-ping"].includes(k)&&s.phases[k].state==="done").length+" / 16";
  if(!$("system-panel-cores").hidden){$("diag-core-list").replaceChildren(...defs.map(([k,n,dep])=>{const p=s.phases[k];return row(n,states[p.state],(p.ms===null?"—":p.ms+" мс")+" · "+dep,p.state);}));}
  if(!$("system-panel-network").hidden){$("diag-network-list").replaceChildren(...Object.entries(s.network).filter(([k,n])=>k!=="other"||n.total).map(([k,n])=>row(kinds[k],String(n.total),"Ошибок: "+n.failed+" · В процессе: "+n.pending+" · Среднее: "+(n.ok+n.failed?Math.round(n.sum/(n.ok+n.failed))+" мс":"—")+" · Макс.: "+(n.ok+n.failed?n.max+" мс":"—"),n.failed?"error":n.pending?"running":undefined)));$("diag-network-errors").replaceChildren(...(s.errors.length?[...s.errors].reverse().map(e=>node("li",kinds[e.kind]+" · "+e.status+" · "+e.ms+" мс")):[node("li","Ошибок не зарегистрировано.") ]));}}
 function renderIfOpen(){if(!ready)return;if(!allowed()){if(wasOwner)clearPanel();wasOwner=false;return;}wasOwner=true;if(!$("system-core").open||scheduled)return;scheduled=true;Promise.resolve().then(()=>{scheduled=false;try{draw();}catch{}});}
 function initPanel(){if(ready)return;ready=true;$("diag-check").addEventListener("click",()=>{if(!allowed())return;$("diag-checks").replaceChildren(...checkLocal(monitor.snapshot()).map(([k,v])=>node("li",k+": "+v)));});$("diag-report").addEventListener("click",async()=>{if(!allowed())return;const text=reportText(monitor.snapshot()),field=$("diag-report-text");field.value=text;field.hidden=false;try{await navigator.clipboard.writeText(text);if(allowed())$("diag-feedback").textContent="Отчёт скопирован.";}catch{if(allowed()){$("diag-feedback").textContent="Скопируйте текст вручную.";field.select();}}});$("system-core").addEventListener("toggle",()=>{if(!$("system-core").open)clearPanel();else renderIfOpen();});renderIfOpen();}
 return Object.freeze({createMonitor,totals,status,phaseNames:Object.freeze(Object.fromEntries(defs.map(([k,n])=>[k,n]))),networkNames:Object.freeze({...kinds}),run:monitor.run,fetch:monitor.fetch,snapshot:monitor.snapshot,initPanel,renderIfOpen});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=DiagnosticCore;
