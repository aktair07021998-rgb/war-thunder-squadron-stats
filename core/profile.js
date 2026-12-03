// Profile shell 1.0: reuses existing protected account, staff and system controls.
const ProfileShell=(()=>{
 const $=id=>document.getElementById(id);
 function show(id){const d=$(id);if(!d.open)d.showModal();}
 function close(id){const d=$(id);if(d.open)d.close();}
 function sync(){const role=AccessCore.getRole(),preview=AccountsCore.previewRole(),name=role==="guest"?"Гость":AccountsCore.profileName()||"Пользователь";$("profile-name").textContent=name;$("profile-role").textContent=$("access-level").textContent;$("profile-menu-developer").hidden=AccessCore.getRealRole()!=="owner";const avatar=$("profile-avatar");if(role!=="guest"||preview)avatar.textContent=name.slice(0,1).toUpperCase();else avatar.replaceChildren(guestIcon.cloneNode(true));$("profile-menu-account").firstChild.textContent=role==="guest"?"Войти / Создать аккаунт ":"Мой профиль ";}
 let guestIcon;
 function openSettings(){close("profile-dialog");show("settings-dialog");}
 function init(){guestIcon=$("profile-avatar").firstElementChild.cloneNode(true);$("profile-version").textContent=".3BEPb. · v"+INSTALLED_RELEASE.version;
 $("profile-launch").addEventListener("click",()=>{sync();$("account-panel").open=AccessCore.getRole()==="guest";show("profile-dialog");});
 $("profile-close").addEventListener("click",()=>close("profile-dialog"));$("settings-close").addEventListener("click",()=>close("settings-dialog"));
 $("profile-menu-account").addEventListener("click",()=>{$("account-panel").open=!$("account-panel").open;});
 $("account-panel").addEventListener("toggle",()=>$("profile-menu-account").setAttribute("aria-pressed",String($("account-panel").open)));
 $("profile-menu-settings").addEventListener("click",()=>SystemCore.openSystem("overview"));$("profile-menu-updates").addEventListener("click",()=>SystemCore.openSystem("version"));
 $("profile-menu-history").addEventListener("click",()=>{close("profile-dialog");$("whats-new-history").click();});
 $("profile-menu-developer").addEventListener("click",()=>{if(AccessCore.getRealRole()!=="owner")return;$("account-panel").open=true;$("role-preview-bar").open=true;});
 $("profile-dialog").addEventListener("close",()=>{$("account-panel").open=false;});
 document.addEventListener("staff-refresh-view",sync);document.addEventListener("visibilitychange",()=>{if(!document.hidden)sync();});sync();}
 return Object.freeze({init,openSettings,sync});
})();
