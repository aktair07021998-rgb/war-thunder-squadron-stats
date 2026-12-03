// Minimal transparent app telemetry. No free text, search queries, URLs or player IDs.
const ActivityCore=(()=>{
 const $=id=>document.getElementById(id);
 const labels={home:"Главная",profile:"Профиль",roster:"Состав полка",statistics:"Статистика",history:"История",staff:"Офицерский центр",inbox:"Уведомления",dossier:"Личное дело", "staff-feed":"Записи офицеров","staff-status":"Действующие статусы","staff-audit":"Офицерский журнал",help:"Справка",updates:"Обновление",owner:"Управление пользователями",system:"Настройки системы",activity:"Активность приложения"};
 const sections={"account-panel":"profile","players-section":"roster","member-analytics":"statistics","member-history":"history","app-help":"help","system-core":"updates"};
 let current="home",last=0,pending=null,busy=false,epoch=0,chosen=null,query="",report=null;
 const allowed=()=>AccessCore.getRole()!=="guest"&&!AccountsCore.previewRole();
 const owner=()=>allowed()&&AccessCore.getRole()==="owner";
 const date=t=>t?new Date(t).toLocaleString("ru-RU"):"Нет данных";
 async function send(){if(busy||!allowed()||document.hidden||!navigator.onLine)return;busy=true;const section=current;try{await AccountsCore.rpc("app_activity_ping",{p_section:section});last=Date.now();}catch{}finally{busy=false;}}
 function visit(section){if(!Object.hasOwn(labels,section)||!allowed())return;current=section;if(typeof SchedulerCore!=="undefined"){SchedulerCore.trigger("activity.visit",2200);return;}if(pending)clearTimeout(pending);pending=setTimeout(()=>{pending=null;send();},2200);}
 function button(text,fn){const b=node("button",text);b.type="button";b.addEventListener("click",fn);return b;}
 function render(){if(!owner()||!$("activity-dialog").open||!report)return;const root=$("activity-content");root.replaceChildren();
 if(chosen){const u=report.accounts.find(x=>x.id===chosen);root.append(button("← Все пользователи",()=>{chosen=null;load();}),node("h3",u?.nick||"Пользователь"),node("p","Последний вход: "+date(u?.last_login)),node("p","Последняя активность: "+date(u?.last_seen)),node("h4","Посещения разделов"));for(const e of report.events){const d=node("div");d.className="activity-event";d.append(node("strong",labels[e.section]||"Раздел"),node("small",date(e.seen_at)));root.append(d);}if(!report.events.length)root.append(node("p","Посещений пока нет."));root.append(node("small","Последние 100 посещений за 30 дней."));return;}
 const summary=node("p","Открывали приложение за 3 мин: "+report.accounts.filter(x=>x.recent).length+" · Аккаунтов: "+report.accounts.length);summary.className="activity-summary";const search=node("input");search.type="search";search.placeholder="Найти по нику";search.value=query;const list=node("div");
 function draw(){list.replaceChildren();for(const u of report.accounts.filter(x=>x.nick.toLowerCase().includes(query.toLowerCase()))){const d=node("div");d.className="activity-person";const status=node("small",u.recent?"Приложение открывалось за последние 3 минуты":"Последняя активность: "+date(u.last_seen));if(u.recent)status.className="activity-recent";d.append(node("strong",u.nick),status,node("small","Последний вход: "+date(u.last_login)),node("small","Последний раздел: "+(labels[u.section]||"Нет данных")),button("История",()=>{chosen=u.id;load();}));list.append(d);}if(!list.children.length)list.append(node("p","Никого не найдено."));}
 search.addEventListener("input",()=>{query=search.value;draw();});root.append(summary,search,list);draw();
 }
 async function load(){if(!owner()||!$("activity-dialog").open)return;const e=++epoch,id=chosen;$("activity-status").textContent="Загрузка…";$("activity-content").replaceChildren();try{const r=await AccountsCore.rpc("app_activity_report",{p_user:id});if(e!==epoch||!owner()||!$("activity-dialog").open)return;report=r;render();$("activity-status").textContent="";}catch{if(e===epoch&&owner()&&$("activity-dialog").open)$("activity-status").textContent="Не удалось загрузить отчёт. Проверьте подключение и настройку базы.";}}
 function close(){epoch++;report=null;chosen=null;query="";$("activity-content").replaceChildren();$("activity-status").textContent="";}
 function init(){
 for(const [id,section] of Object.entries(sections))$(id).addEventListener("toggle",()=>{if($(id).open)visit(id==="system-core"&&owner()?"system":section);});
 $("staff-owner").addEventListener("click",()=>visit("owner"));
 $("staff-center").addEventListener("click",()=>visit("staff"));
 $("staff-inbox-launch").addEventListener("click",()=>visit("inbox"));
 $("activity-launch").addEventListener("click",()=>{if(!owner())return;const d=$("activity-dialog");if(!d.open)d.showModal();visit("activity");load();});
 $("activity-close").addEventListener("click",()=>$("activity-dialog").close());
 $("activity-dialog").addEventListener("close",close);$("activity-refresh").addEventListener("click",load);
 window.addEventListener("offline",()=>{if($("activity-dialog").open)$("activity-dialog").close();});
 if(typeof SchedulerCore!=="undefined"){
 SchedulerCore.register("activity.heartbeat",{run:async()=>{if(Date.now()-last>=55000)await send();},interval:60000,priority:3,allowed,resume:false});
 SchedulerCore.register("activity.visit",{run:send,priority:3,allowed,resume:true,dropOnPause:true});
 SchedulerCore.register("activity.report",{run:load,priority:2,allowed:()=>owner()&&$("activity-dialog").open,resume:true});
 }else{document.addEventListener("visibilitychange",()=>{if(!document.hidden){send();if(owner()&&$("activity-dialog").open)load();}});setInterval(()=>{if(!document.hidden&&Date.now()-last>=55000)send();},60000);}
 send();
 }
 return Object.freeze({init,visit});
})();
