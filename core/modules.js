const ModuleCore=(()=>{

const moduleDefinitions=Object.freeze([
      {id:"data",name:"Данные и расчёты",required:true},
      {id:"integrity",name:"Контроль целостности",required:true},
      {id:"roster",name:"Состав, поиск и сортировка",required:true},
      {id:"system",name:"Диагностика и паспорт",required:true},
      {id:"updates",name:"Управление обновлениями",required:true},
      {id:"accounts",name:"Система аккаунтов",required:true},
      {id:"access",name:"Разграничение функций",required:true},
      {id:"statistics",name:"Общая статистика",required:false},
      {id:"monitor",name:"Мониторинг активности",required:false},
      {id:"history",name:"История замеров",required:false},
      {id:"leaders",name:"Рейтинги топ-10",required:false,parent:"statistics"},
      {id:"charts",name:"Графики аналитики",required:false},
      {id:"ratios",name:"Полоски РБ / СБ",required:false},
      {id:"csv",name:"Экспорт CSV",required:false},
      {id:"copy",name:"Копирование отчёта",required:false,parent:"statistics"},
      {id:"journal",name:"Технический журнал",required:false},
      {id:"profile",name:"Карточка участника",required:false},
      {id:"archive",name:"Архив месяцев",required:false},
      {id:"ranks",name:"Аналитика по званиям",required:false},
      {id:"calendar",name:"Календарь активности",required:false}
    ]);
    const moduleStorageKey="3bepb-modules-v1";
    function parseModulePreferences(raw){try{const p=JSON.parse(raw||"{}");return Object.fromEntries(moduleDefinitions.filter(m=>!m.required).map(m=>[m.id,p?.[m.id]!==false]));}catch{return Object.fromEntries(moduleDefinitions.filter(m=>!m.required).map(m=>[m.id,true]));}}
    let modulePreferences;try{modulePreferences=parseModulePreferences(typeof AccountsCore!=="undefined"?AccountsCore.getModules():localStorage.getItem(moduleStorageKey));}catch{modulePreferences=parseModulePreferences("");}
    function moduleEnabled(id){const m=moduleDefinitions.find(m=>m.id===id);return !!m&&(typeof AccessCore==="undefined"||AccessCore.can(id))&&(m.required||modulePreferences[id]!==false&&(!m.parent||moduleEnabled(m.parent)));}
    function visibleModules(){const owner=typeof AccessCore==="undefined"||AccessCore.getRole()==="owner";return moduleDefinitions.filter(m=>(owner||!m.required&&m.id!=="journal")&&(typeof AccessCore==="undefined"||AccessCore.can(m.id)));}
    function applyModules(){
      for(const m of moduleDefinitions){if(m.required)continue;document.documentElement.classList.toggle("module-off-"+m.id,!moduleEnabled(m.id));}
      const count=moduleDefinitions.filter(m=>moduleEnabled(m.id)).length;
      const visible=visibleModules();document.getElementById("module-count").textContent=visible.filter(m=>moduleEnabled(m.id)).length+" из "+visible.length+" включено";
      document.getElementById("passport-modules").textContent=count+" / "+moduleDefinitions.length;refreshSystemOverview();if(typeof WorkspaceCore!=="undefined")WorkspaceCore.refreshAccess();
    }
    function saveModules(){if(typeof AccessCore!=="undefined"&&!AccessCore.can("module-settings"))return;try{if(typeof AccountsCore!=="undefined"){if(!AccountsCore.setModules(modulePreferences))throw Error("storage");}else localStorage.setItem(moduleStorageKey,JSON.stringify(modulePreferences));document.getElementById("module-feedback").textContent="Настройки сохранены на этом устройстве.";}catch{document.getElementById("module-feedback").textContent="Настройки действуют в этой сессии: хранилище недоступно.";}applyModules();}
    function renderModuleManager(){
      const container=document.getElementById("module-list");container.replaceChildren();
      if(typeof AccessCore!=="undefined"&&!AccessCore.can("module-settings")){applyModules();return;}
      for(const m of visibleModules()){const label=node("label");label.className="module-row";const check=node("input");check.type="checkbox";check.checked=m.required||modulePreferences[m.id]!==false;check.disabled=!!m.required;check.addEventListener("change",()=>{if(typeof AccessCore!=="undefined"&&!AccessCore.can("module-settings"))return;modulePreferences[m.id]=check.checked;saveModules();});const caption=node("span",m.name);label.append(check,caption);if(m.required)label.append(node("small","Обязательный"));else if(m.parent)label.append(node("small","Зависит от общей статистики"));container.append(label);}
      applyModules();
    }
    function initModules(){renderModuleManager();document.getElementById("module-reset").addEventListener("click",()=>{if(typeof AccessCore!=="undefined"&&!AccessCore.can("module-settings"))return;modulePreferences=parseModulePreferences("");saveModules();renderModuleManager();});}
    
return Object.freeze({initModules,moduleEnabled,parseModulePreferences,moduleDefinitions,visibleModules,refreshAccess:renderModuleManager});
})();
const {initModules,moduleEnabled,parseModulePreferences,moduleDefinitions}=ModuleCore;
