const SystemCore=(()=>{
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
  systemField("system-local",local);
  if(typeof DiagnosticCore!=="undefined")DiagnosticCore.renderIfOpen();
  if(typeof PerformanceJournal!=="undefined")PerformanceJournal.renderIfOpen();
}
function selectSystemTab(id){
  const valid=["overview","cores","network","performance","data","version"];
  if(!valid.includes(id))id="overview";
  if(typeof AccessCore!=="undefined"&&AccessCore.getRole()!=="owner")id="version";
  for(const button of document.querySelectorAll("[data-system-tab]"))button.setAttribute("aria-pressed",String(button.dataset.systemTab===id));
  for(const panel of document.querySelectorAll("[data-system-panel]"))panel.hidden=panel.dataset.systemPanel!==id;
  if(typeof DiagnosticCore!=="undefined")DiagnosticCore.renderIfOpen();
  if(typeof PerformanceJournal!=="undefined")PerformanceJournal.renderIfOpen();
}
function openSystem(id,scroll=false){
  if(typeof ProfileShell!=="undefined")ProfileShell.closeAll();
  const focus=document.getElementById("focus-mode");if(focus?.getAttribute?.("aria-pressed")==="true")focus.click();
  const root=document.getElementById("system-core");root.open=true;selectSystemTab(id);
  root.scrollIntoView?.({block:"start"});
}
function initSystemCenter(){
  for(const button of document.querySelectorAll("[data-system-tab]"))button.addEventListener("click",()=>selectSystemTab(button.dataset.systemTab));
  document.getElementById("system-open-link").addEventListener("click",e=>{e.preventDefault();openSystem("overview");});
  document.getElementById("update-notice").addEventListener("click",()=>openSystem("version"));
  let deferredHash=false;const handleHash=()=>{if(!["#system-update","#system-core"].includes(location.hash))return;const news=document.getElementById("whats-new-dialog");if(news.open){if(!deferredHash){deferredHash=true;news.addEventListener("close",()=>{deferredHash=false;handleHash();},{once:true});}return;}if(location.hash==="#system-update")openSystem("version",true);else openSystem("overview");};
  window.addEventListener("hashchange",handleHash);handleHash();
  document.getElementById("system-core").addEventListener("toggle",refreshSystemOverview);
  if(typeof DiagnosticCore!=="undefined")DiagnosticCore.initPanel();
  if(typeof PerformanceJournal!=="undefined")PerformanceJournal.init();
  const meta=INSTALLED_RELEASE;
  systemField("passport-digest",meta.moduleDigest||"—");
  systemField("passport-build-checks",meta.buildChecks?.join(" · ")||"Не указаны");
  if(location.hash!=="#system-update")selectSystemTab("overview");refreshSystemOverview();
}
return Object.freeze({showSystemState,refreshSystemOverview,selectSystemTab,initSystemCenter,openSystem});
})();
const {showSystemState,refreshSystemOverview,selectSystemTab,initSystemCenter}=SystemCore;
