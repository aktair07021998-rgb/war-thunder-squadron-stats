// Officer Core: private data is never written to browser storage. Server is authoritative.
const StaffCore=(()=>{
 const $=id=>document.getElementById(id);
 const ranks=["Рядовой","Сержант","Офицер","Заместитель командира","Командир"];
 const grants={read:"Просмотр личных дел",note:"Заметки",comment:"Комментарии",discipline:"Предупреждения, баны, муты","revoke-own":"Снять своё наказание","revoke-any":"Снять любое наказание",review:"Рассмотрение",leave:"Отсутствие",exemption:"Освобождение",career:"Рекомендации","career-decide":"Кадровые решения",rank:"История званий",tag:"Служебные отметки",audit:"Общий журнал", "roster-add":"Добавление участников","roster-status":"Окончательное удаление участников"};
 const kinds={note:"Заметка",comment:"Комментарий",warning:"Предупреждение",ban:"Бан",mute:"Мут",review:"На рассмотрении",leave:"Отсутствие / отпуск",exemption:"Освобождение от активности",promote:"Повышение",demote:"Понижение",exclude:"Исключение",rank:"Изменение звания",tag:"Отметка"};
 const required={note:"note",comment:"comment",warning:"discipline",ban:"discipline",mute:"discipline",review:"review",leave:"leave",exemption:"exemption",promote:"career",demote:"career",exclude:"career",tag:"tag"};
 const marks={note:"📝",warning:"⚠",ban:"⛔",mute:"🔇",review:"📋",leave:"📅",exemption:"🛡",promote:"↑",demote:"↓",exclude:"×",tag:"•"};
 const states={open:"Активно / открыто",scheduled:"Запланировано",expired:"Срок истёк",revoked:"Снято",approved:"Одобрено",rejected:"Отклонено",withdrawn:"Отозвано",closed:"Закрыто"};
 let access={grants:[]},people=[],generation=0,selected=null,tab="cases",windowEpoch=0,ownerEpoch=0,returnFocus=null,ownerReturn=null,editorEpoch=0,editorOpen=false,editorBusy=false,editorDirty=false,editorReturn=null,ownerData=null,ownerPage="accounts",ownerFilter="all",ownerSearch="",ownerDirty=false,ownerBusy=false,ownerRevision=0,inboxUnreadOnly=true,quickRows=[],quickCount=0,quickAvailable=false,noticeTarget=null,noticeLoad=0,noticeSyncPending=false;
 const peopleByNick=new Map(),peopleById=new Map();
 function setPeople(list){
  people=list;peopleByNick.clear();peopleById.clear();
  for(const p of list){peopleByNick.set(p.nick,p);peopleById.set(p.id,p);}
 }
 function clearPeople(){
  setPeople([]);selected=null;
  $("staff-search").value="";$("staff-person").replaceChildren();$("staff-player-results").replaceChildren();
 }
 const demo=()=>AccountsCore.previewRole()==="officer"&&AccessCore.getRealRole?.()==="owner"&&AccessCore.getRole()==="member";
 let disabled=false;
 const permitted=()=>!disabled&&(demo()||(AccessCore.getRole()!=="guest"&&!AccountsCore.previewRole()));
 const can=g=>permitted()&&access.grants.includes(g);
 const self=id=>!!id&&access.link?.person_id===id;
 const canAdd=(id,k)=>can(required[k])&&(!self(id)||k==="leave"||k==="comment");
 let rosterAddButton=null;
 const realOwner=()=>!demo()&&access.owner===true&&AccessCore.getRole()==="owner";
 const rosterAllowed=grant=>can("read")&&typeof RosterCore!=="undefined"&&RosterCore.rosterPermission(access,grant,realOwner());
 const canRosterAdd=()=>rosterAllowed("roster-add");
 function syncRosterButton(){const allowed=canRosterAdd();if(rosterAddButton)rosterAddButton.hidden=!allowed;const table=$("roster-add-main");if(table)table.hidden=!allowed;}
 const rosterActor=()=>({allowed:rosterAllowed("roster-status"),owner:realOwner(),person_id:access.link?.person_id});
 const demoGrants=["read","roster-add","roster-status","note","comment","discipline","revoke-own","review","leave","career","tag"];
 const demoDeleted=new Set();
 const demoPeople=[{id:"demo-1",nick:"Тестовый игрок 01",rank:"Рядовой",active:true},{id:"demo-2",nick:"Тестовый игрок 02",rank:"Сержант",active:true},{id:"demo-3",nick:"Тестовый игрок 03",rank:"Офицер",active:true}];
 const ago=n=>new Date(Date.now()-n*60000).toISOString();
 let demoSeq=0;
 const demoRows=[
 {id:"demo-note",person_id:"demo-1",nick:demoPeople[0].nick,kind:"note",body:"Пример служебной заметки.",author:"Тестовый офицер",created_at:ago(30),starts_at:ago(30),status:"open",mine:false},
 {id:"demo-warning",person_id:"demo-2",nick:demoPeople[1].nick,kind:"warning",body:"Пример предупреждения.",author:"Я (тест)",created_at:ago(20),starts_at:ago(20),status:"open",mine:true},
 {id:"demo-leave",person_id:"demo-3",nick:demoPeople[2].nick,kind:"leave",body:"Пример отпуска на неделю.",author:"Тестовый офицер",created_at:ago(10),starts_at:ago(10),ends_at:new Date(Date.now()+7*86400000).toISOString(),status:"open",mine:false}];
 const demoEvents=demoRows.map((r,i)=>({...r,event_id:i+1,record_id:r.id,action:"add:"+r.kind}));
 const demoBan={id:"demo-ban",person_id:"demo-1",nick:demoPeople[0].nick,kind:"ban",body:"Пример бана в Discord.",author:"Тестовый офицер 02",created_at:ago(50),starts_at:ago(50),platform:"Discord",status:"revoked",mine:false};demoRows.push(demoBan);demoEvents.push({...demoBan,event_id:4,record_id:demoBan.id,action:"add:ban"},{...demoBan,event_id:5,record_id:demoBan.id,action:"close:revoked",author:"Тестовый командир",created_at:ago(5),body:"Наказание снято после рассмотрения."});
 const demoComment={id:"demo-comment",person_id:"demo-1",nick:demoPeople[0].nick,kind:"comment",body:"Пример комментария к наказанию.",author:"Тестовый офицер 03",created_at:ago(7),starts_at:ago(7),parent_id:demoBan.id,status:"open",mine:false};demoRows.push(demoComment);demoEvents.push({...demoComment,event_id:6,record_id:demoComment.id,action:"add:comment",parent_kind:"ban",parent_author:demoBan.author});
 const demoInbox=[{id:"demo-msg",action:"add:comment",kind:"comment",author:demoComment.author,nick:demoComment.nick,person_id:demoComment.person_id,record_id:demoComment.id,body:demoComment.body,reply_to:demoBan.author,context_body:demoBan.body,created_at:ago(7),read_at:null}];
 function demoRosterNotice(event,rank){demoInbox.unshift({id:"roster-"+event.event_id,action:"roster",operation:event.operation,kind:"roster",author:event.author,nick:event.nick,rank,person_id:event.person_id,record_id:null,body:event.body,created_at:event.created_at,read_at:null});}

 const demoExpiry=[{id:"demo-expired",kind:"warning",nick:"Тестовый игрок 01",ends_at:ago(4)}];
 const demoStatus=r=>r.status==="open"&&r.ends_at&&Date.parse(r.ends_at)<=Date.now()?"expired":r.status==="open"&&Date.parse(r.starts_at)>Date.now()?"scheduled":r.status;
 const demoActive=r=>["open","scheduled"].includes(demoStatus(r))&&["warning","ban","mute","review","leave","exemption","promote","demote","exclude","tag"].includes(r.kind);
 function demoList(){
  const active=new Map();
  for(const r of demoRows){
   if(!marks[r.kind]||demoStatus(r)!=="open")continue;
   if(!active.has(r.person_id))active.set(r.person_id,new Set());
   active.get(r.person_id).add(r.kind);
  }
  return demoPeople.map(p=>({...p,marks:[...(active.get(p.id)||[])]}));
 }
 async function demoRpc(n,a){
 const copy=x=>JSON.parse(JSON.stringify(x));
 if(n==="my_access")return {owner:false,grants:[...demoGrants],link:{person_id:"demo-3",nick:"Тестовый офицер",rank:"Офицер",active:true}};
 if(n==="list")return demoList();
 if(n==="roster_add"){if(!canRosterAdd())throw Error("Недостаточно полномочий.");const p=RosterCore.prepareAddition({nick:a.p_nick,rank:a.p_rank,profile_url:a.p_profile_url},demoPeople,false);const id="demo-roster-"+(++demoSeq);demoPeople.push({id,nick:p.p_nick,rank:p.p_rank,profile_url:p.p_profile_url,active:true,marks:[],rosterCopy:true,rosterLocal:true});demoEvents.push({event_id:100+(++demoSeq),action:"roster",operation:"add",kind:"roster",person_id:id,nick:p.p_nick,author:"Я (тест)",body:"Ручное добавление участника",created_at:new Date().toISOString(),mine:true});demoRosterNotice(demoEvents.at(-1),p.p_rank);return {id};}
 if(n==="roster_promote"){const p=demoPeople.find(x=>x.id===a.p_person);if(!canRosterAdd()||!p?.active||p.rank!=="Рядовой"||self(p.id))throw Error("Повышение недоступно.");const why=String(a.p_reason||"").trim();if(!why||why.length>2000)throw Error("Укажите причину.");p.rank="Сержант";p.localRank=true;demoEvents.push({event_id:100+(++demoSeq),action:"roster",operation:"update",kind:"roster",person_id:p.id,nick:p.nick,author:"Я (тест)",body:"Рядовой → Сержант: "+why,created_at:new Date().toISOString(),mine:true});return {id:p.id,rank:p.rank};}
 if(n==="roster_delete"){const p=demoPeople.find(x=>x.id===a.p_person);if(!RosterCore.canChangeStatus(p,rosterActor()))throw Error("Недостаточно полномочий.");const why=String(a.p_reason||"").trim();if(!why||why.length>2000)throw Error("Укажите причину.");demoDeleted.add(RosterCore.nickKey(p.nick));for(let i=demoInbox.length-1;i>=0;i--)if(demoInbox[i].person_id===p.id)demoInbox.splice(i,1);demoPeople.splice(demoPeople.indexOf(p),1);for(let i=demoRows.length-1;i>=0;i--)if(demoRows[i].person_id===p.id)demoRows.splice(i,1);for(let i=demoEvents.length-1;i>=0;i--)if(demoEvents[i].person_id===p.id)demoEvents.splice(i,1);demoEvents.push({event_id:100+(++demoSeq),action:"roster",operation:"delete",kind:"roster",person_id:null,nick:p.nick,author:"Я (тест)",body:why,created_at:new Date().toISOString(),mine:true});demoRosterNotice(demoEvents.at(-1),p.rank);return {id:p.id,deleted:true};}
 if(n==="records")return copy(demoRows.filter(r=>(!a.p_person||r.person_id===a.p_person)&&(!a.p_active||demoActive(r))).slice().reverse().map(r=>({...r,effective_status:demoStatus(r)})));
 if(n==="actions")return copy(demoEvents.slice().sort((x,y)=>Date.parse(y.created_at)-Date.parse(x.created_at)||y.event_id-x.event_id));
 if(n==="audit"&&a.p_person)return copy(demoEvents.filter(x=>x.action==="roster"&&x.person_id===a.p_person).map(x=>({...x,id:x.event_id,detail:{operation:x.operation,reason:x.body}})));
 if(n==="expiry")return [];
 if(n==="ack"){const i=demoExpiry.findIndex(x=>x.id===a.p_record);if(i!==-1)demoExpiry.splice(i,1);return {marked:i===-1?0:1};}
 if(n==="inbox")return {unread:demoInbox.filter(x=>!x.read_at).length,items:copy(demoInbox.filter(x=>!a.p_unread||!x.read_at))};
 if(n==="inbox_read"){let marked=0;for(const x of demoInbox)if(!x.read_at&&a.p_ids.includes(x.id)){x.read_at=new Date().toISOString();marked++;}return {marked};}
 if(n==="add"){const p=demoPeople.find(x=>x.id===a.p_person);if(!p||!canAdd(a.p_person,a.p_kind)||!a.p_body?.trim())throw Error("Действие недоступно.");const id="demo-new-"+(++demoSeq);demoRows.push({id,person_id:p.id,nick:p.nick,kind:a.p_kind,body:a.p_body,author:"Я (тест)",created_at:new Date().toISOString(),starts_at:a.p_starts||new Date().toISOString(),ends_at:a.p_ends,platform:a.p_platform,target_rank:a.p_target_rank,parent_id:a.p_parent,status:"open",mine:true});const r=demoRows.at(-1),parent=demoRows.find(x=>x.id===r.parent_id);demoEvents.push({...r,event_id:100+demoSeq,record_id:id,action:"add:"+r.kind,parent_kind:parent?.kind,parent_author:parent?.author});return {id};}
 if(n==="close"){const r=demoRows.find(x=>x.id===a.p_record);if(!r||!["open","scheduled"].includes(demoStatus(r))||!a.p_reason?.trim()||(self(r.person_id)&&!(r.kind==="leave"&&r.mine&&a.p_status==="closed")))throw Error("Действие недоступно.");const ok=(["warning","ban","mute"].includes(r.kind)&&r.mine&&a.p_status==="revoked")||(["promote","demote","exclude"].includes(r.kind)&&r.mine&&a.p_status==="withdrawn")||(r.kind==="note"&&r.mine&&a.p_status==="closed")||(["review","leave","tag"].includes(r.kind)&&a.p_status==="closed");if(!ok)throw Error("Недостаточно полномочий.");r.status=a.p_status;demoEvents.push({...r,event_id:100+(++demoSeq),record_id:r.id,action:"close:"+a.p_status,body:a.p_reason,author:"Я (тест)",mine:true,created_at:new Date().toISOString()});return {id:r.id};}
 throw Error("Действие недоступно в тестовом виде.");
 }
 const rpc=async(n,a={})=>{if(demo()){const result=await demoRpc(n,a);if(["roster_add","roster_promote","roster_delete"].includes(n))document.dispatchEvent(new Event("roster-demo-change"));return result;}const result=await AccountsCore.rpc("staff_"+n,a);if(["roster_add","roster_promote","roster_delete","roster_update"].includes(n)){try{document.dispatchEvent(new Event("roster-server-change"));}catch{}}return result;};
 const fmt=s=>s?new Date(s).toLocaleString("ru-RU"):"";
 const el=(t,s)=>node(t,s);
 function button(t,fn,feedback=null){const b=el("button",t);b.type="button";let busy=false;b.addEventListener("click",async()=>{if(busy||b.disabled)return;busy=true;b.disabled=true;if(feedback)feedback.textContent="";try{await fn();}catch(e){if(permitted()){if(feedback)feedback.textContent=e.message;else{$("staff-status").textContent=e.message;$("staff-owner-status").textContent=e.message;}}}finally{busy=false;b.disabled=false;}});return b;}
 function select(opts){const s=el("select");for(const [v,t] of opts){const o=el("option",t);o.value=v;s.append(o);}return s;}
 function field(t,e){const l=el("label",t+" ");l.append(e);return l;}
 function inp(type="text"){const i=el("input");i.type=type;return i;}
 function detail(t){const d=el("details");d.className="core-part";d.append(el("summary",t));return d;}
 function dossierNavigation(individual=false){$("staff-tabs").hidden=individual;$("staff-dialog-title").textContent=individual?"Личное дело":"Офицерский центр";}
 function discardEditor(force=false){if(!editorOpen)return true;if(!force&&(editorBusy||(editorDirty&&!window.confirm("Закрыть форму без сохранения?"))))return false;editorEpoch++;editorOpen=false;editorBusy=false;editorDirty=false;$("staff-editor").replaceChildren();$("staff-editor").hidden=true;$("staff-workspace").hidden=false;dossierNavigation(tab==="cases"&&!!selected);const target=editorReturn;editorReturn=null;if(!force&&target?.isConnected)target.focus?.({preventScroll:true});return true;}
 function closeWindow(id,force=true){const d=$(id);if(id==="staff-dialog"&&!discardEditor(force))return;if(id==="staff-owner-dialog"&&!force&&!ownerLeave())return;if(d.open)d.close();}
 function edit(title,person,trigger,content,submit,grant){
 if(!can(grant)||!$("staff-dialog").open||!discardEditor())return;
 const e=++editorEpoch,epoch=windowEpoch;editorOpen=true;editorBusy=false;editorDirty=false;editorReturn=trigger;
 const root=$("staff-editor"),feedback=el("p");feedback.className="staff-feedback";feedback.setAttribute("role","status");
 const form=el("div");form.className="staff-form";form.append(...content);form.addEventListener("input",()=>{editorDirty=true;});form.addEventListener("change",()=>{editorDirty=true;});
 const actions=el("div");actions.className="staff-editor-actions";
 const cancel=el("button","Отмена");cancel.type="button";cancel.addEventListener("click",()=>discardEditor());
 const save=button("Сохранить",async()=>{if(editorBusy||!editorOpen||e!==editorEpoch||!stillOpen(epoch)||!can(grant))return;editorBusy=true;cancel.disabled=true;try{await submit();}catch(err){throw err;}finally{if(e===editorEpoch){editorBusy=false;cancel.disabled=false;}}if(e!==editorEpoch||!stillOpen(epoch))return;discardEditor(true);showStatus("Запись сохранена.");await refresh();if(stillOpen(epoch)){if(tab==="active")await active();else if(tab==="feed")await feed();else await dossier(selected||(peopleById.has(person.id)?person.id:null));showStatus("Изменения сохранены.");}},feedback);save.className="staff-save";actions.append(cancel,save);root.replaceChildren(el("h3",title),el("p",person.nick),form,feedback,actions);$("staff-workspace").hidden=true;root.hidden=false;$("staff-dialog-title").textContent=title;
 }

 function addRosterForm(trigger=rosterAddButton){if(!canRosterAdd()||!$("staff-dialog").open||typeof RosterCore==="undefined")return;const elevated=!demo()&&access.owner===true&&AccessCore.getRole()==="owner";const nick=inp(),rank=select((elevated?ranks:["Рядовой","Сержант"]).map(x=>[x,x])),url=inp("url");rank.value="Рядовой";nick.maxLength=64;url.maxLength=1024;url.placeholder="https://warthunder.com/ru/community/userinfo/?nick=...";nick.placeholder="Игровой ник";nick.autocomplete="off";nick.spellcheck=false;url.autocomplete="off";edit("Добавить участника",{id:null,nick:"Новый участник"},trigger,[field("Игровой ник",nick),field("Звание",rank),field("Официальный профиль War Thunder",url),el("p","Статистика будет добавлена при ручном замере. Сервер не запрашивает профиль.")],async()=>{if(!canRosterAdd())throw Error("Недостаточно полномочий.");const payload=RosterCore.prepareAddition({nick:nick.value,rank:rank.value,profile_url:url.value},people,!demo()&&access.owner===true&&AccessCore.getRole()==="owner");const result=await rpc("roster_add",payload);if(!result?.id)throw Error("Сервер не подтвердил добавление. Обновите состав.");selected=null;},"read");}
 function rosterPromoteControl(p){const root=el("div");if(!canRosterAdd()||!p?.active||p.rank!=="Рядовой"||self(p.id))return root;const title="Повысить до сержанта";const b=button(title,async()=>{const why=el("textarea");why.maxLength=2000;edit(title,p,b,[el("p","Рядовой → Сержант. Офицерские полномочия не назначаются."),field("Причина повышения (необязательно)",why)],async()=>{const current=peopleById.get(p.id);if(!canRosterAdd()||!current?.active||current.rank!=="Рядовой"||self(p.id))throw Error("Повышение недоступно.");const reason=why.value.trim()||"Без комментария";if(reason.length>2000)throw Error("Укажите причину.");const result=await rpc("roster_promote",{p_person:p.id,p_reason:reason});if(result?.id!==p.id||result?.rank!=="Сержант")throw Error("Сервер не подтвердил повышение.");},"read");});b.className="staff-secondary";root.append(b);return root;}
 function rosterStatusControl(p){const root=el("div");if(typeof RosterCore==="undefined"||!RosterCore.canChangeStatus(p,rosterActor()))return root;const title="Исключить из состава";const b=button(title,async()=>{const current=peopleById.get(p.id);if(!RosterCore.canChangeStatus(current,rosterActor()))throw Error("Участник недоступен.");const why=el("textarea"),confirmed=inp("checkbox");why.maxLength=2000;why.placeholder="Причина удаления (необязательно)";edit(title,p,b,[el("p","Участник и его личное дело будут удалены безвозвратно. Архива и восстановления нет. Старые замеры и запись об удалении сохранятся. При повторном вступлении добавьте участника заново."),field("Причина (необязательно)",why),field("Подтверждаю окончательное удаление",confirmed)],async()=>{if(!confirmed.checked)throw Error("Подтвердите удаление.");const latest=peopleById.get(p.id);if(!RosterCore.canChangeStatus(latest,rosterActor()))throw Error("Недостаточно полномочий.");const reason=why.value.trim()||"Без комментария";if(reason.length>2000)throw Error("Причина не должна превышать 2000 символов.");const result=await rpc("roster_delete",{p_person:p.id,p_reason:reason});if(result?.id!==p.id||result?.deleted!==true)throw Error("Сервер не подтвердил удаление.");selected=null;},"roster-status");});b.style.cssText="display:block;width:100%;min-height:54px;padding:14px 12px;border:1px solid #b91c1c;border-radius:10px;background:#b91c1c;color:white;font-size:1rem;font-weight:700;";root.style.cssText="margin-top:24px;padding-top:16px;border-top:1px solid var(--line);";root.append(b);return root;}
 function resetCase(){selected=null;dossierNavigation(false);$("staff-person").value="";$("staff-search").value="";$("staff-player-results").replaceChildren();$("staff-picker").hidden=false;$("staff-back").hidden=true;$("staff-dossier").replaceChildren(el("p","Выберите участника из списка или нажмите «Дело» рядом с его ником в таблице."));}
 function openWindow(id,trigger){const d=$(id);if(d.open)return true;if(typeof d.showModal!=="function"){showStatus("Браузер не поддерживает всплывающие окна. Обновите браузер.");return false;}if(id==="staff-dialog"){windowEpoch++;returnFocus=trigger||document.activeElement;}else{ownerEpoch++;ownerReturn=trigger||document.activeElement;}d.showModal();const body=d.querySelector?.(".staff-dialog-body");if(body)body.scrollTop=0;return true;}
 function stillOpen(e){return $("staff-dialog").open&&e===windowEpoch&&can("read");}
 function homeSummary(notifications=[],inbox=null){
 if(!arguments.length){quickRevision++;quickBusy=false;quickFeedback();}
 const n=notifications.length+(inbox?.unread||0);$("staff-center-summary").textContent="Дела полка";$("staff-home-notifications").textContent=notifications.length?"Новые уведомления: "+n:n?"Новые уведомления: "+n:"";$("staff-inbox-badge").textContent=n>99?"99+":String(n);$("staff-inbox-launch").setAttribute("data-unread",String(n>0));$("staff-inbox-launch").setAttribute("aria-label",n?"Уведомления офицеров: "+n+" непрочитанных":"Уведомления офицеров");quickCount=n;quickAvailable=!!inbox;quickRows=[...(inbox?.items||[]).filter(x=>!x.read_at).map(x=>({kind:"inbox",id:x.id,item:x,time:x.created_at})),...notifications.map(x=>({kind:"expiry",id:x.id,item:x,time:x.ends_at}))].sort((a,b)=>(Date.parse(b.time)||0)-(Date.parse(a.time)||0));if($("staff-quick-dialog").open)drawQuick();}
 async function getInbox(unread=false){try{return await rpc("inbox",{p_unread:unread});}catch(e){if(e.status===401||e.status===403)throw e;return null;}}
 // A challenge belongs only to the current unlinked account and is never persisted.
 let identityEpoch=0,requesting=false,expires=0,expiryTimer;
 function resetChallenge(){
   identityEpoch++;requesting=false;expires=0;
   if(expiryTimer)clearTimeout(expiryTimer);
   $("staff-code-value").textContent="";
   $("staff-code-result").textContent="";
   $("staff-code-copy").hidden=true;
   $("staff-code").disabled=false;
   $("staff-code").textContent="Получить код подтверждения";
 }
 function identityState(pending){
   $("identity-launch").hidden=!pending;
   $("staff-code").hidden=!pending||!!expires;
   if(!pending)resetChallenge();
 }
 function checkExpiry(){
   if(!expires||Date.now()<expires)return;
   resetChallenge();
   $("staff-code").hidden=false;
   $("staff-code-result").textContent="Срок действия кода истёк. Получите новый код.";
 }
 async function requestCode(){
   checkExpiry();
   if($("identity-launch").hidden||requesting||expires||!permitted())return;
   const epoch=identityEpoch;
   requesting=true;$("staff-code").disabled=true;
   $("staff-code-result").textContent="Получаем код…";
   try{
     const r=await rpc("challenge");
     if(epoch!==identityEpoch||!permitted())return;
     const until=Date.parse(r?.expires_at);
     if(!/^[a-f0-9]{12}$/i.test(r?.code||"")||!(until>Date.now()))throw Error();
     expires=until;
     $("staff-code-value").textContent=r.code;
     $("staff-code-result").textContent="Код действует до "+fmt(r.expires_at);
     $("staff-code-copy").hidden=false;
     $("staff-code").hidden=true;
     expiryTimer=setTimeout(checkExpiry,until-Date.now()+30);
   }catch{
     if(epoch===identityEpoch){
       $("staff-code-result").textContent="Не удалось получить код. Проверьте соединение и повторите попытку.";
       $("staff-code").textContent="Повторить";
     }
   }finally{
     if(epoch===identityEpoch){requesting=false;$("staff-code").disabled=false;}
   }
 }
 function initIdentity(){
   $("identity-launch").addEventListener("click",()=>{
     if($("identity-launch").hidden)return;
     $("profile-menu-account").click();
     $("staff-identity").open=true;
     const title=$("staff-identity").querySelector("summary");
     title.focus({preventScroll:true});title.scrollIntoView({block:"start"});
     requestCode();
   });
   $("staff-code").addEventListener("click",requestCode);
   $("staff-code-copy").addEventListener("click",async()=>{
     checkExpiry();
     if(!expires||$("identity-launch").hidden)return;
     const epoch=identityEpoch;
     try{
       await navigator.clipboard.writeText($("staff-code-value").textContent);
       if(epoch===identityEpoch)$("staff-code-result").textContent="Код скопирован · до "+fmt(expires);
     }catch{
       if(epoch===identityEpoch)$("staff-code-result").textContent="Выделите код и скопируйте вручную. Действует до "+fmt(expires);
     }
   });
   document.addEventListener("visibilitychange",checkExpiry);
   $("staff-identity").addEventListener("toggle",checkExpiry);
 }
 function clear(){identityState(false);noticeSyncPending=false;closeQuick();if(typeof NoticeCore!=="undefined")NoticeCore.clear();homeSummary();closeWindow("staff-dialog");closeWindow("staff-owner-dialog");windowEpoch++;ownerEpoch++;access={grants:[]};clearPeople();syncRosterButton();for(const id of ["staff-center","staff-owner","staff-identity","staff-filter-wrap","staff-inbox-launch"])$(id).hidden=true;for(const id of ["staff-dossier","staff-overview","staff-owner-body"])$(id).replaceChildren();$("staff-code-result").textContent="";$("staff-filter").value="";document.dispatchEvent(new Event("staff-refresh-view"));}
 function fillPeople(){
  if(!can("read"))return;
  const s=$("staff-person"),needle=$("staff-search").value.trim().toLocaleLowerCase("ru"),old=selected||s.value;
  const options=[],matches=[];
  const placeholder=el("option","Выберите участника");placeholder.value="";options.push(placeholder);
  let count=0;
  for(const p of people){
   const match=!needle||p.nick.toLocaleLowerCase("ru").includes(needle);
   if(!match&&p.id!==old)continue;
   const rank=p.rank+(p.active?"":" · Вне полка");
   const option=el("option",p.nick+" · "+rank);option.value=p.id;options.push(option);
   if(!needle||!match||count>=20)continue;
   const row=el("div"),info=el("div");row.className="staff-player-result";
   info.append(el("strong",p.nick),el("small",rank));
   row.append(info,button("Дело",async()=>{if(!can("read")||!peopleById.has(p.id))return;s.value=p.id;await dossier(p.id);}));
   matches.push(row);count++;
  }
  s.replaceChildren(...options);s.value=peopleById.has(old)?old:"";
  if(needle&&!count)matches.push(el("p","Никого не найдено."));
  $("staff-player-results").replaceChildren(...matches);
 }
 function switchTab(next){if(!can("read")||!$("staff-dialog").open)return false;if(next==="audit"&&!can("audit"))next="cases";tab=next;dossierNavigation(false);if(typeof ActivityCore!=="undefined")ActivityCore.visit(({feed:"staff-feed",cases:"staff",active:"staff-status",expiry:"inbox",audit:"staff-audit"})[next]);$("staff-case-panel").hidden=next!=="cases";$("staff-overview").hidden=next==="cases";for(const k of ["feed","cases","active","expiry","audit"])$("staff-"+k).setAttribute("aria-pressed",String(k===next));return true;}
 function actionName(x,event=null){if(x==="roster"&&typeof RosterCore!=="undefined")return RosterCore.rosterEventName(event||{action:x})||"Изменён состав";if(x.startsWith("add:"))return "Добавлено: "+(kinds[x.slice(4)]||x.slice(4));if(x.startsWith("close:"))return "Решение: "+(states[x.slice(6)]||x.slice(6));return ({confirm:"Личность подтверждена",unlink:"Подтверждение отменено",grants:"Изменены права",roster:"Изменён состав"})[x]||x;}
 function showStatus(text){$("staff-status").textContent=text;}
 async function refresh(){const g=++generation;if(!permitted()){clear();return;}try{const a=await rpc("my_access");if(g!==generation||!permitted())return;const changed=JSON.stringify(access)!==JSON.stringify(a);let peopleChanged=false;access=a;syncRosterButton();const show=can("read"),owner=a.owner&&AccessCore.getRole()==="owner";if(!owner&&AccessCore.getRole()==="member")$("access-level").textContent=demo()?"Офицер · тестовый вид":a.link?(a.link.active?a.link.rank:"Вне состава"):"Пользователь";$("staff-identity").hidden=owner||demo();$("staff-identity-state").textContent=a.link?"Подтверждён: "+a.link.nick+" · "+a.link.rank:"Назовите код только владельцу полка в голосовом канале Discord. Он сверит ваш игровой ник и подтвердит аккаунт.";identityState(!a.link&&!owner&&!demo()&&AccessCore.getRole()==="member");$("staff-identity").querySelector?.("summary")?.replaceChildren?.(a.link?"Участник подтверждён":"Подтвердить аккаунт");$("staff-center").hidden=!show;if(!show)$("staff-inbox-launch").hidden=true;$("staff-owner").hidden=!owner;$("staff-filter-wrap").hidden=!show;$("staff-audit").hidden=!can("audit");
 if(!owner){closeWindow("staff-owner-dialog");$("staff-owner-body").replaceChildren();}if(!show){closeQuick();if(typeof NoticeCore!=="undefined")NoticeCore.clear();closeWindow("staff-dialog");tab="cases";$("staff-case-panel").hidden=false;$("staff-overview").hidden=true;homeSummary();peopleChanged=people.length>0;clearPeople();$("staff-dossier").replaceChildren();$("staff-overview").replaceChildren();$("staff-filter").value="";}else{const ps=await rpc("list");if(g!==generation||!can("read"))return;if(!Array.isArray(ps))throw Error("Некорректный список участников.");peopleChanged=JSON.stringify(ps)!==JSON.stringify(people);
 setPeople(ps);
 if($("staff-dialog").open&&!$("staff-picker").hidden&&(peopleChanged||changed))fillPeople();if(selected&&!peopleById.has(selected)&&$("staff-dialog").open&&tab==="cases"&&!editorOpen){resetCase();fillPeople();}const revision=quickRevision;const [notifications,inbox]=await Promise.all([rpc("expiry"),getInbox(true)]);if(g!==generation||!can("read"))return;if(!quickBusy&&revision===quickRevision){const oldNotice=JSON.stringify(quickRows.map(x=>[x.kind,x.id,x.item?.read_at]));const oldCount=quickCount;homeSummary(notifications,inbox);if(inbox&&(oldCount!==quickCount||oldNotice!==JSON.stringify(quickRows.map(x=>[x.kind,x.id,x.item?.read_at]))))noticeSyncPending=true;$("staff-inbox-launch").hidden=false;if(typeof NoticeCore!=="undefined")NoticeCore.observe(notifications,inbox);}if(changed){discardEditor(true);$("staff-dossier").replaceChildren();$("staff-overview").replaceChildren();if($("staff-dialog").open&&selected&&tab==="cases")await dossier(selected);else if(tab==="audit"&&!can("audit"))switchTab("cases");else if($("staff-dialog").open&&tab==="feed")await feed();}}
 if(noticeSyncPending&&$("staff-dialog").open&&tab==="expiry"&&!editorOpen&&!Array.from($("staff-overview").querySelectorAll?.("textarea")||[]).some(t=>t.value.trim()||document.activeElement===t))await expiry();
 if(changed||peopleChanged)document.dispatchEvent(new Event("staff-refresh-view"));}catch{if(g===generation)clear();}}
 function matches(nick){if(!can("read"))return true;const k=$("staff-filter").value;if(!k)return true;const p=peopleByNick.get(nick);return !!p&&(k==="career"?(p.marks||[]).some(x=>["promote","demote","exclude"].includes(x)):(p.marks||[]).includes(k));}
 const rosterIdentityRows=new Map();
 function rememberRoster(rows){rosterIdentityRows.clear();for(const row of rows){const p=RosterCore.rowIdentity(row);rosterIdentityRows.set(RosterCore.nickKey(p.nick),row);}}
 function rosterDossierHeading(p){const h=el("h3");if(!p){h.textContent="Личное дело";return h;}const row=rosterIdentityRows.get(RosterCore.nickKey(p.nick));const candidate=row?[row[0],p.rank,...row.slice(2)]:["["+p.nick.replace(/[&[\]]/g,c=>"&#"+c.charCodeAt(0)+";")+"]("+RosterCore.profileUrl(p.nick)+")",p.rank,"—","—","—","—","—","—"];try{const {icon,label}=createRosterIcon(RosterCore.rankIcon(candidate));h.append(icon,document.createTextNode(p.nick),label);}catch{h.textContent=p.nick;}return h;}
 function decorate(root,nick,rank=null){if(!can("read")||!nick)return;let p=peopleByNick.get(nick);if(!p&&demo()){if(demoDeleted.has(RosterCore.nickKey(nick)))return;p=demoPeople.find(x=>x.nick===nick);if(!p){p={id:"demo-roster-"+(++demoSeq),nick,rank:rank||"Участник · тестовое дело",active:true,marks:[],rosterCopy:!!rank};demoPeople.push(p);}else if(rank&&p.rank==="Участник · тестовое дело"){p.rank=rank;p.rosterCopy=true;}people.push(p);peopleByNick.set(p.nick,p);peopleById.set(p.id,p);}if(!p)return;const b=button("Дело "+(p.marks||[]).filter(x=>marks[x]).map(x=>marks[x]).join(""),async()=>{if(!can("read")||!openWindow("staff-dialog",b))return;switchTab("cases");$("staff-search").value="";await dossier(p.id);});b.className="staff-mark";b.setAttribute("aria-label","Личное дело "+nick);root.append(b);}
 function record(r,withControls=true){const epoch=windowEpoch,d=el("div");d.className="staff-record";d.setAttribute("data-kind",r.kind);d.setAttribute("data-status",r.effective_status||r.status);d.append(el("strong",(kinds[r.kind]||r.kind)+" · "+(r.kind==="comment"?"История":(states[r.effective_status]||r.status))),el("p",r.nick+" · "+r.author+" · "+fmt(r.created_at)),el("p",r.body));if(r.platform)d.append(el("small",r.platform));if(r.target_rank)d.append(el("p","Звание: "+r.target_rank));if(r.ends_at)d.append(el("p","С "+fmt(r.starts_at)+" до "+fmt(r.ends_at)));if(!withControls)return d;
 const actions=[];if(r.status==="open"&&r.effective_status!=="expired"&&(!self(r.person_id)||(r.kind==="leave"&&r.mine))){if(["warning","ban","mute"].includes(r.kind)&&(can("revoke-any")||(r.mine&&can("revoke-own"))))actions.push(["revoked","Снять"]);if(["promote","demote","exclude"].includes(r.kind)){if(can("career-decide"))actions.push(["approved","Одобрить"],["rejected","Отклонить"]);if(r.mine&&can("career"))actions.push(["withdrawn","Отозвать"]);}if(["review","leave","exemption","tag"].includes(r.kind)&&can(r.kind))actions.push(["closed","Закрыть"]);}
 if(r.kind==="note"&&r.status==="open"&&r.effective_status!=="expired"&&!self(r.person_id)&&can("note")&&(r.mine||(!demo()&&access.owner===true&&AccessCore.getRole()==="owner")||can("revoke-any")))actions.push(["closed","Закрыть заметку"]);
 const controls=el("div");controls.className="staff-record-actions";
 if(actions.length){const b=el("button","Изменить статус");b.type="button";b.addEventListener("click",()=>{const why=el("textarea"),choice=select(actions);why.maxLength=2000;why.placeholder="Причина решения (необязательно)";const person={id:r.person_id,nick:r.nick};const grant= ["warning","ban","mute"].includes(r.kind)?(can("revoke-any")?"revoke-any":"revoke-own"):["promote","demote","exclude"].includes(r.kind)?(can("career-decide")?"career-decide":"career"):r.kind;edit(kinds[r.kind]+": изменить статус",person,b,[field("Решение",choice),field("Причина (необязательно)",why)],async()=>{const reason=why.value.trim()||"Без комментария";if(reason.length>2000)throw Error("Причина не должна превышать 2000 символов.");if(!actions.some(([status])=>status===choice.value))throw Error("Недопустимое решение.");await rpc("close",{p_record:r.id,p_status:choice.value,p_reason:reason});},grant);});controls.append(b);}
 if(can("comment")){const b=el("button","Комментировать");b.type="button";b.addEventListener("click",()=>{const t=el("textarea"),context=el("p",r.body);context.className="staff-editor-context";t.maxLength=2000;t.placeholder="Текст комментария";edit("Комментарий",{id:r.person_id,nick:r.nick},b,[context,field("Комментарий",t)],async()=>{if(!t.value.trim())throw Error("Введите комментарий.");if(t.value.trim().length>2000)throw Error("Комментарий не должен превышать 2000 символов.");await rpc("add",{p_person:r.person_id,p_kind:"comment",p_body:t.value,p_parent:r.id});},"comment");});controls.append(b);}
 if(controls.children.length)d.append(controls);return d;}
 function addForm(id){
 const root=el("div");root.className="staff-actions";const person=peopleById.get(id);if(!person)return root;
 if(self(id))root.append(el("small","Своё личное дело: можно оформить отсутствие и отвечать на существующие записи. Служебные решения принимает другой офицер."));
 const groups=[["Заметка",["note"]],["Наказание",["warning","ban","mute"]],["Отсутствие",["leave","exemption"]],["Решение / отметка",["review","promote","demote","exclude","tag"]]];
 for(const [label,keys] of groups){const opts=keys.filter(k=>canAdd(id,k)).map(k=>[k,kinds[k]]);if(!opts.length)continue;const b=el("button",label==="Заметка"?"+ Заметка":label);b.type="button";b.addEventListener("click",()=>{const k=select(opts),body=el("textarea"),start=inp("datetime-local"),end=inp("datetime-local"),platform=select(["Discord","War Thunder","Другое"].map(x=>[x,x])),rank=select(ranks.map(x=>[x,x]));body.maxLength=2000;body.placeholder=label==="Заметка"?"Текст заметки":"Причина / комментарий (необязательно)";const dates=el("div"),pf=field("Где применено",platform),rf=field("Новое звание",rank),duration=select([["permanent","Бессрочно"],["hour","1 час"],["1","1 день"],["3","3 дня"],["7","7 дней"],["14","14 дней"],["30","30 дней"],["custom","Указать даты"]]),custom=el("div");custom.append(field("Начало (пусто — сейчас)",start),field("Окончание",end));const termHint=el("small");termHint.setAttribute("aria-live","polite");dates.append(field("Срок",duration),custom,termHint);
 function show(){const timed=["warning","ban","mute","leave","exemption"].includes(k.value),absence=["leave","exemption"].includes(k.value);dates.hidden=!timed;pf.hidden=!["ban","mute"].includes(k.value);rf.hidden=!["promote","demote"].includes(k.value);custom.hidden=!timed||duration.value!=="custom";if(absence&&duration.value==="permanent"){duration.value="7";custom.hidden=true;}duration.options[0].disabled=absence;termHint.textContent=duration.value==="permanent"?"Без даты окончания.":duration.value==="custom"?"Окончание должно быть позже начала.":"Срок отсчитывается с момента сохранения.";}
 k.addEventListener("change",show);duration.addEventListener("change",show);show();const content=[];if(opts.length>1)content.push(field("Действие",k));content.push(field(label==="Заметка"?"Заметка":"Комментарий",body),dates,pf,rf);
 edit(label==="Заметка"?"Новая заметка":label,person,b,content,async()=>{if(!people.some(p=>p.id===id&&p.active!==false)||!canAdd(id,k.value))throw Error("Это действие недоступно для выбранного личного дела.");if(body.value.trim().length>2000)throw Error("Комментарий не должен превышать 2000 символов.");if(["leave","exemption"].includes(k.value)&&duration.value==="permanent")throw Error("Укажите срок отсутствия.");if(["note","comment"].includes(k.value)&&!body.value.trim())throw Error("Введите текст записи.");let begins=null,ends=null;if(!dates.hidden){if(duration.value==="custom"){if((start.value&&!Number.isFinite(Date.parse(start.value)))||(end.value&&!Number.isFinite(Date.parse(end.value))))throw Error("Проверьте даты.");begins=start.value?new Date(start.value).toISOString():null;ends=end.value?new Date(end.value).toISOString():null;if(!ends)throw Error("Укажите окончание.");}else if(duration.value!=="permanent"){const now=Date.now();begins=new Date(now).toISOString();ends=new Date(now+(duration.value==="hour"?3600000:Number(duration.value)*86400000)).toISOString();}}if(ends&&Date.parse(ends)<= (begins?Date.parse(begins):Date.now()))throw Error("Окончание должно быть позже начала.");await rpc("add",{p_person:id,p_kind:k.value,p_body:body.value.trim()||"Без комментария",p_starts:begins,p_ends:ends,p_platform:pf.hidden?null:platform.value,p_target_rank:rf.hidden?null:rank.value});},required[opts[0][0]]);});root.append(b);}
 return root;
 }
 async function dossier(id){if(!can("read")||!$("staff-dialog").open)return;switchTab("cases");selected=id||null;if(id&&typeof ActivityCore!=="undefined")ActivityCore.visit("dossier");const root=$("staff-dossier");if(!id){resetCase();fillPeople();return;}dossierNavigation(true);$("staff-picker").hidden=true;$("staff-back").hidden=false;const g=generation,e=windowEpoch;root.replaceChildren(el("p","Загрузка личного дела…"));let r,a;try{[r,a]=await Promise.all([rpc("records",{p_person:id}),rpc("audit",{p_person:id})]);}catch(err){if(g===generation&&stillOpen(e)&&selected===id&&tab==="cases"){root.replaceChildren(el("p","Не удалось загрузить личное дело."),button("Повторить",()=>dossier(id)));}return;}if(g!==generation||!stillOpen(e)||selected!==id||tab!=="cases")return;const p=peopleById.get(id);if(!p){root.replaceChildren(el("p","Участник больше недоступен."),button("К списку участников",()=>{resetCase();fillPeople();}));return;}if(!Array.isArray(r)||!Array.isArray(a)){root.replaceChildren(el("p","Получены некорректные данные личного дела."),button("Повторить",()=>dossier(id)));return;}root.replaceChildren(rosterDossierHeading(p),el("small",(p?.rank||"")+(p?.active===false?" · Вне полка":"")),addForm(id),el("h4","Записи · "+r.length));const list=el("div"),filter=select([["","Все записи"],["notes","Заметки и комментарии"],["discipline","Наказания"],["absence","Отсутствие"],["career","Кадровые решения"],["tags","Отметки и рассмотрения"]]);const categories={notes:["note","comment"],discipline:["warning","ban","mute"],absence:["leave","exemption"],career:["promote","demote","exclude","rank"],tags:["tag","review"]};function drawRecords(){const visible=r.filter(x=>!filter.value||categories[filter.value]?.includes(x.kind));list.replaceChildren(...(visible.length?visible.map(row=>record(row)):[el("p","Записей пока нет.")]));}filter.addEventListener("change",drawRecords);if(r.length){const label=field("Показать",filter);label.className="staff-record-filter";root.append(label);}root.append(list);drawRecords();const history=detail("История действий · "+a.length);for(const x of a)history.append(el("p",fmt(x.created_at)+" · "+x.author+" · "+actionName(x.action,x)+(x.detail?.reason?" · "+x.detail.reason:"")));root.append(history);const rosterControls=[rosterPromoteControl(p),rosterStatusControl(p)].filter(x=>x.children.length);if(rosterControls.length){const management=detail("Управление составом");management.className="staff-roster-management";management.append(...rosterControls);root.append(management);}}
 async function active(){if(!switchTab("active"))return;const g=generation,e=windowEpoch,r=await rpc("records",{p_active:true});if(g!==generation||!stillOpen(e)||tab!=="active")return;const root=$("staff-overview");root.replaceChildren(el("h3","Действующие и запланированные статусы"));renderFeedList(root,r,"Нет записей по выбранным условиям.",true);}
 const feedCategories={roster:["roster"],notes:["note","comment"],discipline:["warning","ban","mute"],absence:["leave","exemption"],career:["promote","demote","exclude","rank"],review:["review","tag"]};
 let feedFilter="",feedMine="all",feedSearch="",feedLimit=30;
 function eventVerb(r){if(r.action==="roster"&&typeof RosterCore!=="undefined")return RosterCore.rosterEventName(r,true);
 const added={note:"оставил заметку",comment:"оставил комментарий",warning:"выдал предупреждение",ban:"назначил бан",mute:"назначил мут",review:"вынес на рассмотрение",leave:"оформил отсутствие",exemption:"освободил от активности",promote:"предложил повысить",demote:"предложил понизить",exclude:"предложил исключить",tag:"поставил отметку"};
 if(r.action?.startsWith("add:"))return added[r.kind]||"добавил запись";
 const closed={"close:revoked":"снял наказание","close:approved":"одобрил рекомендацию","close:rejected":"отклонил рекомендацию","close:withdrawn":"отозвал рекомендацию","close:closed":"закрыл запись"};
 return closed[r.action]||"изменил запись";
 }
 function eventCard(r){const d=el("div");d.className="staff-event";
 d.append(el("small",fmt(r.created_at)),el("h4",r.author+" — "+eventVerb(r)),el("strong","Игрок: "+r.nick));
 if(r.action?.startsWith("close:"))d.append(el("small",kinds[r.kind]||r.kind));
 if(r.parent_kind)d.append(el("small","К записи: "+(kinds[r.parent_kind]||r.parent_kind)+(r.parent_author?" · "+r.parent_author:"")));
 if(r.platform)d.append(el("small",r.platform));if(r.target_rank)d.append(el("small","Звание: "+r.target_rank));
 if(r.body)d.append(el("p",r.body));if(r.ends_at&&r.action?.startsWith("add:"))d.append(el("small","До "+fmt(r.ends_at)));
 return d;}
 function renderFeedList(root,rows,empty,activeOnly=false,events=false){
 const filters=el("div"),search=inp("search"),scope=select([["all","Все офицеры"],["mine","Только мои записи"]]),category=select([["","Все записи"],["notes","Заметки и комментарии"],["discipline","Наказания"],["absence","Отсутствие"],["career","Кадровые решения"],["review","Рассмотрение и отметки"],["roster","Состав полка"]]),list=el("div"),count=el("p");filters.className="staff-feed-filters";count.className="staff-feed-meta";search.placeholder="Ник игрока или автора";search.value=feedSearch;scope.value=feedMine;category.value=feedFilter;filters.append(field("Поиск",search),field("Автор",scope),field("Тип записи",category));
 function draw(){if(!can("read")||!$("staff-dialog").open)return;list.replaceChildren();const q=feedSearch.trim().toLocaleLowerCase("ru");const shown=rows.filter(r=>(feedMine!=="mine"||r.mine)&&(!feedFilter||feedCategories[feedFilter]?.includes(r.kind))&&(!q||(r.nick+" "+r.author).toLocaleLowerCase("ru").includes(q)));count.textContent="Показано "+Math.min(feedLimit,shown.length)+" из "+shown.length+(activeOnly?"":" · последние 500 записей сервера");for(const r of shown.slice(0,feedLimit)){const d=events?eventCard(r):record(r);if(r.person_id)d.append(button("Личное дело",async()=>{if(!can("read"))return;await dossier(r.person_id);}));list.append(d);}if(!shown.length)list.append(el("p",empty));if(shown.length>feedLimit)list.append(button("Показать ещё",async()=>{feedLimit+=30;draw();}));}
 let searchTimer;search.addEventListener("input",()=>{feedSearch=search.value;feedLimit=30;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(list.isConnected)draw();},150);});scope.addEventListener("change",()=>{feedMine=scope.value;feedLimit=30;draw();});category.addEventListener("change",()=>{feedFilter=category.value;feedLimit=30;draw();});const options=detail("Поиск и фильтры");options.className="staff-feed-options";options.open=!!(feedSearch||feedFilter||feedMine==="mine");const resetFilters=button("Сбросить фильтры",async()=>{clearTimeout(searchTimer);feedSearch="";feedMine="all";feedFilter="";feedLimit=30;search.value="";scope.value="all";category.value="";draw();});options.append(filters,resetFilters);root.append(options,count,list);draw();
 }
 async function feed(){
 if(!switchTab("feed"))return;const g=generation,e=windowEpoch,root=$("staff-overview");root.replaceChildren(el("p","Загружаем записи…"));
 let r,events=true;try{r=await rpc("actions");}catch(err){if(err.status!==404)throw err;events=false;r=await rpc("records",{});}if(g!==generation||!stillOpen(e)||tab!=="feed")return;
 root.replaceChildren(el("h3","Работа офицеров"));const summary=el("div");summary.className="staff-feed-summary";
 const tiles=[["На рассмотрении",["review","promote","demote","exclude"]],["С наказаниями",["warning","ban","mute"]],["Отсутствие / освобождение",["leave","exemption"]],["С отметками",["tag"]]];
 for(const [label,keys] of tiles){const n=people.filter(p=>p.active&&(p.marks||[]).some(k=>keys.includes(k))).length;const d=el("div");d.append(el("strong",String(n)),el("span",label));summary.append(d);}
 const overview=detail("Сводка по составу");overview.append(summary);root.append(overview,el("h4","Действия офицеров"));if(!events)root.append(el("p","Полная история действий пока не подключена. Показаны исходные записи."));renderFeedList(root,r,"Пока нет действий по выбранным условиям.",false,events);
 }
 function noticeTitle(x){if(x.action==="confirm")return "Личность подтверждена";if(x.action==="grants")return "Ваши офицерские права изменены";if(x.action==="roster")return x.operation==="add"?"Участник добавлен в состав":x.operation==="delete"?"Участник исключён из состава":"Изменена запись состава";if(x.action.startsWith("add:"))return "Добавлено: "+(kinds[x.kind]||kinds[x.action.slice(4)]||"Запись");if(x.action.startsWith("close:"))return (kinds[x.kind]||"Запись")+" — "+(states[x.action.slice(6)]||"Статус изменён");return "Служебное изменение";}
 function closeQuick(){const d=$("staff-quick-dialog");if(d.open)d.close();$("staff-quick-list").replaceChildren();$("staff-inbox-launch").setAttribute("aria-expanded","false");}
 function openFullNotice(target=null){if(!can("read")){closeQuick();return;}closeQuick();if(!openWindow("staff-dialog",$("staff-inbox-launch")))return;inboxUnreadOnly=!!target;noticeTarget=target;return safe(expiry);}
 // The quick window shows five items. The badge counts the entire unread inbox
 // plus expiry reminders, which are acknowledged through a separate endpoint.
 let quickBusy=false,quickRevision=0;
 function quickControls(){
  const blocked=quickBusy||!can("read");
  $("staff-quick-list").setAttribute("aria-busy",String(quickBusy));
  $("staff-quick-read-all").disabled=blocked||!quickCount||!quickAvailable;
  $("staff-quick-all").disabled=blocked;
  $("staff-quick-cases").disabled=blocked;
  for(const b of $("staff-quick-list").querySelectorAll?.("button")||[])b.disabled=blocked;
  $("staff-quick-count").textContent=quickBusy?"Отмечаем…":"Непрочитанные · "+quickCount;
 }
 function quickFeedback(message=""){
  const status=$("staff-quick-feedback");
  status.textContent=message;
  status.hidden=!message;
 }
 function drawQuick(){
  const root=$("staff-quick-list"),scroll=root.scrollTop;
  root.replaceChildren();
  if(!can("read"))return;
  if(!quickAvailable)root.append(el("small","Часть уведомлений недоступна. Попробуй открыть полный список."));
  if(!quickRows.length)root.append(el("p",quickAvailable?"Нет непрочитанных уведомлений.":"Нет доступных событий."));
  for(const row of quickRows.slice(0,5)){
   const x=row.item,d=el("div"),actions=el("div");
   d.className="staff-quick-item";
   const title=row.kind==="expiry"?"Срок истёк: "+(kinds[x.kind]||"Наказание"):noticeTitle(x);
   d.append(el("strong",title));
   const who=[x.author,x.reply_to,x.nick,x.action==="roster"?x.rank:null].filter(Boolean).join(" · ");
   if(who)d.append(el("small",who));
   if(typeof x.body==="string"&&x.body)d.append(el("p",x.body.length>160?x.body.slice(0,160)+"…":x.body));
   if(row.time)d.append(el("small",fmt(row.time)));
   actions.className="staff-quick-actions";
   actions.setAttribute("role","group");
   actions.setAttribute("aria-label",title+(who?" · "+who:""));
   const read=button("Прочитать",()=>readQuick(row));
   read.className="staff-quick-read";
   actions.append(button("Открыть",async()=>openFullNotice({kind:row.kind,id:row.id})),read);
   d.append(actions);root.append(d);
  }
  if(quickCount>5)root.append(el("small","Показаны 5 последних. «Прочитать все» охватывает все непрочитанные уведомления."));
  root.scrollTop=scroll||0;
  quickControls();
 }
 async function readQuick(row=null){
  const dialog=$("staff-quick-dialog");
  if(!dialog.open||quickBusy||!can("read")||!quickCount)return;
  if(row?!quickRows.includes(row):!quickAvailable)return;
  const snapshot=row?[row]:quickRows.slice();
  const expired=snapshot.filter(x=>x.kind==="expiry");
  const messages=snapshot.filter(x=>x.kind==="inbox");
  const total=row?messages.length:quickCount-expired.length;
  const index=row?quickRows.indexOf(row):-1;
  const revision=++quickRevision;
  const valid=()=>revision===quickRevision&&can("read");
  quickBusy=true;quickFeedback();quickControls();
  let failed=false;
  try{
   // Use only IDs present at the click. For inboxes larger than one server
   // page fetch older unread pages and leave later arrivals untouched.
   const seen=new Set(),latest=messages.reduce((t,m)=>Math.max(t,Date.parse(m.time)||0),0)||Date.now();
   let page=messages.map(m=>m.item);
   while(valid()&&seen.size<total){
    if(!page.length){
     const result=await rpc("inbox",{p_unread:true});
     if(!valid())return;
     page=result.items.filter(x=>!x.read_at&&(Date.parse(x.created_at)||0)<=latest);
    }
    const ids=[...new Set(page.filter(x=>x.id!=null&&!seen.has(String(x.id))).map(x=>x.id))].slice(0,Math.min(100,total-seen.size));
    if(!ids.length)break;
    await rpc("inbox_read",{p_ids:ids});
    ids.forEach(id=>seen.add(String(id)));
    page=[];
   }
   for(const event of expired){
    if(!valid())return;
    await rpc("ack",{p_record:event.id});
   }
  }catch(e){
   if(!valid())return;
   if(e.status===401||e.status===403){clear();return;}
   failed=true;
  }finally{
   if(valid()){
    // Always reconcile the badge, even after only some writes succeeded.
    let latest=null;
    try{
     const [expiryItems,inbox]=await Promise.all([rpc("expiry"),rpc("inbox",{p_unread:true})]);
     if(Array.isArray(expiryItems)&&Array.isArray(inbox?.items))latest={expiryItems,inbox};
    }catch(e){if(valid()&&(e.status===401||e.status===403))clear();}
    if(valid()){
     ++quickRevision;quickBusy=false;
     if(latest){
      homeSummary(latest.expiryItems,latest.inbox);
      const left=new Set(quickRows.map(x=>x.kind+":"+x.id));
      failed=failed||snapshot.some(x=>left.has(x.kind+":"+x.id));
     }else drawQuick();
     if(dialog.open){
      if(!latest)quickFeedback("Не удалось обновить список. Проверь подключение и повтори попытку.");
      else if(failed)quickFeedback("Часть уведомлений осталась непрочитанной. Попробуй ещё раз.");
      const next=$("staff-quick-list").querySelectorAll?.(".staff-quick-read")||[];
      const focus=next[Math.min(index,next.length-1)]||($("staff-quick-read-all").disabled?$("staff-quick-close"):$("staff-quick-read-all"));
      focus.focus?.({preventScroll:true});
     }
    }
   }
  }
 }
 function openQuick(){if(!can("read"))return;const d=$("staff-quick-dialog");if(d.open){closeQuick();return;}const rect=$("staff-inbox-launch").getBoundingClientRect?.();if(rect&&d.style){const w=window.innerWidth||360,h=window.innerHeight||640;d.style.setProperty("--quick-top",Math.max(8,Math.min(rect.bottom+8,h*.28))+"px");d.style.setProperty("--quick-right",Math.max(8,w-( $("profile-launch").getBoundingClientRect?.()?.right||rect.right))+"px");}quickFeedback();drawQuick();d.showModal();$("staff-inbox-launch").setAttribute("aria-expanded","true");}
 function focusNotice(d,kind,id){if(noticeTarget?.kind===kind&&String(noticeTarget.id)===String(id)){d.className+=" staff-notice-target";noticeTarget=null;return true;}return false;}
 async function expiry(){
 if(!switchTab("expiry"))return;const load=++noticeLoad,e=windowEpoch,root=$("staff-overview");root.replaceChildren(el("p","Загружаем уведомления…"));
 const [r,inbox]=await Promise.all([rpc("expiry"),getInbox(inboxUnreadOnly)]);if(load!==noticeLoad||!stillOpen(e)||tab!=="expiry")return;homeSummary(r,inbox);if(inbox)noticeSyncPending=false;
 root.replaceChildren(el("h3","Уведомления"));let focused=null;const view=select([["new","Непрочитанные"],["all","Все последние"]]);view.value=inboxUnreadOnly?"new":"all";view.addEventListener("change",()=>{inboxUnreadOnly=view.value==="new";safe(expiry);});root.append(field("Показать",view));
 if(!inbox)root.append(el("p","Общие уведомления пока недоступны. Истечение наказаний работает."));
 const items=inbox?.items||[],ids=items.filter(x=>!x.read_at).map(x=>x.id);
 if(ids.length)root.append(button("Отметить показанные прочитанными",async()=>{await rpc("inbox_read",{p_ids:ids});await refresh();if(stillOpen(e)&&tab==="expiry")await expiry();}));
 for(const x of items){const d=el("div"),actions=el("div"),feedback=el("p");d.className="staff-record"+(!x.read_at?" staff-notice-new":"");if(focusNotice(d,"inbox",x.id))focused=d;actions.className="staff-notice-actions";feedback.className="staff-feedback";feedback.setAttribute("role","status");d.append(el("strong",noticeTitle(x)),el("p","От: "+x.author),el("p","Кому: "+(x.action==="roster"?"Офицерам и разработчику":x.reply_to|| (x.person_id?"Офицерам с доступом":"Получателю уведомления"))),el("p",(x.nick?(x.action==="roster"?"Участник: ":"Личное дело: ")+x.nick+(x.rank?" · "+x.rank:"")+" · ":"")+fmt(x.created_at)));
 if(x.context_body){const context=el("p",x.context_body);context.className="staff-notice-context";d.append(el("small","Исходная запись"),context);}
 if(typeof x.body==="string"){const body=el("p",x.body);body.className="staff-notice-body";d.append(el("small",x.action==="roster"&&x.operation==="delete"?"Причина исключения":x.action.startsWith("close:")?"Причина решения":"Текст сообщения"),body);}else if(x.action.startsWith("add:")||x.action.startsWith("close:"))d.append(el("small","Полный текст пока недоступен. Откройте личное дело."));
 if(x.record_id&&x.person_id&&can("comment")){const reply=el("div"),t=el("textarea");reply.className="staff-notice-reply";reply.hidden=true;t.maxLength=2000;t.placeholder="Текст ответа";t.setAttribute("aria-label","Ответ на уведомление");const toggle=el("button","Ответить");toggle.type="button";toggle.addEventListener("click",()=>{if(!stillOpen(e)||tab!=="expiry"||!can("comment"))return;reply.hidden=!reply.hidden;if(!reply.hidden)t.focus?.();});actions.append(toggle);const send=button("Отправить",async()=>{if(!stillOpen(e)||tab!=="expiry"||!can("comment"))return;const body=t.value.trim();if(!body||body.length>2000)throw Error("Введите ответ от 1 до 2000 символов.");await rpc("add",{p_person:x.person_id,p_kind:"comment",p_body:body,p_parent:x.record_id});t.value="";reply.hidden=true;if(stillOpen(e)&&tab==="expiry")feedback.textContent="Ответ отправлен и сохранён в личном деле.";},feedback);reply.append(t,send);d.append(actions,reply,feedback);}else d.append(actions,feedback);
 if(!x.read_at)actions.append(button("Прочитано",async()=>{await rpc("inbox_read",{p_ids:[x.id]});await refresh();if(stillOpen(e)&&tab==="expiry")await expiry();},feedback));if(x.person_id)actions.append(button("Личное дело",async()=>{if(can("read"))await dossier(x.person_id);},feedback));root.append(d);}

 if(r.length)root.append(el("h4","Истёкшие наказания"));
 for(const x of r){const d=el("div");d.className="staff-record staff-notice-new";if(focusNotice(d,"expiry",x.id))focused=d;d.append(el("strong","Срок истёк: "+kinds[x.kind]),el("p",x.nick+" · "+fmt(x.ends_at)),button("Прочитано",async()=>{await rpc("ack",{p_record:x.id});await refresh();if(stillOpen(e)&&tab==="expiry")await expiry();}));root.append(d);}
 if(focused)focused.scrollIntoView?.({block:"nearest"});if(noticeTarget){root.append(el("small","Выбранное уведомление больше не находится в списке непрочитанных. Переключитесь на все последние."));noticeTarget=null;}
 if(!r.length&&!items.length&&inbox)root.append(el("p","Нет уведомлений по выбранному фильтру."));if(inbox)root.append(el("small",demo()?"Тестовые уведомления · только в этой вкладке.":"До 100 записей за раз. Непрочитанные сохраняются на сервере."));
 }
 function auditCategory(x){if(x.action==="roster")return "roster";const k=x.kind||x.detail?.kind||x.action.split(":")[1];if(x.action.startsWith("close:"))return "close";if(["note","comment"].includes(k))return "notes";if(["warning","ban","mute"].includes(k))return "discipline";if(["review","tag"].includes(k))return "review";if(["promote","demote","exclude","rank"].includes(k))return "career";if(["leave","exemption"].includes(k))return "absence";return "admin";}
 function auditCard(x,e){const d=el("article"),head=el("div"),badge=el("strong",x.action.startsWith("add:")?(kinds[x.kind||x.action.slice(4)]||actionName(x.action)):x.action.startsWith("close:")?(states[x.action.slice(6)]||actionName(x.action)):actionName(x.action,x)),when=el("small",new Date(x.created_at).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}));d.className="staff-audit-card";head.className="staff-audit-head";badge.className="staff-audit-badge audit-"+auditCategory(x);head.append(badge,when);const route=el("div");route.className="staff-audit-route";const from=el("span");from.append(el("small","Автор"),el("strong",x.author));route.append(from);if(x.nick){const to=el("span");to.append(el("small","Игрок"),el("strong",x.nick));route.append(to);}d.append(head,route);if(x.action.startsWith("close:")&&x.kind)d.append(el("small","Тип записи: "+(kinds[x.kind]||x.kind)));if(x.parent_author)d.append(el("small","Ответ на запись: "+x.parent_author));
 const body=x.action.startsWith("close:")||x.action==="roster"?x.detail?.reason||x.body:x.body;if(typeof body==="string"&&body){const content=el("div");content.className="staff-audit-text";content.append(el("small",x.action.startsWith("close:")||x.action==="roster"?"Причина решения":"Текст записи"),el("p",body));d.append(content);}else if(x.action.startsWith("add:"))d.append(el("small","Текст доступен в личном деле."));
 if(x.person_id)d.append(button("Личное дело",async()=>{if(stillOpen(e)&&tab==="audit"&&can("audit"))await dossier(x.person_id);}));return d;}
 async function audit(){if(!can("audit")||!switchTab("audit"))return;const g=generation,e=windowEpoch,root=$("staff-overview");root.replaceChildren(el("p","Загружаем журнал…"));let r,events,partial=false;try{[r,events]=await Promise.all([rpc("audit"),rpc("actions").catch(()=>{partial=true;return [];})]);if(!Array.isArray(r)||!Array.isArray(events))throw Error("Некорректные данные журнала.");}catch{if(g===generation&&stillOpen(e)&&can("audit")&&tab==="audit")root.replaceChildren(el("p","Не удалось загрузить журнал."),button("Повторить",()=>audit()));return;}if(g!==generation||!stillOpen(e)||!can("audit")||tab!=="audit")return;
 const eventMap=new Map(events.map(x=>[String(x.event_id),x]));const rows=r.map(x=>{const event=eventMap.get(String(x.id));return {...x,nick:x.nick||x.detail?.nick,kind:event?.kind||x.detail?.kind,body:event?.body,parent_author:event?.parent_author,mine:AccountsCore.isCurrentActor?.(x.actor)===true||event?.mine===true};}).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||Number(b.id)-Number(a.id));
 root.replaceChildren(el("h3","Журнал офицеров"));if(partial)root.append(el("p","Дополнительные сведения о действиях недоступны. Основной журнал загружен."),button("Обновить журнал",()=>audit()));
 const tools=el("div");tools.className="staff-audit-tools";const search=inp("search"),category=select([["","Все действия"],["notes","Заметки и комментарии"],["discipline","Наказания"],["review","Рассмотрение и отметки"],["career","Кадровые решения"],["absence","Отсутствие"],["close","Закрытия и решения"],["admin","Управление и права"],["roster","Состав полка"]]),scope=select([["all","Все офицеры"],["mine","Только мои действия"]]),list=el("div"),count=el("small");search.placeholder="Ник игрока или офицера";search.setAttribute("aria-label","Поиск по нику игрока или офицера");const filters=el("div");filters.className="staff-audit-selects";filters.append(field("Действие",category),field("Автор",scope));tools.append(search,filters,button("Сбросить фильтры",async()=>{search.value="";category.value="";scope.value="all";clearTimeout(auditTimer);limit=30;draw();}));count.className="staff-audit-count";root.append(tools);
 if(access.owner&&AccessCore.getRole()==="owner"&&!demo()){const admin=detail("Управление журналом"),feedback=el("p");admin.className="staff-audit-admin";feedback.setAttribute("role","status");admin.append(el("p","Очистка скрывает старые события из общего журнала для всех. Личные дела, уведомления и действия офицеров сохраняются."),button("Очистить журнал",async()=>{if(!stillOpen(e)||tab!=="audit"||!access.owner||AccessCore.getRole()!=="owner"||!window.confirm("Очистить общий журнал для всех? История личных дел и уведомления сохранятся."))return;await rpc("audit_clear");if(stillOpen(e)&&tab==="audit")await audit();},feedback),feedback);root.append(admin);}
 root.append(count,list);let limit=30;function draw(){if(!stillOpen(e)||tab!=="audit"||!can("audit"))return;list.replaceChildren();const q=search.value.trim().toLocaleLowerCase("ru"),shown=rows.filter(x=>(!category.value||auditCategory(x)===category.value)&&(scope.value!=="mine"||x.mine)&&(!q||((x.nick||"")+" "+x.author).toLocaleLowerCase("ru").includes(q)));count.textContent="Показано "+Math.min(limit,shown.length)+" из "+shown.length;let day=null;for(const x of shown.slice(0,limit)){const date=new Date(x.created_at).toLocaleDateString("ru-RU");if(date!==day){day=date;const today=new Date(),yesterday=new Date();yesterday.setDate(today.getDate()-1);const label=date===today.toLocaleDateString("ru-RU")?"Сегодня":date===yesterday.toLocaleDateString("ru-RU")?"Вчера":date;const title=el("h4",label===date?date:label+" · "+date);title.className="staff-audit-day";list.append(title);}list.append(auditCard(x,e));}if(!shown.length)list.append(el("p",rows.length?"Нет событий по выбранным фильтрам.":"Журнал пуст."));if(shown.length>limit)list.append(button("Показать ещё",async()=>{limit+=30;draw();}));}
 let auditTimer;for(const [control,event] of [[search,"input"],[category,"change"],[scope,"change"]])control.addEventListener(event,()=>{clearTimeout(auditTimer);limit=30;if(event==="input")auditTimer=setTimeout(draw,150);else draw();});draw();}

 function ownerAllowed(){return access.owner&&AccessCore.getRole()==="owner"&&permitted()&&$("staff-owner-dialog").open;}
 function ownerLeave(){return !ownerBusy&&(!ownerDirty||window.confirm("Закрыть без сохранения изменений?"));}
 function ownerMessage(t){$("staff-owner-status").textContent=t;}
 function ownerHeading(t){$("staff-owner-title").textContent=t;}
 function ownerButton(t,fn){return button(t,fn,$("staff-owner-status"));}
 function ownerScreen(title,children){if(!ownerAllowed())return;ownerHeading(title);$("staff-owner-body").replaceChildren(...children);$("staff-owner-refresh").hidden=true;}
 function ownerBack(){if(!ownerLeave())return;ownerDirty=false;ownerRevision++;ownerRender();}
 function ownerForm(title,context,content,submit,saveLabel="Сохранить"){
 if(!ownerAllowed())return;const revision=++ownerRevision,epoch=ownerEpoch;ownerDirty=false;const form=el("div");form.className="staff-form";form.append(...content);form.addEventListener("input",()=>{ownerDirty=true;});form.addEventListener("change",()=>{ownerDirty=true;});const actions=el("div");actions.className="staff-editor-actions";
 const back=ownerButton("Назад",async()=>ownerBack());const save=ownerButton(saveLabel,async()=>{if(!ownerAllowed()||revision!==ownerRevision||ownerBusy)return;ownerBusy=true;back.disabled=true;try{await submit();}finally{if(epoch===ownerEpoch){ownerBusy=false;back.disabled=false;}}if(!ownerAllowed()||epoch!==ownerEpoch||revision!==ownerRevision)return;ownerDirty=false;await owner("Изменения сохранены.");});save.className="staff-save";actions.append(back,save);ownerScreen(title,[el("p",context),form,actions]);
 }
 function ownerListRow(title,subtitle,label,onClick,verified=false){const row=el("div"),info=el("div"),small=el("small",subtitle);row.className="owner-list-row";if(verified)small.className="owner-verified";info.append(el("strong",title),small);row.append(info,ownerButton(label,onClick));return row;}
 function accountInfo(u){const p=ownerData.personnel.find(x=>x.id===u.person_id);return {p,description:u.owner?"Владелец приложения":!p?"Не подтверждён":!p.active?"Вне состава · доступ закрыт":p.nick+" · "+p.rank+" · "+(u.grants.length?"Офицерский доступ":"Без офицерского доступа")};}
 function accountPage(u){
 if(!ownerAllowed())return;const {p,description}=accountInfo(u),actions=el("div");actions.className="owner-controls";const back=ownerButton("← К пользователям",async()=>ownerBack());const items=[back,el("h3",u.nick),el("p",description)];
 if(u.owner){items.push(el("p","Полные права владельца. Изменить их здесь нельзя."));ownerScreen("Аккаунт",items);return;}
 if(!p)actions.append(ownerButton("Подтвердить личность",async()=>confirmPage(u)));else actions.append(ownerButton("Офицерские права",async()=>staffRightsPage(u,p)),ownerButton("Отменить подтверждение",async()=>unlinkPage(u,p)));
 actions.append(ownerButton("Обычные функции",async()=>ordinaryPage(u)));
 items.push(actions,el("p","Обычные функции — статистика и возможности приложения. Офицерские права — доступ к закрытым личным делам и управлению полком."));ownerScreen("Аккаунт",items);
 }
 function confirmPage(u){
 const options=[["","Выберите игрока"],...ownerData.personnel.filter(p=>p.active&&!ownerData.accounts.some(a=>a.person_id===p.id)).map(p=>[p.id,p.nick+" · "+p.rank])],person=select(options),code=inp();code.placeholder="12 символов из профиля";code.maxLength=12;code.autocomplete="off";const checked=inp("checkbox");const check=field("Лично узнал человека в Discord",checked);check.className="owner-checks";
 ownerForm("Подтвердить личность","Аккаунт: "+u.nick,[el("p","Узнайте игрока в голосе Discord. Выберите его настоящий игровой ник и введите код, который он назвал."),field("Игровой ник",person),field("Код подтверждения",code),check],async()=>{if(!person.value||!checked.checked||!(/^[a-f0-9]{12}$/i.test(code.value.trim())))throw Error("Выберите игрока, введите 12 символов кода и отметьте личное подтверждение.");await rpc("confirm",{p_user:u.user_id,p_person:person.value,p_code:code.value});},"Подтвердить");
 }
 function rightsChecks(labels,selected){const root=el("div"),boxes=[];root.className="owner-checks";for(const [id,title] of Object.entries(labels)){const c=inp("checkbox");c.checked=selected.includes(id);boxes.push([id,c]);root.append(field(title,c));}return {root,boxes,values:()=>boxes.filter(x=>x[1].checked).map(x=>x[0])};}
 function staffRightsPage(u,p){
 const checks=rightsChecks(grants,u.grants),mode=select([["custom","Выбрать вручную"],["default","По званию"],["none","Закрыть офицерский доступ"]]);mode.value=u.custom_grants===null?"default":u.custom_grants?.length===0?"none":"custom";checks.root.hidden=mode.value!=="custom";mode.addEventListener("change",()=>{checks.root.hidden=mode.value!=="custom";});const tip=el("p","По званию — стандартные права. Вручную — только отмеченные функции. Закрыть доступ — сохраняет подтверждение личности, но убирает все офицерские права. Добавление и удаление состава назначаются независимо; управление старшими званиями доступно только владельцу.");
 ownerForm("Офицерские права",u.nick+" · "+p.rank,[field("Как назначить доступ",mode),tip,checks.root],async()=>{let value=mode.value==="default"?null:mode.value==="none"?[]:checks.values();if(value?.length&&!value.includes("read"))throw Error("Для служебных действий включите «Просмотр личных дел».");await rpc("set_grants",{p_user:u.user_id,p_grants:value});});
 }
 function ordinaryPage(u){const base=ownerData.ordinary.find(x=>x.user_id===u.user_id);if(!base){ownerMessage("Не удалось загрузить обычные права аккаунта.");return;}const checks=rightsChecks(AccessCore.labels,base.permissions);ownerForm("Обычные функции",u.nick,[el("p","Отметьте доступные функции приложения. Это не меняет офицерские права."),checks.root],async()=>OwnerCore.save(u.user_id,checks.values()));}
 function unlinkPage(u,p){const why=el("textarea");why.placeholder="Причина";why.maxLength=2000;const confirm=inp("checkbox");ownerForm("Отменить подтверждение",u.nick+" · "+p.nick,[el("p","Аккаунт останется зарегистрированным, но потеряет привязку к игроку и все офицерские права. Для восстановления нужен новый код."),field("Причина (необязательно)",why),field("Я подтверждаю отмену",confirm)],async()=>{if(!confirm.checked)throw Error("Подтвердите отмену.");await rpc("unlink",{p_user:u.user_id,p_reason:why.value.trim()||"Без комментария"});},"Отменить подтверждение");}
 function rosterPage(p){const nick=inp(),rank=select(ranks.map(x=>[x,x])),why=el("textarea");nick.value=p?.nick||"";rank.value=p?.rank||ranks[0];why.maxLength=2000;ownerForm(p?"Изменить участника":"Добавить участника",p?.nick||"Новая запись служебного состава",[field("Игровой ник",nick),field("Звание",rank),field("Причина изменения (необязательно)",why),el("p","Изменение звания или состояния приостанавливает офицерские права до повторной настройки владельцем. Актуальный состав таблицы обновляется после синхронизации. Замеры остаются прежними.")],async()=>{if(!nick.value.trim())throw Error("Укажите ник.");await rpc("roster_update",{p_person:p?.id||null,p_nick:nick.value.trim(),p_rank:rank.value,p_active:p?.active!==false,p_reason:why.value.trim()||"Без комментария"});await refresh();});}
 function ownerRender(){
 if(!ownerAllowed()||!ownerData)return;ownerRevision++;ownerDirty=false;ownerHeading("Управление пользователями");$("staff-owner-refresh").hidden=false;
 const nav=el("div"),search=inp("search"),list=el("div"),counts=el("p");nav.className="owner-controls";counts.className="owner-caption";search.placeholder="Поиск по нику";search.value=ownerSearch;
 for(const [id,title] of [["accounts","Аккаунты"],["roster","Состав полка"]]){const b=ownerButton(title,async()=>{ownerPage=id;ownerSearch="";ownerFilter="all";ownerRender();});b.setAttribute("aria-pressed",String(ownerPage===id));nav.append(b);}
 const filter=select(ownerPage==="accounts"?[["all","Все аккаунты"],["pending","Без подтверждения"],["confirmed","Подтверждённые"],["staff","С офицерскими правами"]]:[["all","Весь состав"],["staff","Офицерский состав"]]);filter.value=ownerFilter;
 function draw(){if(!ownerAllowed()||!ownerData)return;list.replaceChildren();const q=ownerSearch.trim().toLocaleLowerCase("ru");let total=0;if(ownerPage==="accounts"){for(const u of ownerData.accounts){const {p,description}=accountInfo(u);if(q&&!(u.nick+" "+(p?.nick||"")).toLocaleLowerCase("ru").includes(q))continue;if(ownerFilter==="pending"&&(p||u.owner)||ownerFilter==="confirmed"&&!(p||u.owner)||ownerFilter==="staff"&&!u.grants.length)continue;total++;const row=ownerListRow(u.nick,description,u.owner?"Открыть":!p?"Подтвердить":"Управлять",async()=>!p&&!u.owner?confirmPage(u):accountPage(u),!!p||u.owner);if(!p&&!u.owner)row.append(ownerButton("Права",async()=>ordinaryPage(u)));list.append(row);}}
 else{for(const p of ownerData.personnel){if(q&&!p.nick.toLocaleLowerCase("ru").includes(q))continue;if(ownerFilter==="staff"&&(!p.active||ranks.indexOf(p.rank)<2))continue;total++;list.append(ownerListRow(p.nick,p.rank+(p.active?"":" · Вне полка"),"Изменить",async()=>rosterPage(p)));}}counts.textContent="Найдено: "+total;if(!total)list.append(el("p","Ничего не найдено."));}
 search.addEventListener("input",()=>{ownerSearch=search.value;draw();});filter.addEventListener("change",()=>{ownerFilter=filter.value;draw();});const root=$("staff-owner-body");const searchField=field("Поиск",search),filterField=field("Показать",filter);searchField.className="staff-search";filterField.className="staff-search";root.replaceChildren(nav,searchField,filterField,counts);if(ownerPage==="roster")root.append(ownerButton("+ Добавить участника",async()=>rosterPage(null)));root.append(list);draw();
 }
 async function owner(message=""){
 if(!ownerAllowed()||ownerBusy)return;const e=ownerEpoch,revision=++ownerRevision;ownerMessage("Загрузка…");const [d,ordinary]=await Promise.all([rpc("owner_data"),OwnerCore.list()]);if(e!==ownerEpoch||revision!==ownerRevision||!ownerAllowed())return;ownerData={...d,ordinary};ownerRender();ownerMessage(message||"");
 }
 async function safe(fn){try{await fn();}catch(e){$("staff-status").textContent=e.message;$("staff-owner-status").textContent=e.message;}}
 async function init(){rosterAddButton=button("+ Добавить участника",async()=>addRosterForm());rosterAddButton.hidden=true;$("staff-picker").append(rosterAddButton);$("roster-add-main")?.addEventListener("click",()=>safe(async()=>{if(!canRosterAdd()||!openWindow("staff-dialog",$("roster-add-main")))return;switchTab("cases");resetCase();fillPeople();addRosterForm($("roster-add-main"));}));await refresh();initIdentity();$("staff-owner").addEventListener("click",()=>{if(access.owner&&permitted()&&openWindow("staff-owner-dialog",$("staff-owner"))){ownerPage="accounts";ownerSearch="";ownerFilter="all";safe(owner);}});$("staff-owner-close").addEventListener("click",()=>closeWindow("staff-owner-dialog",false));$("staff-owner-dialog").addEventListener("cancel",e=>{if(!ownerLeave())e.preventDefault();});$("staff-owner-dialog").addEventListener("close",()=>{ownerEpoch++;ownerRevision++;ownerData=null;ownerBusy=false;ownerDirty=false;$("staff-owner-body").replaceChildren();$("staff-owner-status").textContent="";ownerReturn?.focus?.();ownerReturn=null;});$("staff-owner-refresh").addEventListener("click",()=>{if(ownerLeave())safe(owner);});$("staff-person").addEventListener("change",()=>safe(()=>dossier($("staff-person").value)));let peopleSearchTimer;$("staff-search").addEventListener("input",()=>{clearTimeout(peopleSearchTimer);peopleSearchTimer=setTimeout(()=>{if($("staff-dialog").open&&can("read"))fillPeople();},150);});$("staff-cases").addEventListener("click",()=>safe(()=>dossier(selected||$("staff-person").value)));$("staff-center").addEventListener("click",()=>{if(can("read")&&openWindow("staff-dialog",$("staff-center"))){resetCase();fillPeople();feedFilter="";feedMine="all";feedSearch="";feedLimit=30;safe(feed);}});$("staff-inbox-launch").addEventListener("click",openQuick);$("staff-quick-close").addEventListener("click",closeQuick);$("staff-quick-dialog").addEventListener("close",()=>{if(!$("staff-quick-dialog").open){$("staff-quick-list").replaceChildren();$("staff-inbox-launch").setAttribute("aria-expanded","false");}});$("staff-quick-dialog").addEventListener("click",event=>{if(event.target!==$("staff-quick-dialog"))return;const r=event.target.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeQuick();});$("staff-quick-read-all").addEventListener("click",()=>readQuick());$("staff-quick-all").addEventListener("click",()=>openFullNotice());$("staff-quick-cases").addEventListener("click",()=>{if(!can("read")){closeQuick();return;}closeQuick();if(openWindow("staff-dialog",$("staff-inbox-launch"))){resetCase();fillPeople();feedFilter="";feedMine="all";feedSearch="";feedLimit=30;safe(feed);}});$("staff-feed").addEventListener("click",()=>safe(feed));$("staff-dialog-close").addEventListener("click",()=>closeWindow("staff-dialog",false));$("staff-dialog").addEventListener("cancel",e=>{if(editorOpen){e.preventDefault();discardEditor();}});$("staff-dialog").addEventListener("close",()=>{noticeTarget=null;discardEditor(true);windowEpoch++;resetCase();$("staff-overview").replaceChildren();feedSearch="";feedFilter="";feedMine="all";feedLimit=30;showStatus("");const target=returnFocus;returnFocus=null;if(target?.isConnected)target.focus?.({preventScroll:true});});$("staff-back").addEventListener("click",()=>{resetCase();fillPeople();});$("staff-refresh").addEventListener("click",()=>safe(async()=>{await refresh();if(can("read")){if(tab==="feed")await feed();else if(tab==="active")await active();else if(tab==="expiry")await expiry();else if(tab==="audit")await audit();else await dossier(selected||$("staff-person").value);}}));$("staff-active").addEventListener("click",()=>safe(active));$("staff-expiry").addEventListener("click",()=>safe(expiry));$("staff-audit").addEventListener("click",()=>safe(audit));window.addEventListener("offline",()=>{generation++;clear();});if(typeof SchedulerCore!=="undefined"){SchedulerCore.register("staff.refresh",{run:refresh,interval:30000,priority:1,allowed:permitted,resume:true});document.addEventListener("access-state-change",()=>{if(!permitted()){generation++;clear();}else SchedulerCore.trigger("staff.refresh");});}else{window.addEventListener("online",refresh);document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh();});setInterval(()=>{if(!document.hidden)refresh();},30000);}}
 function disable(){disabled=true;generation++;try{clear();}catch{access={grants:[]};setPeople([]);selected=null;syncRosterButton();for(const id of ["staff-center","staff-owner","staff-identity","staff-filter-wrap","staff-inbox-launch"])try{$(id).hidden=true;}catch{}}}
 function previewRoster(members){
 if(!demo())return members;
 const keys=new Set(),existingByKey=new Map(demoPeople.map(p=>[RosterCore.nickKey(p.nick),p]));
 for(const member of members){
   const key=RosterCore.nickKey(member.nick);keys.add(key);
   if(demoDeleted.has(key))continue;
   const existing=existingByKey.get(key);
   if(existing){
    if(!existing.localRank&&!existing.rosterLocal)existing.rank=member.rank;
    existing.profile_url=member.profile_url;existing.rosterCopy=true;
   }else demoPeople.push({id:"demo-roster-"+(++demoSeq),nick:member.nick,rank:member.rank,profile_url:member.profile_url,active:true,marks:[],rosterCopy:true});
 }
 // Keep the officer picker usable even when the roster section has never opened.
 for(let i=demoPeople.length-1;i>=0;i--){
  const p=demoPeople[i];
  if(p.rosterCopy&&!p.rosterLocal&&!keys.has(RosterCore.nickKey(p.nick)))demoPeople.splice(i,1);
 }
 if(can("read")){
  setPeople(demoList());
  if($("staff-dialog").open&&!$("staff-picker").hidden)fillPeople();
 }
 return demoPeople.filter(p=>p.rosterLocal||(p.rosterCopy&&keys.has(RosterCore.nickKey(p.nick))&&!demoDeleted.has(RosterCore.nickKey(p.nick)))).map(p=>({id:p.id,nick:p.nick,rank:p.rank,active:p.active,profile_url:RosterCore.profileUrl(p.nick,p.profile_url)}));
 }
 function canViewSystem(){return realOwner()||(can("read")&&(demo()||(access.link?.active===true&&["Офицер","Заместитель командира","Командир"].includes(access.link.rank))));}
 function markLegend(){
  if(!can("read"))return [];
  return Object.entries(marks).map(([key,symbol])=>({key,symbol,label:kinds[key]}));
 }
 return Object.freeze({init,decorate,rememberRoster,matches,disable,previewRoster,canViewSystem,markLegend});
})();
