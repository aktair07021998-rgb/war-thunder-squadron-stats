// Roster Core: pure read model; no network, storage or permission grants.
function createRosterCore(){
 const VERSION="1.0.0", ranks=new Set(["Рядовой","Сержант","Офицер","Заместитель","Заместитель командира","Зам. ком.","Командир"]);
 function decode(s){return String(s).replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(m,k)=>{if(k[0]==="#"){const n=k[1].toLowerCase()==="x"?parseInt(k.slice(2),16):Number(k.slice(1));return n>0&&n<=0x10ffff?String.fromCodePoint(n):m;}return {amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "}[k.toLowerCase()]??m;});}
 function nickKey(nick){return String(nick??"").trim().normalize("NFC").toLowerCase();}
 function validateNick(nick){const n=String(nick??"").trim();if(!n||n.length>64||/[\u0000-\u001f\u007f]/.test(n))throw Error("Некорректный игровой ник");return n;}
 function normalizeRank(rank){const s=String(rank??"").replace(/^\$\\color\{#[0-9a-f]{6}\}\\text\{([^}]+)\}\$/i,"$1").trim();if(!ranks.has(s))throw Error("Неизвестное звание: "+s);return s;}
 function profileUrl(nick,raw){const n=validateNick(nick);if(raw!==undefined&&raw!==null&&raw!==""){const m=String(raw).trim().match(/^https:\/\/(?:www\.)?warthunder\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?community\/userinfo\/?\?nick=([^&#\s]+)$/i);if(!m||nickKey(decodeURIComponent(m[1].replace(/\+/g," ")))!==nickKey(n))throw Error("Ссылка должна вести на официальный профиль указанного участника");}return "https://warthunder.com/ru/community/userinfo/?nick="+encodeURIComponent(n);}
 function rowIdentity(row){if(!Array.isArray(row)||row.length!==8)throw Error("Неверная строка замера");const m=String(row[0]).match(/\[([^\]]+)\]\(([^)]+)\)/);if(!m)throw Error("Отсутствует ссылка на профиль");const nick=validateNick(decode(m[1]));return {nick,rank:normalizeRank(row[1]),profile_url:profileUrl(nick,m[2])};}
 function seedFromReport(report){if(!Array.isArray(report?.players))throw Error("Нет строк замера");const seen=new Set();return report.players.map(row=>{const p=rowIdentity(row),key=nickKey(p.nick);if(seen.has(key))throw Error("Повтор ника в замере: "+p.nick);seen.add(key);return {...p,id:null,active:true};});}
 function normalizeRoster(records){if(!Array.isArray(records))throw Error("Нет реестра участников");const ids=new Set(),keys=new Set();return records.map(p=>{const nick=validateNick(p.nick),key=nickKey(nick),id=String(p.id??"").trim();if(!id||ids.has(id)||keys.has(key)||typeof p.active!=="boolean")throw Error("Некорректная или повторная запись: "+nick);ids.add(id);keys.add(key);return {id,nick,rank:normalizeRank(p.rank),active:p.active,profile_url:profileUrl(nick,p.profile_url)};});}
 function join(report,records){const roster=normalizeRoster(records),seed=seedFromReport(report),byNick=new Map(seed.map((p,i)=>[nickKey(p.nick),report.players[i]]));const active=[],archive=[];for(const p of roster){const row=byNick.get(nickKey(p.nick));const entry={...p,hasMeasurement:!!row,measurement:row?row.slice(2):Array(6).fill("—")};(p.active?active:archive).push(entry);}const known=new Set(roster.map(p=>nickKey(p.nick)));return {active,archive,unmatchedMeasurements:seed.filter(p=>!known.has(nickKey(p.nick))).map(p=>p.nick)};}
 function prepareAddition(input,records,allowElevated=false){
 const nick=validateNick(input?.nick),rank=normalizeRank(input?.rank);
 if(!allowElevated&&rank!=="Рядовой")throw Error("Офицер может добавлять только рядовых. Другие звания назначает владелец.");
 if(typeof input?.profile_url!=="string"||!input.profile_url.trim())throw Error("Вставьте ссылку на официальный профиль.");
 const profile_url=profileUrl(nick,input.profile_url);
 if(!Array.isArray(records))throw Error("Состав не загружен.");
 const existing=records.find(p=>nickKey(p.nick)===nickKey(nick));
 if(existing)throw Error(existing.active?"Участник уже в составе.":"Участник в архиве. Используйте восстановление.");
 return {p_nick:nick,p_rank:rank,p_profile_url:profile_url};
}
 function canChangeStatus(person,actor){
 if(!person||typeof person.active!=="boolean"||!person.id||!actor||actor.allowed!==true||person.id===actor.person_id)return false;
 return actor.owner===true||["Рядовой","Сержант"].includes(person.rank);
}
 function prepareStatus(person,active,reason,actor){
 if(!canChangeStatus(person,actor))throw Error("Недостаточно полномочий для изменения состава.");
 if(typeof active!=="boolean"||person.active===active)throw Error("Статус уже изменён. Обновите состав.");
 const why=String(reason??"").trim();
 if(!why||why.length>2000)throw Error("Укажите причину от 1 до 2000 символов.");
 return {p_person:person.id,p_active:active,p_reason:why};
}
 return Object.freeze({VERSION,nickKey,validateNick,normalizeRank,profileUrl,rowIdentity,seedFromReport,normalizeRoster,join,prepareAddition,canChangeStatus,prepareStatus});
}
const RosterCore=createRosterCore();
if(typeof module!=="undefined"&&module.exports)module.exports=RosterCore;
