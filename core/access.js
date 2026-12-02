// Access Control 1.1 candidate: server-derived roles and feature grants.
const AccessCore=(()=>{
  const publicPermissions=Object.freeze(["data","integrity","roster","system","updates","accounts","access","ratios"]);
  const labels=Object.freeze({statistics:"Общая статистика",monitor:"Мониторинг активности",history:"История замеров",leaders:"Рейтинги ТОП-10",charts:"Графики",csv:"Экспорт CSV",copy:"Копирование отчёта",journal:"Технический журнал",profile:"Карточки участников",archive:"Архив месяцев",ranks:"Аналитика по званиям",calendar:"Календарь активности","module-settings":"Менеджер модулей","personal-profile":"Персональные функции"});
  const memberPermissions=Object.freeze(Object.keys(labels));
  const policies=Object.freeze({guest:publicPermissions,member:Object.freeze([...publicPermissions,...memberPermissions]),owner:Object.freeze([...publicPermissions,...memberPermissions,"manage-accounts"])});
  function allows(role,permission){return Object.hasOwn(policies,role)&&policies[role].includes(permission);}
  function normalizeGrants(value){if(!Array.isArray(value)||value.some(p=>!Object.hasOwn(labels,p)))return null;return memberPermissions.filter(p=>value.includes(p));}
  function normalizeAccess(value){if(!value||!["member","owner"].includes(value.role))return {role:"guest",grants:[]};const grants=normalizeGrants(value.permissions);if(!grants)return {role:"guest",grants:[]};return {role:value.role,grants:value.role==="owner"?[...memberPermissions]:grants};}
  let state={role:"guest",grants:[]},checking=null;
  function can(permission){if(!allows(state.role,permission))return false;if(state.role==="member"&&memberPermissions.includes(permission))return state.grants.includes(permission);return true;}
  function apply(){const role=state.role,member=role!=="guest";document.documentElement.dataset.access=member?"member":"guest";
    document.getElementById("account-summary").textContent=member?"👤 Мой профиль":"👤 Войти / Создать аккаунт";document.getElementById("system-summary").textContent=member?"⚙️ Настройки и система":"⚙️ О приложении";
    document.getElementById("access-level").textContent=role==="owner"?"Владелец · уровень 2":member?"Пользователь · уровень 1":"Гость · уровень 0";
    document.getElementById("access-note").textContent=role==="owner"?"Доступна панель управления пользователями.":member?"Функции определяются персональными полномочиями.":AccountsCore.hasSession()?"Сессия или права не подтверждены сервером. Пока доступны функции гостя.":"Войдите в аккаунт для расширенных функций.";
    document.getElementById("owner-panel").hidden=!can("manage-accounts");
    if(!can("manage-accounts")){document.getElementById("owner-users").replaceChildren();document.getElementById("owner-status").textContent="";}
  }
  async function check(){if(checking)return checking;checking=(async()=>{try{if(!await AccountsCore.verifySession())return normalizeAccess(null);return normalizeAccess(await AccountsCore.rpc("squadron_my_access"));}catch{return normalizeAccess(null);}})();try{return await checking;}finally{checking=null;}}
  async function init(){state=await check();apply();
    const update=next=>{if(JSON.stringify(next)===JSON.stringify(state))return;state=next;apply();if(typeof ModuleCore!=="undefined")ModuleCore.refreshAccess();if(typeof selectSystemTab==="function")selectSystemTab("overview");if(next.role!=="guest")location.reload();};
    const revisit=async()=>update(await check());
    window.addEventListener("online",revisit);window.addEventListener("offline",()=>update(normalizeAccess(null)));
    document.addEventListener("visibilitychange",()=>{if(!document.hidden)revisit();});setInterval(()=>{if(!document.hidden&&AccountsCore.hasSession())revisit();},60000);
  }
  return Object.freeze({policies,allows,normalizeAccess,normalizeGrants,labels,can,init,getRole:()=>state.role});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=AccessCore;
