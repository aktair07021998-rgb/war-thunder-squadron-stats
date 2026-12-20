// Access Control 1.1 candidate: server-derived roles and feature grants.
const AccessCore=(()=>{
  const publicPermissions=Object.freeze(["data","integrity","roster","system","updates","accounts","access","ratios"]);
  const labels=Object.freeze({statistics:"Общая статистика",monitor:"Мониторинг активности",history:"История замеров",leaders:"ТОП-5 СБ и активность РБ",charts:"Графики",csv:"Экспорт CSV",copy:"Копирование отчёта",journal:"Технический журнал",profile:"Карточки участников",archive:"Архив месяцев",ranks:"Аналитика по званиям",calendar:"Календарь активности","module-settings":"Менеджер модулей","personal-profile":"Персональные функции"});
  const memberPermissions=Object.freeze(Object.keys(labels));
  const policies=Object.freeze({guest:publicPermissions,member:Object.freeze([...publicPermissions,...memberPermissions]),owner:Object.freeze([...publicPermissions,...memberPermissions,"manage-accounts"])});
  function allows(role,permission){return Object.hasOwn(policies,role)&&policies[role].includes(permission);}
  function normalizeGrants(value){if(!Array.isArray(value)||value.some(p=>!Object.hasOwn(labels,p)))return null;return memberPermissions.filter(p=>value.includes(p));}
  function normalizeAccess(value){if(!value||!["member","owner"].includes(value.role))return {role:"guest",grants:[]};const grants=normalizeGrants(value.permissions);if(!grants)return {role:"guest",grants:[]};return {role:value.role,grants:value.role==="owner"?[...memberPermissions]:grants};}
  let real={role:"guest",grants:[]},state=real,checking=null,locked=false;
  function effective(actual,preview){if(actual.role!=="owner"||!["guest","member","officer"].includes(preview))return actual;return {role:preview==="officer"?"member":preview,grants:preview==="guest"?[]:[...memberPermissions]};}
  function preview(){return real.role==="owner"?(AccountsCore.previewRole?.()||null):null;}
  function selectPreview(role){if(real.role!=="owner"||(!Object.hasOwn(policies,role)&&role!=="officer"))return false;return AccountsCore.switchPreview(role==="owner"?null:role);}
  function syncState(){state=effective(real,preview());}
  function can(permission){if(!allows(state.role,permission))return false;if(state.role==="member"&&memberPermissions.includes(permission))return state.grants.includes(permission);return true;}
  function apply(){const role=state.role,member=role!=="guest";document.documentElement.dataset.access=member?"member":"guest";document.documentElement.dataset.role=role;document.getElementById("activity-launch").hidden=role!=="owner";if(role!=="owner"){const d=document.getElementById("activity-dialog");if(d.open)d.close?.();document.getElementById("activity-content").replaceChildren();}
    document.getElementById("account-summary").textContent=member?"👤 Мой профиль":"👤 Войти / Создать аккаунт";document.getElementById("system-summary").textContent=role==="owner"?"⚙️ Центр системы":"↻ Обновление приложения";document.getElementById("profile-modules-title").textContent=role==="owner"?"Модули":"Мои функции";
    document.getElementById("access-level").textContent=role==="owner"?"Владелец · разработчик":member?"Пользователь":"Гость";
    document.getElementById("access-note").textContent=role==="owner"?"Доступна панель управления пользователями.":member?"Функции определяются персональными полномочиями.":AccountsCore.hasSession()?"Сессия или права не подтверждены сервером. Пока доступны функции гостя.":"Войдите в аккаунт для расширенных функций.";
    const p=preview();document.getElementById("officer-preview-info").hidden=p!=="officer";const bar=document.getElementById("role-preview-bar");
    bar.hidden=real.role!=="owner";
    if(bar.hidden)bar.open=false;
    if(p){bar.open=true;document.getElementById("account-summary").textContent+= " · тест";}
    document.getElementById("role-preview-select").value=p||"owner";
    const note=document.getElementById("role-preview-note");note.hidden=!p;note.textContent=p==="officer"?"Тестовый вид офицера · записи только демонстрационные.":p?"Предпросмотр · права не изменены.":"";
    document.getElementById("role-preview-exit").hidden=!p;
    const form=document.getElementById("account-form"),out=document.getElementById("account-logout");
    if(p==="officer")document.getElementById("access-level").textContent="Офицер · тестовый вид";
    if(p){form.hidden=p!=="guest";out.hidden=true;for(const id of ["account-nick","account-password","account-login","account-register"])document.getElementById(id).disabled=true;
      document.getElementById("account-status").textContent=p==="guest"?"Гостевой интерфейс · вход отключён в предпросмотре.":p==="officer"?"Демонстрационный профиль офицера · реальная сессия сохранена.":"Демонстрационный профиль пользователя · реальная сессия сохранена.";
      document.getElementById("access-note").textContent=p==="guest"?"Войдите в аккаунт для расширенных функций.":"Функции стандартного зарегистрированного пользователя.";}
    const profileSettings=document.getElementById("profile-settings");
    profileSettings.hidden=!member||!can("module-settings");
    if(profileSettings.hidden){profileSettings.open=false;document.getElementById("profile-modules").open=false;document.getElementById("module-list").replaceChildren();}
    document.getElementById("staff-owner").hidden=!can("manage-accounts");
    if(!can("manage-accounts")){const d=document.getElementById("staff-owner-dialog");if(d.open)d.close?.();document.getElementById("staff-owner-body").replaceChildren();document.getElementById("staff-owner-status").textContent="";}
  }
  async function check(){if(locked)return normalizeAccess(null);if(checking)return checking;checking=(async()=>{try{if(!await AccountsCore.verifySession())return normalizeAccess(null);return normalizeAccess(await AccountsCore.rpc("squadron_my_access"));}catch{return normalizeAccess(null);}})();try{return await checking;}finally{checking=null;}}
  async function init(){real=await check();
    if(real.role!=="owner"&&AccountsCore.previewRole?.()){AccountsCore.switchPreview(null);return;}
    syncState();apply();
    document.getElementById("role-preview-select").addEventListener("change",e=>{if(!selectPreview(e.target.value))e.target.value=preview()||"owner";});
    document.getElementById("role-preview-exit").addEventListener("click",()=>selectPreview("owner"));
    const update=next=>{if(locked||JSON.stringify(next)===JSON.stringify(real))return;real=next;if(real.role!=="owner"&&AccountsCore.previewRole?.()){AccountsCore.switchPreview(null);return;}syncState();apply();try{document.dispatchEvent(new Event("access-state-change"));}catch{}if(typeof JournalCore!=="undefined")JournalCore.refreshAccess();if(typeof ModuleCore!=="undefined")ModuleCore.refreshAccess();if(typeof SystemCore!=="undefined")SystemCore.refreshCenterAccess();else if(typeof selectSystemTab==="function")selectSystemTab("overview");if(next.role!=="guest")location.reload();};
    let connectionEpoch=0;
    const revisit=async()=>{const epoch=connectionEpoch,next=await check();if(epoch===connectionEpoch&&navigator.onLine!==false)update(next);};
    window.addEventListener("offline",()=>{connectionEpoch++;update(normalizeAccess(null));});
    if(typeof SchedulerCore!=="undefined")SchedulerCore.register("access.verify",{run:revisit,interval:60000,priority:0,allowed:()=>!locked&&AccountsCore.hasSession(),resume:true});
    else{window.addEventListener("online",revisit);document.addEventListener("visibilitychange",()=>{if(!document.hidden)revisit();});setInterval(()=>{if(!document.hidden&&AccountsCore.hasSession())revisit();},60000);}
  }
  function lockGuest(){locked=true;real=normalizeAccess(null);state=real;try{apply();}catch{}try{if(typeof JournalCore!=="undefined")JournalCore.refreshAccess();}catch{}try{if(typeof ModuleCore!=="undefined")ModuleCore.refreshAccess();}catch{}try{if(typeof SystemCore!=="undefined")SystemCore.refreshCenterAccess();}catch{}}
  return Object.freeze({lockGuest,policies,allows,normalizeAccess,normalizeGrants,labels,can,init,effective,selectPreview,getRole:()=>state.role,getRealRole:()=>real.role});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=AccessCore;
