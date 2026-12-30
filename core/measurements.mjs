// Shared UI. Local demo uses IndexedDB. Team mode uses the authenticated server adapter.
const DRAFT_TTL=15*60*1000, DAY=86400000, norm=s=>String(s).normalize("NFC").replace(/[\u200b\ufeff]/g,"").trim().replace(/\s+/g," ").toLowerCase();
const fail=s=>{throw Error(s)};
const num=s=>{const t=String(s).trim();return /^(?:\d{1,8}|\d{1,3}(?:[\s,]\d{3}){1,2})$/.test(t)&&Number(t.replace(/[\s,]/g,''))<=99999999?Number(t.replace(/[\s,]/g,'')):null};
const fmt=v=>v==null?"—":v.toLocaleString("ru-RU");
const stamp=t=>new Date(t).toLocaleString("ru-RU",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"});
const warsaw=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Warsaw",year:"numeric",month:"2-digit",day:"2-digit"});
const isoDay=t=>warsaw.format(new Date(t));
const date=d=>d.split("-").reverse().join(".");
const modeName={officer:"Офицер",owner:"Владелец"};
function parseCard(roster,expected,{text="",html=""}){
 if(text.length>500000||html.length>3000000)fail("Слишком большой фрагмент. Скопируйте одну карточку.");
 const byName=new Map(roster.map(p=>[norm(p.n),p]));
const identity=n=>{const p=byName.get(norm(n));if(!p)fail('Не найден в составе: '+String(n).slice(0,55));return p};
function identify(lines){
 const hits=new Set();
 for(const l of lines){const v=norm(l);for(const n of [v,v.replace(/^(?:[.·]3bepb[.·]|\[3bepb\]|=3bepb=)\s*/,'')])if(byName.has(n))hits.add(byName.get(n))}
 if(hits.size!==1)fail('Нужен один точный ник из состава. Можно внести данные в строку игрока.');
 return [...hits][0]
}
const terms={stats:['statistics','статистика','общая статистика','загальна статистика'],rb:['realistic battles','реалистичные бои','реалистические бои','реалістичні бої'],sb:['simulator battles','simulation battles','симуляторные бои','симуляторні бої'],ab:['arcade battles','аркадные бои','аркадні бої'],missions:['completed missions','missions completed','миссий завершено','законченные миссии','закончено миссий','миссий закончено','завершено миссий','миссии завершены','завершенные миссии','завершено місій','місій завершено','завершені місії']};
const kind=s=>Object.keys(terms).find(k=>terms[k].includes(norm(s).replace(/ё/g,'е').replace(/\s*\((?:[арс]б|[ars]b)\)$/i,'').replace(/:$/,'')))||'';
function values(p,r,s){const a=[num(r),num(s)];if(a.includes(null))fail(p.n+' — не удалось прочитать оба счётчика');return [p,a]}
function columns(p,cols){
 const set={};for(const col of cols){const key=kind(col[0]);if(['rb','sb','stats'].includes(key)){if(set[key])fail('Повтор заголовка '+col[0]);set[key]=col}}
 if(!set.stats||!set.rb||!set.sb)fail('Нужны общая статистика и оба режима');
 const lab=set.stats.map(kind),i=lab.indexOf('missions');
 if(i<1||i!==lab.lastIndexOf('missions')||set.rb.length!==lab.length||set.sb.length!==lab.length)fail('Строки статистики не совпали. Проверьте числа вручную.');
 return values(p,set.rb[i],set.sb[i])
}
function htmlCard(s){
 const t=document.createElement('template');t.innerHTML=s;
 for(const a of t.content.querySelectorAll('script,style,noscript,svg,iframe,object,embed'))a.remove();
 const one=q=>{const a=t.content.querySelectorAll(q);if(a.length!==1)fail('Неоднозначная или неполная карточка');return a[0]};
 const n=one('.user-profile__data-nick').textContent;
 const table=one('.user-profile__stat:not(.user-stat--tabs) > .user-stat__list-row--with-head');
 const cols=Array.from(table.children).filter(el=>el.tagName==='UL').map(ul=>Array.from(ul.children).filter(x=>x.tagName==='LI').map(x=>x.textContent.trim()));
 return columns(identify([n]),cols)
}
function textCards(s){
 const lines=s.replace(/^\ufeff/,'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(!lines.length)fail('Нет текста');
 if(lines.every(l=>l.split(/\t|;/).length===3&&byName.has(norm(l.split(/\t|;/)[0]))))return lines.map(l=>{const [n,r,b]=l.split(/\t|;/);return values(identity(n),r,b)});
 const cells=lines.map(l=>l.split('\t').map(x=>x.trim()));
 const row=cells.filter(c=>kind(c[0])==='missions');
 const head=cells.filter(c=>c.map(kind).includes('rb')&&c.map(kind).includes('sb'));
 if(row.length===1&&head.length===1){
  const h=head[0].map(kind);if(h.length!==row[0].length||h[0]!=='stats'||h.indexOf('rb')!==h.lastIndexOf('rb')||h.indexOf('sb')!==h.lastIndexOf('sb'))fail('Проверьте колонки РБ и СБ');
  return [values(identify(cells.flat()),row[0][h.indexOf('rb')],row[0][h.indexOf('sb')])]
 }
 const p=identify(cells.flat()),keys=lines.map(kind),i=keys.indexOf('missions');
 if(i<0||i!==keys.lastIndexOf('missions'))fail('Не найдена единственная строка «Миссий завершено»');
 const start=keys.lastIndexOf('stats',i),first=keys.findIndex((k,j)=>j>start&&['ab','rb','sb'].includes(k));
 if(start<0||first<=i)fail('Не удалось определить порядок колонок');
 const width=first-start,cols=[lines.slice(start,first)];
 for(let j=first;j<lines.length&&cols.length<4&&['ab','rb','sb'].includes(keys[j]);j+=width){
 const col=lines.slice(j,j+width);if(col.slice(1).some(l=>kind(l)))fail('Смещены строки показателей');cols.push(col)}
 return [columns(p,cols)]
}
function clipboardRows(item){
 const h=item.html||'';
 if(h.includes('user-profile__data-nick')&&h.includes('user-stat__list-row--with-head')&&h.includes('user-profile__stat'))return [htmlCard(h)];
 return textCards(item.text||'')
}
 if(/(last month|за последний месяц|за последние 30 дней|last 30 days|за останні 30 днів)/i.test(text)&&!/(all time|за вс[её] время|за весь час)/i.test(text))fail("Нужны счётчики за всё время");
 const batch=clipboardRows({text,html});
 if(batch.length!==1)fail("Скопируйте только одну карточку.");
 const [player,valuesFound]=batch[0];
 if(player.n!==expected)fail("Открыт "+expected+", в буфере "+player.n+". Проверьте ник.");
 return valuesFound;
}
const began=r=>r.started??r.time;
const slot=n=>"p:"+norm(n);
function rosterKey(players){return JSON.stringify(players.map(p=>[norm(p.n),p.role,p.base]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0))}
function newRound(players,day){
 if(!players.length||new Set(players.map(p=>slot(p.n))).size!==players.length)fail("Проверьте состав.");
 return {day,key:rosterKey(players),items:{},audit:[],rev:0,closed:null};
}
// Test policy, not a game rule. Baselines have dates only, with one day minimum.
const MAX_DAILY=120,REVIEW_DAILY=90;
function elapsed(day,now){
 const days=(Date.parse(isoDay(now))-Date.parse(day))/DAY;
 if(!Number.isInteger(days)||days<0)fail("Проверьте дату устройства.");
 return Math.max(1,days);
}
function gain(p,values){
 return values.reduce((total,x,i)=>total+(x==null||p.base[i]==null?0:x-p.base[i]),0);
}
function checkLimit(p,values,day,now){
 const days=elapsed(day,now),limit=MAX_DAILY*days,total=gain(p,values);
 if(total>limit)fail("Слишком много боёв у "+p.n+". РБ + СБ за период: +"+fmt(total)+" при лимите "+fmt(limit)+" ("+days+" дн. × "+MAX_DAILY+"). Проверьте ник, режимы и лишние цифры.");
}
function pair(p,values,day,now){
 if(!Array.isArray(values)||values.length!==2)fail("Нужны оба счётчика.");
 const parsed=values.map((x,i)=>{
  const n=num(x),old=p.base[i],mode=i?"СБ":"РБ";
  if(n===null)fail("Проверьте "+mode+". Нужен целый счётчик.");
  if(old!=null&&n<old)fail(p.n+" · "+mode+" "+fmt(n)+" меньше прошлого замера "+fmt(old)+". Проверьте ник и период «За всё время».");
  return n;
 });
 checkLimit(p,parsed,day,now);
 return parsed;
}
function reasons(s,p,values,manual,old,now){
 const flags=[];
 if(manual)flags.push("Ручной ввод");
 if(p.base.some(v=>v==null))flags.push("Первый замер · нет базы для сравнения");
 if(gain(p,values)>REVIEW_DAILY*elapsed(s.day,now))flags.push("Высокий темп · более "+REVIEW_DAILY+" боёв в день");
 if(old&&values.some((v,i)=>v<old.values[i]))flags.push("Исправление в меньшую сторону");
 // A warning only. A large increase is not necessarily a mistake.
 if(values.some((n,i)=>p.base[i]!=null&&n-p.base[i]>500))flags.push("Прирост больше 500 в одном режиме");
 if(values[0]+values[1]>0&&Object.values(s.items).some(r=>r.n!==p.n&&r.values[0]===values[0]&&r.values[1]===values[1]))flags.push("Такие же числа у другого игрока");
 return flags;
}
function status(s,players,now){
 const all=players.map(p=>s.items[slot(p.n)]).filter(Boolean);
 const most=all.length?Math.max(...all.map(x=>x.time)):0;
 const first=all.length?Math.min(...all.map(began)):0;
 const complete=all.length===players.length&&most-first<=DAY;
 const end=complete?most:Math.max(now,most);
 const expired=all.filter(x=>end-began(x)>DAY);
 const valid=all.filter(x=>end-began(x)<=DAY);
 const missing=players.filter(p=>!s.items[slot(p.n)]);
 const invalid=new Map();
 for(const p of players){
   const r=s.items[slot(p.n)];
   if(!r||r.rule===2)continue;
   try{pair(p,r.values,s.day,r.time)}catch(e){invalid.set(r,e.message)}
 }
 const pending=valid.filter(x=>invalid.has(x)||(x.flags.length&&!x.checked));
 return {all,first,most,valid,expired,missing,pending,invalid,complete,ready:complete&&!pending.length,deadline:valid.length?Math.min(...valid.map(began))+DAY:0};
}
function update(s,players,action,now=Date.now()){
 if(s.key!==rosterKey(players))fail("Состав изменился. Верните исходный состав или начните новый сбор.");
 if(!modeName[action.by])fail("Нужна роль.");
 if(s.closed)fail("Этот замер уже подтверждён.");
 if(!Number.isFinite(now)||isoDay(now)<s.day||now<(s.audit.at(-1)?.time||0))fail("Проверьте дату и время устройства.");
 const {by,type}=action,st=status(s,players,now);
 const event={time:now,by,type,rev:s.rev+1};
 if(type==="confirm"){
  if(by!=="owner"||s.rev!==action.rev)fail("Данные изменились. Владелец должен повторно проверить итоги.");
  if(!st.ready)fail("Нужен весь состав за 24 часа без нерешённых замечаний.");
  for(const p of players){
    const row=s.items[slot(p.n)];
    if(!row||row.n!==p.n||row.time>now||!Number.isFinite(row.time))fail("Проверьте данные игрока.");
    pair(p,row.values,s.day,row.time);
  }
  s.closed={time:now,by,day:isoDay(st.most),from:st.first,to:st.most};
 }else{
  const p=players.find(p=>p.n===action.n);
  if(!p)fail("Нет участника в составе.");
  const k=slot(p.n),prev=s.items[k];
  if((prev?.rev||0)!==action.rev)fail("Эту строку уже изменили. Выберите игрока заново и сравните числа.");
  event.n=p.n;
  if(type==="verify"){
    if(!prev||!prev.flags.length||prev.checked||by!=="owner")fail("Для проверки нужна роль владельца.");
    pair(p,prev.values,s.day,prev.time);
    prev.checked=true;prev.rev=event.rev;
  }else if(type==="save"){
    const values=pair(p,action.values,s.day,now);
    const started=action.manual?(action.started??now):now;
    if(!Number.isFinite(started)||started>now||now-started>DRAFT_TTL)fail("Черновик старше 15 минут. Сверьте оба числа заново.");
    if(prev){
      if(!action.correct)fail("Замер уже есть. Сначала выберите «Изменить».");
      if(prev.by!==by&&by!=="owner"&&!st.expired.includes(prev))fail("Чужую запись меняет владелец.");
      if(prev.values.every((v,i)=>v===values[i])&&!st.expired.includes(prev))fail("Этот замер уже сохранён. Время не изменено.");
      event.before=prev.values;
    }
    const flags=reasons(s,p,values,action.manual,prev,now);
    event.values=values;event.manual=!!action.manual;
    s.items[k]={n:p.n,values,flags,rule:2,checked:false,started,time:now,by,rev:event.rev};
  }else fail("Неизвестная операция.");
 }
 s.audit.push(event);s.rev=event.rev;return s;
}
function records(s,players){
 if(!s.closed||s.key!==rosterKey(players)||!status(s,players,s.closed.time).ready)fail("Сначала подтвердите весь замер.");
 return players.map(p=>{
   const r=s.items[slot(p.n)],values=pair(p,r.values,s.day,r.time);
   return {n:p.n,role:p.role,values,delta:values.map((v,i)=>p.base[i]==null?null:v-p.base[i])};
 });
}
function csv(s,players){
 const day=s.closed?.day,rows=["месяц,дата,игрок,РБ_бои,СБ_бои,проверка_от,звание"];
 for(const p of records(s,players))rows.push([day.slice(0,7),day,p.n,...p.values,"",p.role].map(v=>/[,"\n]/.test(v)?'"'+String(v).replaceAll('"','""')+'"':v).join(","));
 return rows.join("\n")+"\n";
}
// IndexedDB serializes edits from multiple tabs. Never overwrite another revision.
function openDB(){
 return new Promise((ok,no)=>{
  const r=indexedDB.open("3bepb-manual-preview-1",1);
  r.onupgradeneeded=()=>r.result.createObjectStore("rounds");
  r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);
 });
}
function transaction(db,key,fn){
 return new Promise((ok,no)=>{
  const tx=db.transaction("rounds",fn?"readwrite":"readonly"),store=tx.objectStore("rounds"),request=store.get(key);
  let value,problem;
  request.onsuccess=()=>{try{value=request.result;if(fn){value=fn(value);store.put(value,key);}}catch(e){problem=e;tx.abort();}};
  tx.oncomplete=()=>ok(value);tx.onabort=()=>no(problem||tx.error||Error("Не удалось сохранить запись."));
 });
}
const template=`
<style>
#mc {--mc-fg:#f3f6fa;--mc-sub:#a9bad0;--mc-line:#314055;--mc-blue:#8ac2ff;--mc-ok:#60dfc2;--mc-paper:#192432;--mc-deep:#101823;color-scheme:dark;box-sizing:border-box;width:min(1040px,96vw);max-width:96vw;max-height:94vh;max-height:94dvh;padding:0;border:1px solid var(--mc-line);border-radius:18px;background:var(--mc-deep);color:var(--mc-fg);font:15px/1.43 system-ui,sans-serif;overflow:auto;overscroll-behavior:contain;box-shadow:0 24px 70px #0006;font-variant-numeric:tabular-nums}
#mc::backdrop{background:#030912bf}
#mc *{box-sizing:border-box;min-width:0}
#mc [hidden]{display:none!important}
#mc h2,#mc h3,#mc h4,#mc p{margin:0;line-height:1.35;color:inherit;overflow-wrap:anywhere}
#mc h2{font-size:1.18rem}#mc h3{font-size:1.32rem}#mc h4{font-size:1rem}
#mc .muted,#mc small,#mc label{font-size:.83rem;color:var(--mc-sub)}
#mc label{display:grid;gap:4px}
#mc .top,#mc .flex{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
#mc .top{background:var(--mc-deep);border-bottom:1px solid var(--mc-line);padding:14px 20px;position:sticky;top:0;z-index:3;flex-wrap:nowrap}
#mc .top small{color:var(--mc-ok);font-size:.73rem;letter-spacing:.08em;font-weight:700}
#mc .page{padding:14px 20px 20px;display:grid;gap:13px}
#mc .stack{display:grid;gap:11px;align-content:start}
#mc .main{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);align-items:start;gap:14px}
#mc .panel{border:1px solid var(--mc-line);border-radius:13px;padding:15px;background:var(--mc-paper)}
#mc button,#mc a,#mc input,#mc select,#mc textarea{appearance:auto;display:inline-flex;align-items:center;justify-content:center;max-width:100%;margin:0;font:inherit;min-height:42px;width:auto;border:1px solid #41536c;border-radius:9px;padding:8px 12px;background:#233245;color:var(--mc-fg);text-decoration:none;line-height:1.25}
#mc button,#mc a{font-weight:630;cursor:pointer}
#mc button:hover:not(:disabled),#mc a:hover{border-color:var(--mc-ok)}
#mc input,#mc textarea,#mc select{width:100%;background:#101a27;font-size:16px}
#mc select{font-size:.88rem}
#mc :focus-visible{outline:2px solid var(--mc-blue);outline-offset:2px}
#mc button:disabled{opacity:.5;cursor:default}
#mc button.primary,#mc a.primary{color:#08211d;border-color:#56d7bc;background:#63dfc5}
#mc button.chip[aria-pressed=true]{color:var(--mc-ok);background:#173830;border-color:#3a826f}
#mc .chips{display:flex;gap:6px;flex-wrap:wrap}
#mc button.chip{min-height:34px;padding:5px 9px;font-size:.81rem}
#mc .flex>*:first-child{flex:1}
#mc .grow{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
#mc .grow .cell{padding:11px;background:var(--mc-deep);border-radius:10px;font-size:.89rem}
#mc .cell b{display:block;font-size:1.21rem;line-height:1.4}
#mc .ok,#mc [data-tone="ok"]{color:var(--mc-ok)}
#mc .warn,#mc [data-tone="warn"]{color:#ffcf77}
#mc [data-tone="error"]{color:#ff9b9b}
#mc progress{display:block;width:100%;accent-color:var(--mc-ok);height:9px;border:0;border-radius:6px;overflow:hidden;background:var(--mc-line)}
#mc progress::-webkit-progress-bar{background:var(--mc-line)}
#mc progress::-webkit-progress-value{background:var(--mc-ok)}
#mc #mc-count{font-size:1.16rem}
#mc #mc-paste{resize:none;text-align:center;border:1px dashed #6795b2;background:#142638;padding:.8rem .35rem;height:56px}
#mc #mc-paste::placeholder,#mc input::placeholder{color:#afc2d7;opacity:1}
#mc #mc-list,#mc #mc-log{max-height:370px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
#mc #mc-list button{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:.88rem;min-height:43px;width:100%;border-radius:7px;background:transparent;border:1px solid transparent;text-align:left;padding:.42rem .5rem}
#mc #mc-list button b{overflow-wrap:anywhere}
#mc #mc-list button[aria-current=true]{background:#263b50;border-color:#47668b}
#mc #mc-list span{font-size:.77rem;flex-shrink:0;color:var(--mc-sub)}
#mc #mc-list span.ok{color:var(--mc-ok)}#mc #mc-list span.warn{color:#ffcf77}
#mc #mc-log p{border-top:1px solid var(--mc-line);padding:.5rem 0;font-size:.86rem}
#mc summary{cursor:pointer;padding:7px 0;color:var(--mc-blue);font-weight:600}
#mc #mc-alert{font-size:.9rem;font-weight:580}
#mc #mc-preview canvas{width:100%;height:auto;max-width:620px}
#mc #mc-role{width:auto}#mc #mc-close{min-width:40px;padding:5px}
@media(max-width:740px){
 #mc .main{grid-template-columns:1fr}
 #mc .top{padding:9px 12px}#mc .page{padding:10px;gap:9px}
 #mc .panel{padding:11px}#mc .stack{gap:9px}
 #mc .top h2{font-size:1rem}#mc .top small{font-size:.68rem}
 #mc #mc-role{max-width:133px;padding:5px;font-size:16px}
 #mc #mc-list{max-height:270px}
 #mc .flex{gap:6px}
}
#mc #mc-alert:empty{display:none}
#mc .modes{display:flex;gap:4px;padding:3px;background:var(--mc-deep);border-radius:11px}
#mc .modes button{flex:1;background:transparent;color:var(--mc-sub);border:0;font-size:.9rem;min-height:37px;padding:5px}
#mc .modes button[aria-pressed=true]{background:#2b4157;color:#fff}
#mc #mc-tip{border-left:3px solid #efbc57;border-radius:4px 8px 8px 4px;background:#302c26;padding:7px 10px;color:#ffe1a3;font-size:.85rem}
#mc #mc-name-row{display:flex;gap:6px}
#mc #mc-name{flex:1}
#mc #mc-match{flex:none;padding-inline:10px;font-size:.86rem;color:var(--mc-ok)}
#mc #mc-form .counter{display:grid;align-content:start;gap:4px}
#mc #mc-form input[aria-invalid=true]{border-color:#ff8686}
#mc #mc-form input[inputmode=numeric]{font-size:1.28rem;font-weight:650;letter-spacing:.02em}
#mc .counter label{font-weight:700;font-size:.95rem}
#mc .counter label[for=mc-rb]{color:#ff9797}
#mc .counter label[for=mc-sb]{color:#ffda77}
#mc .counter button{font-size:.84rem;padding:4px 6px;min-height:38px;line-height:1.2}
#mc .counter small{line-height:1.3}
#mc #mc-name-error:empty{display:none}
#mc #mc-submit{min-height:47px;font-size:1rem}
#mc #mc-list button[aria-current=false]{content-visibility:auto;contain-intrinsic-block-size:auto 43px}
#mc #mc-work{scroll-margin-block-start:78px}
#mc #mc-nick{font-size:1.34rem}
#mc #mc-alert{overflow-wrap:anywhere}
#mc #mc-to-list{display:none}
@media (max-width:740px){
 #mc{width:100%;max-width:100%;height:100%;height:100dvh;max-height:100%;max-height:100dvh;border:0;border-radius:0;margin:0;padding:0 0 env(safe-area-inset-bottom)}
 #mc .top{padding:calc(6px + env(safe-area-inset-top)) 10px 6px}
 #mc .page{padding:9px}
 #mc .stack{gap:8px}
 #mc .main{gap:10px}
 #mc .top h2{line-height:1.1}
 #mc #mc-count{font-size:.96rem;white-space:nowrap;flex:none}
 #mc #mc-time{flex:1;text-align:right}
 #mc #mc-to-list{order:1}
 #mc #mc-period{flex:none}
 #mc #mc-alert{font-size:.82rem}
 #mc #mc-badge{flex:1;text-align:right}
 #mc #mc-topline,#mc #mc-meta{flex-wrap:nowrap}
 #mc #mc-clear{font-size:.78rem}
 #mc #mc-card,#mc #mc-hand{font-size:.87rem}
 #mc .page>.stack{gap:4px}
 #mc .top .flex{gap:4px}
 #mc #mc-role{max-width:110px}
 #mc #mc-time,#mc #mc-period,#mc #mc-badge{font-size:.75rem}
 #mc #mc-work{padding:10px}
 #mc #mc-open,#mc #mc-next{padding:7px 4px;min-height:44px}
 #mc #mc-to-list{display:inline-flex;font-size:.8rem;padding:5px 9px;min-height:36px}
 #mc #mc-nick{font-size:1.23rem}
 #mc #mc-tip{font-size:.82rem}
 #mc #mc-note{font-size:.76rem}
 #mc #mc-list{max-height:48dvh}
}
</style>
<div class="top">
 <div><small id="mc-sync">ТЕСТ · ДЕМО</small><h2 id="mc-title">Центр замеров</h2></div>
 <div class="flex" style="flex-wrap:nowrap"><select id="mc-role" aria-label="Учебная роль"><option value="officer">Офицер</option><option value="owner">Владелец</option></select><button id="mc-close" aria-label="Закрыть центр">✕</button></div>
</div>
<div class="page">
 <div class="stack">
  <div class="flex" id="mc-topline"><b id="mc-count"></b><button id="mc-to-list" class="chip">Очередь ↓</button><span id="mc-time" class="muted"></span></div>
  <progress id="mc-progress" aria-label="Действительные замеры"></progress>
  <div class="flex" id="mc-meta"><small id="mc-period"></small><small id="mc-badge"></small></div>
 </div>
 <div class="main">
  <div class="stack">
   <div class="panel stack" id="mc-work">
    <div><div class="flex"><small id="mc-rank"></small><small id="mc-state"></small></div><h3 id="mc-nick"></h3></div>
    <p id="mc-alert" role="status" aria-live="polite"></p>
    <div class="grow" id="mc-values"></div>
    <p id="mc-status" class="muted"></p>
    <div class="grow"><a class="primary" id="mc-open" target="_blank" rel="noopener noreferrer">Открыть ↗</a><button id="mc-next">Пропустить →</button></div><div id="mc-team" hidden class="flex"><small id="mc-person"></small><button class="chip" id="mc-take"></button></div>
    <div id="mc-entry" class="stack">
     <p id="mc-tip" hidden>На телефоне вводи вручную, если РБ и СБ на разных вкладках. Начни с любого режима.</p>
     <div class="modes" role="group" aria-label="Способ ввода">
      <button id="mc-hand" type="button" aria-controls="mc-form">Вручную</button>
      <button id="mc-card" type="button" aria-controls="mc-copy">Вставить целиком</button>
     </div>
     <div id="mc-copy" class="stack" hidden>
      <p class="muted" id="mc-copy-tip"></p>
      <textarea id="mc-paste" rows="1" autocomplete="off" aria-label="Вставить карточку игрока" placeholder="Ctrl+V · Вставить карточку" spellcheck="false"></textarea>
     </div>
     <form class="stack" id="mc-form" hidden>
      <div>
       <div id="mc-name-row">
        <input id="mc-name" aria-label="Ник с карточки" placeholder="Ник с карточки" required maxlength="64" autocorrect="off" autocapitalize="off" spellcheck="false" autocomplete="off" enterkeyhint="next" aria-describedby="mc-name-error">
        <button id="mc-match" type="button" hidden>Ник совпадает</button>
       </div>
       <small id="mc-name-error" data-tone="error"></small>
      </div>
      <small>«Миссий завершено» за всё время</small>
      <div class="grow">
       <div class="counter"><label for="mc-rb">РБ</label>
        <input id="mc-rb" required inputmode="numeric" enterkeyhint="next" placeholder="РБ" autocomplete="off" maxlength="12" aria-describedby="mc-rb-delta">
        <button id="mc-rb-same" type="button"></button><small id="mc-rb-delta"></small></div>
       <div class="counter"><label for="mc-sb">СБ</label>
        <input id="mc-sb" required inputmode="numeric" enterkeyhint="done" placeholder="СБ" autocomplete="off" maxlength="12" aria-describedby="mc-sb-delta">
        <button id="mc-sb-same" type="button"></button><small id="mc-sb-delta"></small></div>
      </div>
      <small id="mc-limit" role="status" aria-live="polite"></small>
      <button type="button" class="chip" id="mc-clear" hidden>Очистить просроченный черновик</button>
      <button id="mc-submit" class="primary" type="submit" disabled>Сохранить и далее →</button>
      <small id="mc-note">Если число не изменилось, нажми «Было». Ручные замеры проверяет владелец.</small>
     </form>
    </div>
    <button id="mc-edit" hidden>Изменить замер</button><button id="mc-verify" hidden>Проверил по карточке · принять</button>
   </div>
   <div class="panel stack">
    <h4 id="mc-result">Общий замер</h4>
    <p id="mc-lock" class="muted"></p>
    <button id="mc-confirm" disabled>Подтвердить общий замер</button>
    <div id="mc-review" hidden class="stack"><p id="mc-review-text"></p><button id="mc-final" class="primary">Подтвердить и опубликовать</button><button id="mc-cancel">Вернуться к проверке</button></div>
    <div id="mc-export" hidden class="stack"><button id="mc-csv" class="primary">Скачать CSV · весь состав</button><div id="mc-preview"></div></div>
   </div>
  </div>
  <div class="panel stack">
   <div class="flex"><h4 id="mc-queue" tabindex="-1" style="scroll-margin-top:85px">Очередь</h4><small id="mc-found"></small></div>
   <input type="search" id="mc-search" placeholder="Найти по нику" aria-label="Найти игрока в очереди" autocomplete="off">
   <div class="chips" id="mc-tabs"></div>
   <div id="mc-list"></div>
  </div>
 </div>
 <details class="panel"><summary id="mc-history">Журнал замеров</summary><div id="mc-log"></div></details>
 <div class="flex"><small id="mc-team-note">Учебные роли. Записи общие только для вкладок этого браузера на этом устройстве. Сервер и основной отчёт не меняются.</small><button id="mc-reset" class="chip" hidden>Новый тест</button></div>
</div>`;
async function openCenter({players,day,allowed,preview,team=null}){
 if(!team||!allowed()||document.getElementById("mc"))return;
 const initial=newRound(players,day),db=team?null:await openDB(),key="preview:"+day;
 const clock=team?team.now:Date.now;
 function unpack(snapshot){
   if(snapshot.epoch!==team.initial.epoch){team.reopen();fail("Начат новый сбор.")}
   const x={...snapshot,key:initial.key,items:{},leases:{}};
   for(const r of snapshot.entries)x.items[slot(r.n)]={...r,by:r.mine?"self":"other"};
   for(const h of snapshot.holds)x.leases[slot(h.n)]=h;
   return x;
 }
 let s=team?unpack(team.initial):await transaction(db,key);
 const lease=p=>{const h=s.leases?.[slot(p.n)];return h&&h.until>clock()?h:null};
 const occupied=p=>!!lease(p)&&!lease(p).mine;
 if(!allowed()){db?.close();team?.shutdown();return;}
 if(!s)s=initial;
 const dialog=document.createElement("dialog");dialog.id="mc";dialog.setAttribute("aria-labelledby","mc-title");
 dialog.innerHTML=template;document.body.append(dialog);
 const $=name=>dialog.querySelector("#mc-"+name),elem=(tag,text,cls="")=>{const el=document.createElement(tag);el.textContent=text;el.className=cls;return el};
 const channel=!team&&typeof BroadcastChannel==="function"?new BroadcastChannel("3bepb-manual-"+day):null;
 const actor=()=>team?"self":$("role").value,owner=()=>team?s.who.owner:actor()==="owner",item=p=>s.items[slot(p.n)];
 if(team){
    $("role").hidden=true;$("team").hidden=false;
    $("sync").textContent="Сервер · подключение";
    $("reset").textContent="Новый сбор";
    $("take").onclick=()=>commit(lease(selected)?.mine?"release":"take");
    $("team-note").textContent="При открытии профиля карточка занята на 5 минут. Сохранённые записи видит команда. В отчёт они попадут после подтверждения владельцем.";
 }
 const notice=(message="",tone="ok")=>{$("alert").dataset.tone=tone;$("alert").textContent=message};
 let selected=players[0],revision=0,editing=false,filter="all",busy=false,review=null,rendered=-1;
 const tell=e=>notice(e.message||"Не удалось сохранить. Проверьте доступ к хранилищу.","error");
 const media=matchMedia("(max-width:740px), (pointer:coarse)");
 const modes=["rb","sb"],draftPrefix=(team?"3bepb:live:"+team.account+":":"3bepb:manual:2:")+day+":";
 let manualMode=media.matches,opened=false,started=null;
 const session={
  get(k){try{return JSON.parse(sessionStorage.getItem(draftPrefix+k))}catch{return null}},
  set(k,v){try{if(v===null)sessionStorage.removeItem(draftPrefix+k);else sessionStorage.setItem(draftPrefix+k,JSON.stringify(v))}catch{}}
 };
 const draftKey=p=>"draft:"+slot(p.n);
 const epoch=()=>s.epoch||0;
 function draft(p){
   const d=session.get(draftKey(p));
   if(!d)return null;
   if(d.epoch!==epoch()||d.rev!==(item(p)?.rev||0)||d.by!==actor()||
      d.base!==JSON.stringify(p.base)||!Number.isFinite(d.at)||d.at>clock()||clock()-d.at>DRAFT_TTL)return null;
   return d;
 }
 function remember(){
   if($("entry").hidden||busy)return;
   const values=modes.map(m=>$(m).value);
   if(!values.some(Boolean)){started=null;session.set(draftKey(selected),null);return}
   started??=clock();
   session.set(draftKey(selected),{epoch:epoch(),rev:revision,by:actor(),base:JSON.stringify(selected.base),values,at:started});
 }
 function checkFields(){
   const typed=$("name").value.trim(),match=norm(typed)===norm(selected.n);
   $("name").setAttribute("aria-invalid",String(!!typed&&!match));
   $("name-error").textContent=typed&&!match?"Ник не совпадает с "+selected.n:"";
   $("match").hidden=!opened||!!typed;
   const numbers=modes.map(m=>num($(m).value));
   let ok=match;
   for(const [i,m] of modes.entries()){
     const field=$(m),b=selected.base[i],n=numbers[i],lower=n!=null&&b!=null&&n<b;
     const invalid=!!field.value&&(n===null||lower),hint=$(m+"-delta"),same=$(m+"-same");
     field.setAttribute("aria-invalid",String(invalid));
     same.hidden=b==null;
     same.textContent=b==null?"":"Было "+fmt(b);
     same.setAttribute("aria-label",(i?"СБ":"РБ")+" без изменений · "+fmt(b));
     hint.dataset.tone=invalid?"error":n===null?"":"ok";
     hint.textContent=invalid?(lower?"Меньше на "+fmt(b-n):"Только целые числа"):n===null?"Введите число":b==null?"Первый замер":n===b?"Без изменений":"+"+fmt(n-b)+" за период";
     if(invalid||n===null)ok=false;
   }
   const hint=$("limit");
   const expired=started!==null&&(clock()-started>DRAFT_TTL||started>clock());
   $("clear").hidden=!expired;
   try{
     if(expired)fail("Черновик устарел. Очистите поля и сверьте числа заново.");
     const days=elapsed(s.day,clock());
     const total=gain(selected,numbers);
     if(!modes.some(m=>$(m).getAttribute("aria-invalid")==="true"))checkLimit(selected,numbers,s.day,clock());
     hint.textContent=selected.base.some(v=>v==null)?"Для первого замера нужна проверка владельца.":"Лимит РБ + СБ за период: +"+fmt(days*MAX_DAILY)+" · "+MAX_DAILY+"/день";
     if(total>days*REVIEW_DAILY)hint.textContent+=" · Высокий темп, нужна проверка";
     hint.dataset.tone=total>days*REVIEW_DAILY?"warn":"";
   }catch(e){ok=false;hint.textContent=e.message;hint.dataset.tone="error"}
   $("submit").disabled=busy||!ok;
   return ok;
 }
 function showMode(manual){
   manualMode=manual;
   $("form").hidden=!manual;$("copy").hidden=manual;
   $("hand").setAttribute("aria-pressed",String(manual));$("card").setAttribute("aria-pressed",String(!manual));
   $("tip").hidden=!media.matches;
   $("copy-tip").textContent=media.matches?"Вставьте карточку, только если в ней есть ник и оба режима за всё время.":"Enter — открыть профиль. Выберите «За всё время», нажмите Ctrl+A → Ctrl+C. Вернитесь и нажмите Ctrl+V для сохранения.";
   $("paste").placeholder=media.matches?"Вставить полную карточку":"Ctrl+V · Вставить карточку";
   $("values").hidden=manual&&!$("entry").hidden&&!item(selected);
   $("status").hidden=$("values").hidden;
   if(manual&&!$("entry").hidden)checkFields();
 }
 function modeChanged(){showMode(media.matches||started!==null);summary(status(s,players,clock()))}
 function focusWork(){
   if(media.matches){if(dialog.contains(document.activeElement))document.activeElement.blur();dialog.scrollTop=0;return;}
   if(!$("entry").hidden)$(manualMode?"name":"paste").focus({preventScroll:true});
 }
 $("hand").onclick=()=>{showMode(true);if(!media.matches)$("name").focus()};
 $("card").onclick=()=>{showMode(false);$("paste").focus()};
 $("to-list").onclick=()=>{$("queue").scrollIntoView({block:"start"});$("queue").focus({preventScroll:true})};
 $("match").onclick=()=>{
   if(!opened||$("name").value)return;
   $("name").value=selected.n;checkFields();
   if(!$("rb").value)$("rb").focus();else if(!$("sb").value)$("sb").focus();
 };
 for(const [i,m] of modes.entries()){
   $(m+"-same").onclick=()=>{
    if(selected.base[i]==null)return;
    $(m).value=String(selected.base[i]);remember();checkFields();
   };
   $(m).oninput=()=>{remember();checkFields()};
 }
 $("name").oninput=checkFields;
 $("clear").onclick=()=>{
   resetFields();session.set(draftKey(selected),null);checkFields();notice();
 };
 $("form").onkeydown=e=>{
   if(e.key!=="Enter"||e.isComposing)return;
   if(e.target===$("name")||e.target===$("rb")){
     e.preventDefault();$(e.target===$("name")?"rb":"sb").focus();
   }
 };
 const stale=()=>!!s.changed||s.key!==initial.key||!allowed();
 function check(){if(stale())fail("Состав изменился. Верните исходный состав или начните новый тест в роли владельца.");}
 function state(p,st){
  const r=item(p);
  return !r?"empty":st.expired.includes(r)?"expired":st.pending.includes(r)?"review":"done";
 }
 const tags={empty:"Ожидает",expired:"Устарел",review:"Проверить",done:"Готово"};
 const filters={all:"Все",empty:"Осталось",review:"Проверить",expired:"Устарели",done:"Готово"};
 const rows=new Map(),tabs=new Map();
 function drawList(st){
  const lookup=norm($("search").value),buttons=[],counts={all:players.length,empty:0,review:0,expired:0,done:0};
  for(const p of players){
    const t=state(p,st);counts[t]++;
    if((filter!=="all"&&filter!==t)||!norm(p.n).includes(lookup))continue;
    let btn=rows.get(p);
    if(!btn){
      btn=elem("button","");rows.set(p,btn);
      btn.append(elem("b",p.n),elem("span",""));
      btn.onclick=()=>{if(!busy){notice();choose(p);focusWork()}};
    }
    const current=String(p===selected);
    if(btn.getAttribute("aria-current")!==current)btn.setAttribute("aria-current",current);
    const holder=lease(p),marker=holder?(holder.mine?"У вас":"Занято · "+holder.author):tags[t];
    if(btn.dataset.state!==t||btn.lastChild.textContent!==marker){
      btn.dataset.state=t;
      btn.lastChild.textContent=marker;btn.lastChild.className=t==="done"?"ok":t==="empty"?"":"warn";
    }
    buttons.push(btn);
  }
  const list=$("list");
  if(list.children.length!==buttons.length||buttons.some((b,i)=>list.children[i]!==b)){
    list.replaceChildren(...(buttons.length?buttons:[elem("p","Нет игроков с таким фильтром.","muted")]));
  }
  $("found").textContent=buttons.length+" из "+players.length;
  for(const [k,label] of Object.entries(filters)){
    let b=tabs.get(k);
    if(!b){
      b=elem("button","","chip");tabs.set(k,b);$("tabs").append(b);
      b.onclick=()=>{filter=k;drawList(status(s,players,clock()));list.scrollTop=0};
    }
    b.textContent=label+" "+counts[k];b.setAttribute("aria-pressed",String(k===filter));
  }
 }
 function drawLog(){
  $("history").textContent="Журнал замеров · "+s.audit.length;
  if(!$("history").parentNode.open)return;
  $("log").replaceChildren(...s.audit.slice().reverse().map(e=>{
    const label=e.type==="new"?"Начат сбор":e.type==="confirm"?"Подтверждён весь состав":e.type==="verify"?"Проверено":(e.before?e.before.join(" / ")+" → ":"")+e.values.join(" / ")+(e.manual?" · вручную":" · карточка");
    return elem("p",[stamp(e.time),e.author||modeName[e.by],e.n,label].filter(Boolean).join(" · "));
  }));
 }
 function summary(st,locked){
  locked??=stale();
  const compact=media.matches;
  $("count").textContent=st.valid.length+" из "+players.length+(compact?"":" · "+(s.closed?"Подтверждено":st.complete?"Состав собран":"Ручной сбор"));
  $("progress").max=players.length;$("progress").value=st.valid.length;
  $("period").textContent=compact?"База "+date(day):"Предыдущий замер "+date(day)+" · окно 24 часа";
  $("badge").textContent=compact?
    (s.closed?"Подтверждено":st.complete&&!st.pending.length?"Состав собран":["Осталось "+st.missing.length,st.expired.length?"Устарело "+st.expired.length:"",st.pending.length?"Проверить "+st.pending.length:""].filter(Boolean).join(" · ")):
    "Осталось "+st.missing.length+" · Устарело "+st.expired.length+" · Проверить "+st.pending.length;
  const time=$("time"),left=Math.max(0,st.deadline-clock());
  time.textContent=st.complete?stamp(st.first)+" — "+stamp(st.most):st.deadline?"Осталось "+Math.floor(left/3600000)+" ч "+Math.floor(left%3600000/60000)+" мин":compact?"24 ч с первого замера":"Отсчёт с первой записи";
  $("result").textContent=s.closed?"Подтверждённый отчёт · "+date(s.closed.day):"Общий замер";
  $("lock").textContent=locked?"Состав изменился. Выберите исходный состав или начните новый тест.":s.closed?"Подтверждено "+stamp(s.closed.time)+". Результат опубликован в программе полка.":!st.ready?"Аналитика пока не изменится. Соберите весь состав в пределах 24 часов и проверьте замечания.":owner()?"Все записи готовы. После подтверждения редактирование закроется.":"Для подтверждения выберите роль «Владелец».";
  $("confirm").hidden=!!s.closed||review!==null;$("confirm").disabled=busy||locked||!owner()||!st.ready;
  $("review").hidden=review===null||locked||!owner();$("export").hidden=!s.closed||locked;
  $("reset").hidden=!owner()||!s.rev; 
  if(team){
    $("confirm").hidden||=!owner();
    const held=s.holds.filter(h=>h.until>clock()).length;
    if(held){$("confirm").disabled=true;$("final").disabled=true}
    else $("final").disabled=false;
    $("reset").hidden=!owner()||!(s.closed||s.changed);
    if(locked)$("lock").textContent="Состав изменился. Владелец может начать новый сбор.";
    else if(st.ready&&!s.closed)$("lock").textContent=held?"Перед подтверждением освободите занятые карточки.":owner()?"Все записи готовы. После подтверждения редактирование закроется.":"Ожидаем подтверждения владельца.";
    const last=s.lastReport;
    if(last&&!s.closed)$("lock").textContent+=" Последний подтверждённый сбор "+date(last.day)+" · "+last.count+" игроков · СБ "+fmt(last.sb)+" · РБ "+fmt(last.rb)+".";
  }
  if(s.closed&&st.invalid.size){
    $("export").hidden=true;$("lock").textContent="В прошлом тесте есть значения за пределами нового лимита. Начните новый сбор.";return;
  }
  if(s.closed&&!locked&&rendered!==s.rev){
    rendered=s.rev;
    const list=records(s,players);
    if(team||s.closed.day>day)$("preview").replaceChildren(preview(list,s.closed.day));
    else $("preview").replaceChildren(elem("p","Даты совпадают. Для сравнения нужен следующий день.","muted"));
  }
 }
 function paint(){
  const st=status(s,players,clock()),p=selected,r=item(p),t=state(p,st),locked=stale();
  const changeable=!occupied(p)&&!s.closed&&!locked&&(!r||r.by===actor()||owner()||t==="expired");
  const input=changeable&&(!r||editing);
  $("rank").textContent=(players.indexOf(p)+1)+" / "+players.length+" · "+p.role;
  $("nick").textContent=p.n;
  $("state").textContent=editing?"Исправление":tags[t];
  $("state").className=t==="done"?"ok":t==="empty"?"muted":"warn";
  $("open").href=p.url;$("entry").hidden=!input;
  $("edit").hidden=!r||!changeable;$("edit").textContent=editing?"Отменить исправление":t==="expired"?"Повторить замер":"Изменить замер";
  $("next").textContent=r?"Следующий →":"Пропустить →";
  $("verify").hidden=occupied(p)||locked||!owner()||t!=="review"||editing||st.invalid.has(r);
  if(team){
    const h=lease(p);
    $("person").textContent=s.who.name+" · "+s.who.rank;
    $("take").hidden=!input&&!h?.mine;
    $("take").textContent=h?.mine?"Освободить":"Занять на 5 мин";
    if(h)$("state").textContent=(h.mine?"У вас":h.author)+" до "+new Date(h.until).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
  }
  $("values").replaceChildren(...["РБ","СБ"].map((mode,i)=>{
    const b=elem("div","","cell"),base=p.base[i],value=r?.values[i],delta=value==null||base==null?null:value-base;
    b.append(elem("small",mode+" · "+(r?"новый замер":date(day))),elem("b",fmt(r?value:base)));
    if(r)b.append(elem("small",fmt(base)+" → "+fmt(value)+(delta!==null?"  (+"+fmt(delta)+")":" · первый замер")));
    return b;
  }));
  $("status").textContent=!r?"Нужны накопительные счётчики РБ и СБ.":[stamp(r.time),r.author||modeName[r.by],r.checked?"Проверено":r.flags.join(". "),t==="expired"?"Откройте карточку заново.":""].filter(Boolean).join(" · ");
  if(st.invalid.has(r))$("status").textContent=st.invalid.get(r);
  if(editing&&changeable)$("status").textContent+=" · При исправлении сравниваем с "+date(day)+": РБ "+fmt(p.base[0])+", СБ "+fmt(p.base[1]);
  if(input&&isoDay(clock())<=day){$("entry").hidden=true;$("take").hidden=true;$("status").textContent="База за "+date(day)+". Новый период начнётся завтра по времени Варшавы."}
   if(locked)notice("Изменился состав или доступ. Сохранение отключено.","error");
  if(input&&!$("entry").hidden)showMode(manualMode);
  else{$("values").hidden=false;$("status").hidden=false}
  summary(st,locked);drawList(st);drawLog();
 }
 function choose(p){
   selected=p;revision=item(p)?.rev||0;editing=false;review=null;
   resetFields();
   const d=!s.closed&&draft(p);
   if(d&&item(p))editing=true;
   if(d){
     started=d.at;modes.forEach((m,i)=>$(m).value=d.values[i]);manualMode=true;
     notice("Черновик восстановлен. Сверьте ник и числа.","warn");
   }
   session.set("position",{n:p.n,epoch:epoch()});
   paint();
   const active=rows.get(p),list=$("list");
   if(active?.parentNode===list&&list.clientHeight){
     const y=active.getBoundingClientRect().top-list.getBoundingClientRect().top;
     if(y<0||y+active.offsetHeight>list.clientHeight)list.scrollTop+=y-list.clientHeight/3;
   }
 }
 function resetFields(){
   $("form").reset();$("paste").value="";opened=false;started=null;
   $("match").hidden=true;$("name-error").textContent="";

 }
 function next(skip){
   const st=status(s,players,clock()),offset=players.indexOf(selected);
   const sequence=players.slice(offset+1).concat(players.slice(0,offset+1));
   const todo=sequence.find(p=>!occupied(p)&&["empty","expired"].includes(state(p,st)));
   return todo||(!skip&&st.pending.length?sequence.find(p=>state(p,st)==="review"):skip?sequence[0]:selected);
 }
 async function refresh(){
   if(busy||!dialog.open)return;
   const latest=team?await team.rpc({op:"read",since:s.changed?-1:s.rev,epoch:epoch()}):await transaction(db,key);
   if(team){
     if(busy||!dialog.open||latest.rev<s.rev)return;
     if(latest.same){s.who=latest.who;if(s.holds.some(h=>h.until<=clock())){s.holds=s.holds.filter(h=>h.until>clock());paint()}return}
   }
   if(!latest||!team&&latest.rev<=s.rev||busy||!dialog.open)return;
   const before=revision,reset=epoch()!==(latest.epoch||0);s=team?unpack(latest):latest;review=null;
   if(s.closed)team.published();
   if(reset||(item(selected)?.rev||0)!==before||s.closed){
     choose(selected);notice("Запись обновлена другим участником. Проверьте данные.","warn");
   }else paint();
 }
 async function commit(type,extra={}){
  if(busy)return;
  const p=selected,by=actor(),action={type,by,n:p.n,rev:revision,...extra};
  busy=true;
  try{
    function guard(){
      if(type!=="reset"&&type!=="new")check();
      else if(!allowed())fail("Состав или доступ изменился. Откройте центр заново.");
    }
    guard();
    if(team){
      const cmd={op:type,epoch:epoch(),n:p.n,rev:action.rev};
      if(type==="save"){
        cmd.values=pair(p,action.values,day,clock());cmd.manual=action.manual;
        cmd.sourceNick=action.manual?$("name").value.trim().normalize("NFC"):p.n;
        cmd.correct=!!action.correct;cmd.age=Math.max(0,clock()-(action.started??clock()));
      }
      s=unpack(await team.rpc(cmd));
      if(type==="confirm")team.published();
      if(type==="take"||type==="release"){
        busy=false;paint();notice(type==="take"?"Карточка у вас на 5 минут.":"Карточка свободна.");return;
      }
    }else s=await transaction(db,key,old=>{
      guard();
      if(!dialog.open)fail("Центр закрыт.");
      if(type==="reset"){
        if(by!=="owner"||old?.rev!==action.rev)fail("Обновите список перед сбросом.");
        return {...newRound(players,day),rev:old.rev+1,epoch:old.rev+1};
      }
      if((old?.epoch||0)!==(s.epoch||0))fail("В другой вкладке начат новый тест.");
      return update(old||newRound(players,day),players,action);
    });
    if(type==="save")session.set(draftKey(p),null);
    if(type==="reset"||type==="confirm")for(const player of players)session.set(draftKey(player),null);
    channel?.postMessage(s.rev);
    busy=false;
    if(!dialog.open)return;
    filter="all";$("search").value="";
    choose(type==="reset"?players[0]:type==="confirm"?p:next(false));
    if(type==="save"||type==="verify")focusWork();
    if(type==="save"){
      const r=item(p);
      notice("✓ "+p.n+" · РБ "+fmt(r.values[0])+" · СБ "+fmt(r.values[1])+(r.flags.length?" · На проверку":""),r.flags.length?"warn":"ok");
    }else notice(type==="verify"?"✓ Проверено":type==="reset"?"Новый тест начат":"✓ Общий замер опубликован");
  }catch(e){busy=false;await refresh().catch(()=>{});tell(e);}
 }
 function save(values,manual=false){return commit("save",{values,manual,correct:editing,started:manual?started:null});}
 $("form").onsubmit=e=>{
   e.preventDefault();if($("entry").hidden||!manualMode||!checkFields())return;
   if(norm($("name").value)!==norm(selected.n)){notice("Ник не совпадает. Открыт "+selected.n+".","error");return;}
   save([$("rb").value,$("sb").value],true);
 };
 dialog.addEventListener("paste",e=>{
   if(e.target.closest("form,input,select")||manualMode||$("entry").hidden||busy)return;
   e.preventDefault();
   try{
     if(!e.clipboardData)fail("Вставьте карточку в поле или введите числа вручную.");
     const values=parseCard(players,selected.n,{text:e.clipboardData.getData("text/plain"),html:e.clipboardData.getData("text/html")});
     save(values);
   }catch(error){tell(error);}
 });
 $("paste").oninput=()=>{$("paste").value="";notice("Используйте вставку карточки или ручной ввод.","warn")};
 $("open").onclick=()=>{
   if($("entry").hidden)return;
   opened=true;
   if(team&&!busy&&!lease(selected))void commit("take");
   if(manualMode)checkFields();else if(!media.matches)$("paste").focus({preventScroll:true});
 };
 dialog.addEventListener("keydown",e=>{
  if(e.key==="Enter"&&!e.repeat&&!e.isComposing&&!e.target.closest("button,form,input,select,a,summary")){
   e.preventDefault();$("open").click();
  }
 });
 $("next").onclick=()=>{if(!busy){
   const previous=selected,p=next(true);notice();choose(p);focusWork();
   if(p===previous&&!item(p)&&status(s,players,clock()).missing.length===1)notice("Остался один игрок.");
 }};
 $("edit").onclick=()=>{if(!busy){editing=!editing;revision=item(selected)?.rev||0;resetFields();session.set(draftKey(selected),null);notice();paint();}};
 $("verify").onclick=()=>commit("verify");
 $("search").oninput=()=>drawList(status(s,players,clock()));
 $("role").onchange=()=>{choose(selected);notice();};
 $("confirm").onclick=()=>{
  const st=status(s,players,clock());if(!owner()||!st.ready||stale())return;
  review=s.rev;
  $("review-text").textContent="Проверено "+st.all.length+" из "+players.length+". Первый замер "+stamp(st.first)+", последний "+stamp(st.most)+". Закрыть сбор и опубликовать показатели игроков в таблице и аналитике полка? Отменить подтверждение нельзя.";
  summary(st);
 };
 $("final").onclick=()=>{if(review!==null)commit("confirm",{rev:review})};
 $("cancel").onclick=()=>{review=null;paint()};
 $("history").parentNode.ontoggle=drawLog;
 $("reset").onclick=()=>{
  if(team){if(owner()&&confirm("Начать новый сбор по текущему составу? Предыдущий останется в архиве. Незавершённые замеры не войдут в отчёт."))commit("new",{rev:s.rev});return}
  if(owner()&&confirm("Начать новый локальный тест? Записи и журнал этого теста будут очищены во всех вкладках. Скачайте CSV, если он нужен."))commit("reset",{rev:s.rev});
 };
 $("csv").onclick=()=>{
  try{
   check();const data=csv(s,players),url=URL.createObjectURL(new Blob([data],{type:"text/csv;charset=utf-8"}));
   const a=document.createElement("a");a.href=url;a.download="3BEPb-"+s.closed.day+".csv";dialog.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),12000);
  }catch(e){tell(e);}
 };
 $("close").onclick=()=>dialog.close();
 const onFocus=()=>{if(manualMode&&!$("entry").hidden)checkFields();refresh().catch(tell)};
 if(channel)channel.onmessage=onFocus;
 window.addEventListener("focus",onFocus);
 media.addEventListener("change",modeChanged);
 const timer=setInterval(()=>{if(!document.hidden){refresh().catch(tell);paint()}},30000);
 dialog.onclose=()=>{media.removeEventListener("change",modeChanged);clearInterval(timer);window.removeEventListener("focus",onFocus);channel?.close();db?.close();team?.shutdown();dialog.remove();};
 try{
  const pos=session.get("position"),resume=pos?.epoch===epoch()&&players.find(p=>p.n===pos.n&&(!item(p)||draft(p)));
  choose((resume&&!occupied(resume)?resume:null)||(!occupied(players[0])&&!item(players[0])?players[0]:next(false)));
  dialog.showModal();focusWork();team?.watch(refresh);
 }
 catch(e){dialog.onclose();throw e;}
}

const config={url:"https://wkstujxvlncxnoldapfm.supabase.co",key:"sb_publishable_-Arule2ERWic1R_TrBvWUw_owJsZaD1"};
const $=id=>document.getElementById(id);
const intro=$("measurement-hint"),launch=$("measurement-center");
function session(){
 try {
   const s=JSON.parse(localStorage.getItem("3bepb-account-session-v1"));
   return s&&typeof s.access==="string"&&s.id&&s.expires>Date.now()?s:null;
 } catch{return null}
}
function summary(list,day){
 const pane=document.createElement("section");
 const total=i=>list.reduce((sum,r)=>sum+(r.delta[i]||0),0);
 const rb=total(0),sb=total(1);
 const line=document.createElement("p");
 line.textContent="Подтверждено · "+day.split("-").reverse().join(".")+" · "+list.length+" игроков · всего "+(rb+sb)+" боёв · "+((rb+sb)/list.length).toLocaleString("ru-RU",{maximumFractionDigits:2})+" на игрока";
 pane.append(line);
 for(const [name,value] of [["СБ",sb],["РБ",rb]]){
   const el=document.createElement("p");el.textContent=name+" · "+value+" боёв";pane.append(el);
 }
 const top=document.createElement("p");
 top.textContent="ТОП-5 СБ · "+list.filter(r=>r.delta[1]>0).sort((a,b)=>b.delta[1]-a.delta[1]).slice(0,5).map(r=>r.n+" +"+r.delta[1]).join(" · ");
 pane.append(top);return pane;
}
function transport(account,permitted){
 let offset=0,stopped=false,socket=null,beat=null,poll=null,backoff=0,ref=0,online=false;
 let lastSignal=0,active=false,pending=false,callback;
 const allowed=()=>!stopped&&permitted(account)&&session()?.id===account;
 const now=()=>Date.now()+offset;
 const banner=(t,warn=false)=>{
   const el=$("mc-sync");if(el){el.textContent=t;el.dataset.tone=warn?"warn":"ok"}
 };
 function shutdown(){
   stopped=true;clearInterval(poll);closeSocket();
   document.removeEventListener("visibilitychange",visibility);
   for(const event of ["access-state-change","staff-refresh-view"])document.removeEventListener(event,identity);
   window.removeEventListener("storage",identity);window.removeEventListener("online",visibility);
   window.removeEventListener("offline",offline);window.removeEventListener("pagehide",hide);
 }
 function deny(message){
   if(stopped)return;
   shutdown();$("mc")?.close();
   intro.textContent=message;launch.disabled=false;intro.hidden=false;
 }
 const expired="Войдите в основную программу в этом браузере и откройте центр заново.";
 function identity(){if(!allowed()&&!stopped)deny(expired)}
 const hide=()=>{shutdown();$("mc")?.close()};
 async function rpc(cmd){
   const s=session();
   if(!s||!allowed()){identity();throw Error(expired)}
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
   try{
    const res=await fetch(config.url+"/rest/v1/rpc/measurement_live",{
      method:"POST",cache:"no-store",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",
      headers:{apikey:config.key,Authorization:"Bearer "+s.access,"Content-Type":"application/json"},
      body:JSON.stringify({cmd}),signal:controller.signal});
    if(!allowed()||res.status===401){deny(expired);throw Error(expired)}
    if(res.status===403){const msg="Нет доступа. Нужен подтверждённый аккаунт офицера, заместителя, командира или владельца.";deny(msg);throw Error(msg)}
    const body=await res.json();
    if(!res.ok)throw Error(body.code==="P0001"?body.message:"Сервер отклонил запрос. Обновите список.");
    if(!body?.who||!Number.isSafeInteger(body.rev)||!Number.isSafeInteger(body.at))throw Error("Некорректный ответ сервера.");
    offset=body.at-Date.now();
    banner(online?"Сервер · в сети":"Сервер · обновление каждые 4 с");
    return body;
   }catch(e){
     if(e.name==="AbortError"||e instanceof TypeError){
       banner("Нет связи · повторная проверка автоматически",true);
       throw Error(cmd.op==="read"?"Сервер недоступен. Повторите попытку.":"Сервер не подтвердил действие. Сверьте запись после подключения.");
     }
     throw e;
   }finally{clearTimeout(timeout)}
 }
 function closeSocket(){
   clearInterval(beat);const old=socket;socket=null;online=false;
   if(old){old.onclose=old.onmessage=old.onopen=null;old.close()}
 }
 function offline(){closeSocket();banner("Нет связи · сохранение недоступно",true)}
 async function sync(){
   if(stopped||document.hidden)return;
   if(active){pending=true;return}
   active=true;
   try{await callback()}catch(e){if(!stopped)banner(e.message,true)}
   finally{active=false;if(pending){pending=false;void sync()}}
 }
 function connect(){
   if(stopped||socket||!allowed()||!navigator.onLine||document.hidden||Date.now()<backoff)return;
   backoff=Date.now()+15000;
   let ws;
   try{ws=new WebSocket(config.url.replace("https:","wss:")+"/realtime/v1/websocket?apikey="+encodeURIComponent(config.key)+"&vsn=1.0.0")}catch{return}
   socket=ws;const topic="realtime:squad-measure-live";
   function send(event,payload,channel=topic){
     if(ws===socket&&ws.readyState===1)ws.send(JSON.stringify({topic:channel,event,payload,ref:String(++ref)}));
   }
   ws.onopen=()=>{
     if(!allowed())return identity();
     send("phx_join",{config:{broadcast:{self:false,ack:false},presence:{key:""},postgres_changes:[{event:"UPDATE",schema:"squadron_live",table:"signal"}],private:false},access_token:session().access});
     beat=setInterval(()=>send("heartbeat",{},"phoenix"),22000);
   };
   ws.onmessage=e=>{
     if(socket!==ws)return;
     let msg;try{msg=JSON.parse(e.data)}catch{return}
     if(msg.topic!==topic)return;
     if(msg.event==="postgres_changes"){lastSignal=Date.now();void sync()}
     if(msg.event==="system"&&msg.payload?.extension==="postgres_changes"){
        online=msg.payload.status==="ok";if(online){lastSignal=Date.now();void sync()}else closeSocket()
     }
     if(["phx_error","phx_close"].includes(msg.event)||msg.payload?.status==="error")closeSocket();
   };
   ws.onclose=()=>{if(socket===ws){closeSocket();if(!stopped)void sync()}};
 }
 function visibility(){
   if(document.hidden)return closeSocket();
   identity();if(stopped)return;connect();void sync();
 }
 function watch(fn){
   callback=fn;
   for(const event of ["access-state-change","staff-refresh-view"])document.addEventListener(event,identity);
   document.addEventListener("visibilitychange",visibility);window.addEventListener("storage",identity);
   window.addEventListener("online",visibility);window.addEventListener("offline",offline);
   window.addEventListener("pagehide",hide);connect();void sync();
   poll=setInterval(()=>{
     identity();if(stopped||document.hidden||!navigator.onLine)return;
     connect();
     if(!online||Date.now()-lastSignal>12000){lastSignal=Date.now();void sync()}
   },4000);
 }
 return {account,allowed,rpc,watch,shutdown,now,sync};
}

export async function launchCenter(permitted,published){
 const s=session();
 if(!s||!permitted(s.id))throw Error("Проверьте вход и права доступа к замерам.");
 const remote=transport(s.id,permitted);
 let sent=false;
 try{
   const initial=await remote.rpc({op:"read"});
   const players=initial.players;
   if(!players?.length)throw Error("Состав пуст.");
   const seen=new Set();
   for(const p of players){
     const u=new URL(p.url);
     if(u.protocol!=="https:"||!["warthunder.com","www.warthunder.com"].includes(u.hostname)||norm(u.searchParams.get("nick"))!==norm(p.n)||seen.has(norm(p.n)))throw Error("Проверьте ссылку и ник участника.");
     seen.add(norm(p.n));
   }
   const notify=()=>{if(!sent){sent=true;published()}};
   const reopen=()=>{
     const d=$("mc");
     if(!d)return;
     d.addEventListener("close",()=>{if(permitted(s.id))setTimeout(()=>launch.click(),0)},{once:true});
     d.close();
   };
   await openCenter({players,day:initial.day,allowed:remote.allowed,preview:summary,team:{...remote,initial,reopen,published:notify}});
   if(initial.closed)notify();
 }catch(e){remote.shutdown();throw e}
}
