"""Generate an isolated, web-only UI preview for the analytics candidate.
Run after build.py with a new output directory outside this source tree.
Only the generated files go into the Pages /analytics-test/ directory.
"""
import json
from pathlib import Path
import sys
import re
from build import ROOT, Page, validate_js, read

# No real account, access requests or support/telemetry writes. Reuse the
# app's three existing demonstration views and only the public report.
ACCOUNT_FIXTURE = """
const AccountsCore=(()=>{
  const views=["member","officer","guest"];
  const query=new URLSearchParams(location.search);
  const role=views.includes(query.get("demo"))?query.get("demo"):"member";
  function switchPreview(value){
    const u=new URL(location.href);
    u.searchParams.set("demo",views.includes(value)?value:"member");
    if(document.getElementById("app-help").open)u.hash="app-help";
    location.replace(u);
    return true;
  }
  function init(){
    const get=id=>document.getElementById(id);
    get("demo-view").value=role;
    get("demo-view").addEventListener("change",e=>switchPreview(e.target.value));
    const showHelp=()=>{
      get("app-help").open=true;
      get("app-help").scrollIntoView({block:"start"});
      get("app-help").querySelector("summary").focus({preventScroll:true});
    };
    get("demo-help").addEventListener("click",showHelp);
    if(location.hash==="#app-help")showHelp();
    get("account-form").addEventListener("submit",e=>e.preventDefault());
  }
  const prefs=new Map();
  const read=k=>prefs.get(k)||null,save=(k,v)=>{prefs.set(k,v);return true;};
  return Object.freeze({
    init,hasSession:()=>false,verifySession:async()=>true,profileName:()=>"Демо",isCurrentActor:()=>false,
    restoreUrl:()=>new URLSearchParams(location.search),saveUrl:()=>true,
    previewRole:()=>role,switchPreview,
    rpc:async name=>{
      // A local fixture for AccessCore.effective. Only demo roles are selectable.
      if(name==="squadron_my_access")return {role:"owner",permissions:[]};
      throw Error("Серверные действия в демо отключены.");
    },
    publicRoster:async()=>({schema:1,members:RosterCore.seedFromReport(measurementSnapshot)}),
    getAppearance:()=>read("style"),setAppearance:(_,x)=>save("style",x),
    getWorkspace:()=>read("workspace"),setWorkspace:(_,x)=>save("workspace",x),
    getNotificationPrefs:()=>read("notice"),setNotificationPrefs:(_,x)=>save("notice",x),
    getModules:()=>read("modules"),setModules:x=>save("modules",JSON.stringify(x)),
    getAvatar:()=>null,setAvatar:()=>false
  });
})();
"""
STYLE = """
#demo-toolbar{display:flex;align-items:center;gap:.45rem;flex-wrap:wrap;font-size:.86rem;
  padding:.55rem .65rem;background:var(--panel);border:1px solid var(--line);border-radius:.65rem;margin:0 0 .65rem}
#demo-toolbar b{color:var(--accent-text);margin-inline-end:auto}
#demo-toolbar small{width:100%;font-size:.8rem;color:var(--muted)}
#demo-toolbar select,#demo-toolbar button{min-height:42px;font:inherit;border:1px solid var(--line);
  padding:.35rem .5rem;border-radius:.4rem;background:var(--control);color:var(--text);max-width:100%}
#demo-toolbar button{cursor:pointer}
#account-form,#account-logout,#profile-menu-account,#profile-menu-developer,#install-app,
#role-preview-bar,#support-module,#officer-preview-info,#roster-sync-refresh,#measurement-refresh,
#measurement-state,#roster-sync-state,.activity-disclosure{display:none!important}
"""
def emit(folder):
    meta=json.loads(read("version.json"))
    page=read("index.html")
    def replace(src,dest):
        nonlocal page
        if page.count(src)!=1:
            raise ValueError(f"Expected a single match for {src[:56]}")
        page=page.replace(src,dest)
    v=meta["version"]
    replace('<title>Состав .3BEPb.</title>',f'<title>Тест {v} · Структура и динамика</title>')
    replace('<link rel="manifest" href="./manifest.webmanifest?v=1.1.3">',
            '<meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="connect-src \'self\' https://raw.githubusercontent.com https://api.github.com; form-action \'none\'; worker-src \'none\'">')
    page=page.replace('href="./icon-192','href="../icon-192')
    replace('<meta name="apple-mobile-web-app-capable" content="yes">','')
    replace(page[page.index('<script>'):page.index('</script>')+9],'')
    replace('    const appMode = query.get("mode")==="app";','    const appMode = false;')
    replace(page[page.index("/* BEGIN ACCOUNT CORE */"):page.index("/* END ACCOUNT CORE */")+len("/* END ACCOUNT CORE */")],ACCOUNT_FIXTURE)
    replace('if("serviceWorker" in navigator)workerRegistration=navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).catch(()=>null);','')
    replace('    const url = new URL(location.pathname, location.origin);','    const url = new URL(location.pathname, location.origin);url.searchParams.set("demo",AccountsCore.previewRole());')
    # Synthetic values enter only the opt-in example in this web preview.
    # Run them through the same day-normalised classifier and charts.
    replace("  const example=null;", """  const example=()=>rollup(["2026-09-01","2026-09-15","2026-09-29"],[
      [1,47,2,63],[4,24,1,39],[3,12,6,9],[0,38,1,24],[3,21,24,6],[1,14,9,2],
      [18,2,2,32],[25,0,4,35],[35,12,2,19],[15,2,7,0],[12,0,23,1],[9,9,1,14],
      [0,0,3,14],[0,0,1,12],[0,0,19,4],[12,3,0,0],[6,9,0,0],[0,0,0,0],
      [4,9,6,6],[11,2,5,5],[0,14,0,14],[8,2,9,1],[8,8,7,7],[0,0,0,0]
    ].map(([oldRB,oldSB,rb,sb],i)=>({nick:"Демо "+String(i+1).padStart(2,"0"),oldRB,oldSB,rb,sb})));""")
    # Several disposable notifications let testers try both actions without a login.
    replace(' const demoStatus=r=>',""" demoRosterNotice({event_id:601,operation:"add",author:"Тестовый офицер",nick:"Тестовый игрок 02",person_id:"demo-2",created_at:ago(2),body:"Участник добавлен для проверки уведомлений."},"Рядовой");
 const demoExpiry=[{id:"demo-expired",kind:"warning",nick:"Тестовый игрок 01",ends_at:ago(4)}];
 const demoStatus=r=>""")
    replace('if(n==="expiry")return [];',"""if(n==="expiry")return copy(demoExpiry);
 if(n==="ack"){const i=demoExpiry.findIndex(x=>x.id===a.p_record);if(i!==-1)demoExpiry.splice(i,1);return {marked:i===-1?0:1};}""")
    # Keep cache, journal, update and tutorial state out of the main site's keys.
    page=page.replace("3bepb-","3bepb-analytics-test-").replace("roster-pin-v1:","analytics-test-pin-v1:")
    replace('</style>',STYLE+'</style>')
    replace('  <main>','''  <main>
    <div id="demo-toolbar">
      <b>Тест · v'''+v+'''</b>
      <select id="demo-view" aria-label="Вид тестовой версии">
        <option value="member">Участник</option>
        <option value="officer">Офицер</option>
        <option value="guest">Гость</option>
      </select>
      <button id="demo-help" type="button">К справке ↓</button>
      <small>Данные из открытого отчёта. Уведомления и личные дела учебные. Перезагрузи страницу, чтобы повторить тест.</small>
    </div>''')
    for name in ("member-analytics","member-history"):
        replace('class="players-section member-section" id="'+name+'"','class="players-section member-section" open id="'+name+'"')
    replace('document.getElementById("release-mode").textContent=appMode?"Приложение":"Сайт";','document.getElementById("release-mode").textContent="Тест";')
    replace('applyRecovery:applyRecoveredReport});','applyRecovery:applyRecoveredReport}).then(()=>{if(location.hash==="#app-help")document.getElementById("app-help").scrollIntoView();if(location.hash==="#notifications"&&AccountsCore.previewRole()==="officer"&&!document.getElementById("staff-inbox-launch").hidden)document.getElementById("staff-inbox-launch").click();});')
    replace('if(location.hash==="#app-help")document.getElementById("app-help").scrollIntoView();',"""
      if(location.hash==="#app-help")document.getElementById("app-help").scrollIntoView();
      if(["#activity-insights","#dynamics"].includes(location.hash)&&moduleEnabled("charts")&&moduleEnabled("monitor")){
        const section=document.getElementById("activity-insights");
        section.open=true;
        ModuleCore.refreshTasks();
        if(location.hash==="#dynamics")section.querySelector(".ix-tabs button:last-child")?.click();
        section.scrollIntoView({block:"start"});
      }
    """)
    if re.search(r'\.supabase\.co|sb_publishable_|serviceWorker\.register\(|<link rel="manifest"|3bepb-(?!analytics-test-)',page):
        raise ValueError("Unisolated preview")
    parser=Page()
    parser.feed(page)
    parser.close()
    if len(parser.scripts)!=1:
        raise ValueError("Unexpected inline scripts")
    validate_js(parser.scripts[0],"Analytics preview")
    folder=folder.resolve()
    if folder==ROOT or ROOT in folder.parents:
        raise ValueError("Use a separate output directory")
    folder.mkdir(parents=True,exist_ok=False)
    (folder/"index.html").write_text(page,encoding="utf-8")
    (folder/"version.json").write_text(read("version.json"),encoding="utf-8")
    print("Validated web-only preview",v)

if __name__=="__main__":
    emit(Path(sys.argv[1]))
