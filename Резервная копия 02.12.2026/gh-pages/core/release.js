const ReleaseCore=(()=>{

const INSTALLED_RELEASE=Object.freeze({"version":"1.4.2","core":"1.4.2","date":"2026-12-02","build":"20261202-142","dataFormat":"Markdown / CSV","changes":["Удалена нижняя таблица замеров из карточки участника"],"details":[{"title":"Упрощение карточки","body":"График истории, общие показатели и соотношение РБ/СБ сохранены. Отдельные замеры доступны в архиве месяцев."}]});
    function renderReleaseDescription(container,info){container.replaceChildren();container.append(node("strong","v"+info.version+(info.date?" · "+info.date:"")));const details=Array.isArray(info.details)?info.details:[];if(details.length){for(const item of details){if(typeof item?.title!=="string"||typeof item?.body!=="string")continue;const div=node("div");div.className="release-entry";div.append(node("strong",item.title),node("p",item.body));container.append(div);}}else if(Array.isArray(info.changes)){const ul=node("ul");for(const item of info.changes)if(typeof item==="string")ul.append(node("li",item));container.append(ul);}}
    
return Object.freeze({INSTALLED_RELEASE,renderReleaseDescription});
})();
const {INSTALLED_RELEASE,renderReleaseDescription}=ReleaseCore;
