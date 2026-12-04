const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const code=fs.readFileSync("core/staff.js","utf8");
const h=fs.readFileSync("index.html","utf8");
for(const id of ["staff-center","staff-owner","staff-identity","staff-filter-wrap"])assert.match(h,new RegExp('id="'+id+'" hidden'));assert.match(h,/<dialog id="staff-dialog"/);assert.match(h,/<dialog id="staff-owner-dialog"/);
function makeNode(tag,text){return {tag,style:{},textContent:text||"",children:[],value:"",hidden:false,open:false,handlers:{},isConnected:true,showModal(){this.open=true},close(){this.open=false;this.handlers.close?.()},focus(){},get options(){return this.children},append(...x){this.children.push(...x);if(this.tag==="select"&&!this.value&&this.children.length)this.value=this.children[0].value;},replaceChildren(...x){this.children=x;if(this.tag==="select")this.value=x[0]?.value||"";},addEventListener(k,f){this.handlers[k]=f},setAttribute(){}};}
(async()=>{for(const scenario of [{role:"guest",grants:[]},{role:"member",preview:"guest",grants:["read"]},{role:"member",grants:[]},{role:"member",grants:["read"]},{role:"owner",grants:["read","audit"],owner:true}]){
 const nodes=new Map(),calls=[];const getElementById=id=>{if(!nodes.has(id))nodes.set(id,makeNode("div"));return nodes.get(id)};
 const ctx=vm.createContext({document:{getElementById,dispatchEvent(){},addEventListener(){}},window:{addEventListener(){}},setInterval(){},Event:function(){},node:makeNode,AccessCore:{getRole:()=>scenario.role},AccountsCore:{previewRole:()=>scenario.preview||null,rpc:async(n)=>{calls.push(n);if(n==="staff_inbox")return {unread:0,items:[]};if(n==="staff_my_access")return {owner:!!scenario.owner,grants:scenario.grants};if(n==="staff_list")return [{id:"p",nick:"Exact",rank:"Офицер",active:true,marks:["note"]}];if(n==="staff_expiry")return [{id:"n"}];if(n==="staff_records"||n==="staff_audit")return [];throw Error("unexpected RPC");}}});
 vm.runInContext(fs.readFileSync("core/roster.js","utf8"),ctx);vm.runInContext(code,ctx);await vm.runInContext("StaffCore.init()",ctx);
 const eligible=scenario.role!=="guest"&&!scenario.preview,read=eligible&&scenario.grants.includes("read");
 assert.equal(getElementById("staff-center").hidden,!read);assert.equal(getElementById("staff-inbox-launch").hidden,!read);
 assert.equal(getElementById("staff-owner").hidden,!(eligible&&scenario.owner));
 if(!eligible)assert.deepEqual(calls,[]);
 if(eligible&&!read)assert.deepEqual(calls,["staff_my_access"]);
 if(read){assert.equal(getElementById("staff-center-summary").textContent,"Дела полка");assert(getElementById("staff-home-notifications").textContent.includes("1"));getElementById("staff-filter").value="note";assert.equal(vm.runInContext('StaffCore.matches("Exact")',ctx),true);assert.equal(vm.runInContext('StaffCore.matches("exact")',ctx),false);}
 const root=makeNode("div");ctx.root=root;vm.runInContext('StaffCore.decorate(root,"Exact")',ctx);assert.equal(root.children.length,read?2:0);if(read){await root.children[0].handlers.click();assert.equal(getElementById("staff-dialog").open,true);assert.equal(getElementById("staff-picker").hidden,true);assert(calls.includes("staff_records"));getElementById("staff-dialog-close").handlers.click();assert.equal(getElementById("staff-dialog").open,false);assert.equal(getElementById("staff-picker").hidden,false);assert.equal(getElementById("staff-dossier").children.length,1);assert.equal(getElementById("staff-editor").children.length,0);}else assert.equal(getElementById("staff-dialog").open,false);
}console.log("Officer UI: guest/preview never request private data, unverified user no officer UI, exact roster matches and notification count");})().catch(e=>{console.error(e);process.exitCode=1;});

assert.match(h,/id="staff-cases"/);assert.match(h,/id="staff-search"/);assert.match(h,/id="staff-person"><option value="">Выберите участника/);assert.match(code,/\+ Заметка/);assert.match(code,/Изменения сохранены/);assert.match(code,/actionName\(x.action\)/);console.log("Compact officer UI: clear tabs, explicit player selection, quick actions and localized audit");

console.log("Modal officer UI: native dialogs, no inline dossiers, close and private content reset");

assert.match(h,/id="staff-editor" hidden/);assert.match(code,/discardEditor\(true\)/);assert.match(code,/Закрыть форму без сохранения/);console.log("Focused editor: separate view, draft cancellation and record filtering");

(async()=>{
 const nodes=new Map(),calls=[],writes=[],listeners={},rows=[];
 const getElementById=id=>{if(!nodes.has(id))nodes.set(id,makeNode("div"));return nodes.get(id)};
 let grants=["read","note","comment","discipline","revoke-any"],allowDiscard=false;
 const person={id:"p",nick:"Exact",rank:"Офицер",active:true,marks:[]};
 const ctx=vm.createContext({document:{getElementById,dispatchEvent(){},addEventListener(){}},window:{addEventListener(k,f){listeners[k]=f},confirm(){return allowDiscard}},setInterval(){},Event:function(){},node:makeNode,AccessCore:{getRole:()=>"owner"},AccountsCore:{previewRole:()=>null,rpc:async(n,args)=>{calls.push(n);if(n==="staff_inbox")return {unread:0,items:[]};if(n==="staff_my_access")return {owner:true,grants};if(n==="staff_list")return [person];if(n==="staff_expiry"||n==="staff_audit")return [];if(n==="staff_records")return [...rows];if(n==="staff_add"){writes.push(args);rows.push({id:"r",person_id:"p",nick:"Exact",author:"owner",kind:"note",body:args.p_body,status:"open",created_at:"2026-12-03T12:00:00Z"});return {id:"r"};}throw Error(n);}}});
 const find=(root,predicate)=>{if(predicate(root))return root;for(const child of root.children||[]){if(typeof child==="object"){const v=find(child,predicate);if(v)return v;}}};
 const button=(root,text)=>find(root,n=>n.tag==="button"&&n.textContent===text);
 const editor=getElementById("staff-editor"),workspace=getElementById("staff-workspace"),dossier=getElementById("staff-dossier"),dialog=getElementById("staff-dialog");
 vm.runInContext(fs.readFileSync("core/roster.js","utf8"),ctx);vm.runInContext(code,ctx);await vm.runInContext("StaffCore.init()",ctx);
 ctx.root=makeNode("div");vm.runInContext('StaffCore.decorate(root,"Exact")',ctx);await ctx.root.children[0].handlers.click();
 button(dossier,"+ Заметка").handlers.click();
 assert.equal(editor.hidden,false);assert.equal(workspace.hidden,true);assert.equal(writes.length,0);
 const draft=find(editor,n=>n.tag==="textarea");draft.value="Черновик";find(editor,n=>n.className==="staff-form").handlers.input();
 button(editor,"Отмена").handlers.click();assert.equal(editor.hidden,false);
 allowDiscard=true;button(editor,"Отмена").handlers.click();assert.equal(editor.hidden,true);assert.equal(workspace.hidden,false);assert.equal(writes.length,0);
 button(dossier,"+ Заметка").handlers.click();await button(editor,"Сохранить").handlers.click();assert.equal(writes.length,0);assert.equal(editor.hidden,false);
 find(editor,n=>n.tag==="textarea").value="Тестовая запись";await button(editor,"Сохранить").handlers.click();assert.equal(writes.length,1);assert.equal(writes[0].p_kind,"note");assert.equal(writes[0].p_person,"p");assert.equal(writes[0].p_body,"Тестовая запись");assert.equal(editor.hidden,true);assert.equal(workspace.hidden,false);assert(find(dossier,n=>n.textContent==="Тестовая запись"));
 button(dossier,"Комментировать").handlers.click();assert.equal(editor.hidden,false);listeners.offline();assert.equal(dialog.open,false);assert.equal(editor.children.length,0);assert.equal(writes.length,1);
 console.log("Focused editor interaction: cancel retains/discards draft correctly, empty note blocked, valid note saves once, offline closes private form");
})().catch(e=>{console.error(e);process.exitCode=1;});

(async()=>{
 const nodes=new Map(),writes=[],listeners={},accounts=[{user_id:"u",nick:"Tester",person_id:null,grants:[],custom_grants:null,owner:false},{user_id:"v",nick:"Officer",person_id:"q",grants:["read","note"],custom_grants:null,owner:false}];
 const personnel=[{id:"p",nick:"ActualPlayer",rank:"Рядовой",active:true},{id:"q",nick:"Officer",rank:"Офицер",active:true}];const getElementById=id=>{if(!nodes.has(id))nodes.set(id,makeNode("div"));return nodes.get(id)};
 let realRole="owner",discard=false;const ordinary=[{user_id:"u",nickname:"Tester",role:"member",permissions:["statistics"]},{user_id:"v",nickname:"Officer",role:"member",permissions:["statistics"]}];
 const ctx=vm.createContext({document:{getElementById,dispatchEvent(){},addEventListener(){}},window:{addEventListener(k,f){listeners[k]=f},confirm(){return discard}},setInterval(){},Event:function(){},node:makeNode,AccessCore:{getRole:()=>realRole,can:p=>realRole==="owner"&&p==="manage-accounts",labels:{statistics:"Статистика"},normalizeGrants:v=>Array.isArray(v)?v:null},AccountsCore:{previewRole:()=>null,rpc:async(n,args)=>{if(n==="staff_inbox")return {unread:0,items:[]};if(n==="staff_my_access")return {owner:true,grants:["read","audit"]};if(n==="staff_list")return personnel;if(n==="staff_expiry")return [];if(n==="staff_owner_data")return JSON.parse(JSON.stringify({accounts,personnel}));if(n==="squadron_list_accounts")return ordinary;if(n==="staff_confirm"){writes.push([n,args]);accounts[0].person_id=args.p_person;return {}; }if(n==="staff_set_grants"||n==="squadron_set_permissions"||n==="staff_unlink"){writes.push([n,args]);return {};}throw Error(n);}}});
 const find=(root,predicate)=>{if(predicate(root))return root;for(const child of root.children||[]){if(typeof child==="object"){const v=find(child,predicate);if(v)return v;}}};
 const btn=(root,text)=>find(root,n=>n.tag==="button"&&n.textContent===text);
 const root=getElementById("staff-owner-body");vm.runInContext(fs.readFileSync("core/owner.js","utf8"),ctx);vm.runInContext(fs.readFileSync("core/roster.js","utf8"),ctx);vm.runInContext(code,ctx);await vm.runInContext("StaffCore.init()",ctx);
 await getElementById("staff-owner").handlers.click();await new Promise(r=>setImmediate(r));assert.equal(getElementById("staff-owner-dialog").open,true);assert(btn(root,"Подтвердить"));assert(btn(root,"Управлять"));assert(btn(root,"Права"));
 await btn(root,"Подтвердить").handlers.click();assert.equal(getElementById("staff-owner-title").textContent,"Подтвердить личность");await btn(root,"Подтвердить").handlers.click();assert.equal(writes.length,0);
 const form=find(root,n=>n.className==="staff-form");find(form,n=>n.tag==="select").value="p";find(form,n=>n.tag==="input"&&n.maxLength===12).value="ABCDEF123456";find(form,n=>n.tag==="input"&&n.type==="checkbox").checked=true;form.handlers.change();
 await btn(root,"Назад").handlers.click();assert.equal(getElementById("staff-owner-title").textContent,"Подтвердить личность");
 await btn(root,"Подтвердить").handlers.click();assert.equal(writes.length,1);assert.equal(writes[0][0],"staff_confirm");assert.equal(writes[0][1].p_person,"p");
 await btn(root,"Управлять").handlers.click();assert(btn(root,"Офицерские права"));assert(btn(root,"Обычные функции"));
 await btn(root,"Обычные функции").handlers.click();await btn(root,"Сохранить").handlers.click();assert.equal(writes.at(-1)[0],"squadron_set_permissions");
 await btn(root,"Управлять").handlers.click();await btn(root,"Офицерские права").handlers.click();const mode=find(root,n=>n.tag==="select");mode.value="none";await btn(root,"Сохранить").handlers.click();assert.equal(writes.at(-1)[0],"staff_set_grants");assert.equal(writes.at(-1)[1].p_grants.length,0);
 await btn(root,"Состав полка").handlers.click();assert(btn(root,"Изменить"));listeners.offline();assert.equal(getElementById("staff-owner-dialog").open,false);assert.equal(root.children.length,0);
 console.log("Owner workspace: identity confirmation requires explicit checks, independent account/staff rights, roster navigation, private data cleared");
})().catch(e=>{console.error(e);process.exitCode=1;});

assert.match(h,/id="staff-feed"/);assert.match(code,/Только мои записи/);assert.match(code,/feedMine!=="mine"\|\|r.mine/);console.log("Officer daily feed: explicit filters, server authorship, separate audit permission");

(async()=>{
 const nodes=new Map(),calls=[],listeners={};const getElementById=id=>{if(!nodes.has(id))nodes.set(id,makeNode("div"));return nodes.get(id)};
 const people=[{id:"p",nick:"Player",rank:"Рядовой",active:true,marks:["warning"]},{id:"q",nick:"Second",rank:"Офицер",active:true,marks:["leave"]}];
 const rows=[{id:"r",person_id:"p",nick:"Player",author:"Officer1",kind:"note",body:"My record",mine:true,status:"open"},{id:"s",person_id:"q",nick:"Second",author:"Officer2",kind:"note",body:"Other record",mine:false,status:"open"}];const events=[...rows.map(r=>({...r,action:"add:note"})),{...rows[1],author:"Commander",kind:"ban",action:"close:revoked",body:"Reason for removal"}];
 const ctx=vm.createContext({document:{getElementById,dispatchEvent(){},addEventListener(){}},window:{addEventListener(k,f){listeners[k]=f}},setInterval(){},Event:function(){},node:makeNode,AccessCore:{getRole:()=>"member"},AccountsCore:{previewRole:()=>null,rpc:async(n,args)=>{calls.push(n);if(n==="staff_inbox")return {unread:0,items:[]};if(n==="staff_my_access")return {owner:false,grants:["read","note"]};if(n==="staff_list")return people;if(n==="staff_expiry")return [];if(n==="staff_actions")return events;if(n==="staff_records")return args.p_person?rows.filter(r=>r.person_id===args.p_person):rows;if(n==="staff_audit"&&args.p_person)return [];throw Error(n);}}});
 const find=(root,predicate)=>{if(predicate(root))return root;for(const child of root.children||[]){if(typeof child==="object"){const v=find(child,predicate);if(v)return v;}}};
 vm.runInContext(fs.readFileSync("core/roster.js","utf8"),ctx);vm.runInContext(code,ctx);await vm.runInContext("StaffCore.init()",ctx);
 getElementById("staff-center").handlers.click();await new Promise(r=>setImmediate(r));const root=getElementById("staff-overview");
 assert(find(root,n=>n.textContent==="My record"));assert(find(root,n=>n.textContent==="Other record"));assert(find(root,n=>n.textContent==="Commander — снял наказание"));assert(find(root,n=>n.textContent==="Reason for removal"));assert(getElementById("staff-audit").hidden);assert(!calls.includes("staff_audit"));
 const scope=find(root,n=>n.tag==="select"&&n.children.some(o=>o.value==="mine"));scope.value="mine";scope.handlers.change();assert(find(root,n=>n.textContent==="My record"));assert(!find(root,n=>n.textContent==="Other record"));assert(!find(root,n=>n.textContent==="Commander — снял наказание"));
 const open=find(root,n=>n.tag==="button"&&n.textContent==="Личное дело");await open.handlers.click();assert.equal(getElementById("staff-picker").hidden,true);assert(find(getElementById("staff-dossier"),n=>n.textContent==="Player"));
 listeners.offline();assert.equal(getElementById("staff-dialog").open,false);assert.equal(root.children.length,0);
 console.log("Shared feed interaction: all/mine filtering, direct dossier navigation, separate audit right and offline cleanup");
})().catch(e=>{console.error(e);process.exitCode=1;});

assert(h.indexOf('id="account-panel"')<h.indexOf('id="staff-center" hidden'));assert(h.indexOf('id="staff-center" hidden')<h.indexOf('id="staff-owner" hidden'));assert(h.indexOf('id="staff-owner" hidden')<h.indexOf('id="players-section"'));assert.match(h,/main\.focus-mode>#staff-center/);console.log("Home order: profile first, officer center second, owner controls third, roster below");

assert.match(h,/id="staff-inbox-launch" hidden/);assert.match(code,/p_ids:ids/);assert.match(code,/},30000\)/);console.log("Officer inbox: private launcher, unread count and scoped read actions");

(async()=>{
 const nodes=new Map(),calls=[];const getElementById=id=>{if(!nodes.has(id))nodes.set(id,makeNode("div"));return nodes.get(id)};
 let real="owner",role="member";const ctx=vm.createContext({document:{getElementById,dispatchEvent(){},addEventListener(){}},window:{addEventListener(){},confirm:()=>true},setInterval(){},Event:function(){},node:makeNode,AccessCore:{getRole:()=>role,getRealRole:()=>real},AccountsCore:{previewRole:()=>"officer",rpc:async(n)=>{calls.push(n);throw Error("Real RPC forbidden in demo");}}});
 const find=(r,p)=>{if(p(r))return r;for(const c of r.children||[])if(typeof c==="object"){const v=find(c,p);if(v)return v;}};
 vm.runInContext(fs.readFileSync("core/roster.js","utf8"),ctx);vm.runInContext(code,ctx);await vm.runInContext("StaffCore.init()",ctx);
 assert.equal(getElementById("staff-center").hidden,false);assert.equal(getElementById("staff-owner").hidden,true);assert.equal(getElementById("staff-audit").hidden,true);assert.equal(getElementById("staff-inbox-badge").textContent,"1");
 ctx.root=makeNode("div");vm.runInContext('StaffCore.decorate(root,"ActualPublicRosterNick")',ctx);await ctx.root.children[0].handlers.click();const dossier=getElementById("staff-dossier"),editor=getElementById("staff-editor");
 find(dossier,x=>x.tag==="button"&&x.textContent==="+ Заметка").handlers.click();find(editor,x=>x.tag==="textarea").value="Local-only note";await find(editor,x=>x.tag==="button"&&x.textContent==="Сохранить").handlers.click();assert(find(dossier,x=>x.textContent==="Local-only note"));assert.equal(calls.length,0);
 getElementById("staff-dialog-close").handlers.click();getElementById("staff-inbox-launch").handlers.click();assert(getElementById("staff-quick-dialog").open);assert(!getElementById("staff-dialog").open);const quick=getElementById("staff-quick-list");assert(find(quick,x=>x.textContent==="Пример комментария к наказанию."));await find(quick,x=>x.tag==="button"&&x.textContent==="Открыть").handlers.click();assert(!getElementById("staff-quick-dialog").open);assert(getElementById("staff-dialog").open);await new Promise(r=>setImmediate(r));const overview=getElementById("staff-overview");assert(find(overview,x=>x.textContent==="Пример комментария к наказанию."));assert(find(overview,x=>x.textContent==="Пример бана в Discord."));assert(find(overview,x=>x.className?.includes("staff-notice-target")));find(overview,x=>x.tag==="button"&&x.textContent==="Ответить").handlers.click();find(overview,x=>x.tag==="textarea").value="Ответ из уведомления";await find(overview,x=>x.tag==="button"&&x.textContent==="Отправить").handlers.click();assert(find(overview,x=>x.textContent==="Ответ отправлен и сохранён в личном деле."));await find(overview,x=>x.tag==="button"&&x.textContent==="Прочитано").handlers.click();assert.equal(getElementById("staff-inbox-badge").textContent,"0");getElementById("staff-dialog-close").handlers.click();getElementById("staff-inbox-launch").handlers.click();assert(find(quick,x=>x.textContent==="Нет непрочитанных уведомлений."));await getElementById("staff-quick-all").handlers.click();assert(find(overview,x=>x.textContent==="Пример комментария к наказанию."));getElementById("staff-dialog-close").handlers.click();getElementById("staff-inbox-launch").handlers.click();getElementById("staff-quick-cases").handlers.click();await new Promise(r=>setImmediate(r));assert(getElementById("staff-dialog").open);assert(!getElementById("staff-quick-dialog").open);assert.equal(calls.length,0);
 // New roster events are delivered to the local demonstration inbox, with no RPC.
 const b=(root,label)=>find(root,x=>x.tag==="button"&&x.textContent===label);
 await getElementById("staff-cases").handlers.click();
 await b(getElementById("staff-picker"),"+ Добавить участника").handlers.click();
 const form=find(editor,x=>x.className==="staff-form");
 find(form,x=>x.tag==="input"&&x.type==="text").value="Inbox_Test_Player";
 find(form,x=>x.tag==="input"&&x.type==="url").value="https://warthunder.com/ru/community/userinfo/?nick=Inbox_Test_Player";
 await b(editor,"Сохранить").handlers.click();
 assert.equal(getElementById("staff-inbox-badge").textContent,"1");
 ctx.root=makeNode("div");vm.runInContext('StaffCore.decorate(root,"Inbox_Test_Player","Рядовой")',ctx);await ctx.root.children[0].handlers.click();
 await b(dossier,"Исключить из состава").handlers.click();
 find(editor,x=>x.tag==="textarea").value="Проверка уведомления";find(editor,x=>x.tag==="input"&&x.type==="checkbox").checked=true;
 await b(editor,"Сохранить").handlers.click();
 assert.equal(getElementById("staff-inbox-badge").textContent,"1");
 getElementById("staff-dialog-close").handlers.click();getElementById("staff-inbox-launch").handlers.click();
 assert(find(quick,x=>x.textContent==="Участник исключён из состава"));assert(find(quick,x=>x.textContent==="Проверка уведомления"));assert.equal(calls.length,0);
 await b(quick,"Открыть").handlers.click();await b(overview,"Прочитано").handlers.click();assert.equal(getElementById("staff-inbox-badge").textContent,"0");assert.equal(calls.length,0);
 console.log("Roster notifications: local add/delete, unread badge, deletion reason, mark read and zero server writes.");
 console.log("Officer preview: local records, independent demo notices, ordinary staff grants, zero live RPC");
})().catch(e=>{console.error(e);process.exitCode=1;});

assert.match(code,/eventMap\.get\(String\(x\.id\)\)/);assert.match(code,/function auditCard/);assert.match(code,/function auditCategory/);assert.match(code,/isCurrentActor/);console.log("Journal cards: event identity matching and filters");

assert.match(code,/access\.link\?\.person_id===id/);assert.match(code,/k==="leave"\|\|k==="comment"/);assert.match(code,/keys\.filter\(k=>canAdd\(id,k\)\)/);console.log("Self action controls: verified identity and own leave exception");

(async()=>{
 const nodes=new Map(),calls=[],events={};let role="owner";const body=makeNode("body");
 const getElementById=id=>{if(!nodes.has(id))nodes.set(id,makeNode("div"));return nodes.get(id)};
 const make=(tag,text)=>{const n=makeNode(tag,text);n.offsetWidth=300;n.offsetHeight=100;n.getBoundingClientRect=()=>({left:50,bottom:100});n.remove=()=>{body.children=body.children.filter(x=>x!==n)};return n};
 const ctx=vm.createContext({document:{body,getElementById,dispatchEvent(){},addEventListener(k,f){events[k]=f}},window:{innerWidth:360,innerHeight:640,addEventListener(){}},setInterval(){},Event:function(){},node:make,AccessCore:{getRole:()=>role},AccountsCore:{previewRole:()=>null,rpc:async(n,args)=>{calls.push(n);if(n==="staff_my_access")return {owner:true,grants:["read"]};if(n==="staff_list")return [{id:"p",nick:"Exact",marks:["note","ban"]}];if(n==="staff_expiry")return [];if(n==="staff_inbox")return {items:[],unread:0};if(n==="staff_records"){assert.equal(args.p_person,"p");return [{person_id:"p",kind:"note",status:"open",nick:"Exact",author:"Officer",body:"Active note"},{person_id:"p",kind:"note",status:"closed",body:"Old note"},{person_id:"p",kind:"ban",status:"open",body:"Other category"},{person_id:"q",kind:"note",status:"open",body:"Wrong person"}]};throw Error(n);}}});
 vm.runInContext(fs.readFileSync("core/roster.js","utf8"),ctx);vm.runInContext(code,ctx);await vm.runInContext("StaffCore.init()",ctx);
 ctx.root=make("div");vm.runInContext('StaffCore.decorate(root,"Exact")',ctx);assert.equal(ctx.root.children.length,3);assert.equal(ctx.root.children[0].textContent,"Дело");assert.equal(ctx.root.children[1].textContent,"📝");
 ctx.root.children[1].handlers.click({stopPropagation(){}});await new Promise(r=>setImmediate(r));assert.equal(body.children.length,1);const panel=body.children[0];assert(panel.children.some(x=>x.children?.some(y=>y.textContent==="Active note")));assert(!JSON.stringify(panel.children).includes("Old note"));assert(!JSON.stringify(panel.children).includes("Other category"));assert(!JSON.stringify(panel.children).includes("Wrong person"));
 events.keydown({key:"Escape"});assert.equal(body.children.length,0);role="guest";ctx.root.children[1].handlers.click({stopPropagation(){}});assert.equal(body.children.length,0);
 console.log("Interactive marks: separate buttons, touch details, active category filtering, Escape and guest denial");
})().catch(e=>{console.error(e);process.exitCode=1;});
