// Browser interactions and the upgrade dialog are covered by test_guide_browser.cjs.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const context=vm.createContext({moduleEnabled:()=>true,AccessCore:{getRole:()=>"member"},AccountsCore:{profileName:()=>"tester"}});
const release=vm.runInContext(fs.readFileSync("core/release.js","utf8")+"\nReleaseCore",context);
const ids=opts=>new Set(release.tutorialSteps(opts).map(t=>t.id));
const guest=ids({}),pending=ids({member:true,pending:true}),member=ids({member:true});
assert(guest.has("login")&&!guest.has("report")&&!guest.has("dossier"));
assert(pending.has("confirm")&&!member.has("confirm")&&member.has("report"));
const staff={staff:true,member:true};
assert(ids(staff).has("dossier")&&!ids(staff).has("add")&&!ids(staff).has("measure"));
const full={...staff,measure:true,add:true,inbox:true,owner:true};
for(const id of ["measure","team","add","inbox","access"])assert(ids(full).has(id));
assert(!ids({...full,owner:false}).has("access"));
assert.notEqual(release.tutorialKey("/",false),release.tutorialKey("/",true));
const topics=release.tutorialSteps(full);
assert.equal(topics.length,ids(full).size);
for(const t of topics){
 assert(t.path&&t.action&&t.steps.length>0&&t.title&&t.group);
 if(t.example?.choices)assert(t.example.choices[t.example.answer]&&t.example.why);
}
context.moduleEnabled=()=>false;
assert(!ids(full).has("report")&&!ids(full).has("trend"));
const patchInfo={version:"1.12.1",releaseType:"patch",tutorial:null,history:[{version:"1.12.0",tutorial:"roster-v1.12",changes:["feature"]},{version:"1.12.1",tutorial:null,changes:["fix"]}]};
const skipped=release.shouldAutoRosterGuide;
assert(!skipped(patchInfo,"1.12.0",true));assert(skipped(patchInfo,"1.11.0",true));assert(!skipped(patchInfo,null,false));
assert.equal(release.releaseTypeLabel("patch"),"Исправления");
console.log("Release policy: patch without automatic tutorial; skipped feature retains its onboarding; manual replay available.");
