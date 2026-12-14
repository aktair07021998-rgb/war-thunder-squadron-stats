// The real Officer Core and a recipient-scoped mock. No external requests.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const read=path=>fs.readFileSync(__dirname+"/"+path,"utf8");
const html=read("../index.html"),staff=read("staff.js");
const quick=html.split('<dialog id="staff-quick-dialog"')[1].split("</dialog>")[0];
for(const id of ["staff-quick-read-all","staff-quick-list","staff-quick-count","staff-quick-feedback","staff-quick-all","staff-quick-cases"])assert(quick.includes('id="'+id+'"'));
assert.match(quick,/Прочитать все/);
const when=k=>new Date(Date.UTC(2026,11,14,9,0,k)).toISOString();
const message=i=>({id:"m"+i,created_at:when(-i),action:"roster",operation:"add",nick:"Tester "+i,author:"Officer",read_at:null});
function node(tag,text=""){
 return {tag,value:"",textContent:text,children:[],style:{},handlers:{},hidden:false,open:false,disabled:false,
   setAttribute(k,v){this[k]=v},addEventListener(k,f){this.handlers[k]=f},
   showModal(){this.open=true},close(){this.open=false;this.handlers.close?.()},focus(){},
   append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},
   querySelectorAll(selector){return this.children.flatMap(x=>typeof x!=="object"?[]:[...(x.tag===selector||"."+x.className===selector?[x]:[]),...x.querySelectorAll(selector)])}
 };
}
async function fixture(count,expiry=0){
 const items=Array.from({length:count},(_,i)=>message(i));
 const reminders=Array.from({length:expiry},(_,i)=>({id:"e"+i,kind:"warning",ends_at:when(1+i),nick:"Reminder"}));
 const writes=[],nodes=new Map(),events={};
 const el=id=>{if(!nodes.has(id))nodes.set(id,node("div"));return nodes.get(id)};
 const settings={role:"member",onWrite:()=>{},unavailable:false};
 async function rpc(name,args={}){
   if(name==="staff_my_access")return {owner:false,grants:["read"]};
   if(name==="staff_list")return [];
   if(name==="staff_expiry")return reminders.slice();
   if(name==="staff_inbox"){
     if(settings.unavailable)throw Error("Unavailable");
     const unseen=items.filter(x=>!x.read_at);
     return {unread:unseen.length,items:(args.p_unread?unseen:items).slice(0,100).map(x=>({...x}))};
   }
   if(name==="staff_inbox_read"){
     const ids=Array.from(args.p_ids);assert(ids.length<=100&&ids.length>0);
     writes.push(ids);await settings.onWrite(ids);
     for(const m of items)if(ids.includes(m.id))m.read_at=when(0);
     return {marked:ids.length};
   }
   if(name==="staff_ack"){
     writes.push(args.p_record);await settings.onWrite(args.p_record);
     const i=reminders.findIndex(x=>x.id===args.p_record);assert(i>=0);reminders.splice(i,1);return true;
   }
   throw Error("Unexpected "+name);
 }
 const ctx=vm.createContext({document:{getElementById:el,dispatchEvent(){},addEventListener(){}},
  window:{addEventListener:(k,fn)=>events[k]=fn},setInterval(){},node,Event:function(){},
  AccessCore:{getRole:()=>settings.role},AccountsCore:{previewRole:()=>null,rpc}});
 vm.runInContext(read("roster.js"),ctx);vm.runInContext(staff,ctx);await vm.runInContext("StaffCore.init()",ctx);
 const click=id=>el(id).handlers.click();
 const list=el("staff-quick-list"),dialog=el("staff-quick-dialog"),all=el("staff-quick-read-all"),status=el("staff-quick-feedback");
 const buttons=()=>list.querySelectorAll(".staff-quick-read"),one=i=>buttons()[i].handlers.click();
 click("staff-inbox-launch");
 return {settings,events,el,items,writes,buttons,one,all,status,list,dialog,readAll:()=>click("staff-quick-read-all"),badge:()=>el("staff-inbox-badge").textContent};
}
(async()=>{
 const f=await fixture(7,2);
 assert.equal(f.buttons().length,5);assert.equal(f.badge(),"9");assert.equal(f.writes.length,0);
 assert(f.buttons().every(x=>x.textContent==="Прочитать"));
 await f.one(3);assert.deepEqual(f.writes,[["m1"]]);assert.equal(f.badge(),"8");
 await f.one(0);assert.equal(f.writes.at(-1),"e1");assert.equal(f.badge(),"7");
 assert(f.dialog.open&&!f.el("staff-dialog").open);
 await f.readAll();assert.equal(f.badge(),"0");assert.equal(f.buttons().length,0);
 assert(f.all.disabled&&f.dialog.open&&!f.status.textContent);
 assert.equal(f.writes.at(-1),"e0");assert.equal(f.items.length,7);
 assert(f.items.every(x=>x.read_at));await f.readAll();assert.equal(f.writes.length,4);

 const big=await fixture(207);
 big.settings.onWrite=()=>{if(big.writes.length===1)big.items.unshift(message(-10));};
 assert.equal(big.badge(),"99+");
 await big.readAll();
 assert.deepEqual(big.writes.map(ids=>ids.length),[100,99,8]);assert.equal(big.badge(),"1");
 assert.equal(big.items[0].read_at,null);assert(big.items.slice(1).every(x=>x.read_at));
 assert.equal(big.buttons().length,1);assert(big.status.hidden);
 const failed=await fixture(2,1);failed.settings.onWrite=x=>{if(x==="e0")throw Error("Retry");};
 await failed.readAll();assert.equal(failed.badge(),"1");assert(!failed.status.hidden&&failed.dialog.open&&!failed.all.disabled);
 failed.settings.onWrite=()=>{};await failed.readAll();assert.equal(failed.badge(),"0");assert(failed.status.hidden);

 const locked=await fixture(3);
 let release;locked.settings.onWrite=()=>new Promise(resolve=>{release=resolve;});
 const current=locked.one(1);
 assert(locked.all.disabled);assert(locked.buttons().every(x=>x.disabled));await locked.readAll();await locked.one(2);
 assert.deepEqual(locked.writes,[["m1"]]);release();await current;assert.equal(locked.badge(),"2");assert(!locked.all.disabled);
 locked.settings.role="guest";await locked.readAll();assert.equal(locked.writes.length,1);

 const interrupted=await fixture(110,1);
 interrupted.settings.onWrite=()=>new Promise(resolve=>{release=resolve;});
 const batch=interrupted.readAll();interrupted.events.offline();release();await batch;
 assert.equal(interrupted.writes.length,1);assert(!interrupted.dialog.open);assert.equal(interrupted.buttons().length,0);
 const denied=await fixture(1);
 denied.settings.onWrite=()=>{throw Object.assign(Error("Denied"),{status:403})};
 await denied.readAll();assert(!denied.dialog.open&&denied.el("staff-inbox-launch").hidden);
 console.log("Quick inbox OK: one/all, expiry, 207 messages + concurrent arrival, partial failures, double tap, revocation and offline.");
})().catch(err=>{console.error(err);process.exitCode=1;});
