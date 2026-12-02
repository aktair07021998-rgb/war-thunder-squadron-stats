const ReleaseCore=(()=>{

const INSTALLED_RELEASE=Object.freeze({"version":"1.6.0","core":"2.0.0","date":"2026-12-02","build":"20261202-160","dataFormat":"Markdown / CSV","changes":["Единый центр системного управления","Build Engine 2.0: единая сборка и проверки"],"details":[{"title":"Центр управления","body":"Обзор, модули, данные и версия в одном разделе. Обновления остаются ручными."},{"title":"Сборщик приложения","body":"Единые метаданные выпуска, проверка JS, интерфейса и PWA, контрольные суммы файлов. Сбор статистики не затронут."}],"moduleDigest":"582745b41e2ac3bdbd0f88112d26024c0362645508adef2bcac86e3327d5298e","buildChecks":["Метаданные версии","Синхронизация модулей","Синтаксис JS","HTML и ID","PWA и иконки"]});
    function renderReleaseDescription(container,info){container.replaceChildren();container.append(node("strong","v"+info.version+(info.date?" · "+info.date:"")));const details=Array.isArray(info.details)?info.details:[];if(details.length){for(const item of details){if(typeof item?.title!=="string"||typeof item?.body!=="string")continue;const div=node("div");div.className="release-entry";div.append(node("strong",item.title),node("p",item.body));container.append(div);}}else if(Array.isArray(info.changes)){const ul=node("ul");for(const item of info.changes)if(typeof item==="string")ul.append(node("li",item));container.append(ul);}}
    
return Object.freeze({INSTALLED_RELEASE,renderReleaseDescription});
})();
const {INSTALLED_RELEASE,renderReleaseDescription}=ReleaseCore;
