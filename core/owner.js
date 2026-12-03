const OwnerCore=(()=>{
 let loading=false;
 function message(text){document.getElementById("owner-status").textContent=text;}
 function element(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
 function render(users){const root=document.getElementById("owner-users");root.replaceChildren();
  if(!Array.isArray(users))throw Error("Неверный ответ сервера.");
  for(const u of users){if(typeof u.nickname!=="string"||typeof u.user_id!=="string"||!["owner","member"].includes(u.role))continue;
    const grants=AccessCore.normalizeGrants(u.permissions);if(!grants)continue;
    const card=element("details");card.className="core-part";card.append(element("summary",u.nickname+(u.role==="owner"?" · Владелец":" · Пользователь")));
    if(u.role==="owner"){card.append(element("p","Полные права владельца. Изменение через панель запрещено."));root.append(card);continue;}
    const field=element("fieldset");field.append(element("legend","Разрешённые функции"));const boxes=[];
    for(const [id,title] of Object.entries(AccessCore.labels)){const label=element("label");label.className="module-row";const box=element("input");box.type="checkbox";box.checked=grants.includes(id);boxes.push([id,box]);label.append(box,element("span",title));field.append(label);}
    const save=element("button","Сохранить полномочия");save.type="button";save.addEventListener("click",async()=>{if(!AccessCore.can("manage-accounts"))return;const selected=boxes.filter(([,box])=>box.checked).map(([id])=>id);save.disabled=true;field.disabled=true;
      try{await AccountsCore.rpc("squadron_set_permissions",{p_user:u.user_id,p_permissions:selected});if(AccessCore.can("manage-accounts"))message("Полномочия сохранены: "+u.nickname+".");}
      catch(e){if(AccessCore.can("manage-accounts"))message(e.message||"Не удалось сохранить.");}finally{save.disabled=false;field.disabled=false;}});
    card.append(field,save);root.append(card);
  }
 }
 async function load(){if(loading||!AccessCore.can("manage-accounts"))return;loading=true;message("Загружаем пользователей…");try{const users=await AccountsCore.rpc("squadron_list_accounts");if(!AccessCore.can("manage-accounts"))return;render(users);message("Аккаунтов: "+users.length);}catch(e){if(AccessCore.can("manage-accounts"))message(e.message||"Список недоступен.");}finally{loading=false;}}
 function init(){const panel=document.getElementById("owner-panel");panel.addEventListener("toggle",()=>{if(panel.open)load();});document.getElementById("owner-refresh").addEventListener("click",load);}
 return Object.freeze({init});
})();
