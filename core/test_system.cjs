// Runtime regression: real archived report plus system center states, no network.
const fs=require("node:fs");
const vm=require("node:vm");
const assert=require("node:assert/strict");
const read=p=>fs.readFileSync(p,"utf8");
const doc=read("index.html");
const ids=new Map();
const el=id=>{if(!ids.has(id))ids.set(id,{textContent:"",dataset:{},hidden:false,children:[],setAttribute(k,v){this[k]=v},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},addEventListener(){},scrollIntoView(){}});return ids.get(id)};
const tabs=["overview","data","version"].map(id=>Object.assign(el("tab-"+id),{dataset:{systemTab:id}}));
const panels=["overview","data","version"].map(id=>Object.assign(el("panel-"+id),{dataset:{systemPanel:id}}));
const document={getElementById:el,querySelectorAll:s=>s==="[data-system-tab]"?tabs:panels};
const storage=new Map();
const ctx=vm.createContext({AccessCore:{getRole:()=>"owner",can:()=>true},console,document,navigator:{onLine:true,serviceWorker:{controller:{}}},localStorage:{getItem:k=>storage.get(k)||null},location:{hash:""},window:{addEventListener(){}},node:(tag,text)=>({tag,textContent:text,dataset:{},children:[],append(...x){this.children.push(...x)}}),appMode:true,branch:"main",path:"Состав полка.md",systemState:{source:"",loadedAt:null,audit:null,attempts:[],sourceType:"loading"}});
for(const p of ["data","integrity","modules","release","system"])vm.runInContext(read("core/"+p+".js"),ctx);
vm.runInContext("initSystemCenter();showSystemState()",ctx);
assert.equal(el("system-version").textContent,"v"+JSON.parse(read("version.json")).version);
const moduleCount=vm.runInContext("moduleDefinitions.length",ctx);assert.equal(el("system-modules").textContent,moduleCount+" / "+moduleCount);
assert.equal(el("system-audit").textContent,"—");
vm.runInContext('selectSystemTab("version")',ctx);
assert.equal(tabs[2]["aria-pressed"],"true");assert.equal(panels[2].hidden,false);assert.equal(panels[0].hidden,true);
vm.runInContext('selectSystemTab("unknown")',ctx);assert.equal(panels[0].hidden,false);
vm.runInContext('selectSystemTab("modules")',ctx);assert.equal(panels[0].hidden,false);
ctx.markdown=read(process.argv[2]);
const audit=vm.runInContext("auditReport(readReport(markdown))",ctx);
assert.equal(audit.errors,0);
ctx.systemState.audit=audit;ctx.systemState.source="GitHub Raw";ctx.systemState.sourceType="online";
storage.set("3bepb-report:main:Состав полка.md","cached");
vm.runInContext("showSystemState()",ctx);
assert.equal(el("core-health").dataset.state,audit.warnings?"warning":"ok");
assert.equal(el("system-data-source").textContent,"GitHub Raw");assert.equal(el("system-local").textContent,"Есть сохранённая копия");
ctx.systemState.sourceType="cache";ctx.navigator.onLine=false;
vm.runInContext("showSystemState()",ctx);assert.equal(el("core-health").dataset.state,"warning");
ctx.systemState.sourceType="failed";
vm.runInContext("showSystemState()",ctx);assert.equal(el("core-health").dataset.state,"error");
assert.equal(el("passport-digest").textContent.length,64);
console.log("System center regression OK; real report:",audit.rows,"rows,",audit.complete,"complete,",audit.errors,"errors");

for(const staff of [undefined,{canViewSystem:()=>false},{canViewSystem:()=>true}]){
 ctx.StaffCore=staff;
 for(const role of ["member","owner","guest","unknown"]){
  ctx.AccessCore={getRole:()=>role};
  const diagnostics=role==="owner"||role==="member";
  vm.runInContext("SystemCore.refreshCenterAccess()",ctx);
  assert.equal(el("system-summary").textContent,diagnostics?"⚙️ Центр системы":"↻ Обновление приложения");
  for(const [i,name] of ["overview","data","version"].entries()){
   vm.runInContext('selectSystemTab("'+name+'")',ctx);
   assert.equal(panels[diagnostics?i:2].hidden,false);
   assert.equal(tabs[0].hidden,!diagnostics);
  }
  if(role!=="owner"){
   vm.runInContext('selectSystemTab("journal")',ctx);
   assert.equal(panels[diagnostics?0:2].hidden,false);
  }
 }
}
console.log("System center: signed-in users independent of staff, owner-only journal and guest updates");
