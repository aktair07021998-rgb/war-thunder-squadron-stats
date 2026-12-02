const ReleaseCore=(()=>{

const INSTALLED_RELEASE=Object.freeze({"version":"1.7.0","core":"2.0.0","date":"2026-12-03","build":"20261203-170-accounts-test","dataFormat":"Markdown / CSV","changes":["Тестовый модуль аккаунтов и сохранение личных настроек на устройстве. Сервер не подключён."],"details":[{"title":"Account System 0.1","body":"Регистрация и вход по нику и паролю после подключения сервера. Гостевой режим и отдельные локальные настройки. Без облачной синхронизации, ролей и восстановления пароля."}],"moduleDigest":"581639cace0b1c5fbee55a785d362e9a71c355e08eddf4107ba49ff12b15624f","buildChecks":["Метаданные версии","Синхронизация модулей","Синтаксис JS","HTML и ID","PWA и иконки"]});
    function renderReleaseDescription(container,info){container.replaceChildren();container.append(node("strong","v"+info.version+(info.date?" · "+info.date:"")));const details=Array.isArray(info.details)?info.details:[];if(details.length){for(const item of details){if(typeof item?.title!=="string"||typeof item?.body!=="string")continue;const div=node("div");div.className="release-entry";div.append(node("strong",item.title),node("p",item.body));container.append(div);}}else if(Array.isArray(info.changes)){const ul=node("ul");for(const item of info.changes)if(typeof item==="string")ul.append(node("li",item));container.append(ul);}}
    
return Object.freeze({INSTALLED_RELEASE,renderReleaseDescription});
})();
const {INSTALLED_RELEASE,renderReleaseDescription}=ReleaseCore;
