// Account System 0.1. No passwords are saved in the browser or repository.
// Only the public project URL and publishable key belong here.
const AccountsCore=(()=>{
  function measuredAccountFetch(kind,url,options,guard,priority=0){if(typeof NetworkCore!=="undefined")return NetworkCore.request(url,options,{kind:kind==="network.rpc"?(priority===3?"activity":"rpc"):"account",metric:kind,priority,timeoutMs:8000,guard});let p;try{p=typeof PerformanceCore==="undefined"?null:PerformanceCore;}catch{}return p?p.measureAsync(kind,()=>fetch(url,options),r=>r.ok):fetch(url,options);}

  const config=Object.freeze({url:"https://wkstujxvlncxnoldapfm.supabase.co",key:"sb_publishable_-Arule2ERWic1R_TrBvWUw_owJsZaD1"}); // Public client configuration, not a server secret.
  const sessionKey="3bepb-account-session-v1", prefix="3bepb-preferences-v1:";
  const keys=["layout","order","sort","dir","q","rank-filter","new-only","density","activity","focus","show"];
  const nickPattern=/^[a-z0-9_-]{3,24}$/i;
  function normalizeNick(raw){const n=String(raw).trim().toLowerCase();if(!nickPattern.test(n))throw Error("Ник: 3–24 символа (латиница, цифры, _ и -).");return n;}
  function validateCredentials(raw,password){let nick="",nickError="",passwordError="";try{nick=normalizeNick(raw);}catch{nickError="Ник: 3–24 символа латиницей, цифры, _ или -. Без пробелов и кириллицы. Например: Osobo_Opasny.";}if(typeof password!=="string"||password.length<10||password.length>72)passwordError="Пароль должен содержать 10–72 символа.";return {nick,nickError,passwordError};}
  async function checkConnection(){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);try{const r=await measuredAccountFetch("network.account",config.url+"/auth/v1/settings",{headers:{apikey:config.key},cache:"no-store",signal:controller.signal});if(!r.ok)return "Сервер ответил с ошибкой HTTP "+r.status+".";const d=await r.json();return d.disable_signup?"Сервер доступен, но регистрация отключена.":d.external?.email===false?"Сервер доступен, но вход по паролю отключён.":"Сервер аккаунтов доступен. Проверьте ник и пароль.";}catch{return "Нет ответа от сервера аккаунтов. Проверьте интернет, VPN или блокировщик.";}finally{clearTimeout(timer);}}
  function alias(raw){return normalizeNick(raw)+"@accounts.example.com";}
  function read(k){try{return JSON.parse(localStorage.getItem(k)||"null");}catch{return null;}}
  function write(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch{return false;}}
  function remove(k){try{localStorage.removeItem(k);}catch{}}
  function validSession(s){return !!(s&&typeof s.id==="string"&&/^[0-9a-f-]{36}$/i.test(s.id)&&nickPattern.test(s.nick)&&typeof s.access==="string"&&typeof s.refresh==="string"&&Number.isFinite(s.expires));}
  let session=read(sessionKey);if(!validSession(session))session=null;
  const previewKey=sessionKey+":role-preview";
  function previewRole(){try{const p=sessionStorage.getItem(previewKey);return session&&["guest","member","officer"].includes(p)?p:null;}catch{return null;}}
  function setPreview(role){try{if(role===null)sessionStorage.removeItem(previewKey);else if(session&&["guest","member","officer"].includes(role))sessionStorage.setItem(previewKey,role);else return false;return true;}catch{return false;}}
  function scope(){const p=previewRole();return prefix+(session?session.id:"guest")+(p?":preview:"+p:"");}
  function switchPreview(role){if(!setPreview(role))return false;reloadClean();return true;}
  function preferences(){const x=read(scope());return x&&typeof x==="object"&&!Array.isArray(x)?x:{};}
  function mergePrefs(p){return write(scope(),{...preferences(),...p});}
  function pick(url){const out={};for(const k of keys){const v=url.searchParams.get(k);if(v!==null&&v.length<=200)out[k]=v;}return out;}
  function restoreUrl(){const u=new URL(location.href),saved=preferences().url;
    if(!keys.some(k=>u.searchParams.has(k))&&saved&&typeof saved==="object"){
      for(const k of keys)if(typeof saved[k]==="string"&&saved[k].length<=200)u.searchParams.set(k,saved[k]);
      if(u.href!==location.href)history.replaceState(null,"",u);
    }
    return new URLSearchParams(location.search);
  }
  function saveUrl(url=new URL(location.href)){return mergePrefs({url:pick(url)});}
  function getModules(){const p=preferences();if(p.modules&&typeof p.modules==="object")return JSON.stringify(p.modules);if(!session){try{return localStorage.getItem("3bepb-modules-v1");}catch{}}return null;}
  function setModules(modules){return mergePrefs({modules});}
  function getAppearance(device){return ["phone","pc"].includes(device)?preferences().appearance?.[device]||null:null;}
  function setAppearance(device,value){if(!["phone","pc"].includes(device))return false;return mergePrefs({appearance:{...preferences().appearance,[device]:value}});}
  function getWorkspace(device){return ["phone","pc"].includes(device)?preferences().workspace?.[device]||null:null;}
  function setWorkspace(device,value){if(!["phone","pc"].includes(device))return false;return mergePrefs({workspace:{...preferences().workspace,[device]:value}});}
  function getNotificationPrefs(device){return ["phone","pc"].includes(device)?preferences().notifications?.[device]||null:null;}
  function setNotificationPrefs(device,value){if(!["phone","pc"].includes(device))return false;return mergePrefs({notifications:{...preferences().notifications,[device]:value}});}
  function getAvatar(){return session&&!previewRole()?read(scope()+":avatar"):null;}
  function setAvatar(value){if(!session||previewRole())return false;if(value!==null&&(typeof value!=="string"||value.length>100000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value)))return false;return write(scope()+":avatar",value);}

  function ready(){return /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url)&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.key);}
  function authError(status,code,signup=false){
    if(status===429)return "Слишком много попыток. Попробуйте позже (429).";
    if(signup&&["user_already_exists","email_exists"].includes(code))return "Этот ник уже зарегистрирован. Нажмите «Войти».";
    if(code==="invalid_credentials")return "Сервер отклонил ник или пароль. Проверьте раскладку и пароль (invalid_credentials).";
    if(code==="email_not_confirmed")return "Аккаунт не подтверждён сервером (email_not_confirmed).";
    if(code==="user_banned")return "Аккаунт заблокирован сервером (user_banned).";
    if(status>=500)return "Сервер аккаунтов временно недоступен ("+status+").";
    return "Не удалось выполнить операцию ("+status+(code&&/^[a-z0-9_]{1,60}$/i.test(code)?": "+code:"")+").";
  }
  async function request(path,body,access){
    if(!ready())throw Error("Сервер аккаунтов пока не подключён.");
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);let r;try{r=await measuredAccountFetch("network.account",config.url+"/auth/v1/"+path,{method:"POST",headers:{"Content-Type":"application/json","apikey":config.key,...(access?{Authorization:"Bearer "+access}:{})},body:JSON.stringify(body),cache:"no-store",signal:controller.signal});}catch(e){throw Error(e.name==="AbortError"?"Сервер не ответил за 8 секунд. Проверьте соединение.":"Нет соединения с сервером аккаунтов. Проверьте сеть, VPN или блокировщик.");}finally{clearTimeout(timer);}
    const data=await r.json().catch(()=>({}));if(!r.ok){const code=data.error_code||data.code;const duplicate=path==="signup"&&(code==="user_already_exists"||code==="email_exists"||/already registered|already exists/i.test(String(data.msg||data.message||"")));const e=Error(duplicate?"Этот никнейм уже зарегистрирован. Войдите в существующий аккаунт.":authError(r.status,code,path==="signup"));e.status=r.status;throw e;}return data;
  }
  function fromResponse(d,nick){const next={id:d.user?.id,nick,access:d.access_token,refresh:d.refresh_token,expires:Date.now()+Number(d.expires_in)*1000};if(!validSession(next)||d.user?.email?.toLowerCase()!==alias(nick))throw Error("Сервер не выдал сессию. Проверьте конфигурацию регистрации.");return next;}
  function store(s){if(!write(sessionKey,s))throw Error("Хранилище недоступно: вход не сохранён.");session=s;}
  function reloadClean(){const u=new URL(location.href);for(const k of keys)u.searchParams.delete(k);u.hash="";location.replace(u.href);}
  async function authenticate(raw,password,signup){if(previewRole())throw Error("Вернитесь в режим владельца для смены аккаунта.");const nick=normalizeNick(raw);if(typeof password!=="string"||password.length<10||password.length>72)throw Error("Пароль должен содержать 10–72 символа.");const d=await request(signup?"signup":"token?grant_type=password",{email:alias(nick),password});store(fromResponse(d,nick));reloadClean();}
  let refreshJob=null;
  async function refresh(){if(!session||!ready()||session.expires>Date.now()+120000)return;if(refreshJob)return refreshJob;
    const previous=session;
    refreshJob=(async()=>{try{const d=await request("token?grant_type=refresh_token",{refresh_token:previous.refresh});if(session!==previous)return;const next=fromResponse(d,previous.nick);if(next.id!==previous.id)throw Error("Некорректная сессия.");store(next);}catch(e){if(session===previous&&(e.status===400||e.status===401||e.status===403)){remove(sessionKey);session=null;reloadClean();}}finally{refreshJob=null;}})();return refreshJob;
  }
  function hasSession(){return !!session;}
  async function verifySession(){if(!session||!ready()||!navigator.onLine)return false;await refresh();const s=session;if(!s||s.expires<=Date.now())return false;const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),8000);try{const r=await measuredAccountFetch("network.account",config.url+"/auth/v1/user",{headers:{apikey:config.key,Authorization:"Bearer "+s.access},cache:"no-store",signal:controller.signal},()=>session===s&&s.expires>Date.now()&&navigator.onLine);if(!r.ok)return false;const u=await r.json();return session===s&&u.id===s.id&&u.email?.toLowerCase()===alias(s.nick);}catch{return false;}finally{clearTimeout(timer);}}
  async function published(since_id){
    const r=await measuredAccountFetch("network.rpc",config.url+"/rest/v1/rpc/measurement_published",
      {method:"POST",headers:{apikey:config.key,"Content-Type":"application/json"},body:JSON.stringify({since_id}),credentials:"omit",cache:"no-store"},
      ()=>navigator.onLine!==false,2);
    if(!r.ok)throw Error("Отчёт недоступен.");
    return r.json();
  }
  async function publicRoster(){if(!ready()||navigator.onLine===false)throw Error("Состав недоступен");const r=await measuredAccountFetch("network.rpc",config.url+"/rest/v1/rpc/roster_public",{method:"POST",headers:{apikey:config.key,"Content-Type":"application/json"},body:"{}",cache:"no-store"},()=>navigator.onLine!==false,1);if(!r.ok)throw Error("Состав недоступен: HTTP "+r.status);return r.json();}
  async function rpc(name,args={}){
    const staff=["staff_my_access","staff_challenge","staff_owner_data","staff_confirm","staff_unlink","staff_set_grants","staff_roster_update","staff_roster_add","staff_roster_promote","staff_roster_delete","staff_list","staff_records","staff_actions","staff_add","staff_close","staff_expiry","staff_ack","staff_audit","staff_audit_clear","staff_inbox","staff_inbox_read"];
    const activity=["app_activity_ping","app_activity_report"];
    const support=["support_list","support_read","support_create","support_reply","support_ack","support_accounts","support_set_approval"];
    if(!["squadron_my_access","squadron_list_accounts","squadron_set_permissions",...staff,...activity,...support].includes(name))throw Error("Неизвестная операция.");
    if(name==="staff_audit_clear"&&(typeof AccessCore==="undefined"||AccessCore.getRole()!=="owner"))throw Error("Очистка доступна только владельцу.");
    if(staff.includes(name)){if(previewRole()||typeof AccessCore==="undefined"||AccessCore.getRole()==="guest")throw Error("Служебные операции недоступны.");}
    else if(support.includes(name)){if(previewRole()||typeof AccessCore==="undefined"||AccessCore.getRole()==="guest")throw Error("Обращения доступны только в действующем аккаунте.");if(["support_accounts","support_set_approval"].includes(name)&&AccessCore.getRole()!=="owner")throw Error("Подтверждение доступно только разработчику.");}
    else if(activity.includes(name)){if(previewRole()||typeof AccessCore==="undefined"||AccessCore.getRole()==="guest"||(name==="app_activity_report"&&AccessCore.getRole()!=="owner"))throw Error("Операция недоступна.");}
    else if(name!=="squadron_my_access"&&typeof AccessCore!=="undefined"&&!AccessCore.can("manage-accounts"))throw Error("Административные операции недоступны в этом режиме.");
    const s=session;if(!s||s.expires<=Date.now()||!ready()||!navigator.onLine)throw Error("Требуется действующая сессия.");
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);const effectiveRole=typeof AccessCore==="undefined"?null:AccessCore.getRole();
    try{const r=await measuredAccountFetch("network.rpc",config.url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:config.key,Authorization:"Bearer "+s.access,"Content-Type":"application/json"},body:JSON.stringify(args),cache:"no-store",signal:controller.signal},()=>session===s&&s.expires>Date.now()&&navigator.onLine&&(typeof AccessCore==="undefined"||AccessCore.getRole()===effectiveRole),name==="squadron_my_access"||name==="staff_my_access"?0:name==="app_activity_ping"?3:1);
      if(!r.ok||session!==s){const e=Error(r.status===401||r.status===403?"Недостаточно полномочий.":"Серверная операция недоступна.");e.status=r.status;throw e;}
      return await r.json();
    }finally{clearTimeout(timer);}
  }
  async function logout(){setPreview(null);const s=session;if(s&&ready()){try{await request("logout?scope=local",{},s.access);}catch{}}remove(sessionKey);session=null;reloadClean();}
  function init(){
    const form=document.getElementById("account-form"), status=document.getElementById("account-status"), out=document.getElementById("account-logout"), nick=document.getElementById("account-nick"), password=document.getElementById("account-password"), register=document.getElementById("account-register"), login=document.getElementById("account-login");
    form.hidden=!!session;out.hidden=!session;
    status.textContent=session?"Локальный профиль: "+session.nick:"Гостевой режим · настройки сохраняются на этом устройстве.";
    if(!ready()){login.disabled=true;register.disabled=true;status.textContent+=" Сервер аккаунтов ещё не подключён.";}
    const show=document.getElementById("account-show-password");show?.addEventListener("change",()=>{password.type=show.checked?"text":"password";});
    const feedback=document.getElementById("account-feedback"),connection=document.getElementById("account-connection"),connectionStatus=document.getElementById("account-connection-status");
    function fieldError(el,message){el.setAttribute("aria-invalid",message?"true":"false");document.getElementById(el.id+"-error").textContent=message;}
    nick.addEventListener("input",()=>{fieldError(nick,validateCredentials(nick.value,password.value).nickError);feedback.textContent="";});
    password.addEventListener("input",()=>{fieldError(password,validateCredentials(nick.value,password.value).passwordError);feedback.textContent="";});
    connection.addEventListener("click",async()=>{if(connection.disabled)return;connection.disabled=true;connectionStatus.textContent="Проверяем соединение…";try{connectionStatus.textContent=await checkConnection();}finally{connection.disabled=false;}});
    let busy=false;
    form.addEventListener("submit",async e=>{e.preventDefault();if(busy||previewRole())return;const v=validateCredentials(nick.value,password.value);fieldError(nick,v.nickError);fieldError(password,v.passwordError);if(v.nickError||v.passwordError){feedback.textContent="Исправьте отмеченные поля."; (v.nickError?nick:password).focus();return;}busy=true;login.disabled=register.disabled=true;feedback.textContent=e.submitter===register?"Создаём аккаунт…":"Выполняем вход…";let success=false;try{await authenticate(v.nick,password.value,e.submitter===register);success=true;}catch(err){feedback.textContent=(e.submitter===register?"Регистрация: ":"Вход: ")+err.message;}finally{password.type="password";if(show)show.checked=false;if(success)password.value="";busy=false;login.disabled=register.disabled=!ready();}});
    out.addEventListener("click",async()=>{out.disabled=true;await logout();});
    // Session verification and refresh are coordinated by AccessCore.
    window.addEventListener("storage",e=>{if(e.key===sessionKey){const next=read(sessionKey);if((validSession(next)?next.id:null)!==(session?.id||null))reloadClean();else if(validSession(next))session=next;}});
    document.addEventListener("click",e=>{if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;const a=e.target.closest?.("a[href]");if(!a||a.target&&a.target!=="_self")return;const u=new URL(a.href);if(u.origin===location.origin&&u.pathname===location.pathname&&u.search!==location.search)saveUrl(u);});
    saveUrl();
  }
  return Object.freeze({getAppearance,setAppearance,getWorkspace,setWorkspace,getNotificationPrefs,setNotificationPrefs,getAvatar,setAvatar,profileName:()=>previewRole()?"Предпросмотр":session?.nick||null,isCurrentActor:id=>!!session&&session.id===id,normalizeNick,validateCredentials,checkConnection,alias,authError,pick,restoreUrl,saveUrl,getModules,setModules,hasSession,verifySession,rpc,publicRoster,published,previewRole,setPreview,switchPreview,init});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=AccountsCore;
