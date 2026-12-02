const ReleaseCore=(()=>{

const INSTALLED_RELEASE=Object.freeze({"version":"1.3.1","core":"1.3.1","date":"2026-12-02","build":"20261202-131","dataFormat":"Markdown / 8 столбцов (legacy)","changes":["StatShark v0.1 — экспериментальный модуль для четырёх участников"],"details":[{"title":"StatShark — эксперимент","body":"Отдельный ручной ввод показателей с указанием страницы и даты. Автоматический сбор не подключён: доступ к профилям и публичный API не подтверждены. Основная статистика не изменяется."}]});
    function renderReleaseDescription(container,info){container.replaceChildren();container.append(node("strong","v"+info.version+(info.date?" · "+info.date:"")));const details=Array.isArray(info.details)?info.details:[];if(details.length){for(const item of details){if(typeof item?.title!=="string"||typeof item?.body!=="string")continue;const div=node("div");div.className="release-entry";div.append(node("strong",item.title),node("p",item.body));container.append(div);}}else if(Array.isArray(info.changes)){const ul=node("ul");for(const item of info.changes)if(typeof item==="string")ul.append(node("li",item));container.append(ul);}}
    
return Object.freeze({INSTALLED_RELEASE,renderReleaseDescription});
})();
const {INSTALLED_RELEASE,renderReleaseDescription}=ReleaseCore;
