// Test sandbox only. No account requests, direct profile requests, or server writes.
const DAY=86400000, norm=s=>String(s).normalize("NFC").replace(/[\u200b\ufeff]/g,"").trim().replace(/\s+/g," ").toLowerCase();
const fail=s=>{throw Error(s)};
const num=s=>{const t=String(s).trim();return /^(?:\d{1,8}|\d{1,3}(?:[\s,]\d{3}){1,2})$/.test(t)&&Number(t.replace(/[\s,]/g,''))<=99999999?Number(t.replace(/[\s,]/g,'')):null};
const fmt=v=>v==null?"—":v.toLocaleString("ru-RU");
const stamp=t=>new Date(t).toLocaleString("ru-RU",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"});
const isoDay=t=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Warsaw",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(t));
const date=d=>d.split("-").reverse().join(".");
const modeName={officer:"Офицер",owner:"Владелец"};
export function parseCard(roster,expected,{text="",html=""}){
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
const slot=n=>"p:"+norm(n);
function rosterKey(players){return JSON.stringify(players.map(p=>[norm(p.n),p.role,p.base]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0))}
export function newRound(players,day){
 if(!players.length||new Set(players.map(p=>slot(p.n))).size!==players.length)fail("Проверьте состав.");
 return {day,key:rosterKey(players),items:{},audit:[],rev:0,closed:null};
}
function pair(p,values){
 if(!Array.isArray(values)||values.length!==2)fail("Нужны оба счётчика.");
 return values.map((x,i)=>{
  const n=num(x),old=p.base[i],mode=i?"СБ":"РБ";
  if(n===null)fail("Проверьте "+mode+". Нужен целый счётчик.");
  if(old!=null&&n<old)fail(p.n+" · "+mode+" "+fmt(n)+" меньше прошлого замера "+fmt(old)+". Проверьте ник и период «За всё время».");
  return n;
 });
}
function reasons(s,p,values,manual,old){
 const flags=[];
 if(manual)flags.push("Ручной ввод без карточки");
 if(old&&values.some((v,i)=>v<old.values[i]))flags.push("Исправление в меньшую сторону");
 // A warning only. A large increase is not necessarily a mistake.
 if(values.some((n,i)=>p.base[i]!=null&&n-p.base[i]>500))flags.push("Прирост больше 500 в одном режиме");
 if(values[0]+values[1]>0&&Object.values(s.items).some(r=>r.n!==p.n&&r.values[0]===values[0]&&r.values[1]===values[1]))flags.push("Такие же числа у другого игрока");
 return flags;
}
export function status(s,players,now){
 const all=players.map(p=>s.items[slot(p.n)]).filter(Boolean);
 const most=all.length?Math.max(...all.map(x=>x.time)):0;
 const first=all.length?Math.min(...all.map(x=>x.time)):0;
 const complete=all.length===players.length&&most-first<=DAY;
 const end=complete?most:Math.max(now,most);
 const expired=all.filter(x=>end-x.time>DAY);
 const valid=all.filter(x=>end-x.time<=DAY);
 const missing=players.filter(p=>!s.items[slot(p.n)]);
 const pending=valid.filter(x=>x.flags.length&&!x.checked);
 return {all,first,most,valid,expired,missing,pending,complete,ready:complete&&!pending.length,deadline:valid.length?Math.min(...valid.map(x=>x.time))+DAY:0};
}
export function update(s,players,action,now=Date.now()){
 if(s.key!==rosterKey(players))fail("Состав изменился. Верните исходный состав или начните новый тест.");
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
    pair(p,row.values);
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
    prev.checked=true;prev.rev=event.rev;
  }else if(type==="save"){
    const values=pair(p,action.values);
    if(prev){
      if(!action.correct)fail("Замер уже есть. Сначала выберите «Изменить».");
      if(prev.by!==by&&by!=="owner"&&!st.expired.includes(prev))fail("Чужую запись меняет владелец.");
      if(prev.values.every((v,i)=>v===values[i])&&!st.expired.includes(prev))fail("Этот замер уже сохранён. Время не изменено.");
      event.before=prev.values;
    }
    const flags=reasons(s,p,values,action.manual,prev);
    event.values=values;event.manual=!!action.manual;
    s.items[k]={n:p.n,values,flags,checked:false,time:now,by,rev:event.rev};
  }else fail("Неизвестная операция.");
 }
 s.audit.push(event);s.rev=event.rev;return s;
}
export function records(s,players){
 if(!s.closed||s.key!==rosterKey(players)||!status(s,players,s.closed.time).ready)fail("Сначала подтвердите весь замер.");
 return players.map(p=>{
   const r=s.items[slot(p.n)],values=pair(p,r.values);
   return {n:p.n,role:p.role,values,delta:values.map((v,i)=>p.base[i]==null?null:v-p.base[i])};
 });
}
export function csv(s,players){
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
 #mc #mc-role{max-width:128px;padding:6px;font-size:.8rem}
 #mc #mc-list{max-height:270px}
 #mc .flex{gap:6px}
}
</style>
<div class="top">
 <div><small>ПОЛК · ТЕСТ</small><h2 id="mc-title">Центр замеров</h2></div>
 <div class="flex" style="flex-wrap:nowrap"><select id="mc-role" aria-label="Учебная роль"><option value="officer">Офицер · демо</option><option value="owner">Владелец · демо</option></select><button id="mc-close" aria-label="Закрыть центр">✕</button></div>
</div>
<div class="page">
 <div class="stack">
  <div class="flex"><b id="mc-count"></b><span id="mc-time" class="muted"></span></div>
  <progress id="mc-progress" aria-label="Действительные замеры"></progress>
  <div class="flex"><small id="mc-period"></small><small id="mc-badge"></small></div>
 </div>
 <div class="main">
  <div class="stack">
   <div class="panel stack" id="mc-work">
    <div><div class="flex"><small id="mc-rank"></small><small id="mc-state"></small></div><h3 id="mc-nick"></h3></div>
    <div class="grow" id="mc-values"></div>
    <p id="mc-status" class="muted"></p>
    <div class="grow"><a class="primary" id="mc-open" target="_blank" rel="noopener noreferrer">Открыть ↗</a><button id="mc-next">Пропустить →</button></div>
    <div id="mc-entry" class="stack">
     <p class="muted">В War Thunder выбери «За всё время», нажми Ctrl+A → Ctrl+C. Вернись сюда и вставь карточку. Проверенный замер сохранится сразу.</p>
     <textarea id="mc-paste" rows="1" autocomplete="off" aria-label="Вставить карточку игрока" placeholder="Ctrl+V · Вставить карточку" spellcheck="false"></textarea>
     <details id="mc-hand"><summary>Ввести числа вручную</summary>
      <form class="stack" id="mc-form">
       <label>Ник с карточки<input id="mc-name" required maxlength="64" autocomplete="off"></label>
       <div class="grow"><label>РБ за всё время<input id="mc-rb" required inputmode="numeric" autocomplete="off"></label><label>СБ за всё время<input id="mc-sb" required inputmode="numeric" autocomplete="off"></label></div>
       <small>Числа без карточки нужно отдельно проверить в роли владельца.</small>
       <button>Сохранить и продолжить</button>
      </form>
     </details>
    </div>
    <button id="mc-edit" hidden>Изменить замер</button><button id="mc-verify" hidden>Проверил по карточке · принять</button>
    <p id="mc-alert" role="status" aria-live="polite"></p>
   </div>
   <div class="panel stack">
    <h4 id="mc-result">Общий замер</h4>
    <p id="mc-lock" class="muted"></p>
    <button id="mc-confirm" disabled>Подтвердить общий замер</button>
    <div id="mc-review" hidden class="stack"><p id="mc-review-text"></p><button id="mc-final" class="primary">Подтвердить в тесте</button><button id="mc-cancel">Вернуться к проверке</button></div>
    <div id="mc-export" hidden class="stack"><button id="mc-csv" class="primary">Скачать CSV · весь состав</button><div id="mc-preview"></div></div>
   </div>
  </div>
  <div class="panel stack">
   <div class="flex"><h4>Очередь</h4><small id="mc-found"></small></div>
   <input type="search" id="mc-search" placeholder="Найти по нику" aria-label="Найти игрока в очереди" autocomplete="off">
   <div class="chips" id="mc-tabs"></div>
   <div id="mc-list"></div>
  </div>
 </div>
 <details class="panel"><summary id="mc-history">Журнал замеров</summary><div id="mc-log"></div></details>
 <div class="flex"><small>Учебные роли. Записи общие только для вкладок этого браузера на этом устройстве. Сервер и основной отчёт не меняются.</small><button id="mc-reset" class="chip" hidden>Новый тест</button></div>
</div>`;
export async function openCenter({players,day,allowed,preview}){
 if(!allowed()||document.getElementById("mc"))return;
 const initial=newRound(players,day),db=await openDB(),key="preview:"+day;
 let s=await transaction(db,key);
 if(!allowed()){db.close();return;}
 if(!s)s=initial;
 const dialog=document.createElement("dialog");dialog.id="mc";dialog.setAttribute("aria-labelledby","mc-title");
 dialog.innerHTML=template;document.body.append(dialog);
 const $=name=>dialog.querySelector("#mc-"+name),elem=(tag,text,cls="")=>{const el=document.createElement(tag);el.textContent=text;el.className=cls;return el};
 const channel=typeof BroadcastChannel==="function"?new BroadcastChannel("3bepb-manual-"+day):null;
 const actor=()=>$("role").value,owner=()=>actor()==="owner",item=p=>s.items[slot(p.n)];
 const notice=(message="",tone="ok")=>{$("alert").dataset.tone=tone;$("alert").textContent=message};
 let selected=players[0],revision=0,editing=false,filter="all",busy=false,review=null,rendered=-1;
 const tell=e=>notice(e.message||"Не удалось сохранить. Проверьте доступ к хранилищу.","error");
 const stale=()=>s.key!==initial.key||!allowed();
 function check(){if(stale())fail("Состав изменился. Верните исходный состав или начните новый тест в роли владельца.");}
 function state(p,st){
  const r=item(p);
  return !r?"empty":st.expired.includes(r)?"expired":st.pending.includes(r)?"review":"done";
 }
 const tags={empty:"Ожидает",expired:"Устарел",review:"Проверить",done:"Готово"};
 const filters={all:"Все",empty:"Осталось",review:"Проверить",expired:"Устарели",done:"Готово"};
 function drawList(st){
  const lookup=norm($("search").value),buttons=[],counts={all:players.length,empty:0,review:0,expired:0,done:0};
  for(const p of players){
    const t=state(p,st);counts[t]++;
    if((filter!=="all"&&filter!==t)||!norm(p.n).includes(lookup))continue;
    const btn=elem("button","");btn.setAttribute("aria-current",String(p===selected));
    btn.append(elem("b",p.n),elem("span",tags[t],t==="done"?"ok":t==="empty"?"":"warn"));
    btn.onclick=()=>{if(!busy){choose(p);notice();if(matchMedia("(max-width:740px)").matches)$("work").scrollIntoView({block:"center"});}};
    buttons.push(btn);
  }
  $("list").replaceChildren(...(buttons.length?buttons:[elem("p","Нет игроков с таким фильтром.","muted")]));
  $("found").textContent=buttons.length+" из "+players.length;
  $("tabs").replaceChildren(...Object.entries(filters).map(([k,label])=>{
    const b=elem("button",label+" "+counts[k],"chip");b.setAttribute("aria-pressed",String(k===filter));
    b.onclick=()=>{filter=k;drawList(status(s,players,Date.now()));$("list").scrollTop=0;};return b;
  }));
 }
 function drawLog(){
  $("history").textContent="Журнал замеров · "+s.audit.length;
  if(!$("history").parentNode.open)return;
  $("log").replaceChildren(...s.audit.slice().reverse().map(e=>{
    const label=e.type==="confirm"?"Подтверждён весь состав":e.type==="verify"?"Проверено":(e.before?e.before.join(" / ")+" → ":"")+e.values.join(" / ")+(e.manual?" · вручную":" · карточка");
    return elem("p",[stamp(e.time),modeName[e.by],e.n,label].filter(Boolean).join(" · "));
  }));
 }
 function summary(st){
  const locked=stale();
  $("count").textContent=st.valid.length+" из "+players.length+" · "+(s.closed?"Подтверждено":st.complete?"Состав собран":"Ручной сбор");
  $("progress").max=players.length;$("progress").value=st.valid.length;
  $("period").textContent="Предыдущий замер "+date(day)+" · окно 24 часа";
  $("badge").textContent="Осталось "+st.missing.length+" · Устарело "+st.expired.length+" · Проверить "+st.pending.length;
  const time=$("time"),left=Math.max(0,st.deadline-Date.now());
  time.textContent=st.complete?stamp(st.first)+" — "+stamp(st.most):st.deadline?"Осталось "+Math.floor(left/3600000)+" ч "+Math.floor(left%3600000/60000)+" мин":"Отсчёт с первой записи";
  $("result").textContent=s.closed?"Тестовый отчёт · "+date(s.closed.day):"Общий замер";
  $("lock").textContent=locked?"Состав изменился. Выберите исходный состав или начните новый тест.":s.closed?"Подтверждено "+stamp(s.closed.time)+". Результат доступен только в этом центре.":!st.ready?"Аналитика пока не изменится. Соберите весь состав в пределах 24 часов и проверьте замечания.":owner()?"Все записи готовы. После подтверждения редактирование закроется.":"Для подтверждения выберите «Владелец · демо».";
  $("confirm").hidden=!!s.closed||review!==null;$("confirm").disabled=busy||locked||!owner()||!st.ready;
  $("review").hidden=review===null||locked||!owner();$("export").hidden=!s.closed||locked;
  $("reset").hidden=!owner()||!s.rev;
  if(s.closed&&!locked&&rendered!==s.rev){
    rendered=s.rev;
    const list=records(s,players);
    if(s.closed.day>day)$("preview").replaceChildren(preview(list,s.closed.day));
    else $("preview").replaceChildren(elem("p","Даты совпадают. Для сравнения нужен следующий день.","muted"));
  }
 }
 function paint(){
  const st=status(s,players,Date.now()),p=selected,r=item(p),t=state(p,st),locked=stale();
  const changeable=!s.closed&&!locked&&(!r||r.by===actor()||owner()||t==="expired");
  const input=changeable&&(!r||editing);
  $("rank").textContent=(players.indexOf(p)+1)+" / "+players.length+" · "+p.role;
  $("nick").textContent=p.n;
  $("state").textContent=editing?"Исправление":tags[t];
  $("state").className=t==="done"?"ok":t==="empty"?"muted":"warn";
  $("open").href=p.url;$("entry").hidden=!input;
  $("edit").hidden=!r||!changeable;$("edit").textContent=editing?"Отменить исправление":t==="expired"?"Повторить замер":"Изменить замер";
  $("next").textContent=r?"Следующий →":"Пропустить →";
  $("verify").hidden=locked||!owner()||t!=="review"||editing;
  $("values").replaceChildren(...["РБ","СБ"].map((mode,i)=>{
    const b=elem("div","","cell"),base=p.base[i],value=r?.values[i],delta=value==null||base==null?null:value-base;
    b.append(elem("small",mode+" · "+(r?"новый замер":date(day))),elem("b",fmt(r?value:base)));
    if(r)b.append(elem("small",fmt(base)+" → "+fmt(value)+(delta!==null?"  (+"+fmt(delta)+")":" · первый замер")));
    return b;
  }));
  $("status").textContent=!r?"Нужны накопительные счётчики РБ и СБ.":[stamp(r.time),modeName[r.by],r.checked?"Проверено":r.flags.join(". "),t==="expired"?"Откройте карточку заново.":""].filter(Boolean).join(" · ");
  if(locked)notice("Изменился состав или доступ. Сохранение отключено.","error");
  summary(st);drawList(st);drawLog();
 }
 function choose(p){
   selected=p;revision=item(p)?.rev||0;editing=false;review=null;
   $("form").reset();$("paste").value="";$("hand").open=false;paint();
 }
 function next(skip){
   const st=status(s,players,Date.now()),offset=players.indexOf(selected);
   const sequence=players.slice(offset+1).concat(players.slice(0,offset+1));
   const todo=sequence.find(p=>["empty","expired"].includes(state(p,st)));
   return todo||(!skip&&st.pending.length?sequence.find(p=>state(p,st)==="review"):skip?sequence[0]:selected);
 }
 async function refresh(){
   if(busy||!dialog.open)return;
   const latest=await transaction(db,key);
   if(!latest||latest.rev<=s.rev||busy||!dialog.open)return;
   const before=revision;s=latest;review=null;
   if((item(selected)?.rev||0)!==before||s.closed){
     choose(selected);notice("Запись обновлена в другой вкладке. Проверьте данные.","warn");
   }else paint();
 }
 async function commit(type,extra={}){
  if(busy)return;
  const p=selected,by=actor(),action={type,by,n:p.n,rev:revision,...extra};
  busy=true;
  try{
    function guard(){
      if(type!=="reset")check();
      else if(!allowed())fail("Состав или доступ изменился. Откройте центр заново.");
    }
    guard();
    s=await transaction(db,key,old=>{
      guard();
      if(!dialog.open)fail("Центр закрыт.");
      if(type==="reset"){
        if(by!=="owner"||old?.rev!==action.rev)fail("Обновите список перед сбросом.");
        return {...newRound(players,day),rev:old.rev+1,epoch:old.rev+1};
      }
      if((old?.epoch||0)!==(s.epoch||0))fail("В другой вкладке начат новый тест.");
      return update(old||newRound(players,day),players,action);
    });
    channel?.postMessage(s.rev);
    busy=false;
    if(!dialog.open)return;
    filter="all";$("search").value="";
    choose(type==="reset"?players[0]:type==="confirm"?p:next(false));
    if(type==="save"){
      const r=item(p);
      notice("✓ "+p.n+" · РБ "+fmt(r.values[0])+" · СБ "+fmt(r.values[1])+(r.flags.length?" · На проверку":""),r.flags.length?"warn":"ok");
    }else notice(type==="verify"?"✓ Проверено":type==="reset"?"Новый тест начат":"✓ Общий замер подтверждён в тесте");
  }catch(e){busy=false;await refresh().catch(()=>{});tell(e);}
 }
 function save(values,manual=false){return commit("save",{values,manual,correct:editing});}
 $("form").onsubmit=e=>{
   e.preventDefault();if($("entry").hidden)return;
   if(norm($("name").value)!==norm(selected.n)){notice("Ник не совпадает. Открыт "+selected.n+".","error");return;}
   save([$("rb").value,$("sb").value],true);
 };
 dialog.addEventListener("paste",e=>{
   if(e.target.closest("form,input,select")||$("entry").hidden||busy)return;
   e.preventDefault();
   try{
     if(!e.clipboardData)fail("Вставьте карточку в поле или введите числа вручную.");
     const values=parseCard(players,selected.n,{text:e.clipboardData.getData("text/plain"),html:e.clipboardData.getData("text/html")});
     save(values);
   }catch(error){tell(error);}
 });
 $("paste").oninput=()=>{$("paste").value="";notice("Используйте вставку карточки или ручной ввод.","warn")};
 $("open").onclick=()=>{if(!$("entry").hidden)$("paste").focus({preventScroll:true});};
 dialog.addEventListener("keydown",e=>{
  if(e.key==="Enter"&&!e.repeat&&!e.isComposing&&!e.target.closest("button,form,input,select,a,summary")){
   e.preventDefault();$("open").click();
  }
 });
 $("next").onclick=()=>{if(!busy){const previous=selected,p=next(true);choose(p);notice(p===previous&&!item(p)&&status(s,players,Date.now()).missing.length===1?"Остался один игрок.":"");}};
 $("edit").onclick=()=>{if(!busy){editing=!editing;revision=item(selected)?.rev||0;$("form").reset();$("hand").open=false;notice();paint();}};
 $("verify").onclick=()=>commit("verify");
 $("search").oninput=()=>drawList(status(s,players,Date.now()));
 $("role").onchange=()=>{choose(selected);notice();};
 $("confirm").onclick=()=>{
  const st=status(s,players,Date.now());if(!owner()||!st.ready||stale())return;
  review=s.rev;
  $("review-text").textContent="Проверено "+st.all.length+" из "+players.length+". Первый замер "+stamp(st.first)+", последний "+stamp(st.most)+". Закрыть сбор и показать тестовую аналитику?";
  summary(st);
 };
 $("final").onclick=()=>{if(review!==null)commit("confirm",{rev:review})};
 $("cancel").onclick=()=>{review=null;paint()};
 $("history").parentNode.ontoggle=drawLog;
 $("reset").onclick=()=>{
  if(owner()&&confirm("Начать новый локальный тест? Записи и журнал этого теста будут очищены во всех вкладках. Скачайте CSV, если он нужен."))commit("reset",{rev:s.rev});
 };
 $("csv").onclick=()=>{
  try{
   check();const data=csv(s,players),url=URL.createObjectURL(new Blob([data],{type:"text/csv;charset=utf-8"}));
   const a=document.createElement("a");a.href=url;a.download="3BEPb-test-"+s.closed.day+".csv";dialog.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),12000);
  }catch(e){tell(e);}
 };
 $("close").onclick=()=>dialog.close();
 const onFocus=()=>refresh().catch(tell);
 if(channel)channel.onmessage=onFocus;
 window.addEventListener("focus",onFocus);
 const timer=setInterval(()=>{if(!document.hidden){onFocus();paint()}},30000);
 dialog.onclose=()=>{clearInterval(timer);window.removeEventListener("focus",onFocus);channel?.close();db.close();dialog.remove();};
 try{choose(next(false)===players[0]||!item(players[0])?players[0]:next(false));dialog.showModal();if(!$("entry").hidden)$("paste").focus({preventScroll:true});}
 catch(e){dialog.onclose();throw e;}
}
