// Roster Core: pure read model; no network, storage or permission grants.
function createProjection(roster){
 const dash="—";
 const battle=raw=>{const s=String(raw).replace(/^\*\*|\*\*$/g,"").replace(/^\$\\color\{(?:red|green|gray)\}|\$/g,"").replace(/[{}\s]/g,"");const n=/^\d+$/.test(s)?Number(s):null;return Number.isSafeInteger(n)&&n>=0?n:null;};
 const format=(n,d=2)=>n===null?dash:n.toLocaleString("ru-RU",{maximumFractionDigits:d,useGrouping:true});
 const mean=(sum,n)=>n?sum/n:null;
 const displayMean=n=>n===null?dash:"$\\color{#3196A0}\\text{"+format(n)+"}$";
 const escapeNick=s=>String(s).replace(/[&[\]|_*<>\\]/g,c=>"&#"+c.charCodeAt(0)+";");
 const safeUrl=s=>s.replace(/[()]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());
 const rankWeight={"Командир":5,"Заместитель командира":4,"Заместитель":4,"Зам. ком.":4,"Офицер":3,"Сержант":2,"Рядовой":1};
 const rankText=rank=>rankWeight[rank]===4?"Зам. ком.":rank;
 const rankColors={"Командир":"#B8860B","Зам. ком.":"#A855F7","Офицер":"#3984D8","Сержант":"#299C65"};
 function rankCell(rank){const label=rankText(rank);return rankColors[label]?"$\\color{"+rankColors[label]+"}\\text{"+label+"}$":label;}
 const fields={"звание":1,"рб-первый-замер":2,"сб-первый-замер":3,"рб-второй-замер":4,"сб-второй-замер":5,"рб-за-месяц":6,"сб-за-месяц":7};
 const prefix=row=>String(row[0]).split("[")[0];
 function sortRows(entries,order){const m=String(order||"").match(/^(.+)-(возрастание|убывание)$/),field=m?fields[m[1]]:undefined,sign=m?.[2]==="убывание"?-1:1;
 return entries.slice().sort((a,b)=>{if(field!==undefined){const va=field===1?rankWeight[a.rank]:battle(a.row[field]),vb=field===1?rankWeight[b.rank]:battle(b.row[field]);if(va===null||va===undefined){if(vb!==null&&vb!==undefined)return 1;}else if(vb===null||vb===undefined)return -1;else if(va!==vb)return sign*(va-vb);}return a.nick.toLocaleLowerCase("ru").localeCompare(b.nick.toLocaleLowerCase("ru"),"ru")||a.nick.localeCompare(b.nick,"ru");});}
 function project(report,records,order=""){
  const joined=roster.join(report,records),byNick=new Map(report.players.map(row=>[roster.nickKey(roster.rowIdentity(row).nick),row]));
  const entries=joined.active.map(p=>{const old=byNick.get(roster.nickKey(p.nick));let mark=old?prefix(old):"🆕 ";if(p.rank==="Сержант")mark=mark.replace(/❗/gu,"").trimStart();const row=[mark+"["+escapeNick(p.nick)+"]("+safeUrl(p.profile_url)+")",rankCell(p.rank),...p.measurement];return {...p,row};});
  const players=(order===null?entries:sortRows(entries,order)).map(p=>p.row),numbers=players.map(r=>r.slice(2).map(battle));
  const cols=Array.from({length:6},(_,i)=>numbers.map(r=>r[i]).filter(n=>n!==null));
  const sums=cols.map(c=>c.reduce((a,b)=>a+b,0)),means=cols.map((c,i)=>mean(sums[i],c.length));
  const pairs=numbers.filter(r=>r[4]!==null&&r[5]!==null),rb=sums[4],sb=sums[5],nr=cols[4].length,ns=cols[5].length,total=rb+sb;
  const combined=mean(pairs.reduce((n,r)=>n+r[4]+r[5],0),pairs.length),count=f=>pairs.filter(f).length;
  const activity={active:count(r=>r[4]+r[5]>0),idle:count(r=>r[4]+r[5]===0),sb:count(r=>r[5]>r[4]),rb:count(r=>r[4]>r[5]),equal:count(r=>r[4]===r[5]&&r[4]>0),noSB:count(r=>r[5]===0),unknown:players.length-pairs.length,new:players.filter(r=>prefix(r).includes("🆕")).length,warning:players.filter(r=>prefix(r).includes("❗")&&!prefix(r).includes("❗❗")).length,review:players.filter(r=>prefix(r).includes("❗❗")).length};
  const historical=report.sections[0].find(s=>s.includes("**Игроков в последнем замере**")||s.includes("**Участников в последнем замере**"));
  const plan=report.sections[1].find(s=>s.includes("**Планка СБ**"));
  const share=n=>nr&&ns&&total?format(100*n/total,1)+"%":dash;
  const stats=["👥 **Участников в актуальном составе**: "+players.length,...(historical?[historical]:[]),"🔎 **Сопоставимых по обоим режимам**: "+pairs.length,"🟠 **РБ**: "+(nr?rb:dash)+" · 🔵 **СБ**: "+(ns?sb:dash)+" · ⚔️ **Всего**: "+(nr&&ns?total:dash),"🟠 **Доля РБ**: "+share(rb)+" · 🔵 **Доля СБ**: "+share(sb),"🟠 **Среднее РБ**: "+format(means[4])+" · 🔵 **Среднее СБ**: "+format(means[5]),"ℹ️ Текущие показатели рассчитаны по активному составу и доступным ручным замерам. Отсутствие замера не равно нулю."];
  const monitor=["✅ **Активные**: "+activity.active+" · ⚪ **Без боёв**: "+activity.idle,"🔵 **Преимущественно СБ**: "+activity.sb+" · 🟠 **Преимущественно РБ**: "+activity.rb,"🚫 **Без боёв в СБ**: "+activity.noSB,"❔ **Нет полного сравнения**: "+activity.unknown,"🆕 **Новые участники**: "+activity.new,"❗ **Предупреждения**: "+activity.warning+" · ❗❗ **На рассмотрении**: "+activity.review,...(plan?[plan]:[])];
  const meta=formatRosterMeta(report.meta,players.length);
  return {...report,players,average:[report.average[0],report.average[1],...means.map(displayMean)],target:report.target.slice(),sections:[stats,monitor,report.sections[2].slice()],meta,rosterSummary:{active:players.length,archived:joined.archive.length,unmatched:joined.unmatchedMeasurements.slice(),comparable:pairs.length,knownRB:nr,knownSB:ns,rb:nr?rb:null,sb:ns?sb:null,combined,activity}};
 }
 return Object.freeze({project,battle});
}
function formatRosterMeta(meta,count=null){
 const fields=String(meta||"").split(/\s*·\s*/).filter(x=>x.trim()&&!/^(?:Игроков|Участников|Актуальный состав)\s*:\s*\d+\s*$/i.test(x.trim()));
 if(Number.isInteger(count)&&count>=0)fields.push("Актуальный состав: "+count);
 return fields.join(" · ");
}
function createRosterCore(){
 const VERSION="1.0.0", ranks=new Set(["Рядовой","Сержант","Офицер","Заместитель","Заместитель командира","Зам. ком.","Командир"]);
 function decode(s){return String(s).replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(m,k)=>{if(k[0]==="#"){const n=k[1].toLowerCase()==="x"?parseInt(k.slice(2),16):Number(k.slice(1));return n>0&&n<=0x10ffff?String.fromCodePoint(n):m;}return {amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "}[k.toLowerCase()]??m;});}
 function nickKey(nick){return String(nick??"").trim().normalize("NFC").toLowerCase();}
 function validateNick(nick){const n=String(nick??"").trim();if(!n||n.length>64||/[\u0000-\u001f\u007f]/.test(n))throw Error("Некорректный игровой ник");return n;}
 function normalizeRank(rank){const s=String(rank??"").replace(/^\$\\color\{#[0-9a-f]{6}\}\\text\{([^}]+)\}\$/i,"$1").trim();if(!ranks.has(s))throw Error("Неизвестное звание: "+s);return s;}
 function profileUrl(nick,raw){const n=validateNick(nick);if(raw!==undefined&&raw!==null&&raw!==""){const m=String(raw).trim().match(/^https:\/\/(?:www\.)?warthunder\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?community\/userinfo\/?\?nick=([^&#\s]+)$/i);if(!m||nickKey(decodeURIComponent(m[1].replace(/\+/g," ")))!==nickKey(n))throw Error("Ссылка должна вести на официальный профиль указанного участника");}return "https://warthunder.com/ru/community/userinfo/?nick="+encodeURIComponent(n);}
 const identities=new WeakMap();
 function rowIdentity(row){
  if(!Array.isArray(row)||row.length!==8)throw Error("Неверная строка замера");
  const cached=identities.get(row);
  if(cached&&row[0]===cached.raw&&row[1]===cached.label)return cached.identity;
  const m=String(row[0]).match(/\[([^\]]+)\]\(([^)]+)\)/);
  if(!m)throw Error("Отсутствует ссылка на профиль");
  const nick=validateNick(decode(m[1]));
  const identity=Object.freeze({nick,rank:normalizeRank(row[1]),profile_url:profileUrl(nick,m[2])});
  identities.set(row,{raw:row[0],label:row[1],identity});
  return identity;
 }
 // UI-only roster priority. Developer nickname is a display identity, not an access grant.
 const defaultGroups=["Разработчик","Новые участники","Командир","Заместитель командира","Офицеры","Сержанты","Рядовые"];
 function defaultGroup(row){
  const p=rowIdentity(row);
  if(nickKey(p.nick)==="altair0702")return defaultGroups[0];
  if(String(row[0]).split("[")[0].includes("🆕"))return defaultGroups[1];
  return ({"Командир":defaultGroups[2],"Заместитель":defaultGroups[3],"Заместитель командира":defaultGroups[3],"Зам. ком.":defaultGroups[3],"Офицер":defaultGroups[4],"Сержант":defaultGroups[5],"Рядовой":defaultGroups[6]})[p.rank];
 }
 // The roster, dossier and help all use these same labels and glyphs.
 const rankIcons=Object.freeze([
  {key:"developer",symbol:"⚙",label:"Разработчик"},
  {key:"new",symbol:"🆕",label:"Новый участник"},
  {key:"commander",symbol:"★",label:"Командир"},
  {key:"deputy",symbol:"◆",label:"Заместитель командира"},
  {key:"officer",symbol:"⬟",label:"Офицер"},
  {key:"sergeant",symbol:"»",label:"Сержант"},
  {key:"private",symbol:"●",label:"Рядовой"}
 ].map(Object.freeze));
 function rankIcon(row){return rankIcons[defaultGroups.indexOf(defaultGroup(row))];}
  const sortNumber=raw=>{const n=String(raw).replace(/^\*\*|\*\*$/g,"").replace(/^\$\\color\{(?:red|green|gray)\}|\$/g,"").replace(/[{}\s]/g,"");return /^\d+$/.test(n)?Number(n):null;};
 const names=new Intl.Collator("ru");
 function sortDisplayRows(rows,order=""){
  if(!order||order==="default")return defaultOrder(rows);
  const fields={"звание":1,"рб-первый-замер":2,"сб-первый-замер":3,"рб-второй-замер":4,"сб-второй-замер":5,"рб-за-месяц":6,"сб-за-месяц":7};
  const weights={"Командир":5,"Заместитель командира":4,"Заместитель":4,"Зам. ком.":4,"Офицер":3,"Сержант":2,"Рядовой":1};
  const match=String(order).match(/^(.+)-(возрастание|убывание)$/),field=match?fields[match[1]]:undefined,sign=match?.[2]==="убывание"?-1:1;
  return rows.map(row=>{
   const {nick,rank}=rowIdentity(row);
   const weight=field===1?weights[rank]:field===undefined?0:sortNumber(row[field]);
   return {row,nick,needle:nick.toLocaleLowerCase("ru"),weight};
  }).sort((a,b)=>{
   if(a.weight==null&&b.weight!=null)return 1;
   if(b.weight==null&&a.weight!=null)return -1;
   if(a.weight!=null&&b.weight!=null&&a.weight!==b.weight)return sign*(a.weight-b.weight);
   return names.compare(a.needle,b.needle)||names.compare(a.nick,b.nick);
  }).map(x=>x.row);
 }
 function defaultOrder(rows){
  return rows.map(row=>{
   const {nick}=rowIdentity(row);
   return {row,nick,needle:nick.toLocaleLowerCase("ru"),priority:defaultGroups.indexOf(defaultGroup(row))};
  }).sort((a,b)=>a.priority-b.priority||names.compare(a.needle,b.needle)||names.compare(a.nick,b.nick)).map(x=>x.row);
 }
 function seedFromReport(report){if(!Array.isArray(report?.players))throw Error("Нет строк замера");const seen=new Set();return report.players.map(row=>{const p=rowIdentity(row),key=nickKey(p.nick);if(seen.has(key))throw Error("Повтор ника в замере: "+p.nick);seen.add(key);return {...p,id:null,active:true};});}
 function normalizeRoster(records){if(!Array.isArray(records))throw Error("Нет реестра участников");const ids=new Set(),keys=new Set();return records.map(p=>{const nick=validateNick(p.nick),key=nickKey(nick),id=String(p.id??"").trim();if(!id||ids.has(id)||keys.has(key)||typeof p.active!=="boolean")throw Error("Некорректная или повторная запись: "+nick);ids.add(id);keys.add(key);return {id,nick,rank:normalizeRank(p.rank),active:p.active,profile_url:profileUrl(nick,p.profile_url)};});}
 function join(report,records){const roster=normalizeRoster(records),seed=seedFromReport(report),byNick=new Map(seed.map((p,i)=>[nickKey(p.nick),report.players[i]]));const active=[],archive=[];for(const p of roster){const row=byNick.get(nickKey(p.nick));const entry={...p,hasMeasurement:!!row,measurement:row?row.slice(2):Array(6).fill("—")};(p.active?active:archive).push(entry);}const known=new Set(roster.map(p=>nickKey(p.nick)));return {active,archive,unmatchedMeasurements:seed.filter(p=>!known.has(nickKey(p.nick))).map(p=>p.nick)};}
 function prepareAddition(input,records,allowElevated=false){
 const nick=validateNick(input?.nick),rank=normalizeRank(input?.rank);
 if(!allowElevated&&!["Рядовой","Сержант"].includes(rank))throw Error("Офицер может назначить только рядового или сержанта. Старшие звания назначает владелец.");
 if(typeof input?.profile_url!=="string"||!input.profile_url.trim())throw Error("Вставьте ссылку на официальный профиль.");
 const profile_url=profileUrl(nick,input.profile_url);
 if(!Array.isArray(records))throw Error("Состав не загружен.");
 const existing=records.find(p=>nickKey(p.nick)===nickKey(nick));
 if(existing)throw Error("Участник уже зарегистрирован в реестре.");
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
 const projectReport=createProjection({join,nickKey,rowIdentity}).project;
 function rosterPermission(access,grant,owner=false){
 if(!access||!Array.isArray(access.grants)||!access.grants.includes("read")||!access.grants.includes(grant))return false;
 if(owner&&access.owner===true)return true;
 return access.link?.active===true&&["Офицер","Заместитель командира","Командир"].includes(access.link.rank);
}
 function rosterEventName(event,verb=false){
 if(event?.action!=="roster")return null;
 const operation=event.operation||event.detail?.operation;
 const labels={delete:["Удаление участника","удалил участника"],add:["Добавление участника","добавил участника"],archive:["Исключение из состава","исключил из состава"],restore:["Восстановление участника","восстановил участника"],update:["Изменение состава","изменил запись состава"]};
 return (labels[operation]||labels.update)[verb?1:0];
}
 // Convert the owner's last approved round into the same report model as the archive.
 // Only counters from the approved snapshot are accepted. Drafts never enter this path.
 function publishedReport(source,data){
  const valid=d=>typeof d==="string"&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
  const display=d=>d.split("-").reverse().join(".");
  const previous=measurementDate(source);
  if(!previous||!data||!Number.isSafeInteger(data.id)||data.id<1||!valid(data.day)||!valid(data.base)||data.base>=data.day||
     !Array.isArray(data.rows)||!data.rows.length||data.count!==data.rows.length||!Array.isArray(data.history))throw Error("Некорректный общий замер.");
  if(previous>=data.day)return source;
  const seen=new Set(),archive=[],dates=new Map();
  const validate=(day,rows,latest)=>{
    if(!valid(day)||dates.has(day)||!Array.isArray(rows)||!rows.length||day>data.day)throw Error("Неверная дата замера.");
    dates.set(day,rows.length);
    return rows.map(row=>{
      const [n,rank]=row,pair=row[latest?3:2],base=latest?row[2]:[null,null];
      const nick=validateNick(n),key=day+"|"+nickKey(nick),ok=x=>Number.isSafeInteger(x)&&x>=0&&x<100000000;
      if(seen.has(key)||!Array.isArray(pair)||pair.length!==2||!pair.every(ok)||!Array.isArray(base)||base.length!==2||
         !base.every((x,i)=>x===null||ok(x)&&x<=pair[i]))throw Error("Неверные счётчики замера.");
      seen.add(key);
      const role=normalizeRank(rank);
      archive.push({date:day,month:day.slice(0,7),nick,rank:role,rb:pair[0],sb:pair[1],trial:""});
      if(!latest)return;
      const str=x=>x===null?"—":String(x);
      const label=nick.replace(/[&[\]|_*<>\\]/g,c=>"&#"+c.charCodeAt(0)+";");
      const url=profileUrl(nick).replace(/\(/g,"%28").replace(/\)/g,"%29");
      const nums=pair.map((v,i)=>base[i]==null?null:v-base[i]);
      return [(base.includes(null)?"🆕 ":"")+"["+label+"]("+url+")",role,...[...base,...pair,...nums].map(str)];
    });
  };
  for(const item of data.history)validate(item.day,item.rows,false);
  const players=validate(data.day,data.rows,true);
  const headings=source.headings.map((h,i)=>{
    if(i<2||i>5)return {...h};
    const day=display(i<4?data.base:data.day),mode=i%2?"СБ":"РБ";
    return {...h,name:day.slice(0,5)+(i%2?" 🔵 СБ":" 🟠 РБ"),label:day+" "+mode};
  });
  const history=[...dates].reverse().map(([d,n])=>"📅 **"+display(d)+"** — "+n+" участн. · основной");
  const old=source.sections[2].filter(line=>![...dates.keys()].some(d=>line.includes("**"+display(d)+"**")));
  const next={...source,headings,players,starts:{},meta:"Замеры "+display(data.base)+" — "+display(data.day),
    sections:[["👥 **Участников в последнем замере**: "+players.length],source.sections[1],[...history,...old]],
    publishedId:data.id,approvedHistory:archive};
  return projectReport(next,seedFromReport(next).map((p,i)=>({...p,id:String(i)})),null);
 }
 function measurementDate(report){
 const m=String(report?.headings?.[4]?.label||"").match(/^(\d{2})\.(\d{2})\.(\d{4}) РБ$/);
 if(!m||report.headings[5]?.label!==m[1]+"."+m[2]+"."+m[3]+" СБ")return null;
 const iso=m[3]+"-"+m[2]+"-"+m[1],t=Date.parse(iso);
 return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===iso?iso:null;
}
 function measurementTransition(previous,next){
 const a=measurementDate(previous),b=measurementDate(next);
 if(!a||!b)throw Error("Невозможно проверить дату ручного замера.");
 if(b<a)throw Error("Получен более старый замер. Текущие данные сохранены.");
 return JSON.stringify(previous)===JSON.stringify(next)?"same":"changed";
}
 return Object.freeze({VERSION,nickKey,validateNick,normalizeRank,profileUrl,rowIdentity,defaultGroup,rankIcon,rankIcons,defaultOrder,sortDisplayRows,seedFromReport,normalizeRoster,join,prepareAddition,canChangeStatus,prepareStatus,projectReport,rosterPermission,rosterEventName,measurementDate,measurementTransition,publishedReport,formatRosterMeta});
}
const RosterCore=createRosterCore();
if(typeof module!=="undefined"&&module.exports)module.exports=RosterCore;
