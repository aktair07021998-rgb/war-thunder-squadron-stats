const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const code=fs.readFileSync("core/release.js","utf8").replace(/const INSTALLED_RELEASE=Object\.freeze\([^\n]+\);/,'const INSTALLED_RELEASE=Object.freeze({version:"1.12.0"});');
function fixture({staff=false,add=false,owner=false,news=false,saved=false,path="/",app=false,patch=false}={}){
 const nodes=new Map(),storage=new Map();
 function el(id){if(!nodes.has(id))nodes.set(id,{hidden:false,open:false,querySelector(){return {}},replaceChildren(...items){this.items=items},handlers:{},textContent:"",addEventListener(k,f){this.handlers[k]=f;},showModal(){this.open=true;},close(){this.open=false;this.handlers.close?.();},click(){this.handlers.click?.();}});return nodes.get(id);}
 el("staff-center").hidden=!staff;el("roster-add-main").hidden=!add;el("whats-new-dialog").open=news;
 const context=vm.createContext({Option:function(label){this.label=label},moduleEnabled:()=>staff||owner,document:{getElementById:el,querySelector:()=>null},location:{pathname:path,hash:""},appMode:app,AccessCore:{getRole:()=>owner?"owner":staff?"member":"guest"},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}});
 vm.runInContext(patch?code.replace('{version:"1.12.0"}','{version:"1.12.1",releaseType:"patch",tutorial:null}'):code,context);
 const key=vm.runInContext("ReleaseCore.tutorialKey(location.pathname,appMode)",context);
 if(saved)storage.set(key,"seen");
 vm.runInContext("ReleaseCore.initRosterGuide()",context);
 return {el,key,storage,context};
}
const g=fixture({news:true});
g.el("whats-new-dialog").close();
assert(!g.el("roster-guide-dialog").open);
g.el("learn").onclick();
assert(g.el("roster-guide-dialog").open);
assert(!g.el("guide-topic").items.some(x=>x.label.includes("личным делом")));
g.el("roster-guide-next").click();
assert.match(g.el("roster-guide-count").textContent,/Шаг 2 /);
g.el("roster-guide-skip").click();
assert.equal(g.storage.get(g.key),"seen");
assert.notEqual(fixture({app:true}).key,g.key);
const officer=fixture({staff:true,add:true}),restricted=fixture({staff:true});
for(const f of [officer,restricted]){
 f.el("roster-guide-open").click();
 const list=f.el("guide-topic").items;
 assert(list.some(x=>x.label.includes("личным делом")));
 assert.equal(list.some(x=>x.label.includes("Добавь участника")),f===officer);
 for(const step of list)f.el("roster-guide-next").click();
 assert(!f.el("roster-guide-dialog").open);
}
const micro=fixture({patch:true});assert(!micro.el("roster-guide-dialog").open);micro.el("roster-guide-open").click();assert(micro.el("roster-guide-dialog").open);
const patchInfo={version:"1.12.1",releaseType:"patch",tutorial:null,history:[{version:"1.12.0",tutorial:"roster-v1.12",changes:["feature"]},{version:"1.12.1",tutorial:null,changes:["fix"]}]};
const skipped=vm.runInContext("ReleaseCore.shouldAutoRosterGuide",micro.context);
assert(!skipped(patchInfo,"1.12.0",true));assert(skipped(patchInfo,"1.11.0",true));assert(!skipped(patchInfo,null,false));
assert.equal(vm.runInContext('ReleaseCore.releaseTypeLabel("patch")',micro.context),"Исправления");
console.log("Release policy: patch without automatic tutorial; skipped feature retains its onboarding; manual replay available.");
