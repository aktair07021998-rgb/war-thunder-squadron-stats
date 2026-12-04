// Profile shell 1.1: separate dialogs, one modal at a time; reuse existing protected controls.
const ProfileShell=(()=>{
 const $=id=>document.getElementById(id);
 const ids=["profile","account","preferences","developer","appearance","notifications"];
 function close(id){const d=$(id+"-dialog");if(d.open)d.close();}
 function show(id){for(const other of ids)if(other!==id)close(other);const d=$(id+"-dialog");if(!d.open)d.showModal();const body=d.querySelector?.(".staff-dialog-body");if(body)body.scrollTop=0;}
 let guestIcon;
 function sync(){const role=AccessCore.getRole(),preview=AccountsCore.previewRole(),name=role==="guest"?"Гость":AccountsCore.profileName()||"Пользователь";$("profile-name").textContent=name;$("profile-role").textContent=$("access-level").textContent;const owner=AccessCore.getRealRole()==="owner";$("profile-menu-developer").hidden=!owner;if(!owner&&$("developer-dialog").open)close("developer");const avatar=$("profile-avatar");if(role!=="guest"||preview)avatar.textContent=name.slice(0,1).toUpperCase();else avatar.replaceChildren(guestIcon.cloneNode(true));if(typeof AppearanceCore!=="undefined")AppearanceCore.syncAvatar();const label=role==="guest"?"Войти / Создать аккаунт":"Мой профиль";$("profile-menu-account").firstChild.textContent=label+" ";$("account-title").textContent=label;}
 function menu(){sync();show("profile");}
 function openSettings(){for(const id of ids)close(id);}
 function init(){guestIcon=$("profile-avatar").firstElementChild.cloneNode(true);$("profile-version").textContent=".3BEPb. · v"+INSTALLED_RELEASE.version;
 $("profile-launch").addEventListener("click",menu);
 for(const id of ids){$(id+"-close").addEventListener("click",()=>close(id));if(id!=="profile"&&id!=="appearance")$(id+"-back").addEventListener("click",id==="notifications"?()=>show("preferences"):menu);}
 $("profile-menu-account").addEventListener("click",()=>{$("account-panel").open=true;show("account");});
 $("appearance-launch").addEventListener("click",()=>{if(typeof AppearanceCore!=="undefined")AppearanceCore.refresh();if(typeof WorkspaceCore!=="undefined")WorkspaceCore.openTab("style");show("appearance");});
 $("preferences-workspace").addEventListener("click",()=>{if(typeof WorkspaceCore!=="undefined")WorkspaceCore.openTab("workspace");show("appearance");});
 $("profile-menu-settings").addEventListener("click",()=>show("preferences"));
 $("preferences-notifications").addEventListener("click",()=>show("notifications"));
 $("preferences-system").addEventListener("click",()=>SystemCore.openSystem("overview"));
 $("profile-menu-updates").addEventListener("click",()=>SystemCore.openSystem("version"));
 $("profile-menu-history").addEventListener("click",()=>{close("profile");$("whats-new-history").click();});
 $("profile-menu-guide").addEventListener("click",()=>{close("profile");$("roster-guide-open").click();});
 $("profile-menu-developer").addEventListener("click",()=>{if(AccessCore.getRealRole()!=="owner")return;$("role-preview-bar").open=true;show("developer");});
 $("account-dialog").addEventListener("close",()=>{if(!$("account-dialog").open)$("account-panel").open=false;});
 $("developer-dialog").addEventListener("close",()=>{if(!$("developer-dialog").open)$("role-preview-bar").open=false;});
 document.addEventListener("staff-refresh-view",sync);document.addEventListener("visibilitychange",()=>{if(!document.hidden)sync();});sync();}
 return Object.freeze({init,openSettings,sync});
})();
