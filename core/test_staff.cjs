const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const code=fs.readFileSync("core/staff.js","utf8");
const h=fs.readFileSync("index.html","utf8");
for(const id of ["staff-center","staff-owner","staff-identity","staff-filter-wrap"])assert.match(h,new RegExp('id="'+id+'" hidden'));
function makeNode(tag,text){return {tag,textContent:text||"",children:[],value:"",hidden:false,append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},addEventListener(){},setAttribute(){}};}
(async()=>{for(const scenario of [{role:"guest",grants:[]},{role:"member",preview:"guest",grants:["read"]},{role:"member",grants:[]},{role:"member",grants:["read"]},{role:"owner",grants:["read","audit"],owner:true}]){
 const nodes=new Map(),calls=[];const getElementById=id=>{if(!nodes.has(id))nodes.set(id,makeNode("div"));return nodes.get(id)};
 const ctx=vm.createContext({document:{getElementById,dispatchEvent(){},addEventListener(){}},window:{addEventListener(){}},setInterval(){},Event:function(){},node:makeNode,AccessCore:{getRole:()=>scenario.role},AccountsCore:{previewRole:()=>scenario.preview||null,rpc:async(n)=>{calls.push(n);if(n==="staff_my_access")return {owner:!!scenario.owner,grants:scenario.grants};if(n==="staff_list")return [{id:"p",nick:"Exact",rank:"Офицер",active:true,marks:["note"]}];if(n==="staff_expiry")return [{id:"n"}];throw Error("unexpected RPC");}}});
 vm.runInContext(code,ctx);await vm.runInContext("StaffCore.init()",ctx);
 const eligible=scenario.role!=="guest"&&!scenario.preview,read=eligible&&scenario.grants.includes("read");
 assert.equal(getElementById("staff-center").hidden,!read);
 assert.equal(getElementById("staff-owner").hidden,!(eligible&&scenario.owner));
 if(!eligible)assert.deepEqual(calls,[]);
 if(eligible&&!read)assert.deepEqual(calls,["staff_my_access"]);
 if(read){assert(getElementById("staff-center-summary").textContent.includes("1"));getElementById("staff-filter").value="note";assert.equal(vm.runInContext('StaffCore.matches("Exact")',ctx),true);assert.equal(vm.runInContext('StaffCore.matches("exact")',ctx),false);}
 const root=makeNode("div");ctx.root=root;vm.runInContext('StaffCore.decorate(root,"Exact")',ctx);assert.equal(root.children.length,read?1:0);
}console.log("Officer UI: guest/preview never request private data, unverified user no officer UI, exact roster matches and notification count");})().catch(e=>{console.error(e);process.exitCode=1;});

assert.match(h,/id="staff-cases"/);assert.match(h,/id="staff-search"/);assert.match(h,/id="staff-person"><option value="">Выберите участника/);assert.match(code,/\+ Заметка/);assert.match(code,/Запись сохранена в личном деле/);assert.match(code,/actionName\(x.action\)/);console.log("Compact officer UI: clear tabs, explicit player selection, quick actions and localized audit");
