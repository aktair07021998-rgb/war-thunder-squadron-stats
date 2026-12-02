// Access Control 1.0: feature availability only. Public GitHub data is NOT private.
const AccessCore=(()=>{
  const publicPermissions=Object.freeze(["data","integrity","roster","system","updates","accounts","access","ratios"]);
  const memberPermissions=Object.freeze(["statistics","monitor","history","leaders","charts","csv","copy","journal","profile","archive","ranks","calendar","module-settings","personal-profile"]);
  const policies=Object.freeze({guest:publicPermissions,member:Object.freeze([...publicPermissions,...memberPermissions])});
  function allows(role,permission){return Object.hasOwn(policies,role)&&policies[role].includes(permission);}
  let role="guest", checking=null;
  function can(permission){return allows(role,permission);}
  function apply(){document.documentElement.dataset.access=role;document.getElementById("account-summary").textContent=role==="member"?"👤 Мой профиль":"👤 Войти / Создать аккаунт";document.getElementById("system-summary").textContent=role==="member"?"⚙️ Настройки и система":"⚙️ О приложении";const label=document.getElementById("access-level");label.textContent=role==="member"?"Пользователь · уровень 1":"Гость · уровень 0";const note=document.getElementById("access-note");note.textContent=role==="member"?"Расширенные функции доступны.": "Войдите в аккаунт для расширенной аналитики и личных настроек модулей.";if(typeof AccountsCore!=="undefined"&&AccountsCore.hasSession()&&role==="guest")note.textContent="Сессия не подтверждена сервером. Пока доступны функции гостя.";}
  async function check(){if(checking)return checking;checking=(async()=>{const verified=await AccountsCore.verifySession();return verified?"member":"guest";})();try{return await checking;}finally{checking=null;}}
  async function init(){role=await check();apply();const revisit=async()=>{const next=await check();if(next===role)return;if(next==="member"){location.reload();return;}role=next;apply();if(typeof ModuleCore!=="undefined")ModuleCore.refreshAccess();if(typeof selectSystemTab==="function")selectSystemTab("overview");};window.addEventListener("online",revisit);window.addEventListener("offline",()=>{if(role==="member"){role="guest";apply();if(typeof ModuleCore!=="undefined")ModuleCore.refreshAccess();if(typeof selectSystemTab==="function")selectSystemTab("overview");}});document.addEventListener("visibilitychange",()=>{if(!document.hidden)revisit();});setInterval(()=>{if(!document.hidden&&AccountsCore.hasSession())revisit();},60000);}
  return Object.freeze({policies,allows,can,init,getRole:()=>role});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=AccessCore;
