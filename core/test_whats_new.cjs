const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const code=fs.readFileSync("core/release.js","utf8");
const meta=JSON.parse(fs.readFileSync("version.json","utf8"));
function fixture(store,pathname="/war-thunder-squadron-stats/",appMode=false){
 const nodes=new Map();
 function el(tag,text){return {tag,textContent:text||"",children:[],handlers:{},open:false,append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},addEventListener(k,f){this.handlers[k]=f},showModal(){this.open=true},close(){this.open=false;this.handlers.close?.()}};}
 const getElementById=id=>{if(!nodes.has(id))nodes.set(id,el("div"));return nodes.get(id)};
 const ctx=vm.createContext({document:{getElementById},location:{pathname},appMode,node:el,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)}});
 vm.runInContext(code,ctx);vm.runInContext("ReleaseCore.initWhatsNew()",ctx);return {ctx,getElementById,dialog:getElementById("whats-new-dialog"),intro:getElementById("whats-new-intro"),content:getElementById("whats-new-content")};
}
const key="3bepb-whats-new-v1:web",current=meta.version;
const countAfter=v=>meta.history.filter(x=>x.version.split(".").map(Number).reduce((a,b)=>a*1000+b,0)>v.split(".").map(Number).reduce((a,b)=>a*1000+b,0)).length;
let s=new Map([[key,JSON.stringify({seen:"1.8.10"})]]),x=fixture(s);
assert(x.dialog.open);assert(x.intro.textContent.includes("v1.8.10"));assert.equal(x.content.children.length,countAfter("1.8.10"));assert.equal(x.content.children[0].children[0].textContent, "v"+current+({patch:" · Исправления",feature:" · Функциональное обновление",major:" · Крупное обновление"}[meta.releaseType]||"")+" — "+meta.history.at(-1).title);
assert.equal(JSON.parse(s.get(key)).seen,"1.8.10");x=fixture(s);assert(x.dialog.open);
x.getElementById("whats-new-close").handlers.click();assert.equal(JSON.parse(s.get(key)).seen,current);x=fixture(s);assert(!x.dialog.open);
x.getElementById("whats-new-history").handlers.click();assert(x.dialog.open);assert.equal(x.content.children.length,meta.history.length);x.dialog.close();assert.equal(JSON.parse(s.get(key)).seen,current);
const fresh=new Map();assert(!fixture(fresh).dialog.open);assert.equal(JSON.parse(fresh.get(key)).seen,current);
const old=new Map([["3bepb-tech-journal-v1",JSON.stringify([{message:"Запуск v1.7.8"}])]]);x=fixture(old);assert(x.dialog.open);assert.match(x.intro.textContent,/приблизительно/);assert.equal(x.content.children.length,countAfter("1.7.8"));
const unknown=new Map([["3bepb-report:main:Состав полка.md","cached"]]);x=fixture(unknown);assert(x.dialog.open);assert.match(x.intro.textContent,/определить не удалось/);assert.equal(x.content.children.length,meta.history.length);
const channels=new Map([[key,JSON.stringify({seen:current})],["3bepb-whats-new-v1:app",JSON.stringify({seen:"1.8.9"})],["3bepb-whats-new-v1:preview",JSON.stringify({seen:"1.8.12"})]]);
assert(!fixture(channels).dialog.open);assert.equal(fixture(channels,"/war-thunder-squadron-stats/",true).content.children.length,countAfter("1.8.9"));assert.equal(fixture(channels,"/war-thunder-squadron-stats/account-test/index.html").content.children.length,countAfter("1.8.12"));
assert(!fixture(new Map([[key,JSON.stringify({seen:"9.0.0"})]])).dialog.open);
console.log("What's new: skipped versions, numerical ordering, acknowledgement, fresh install, legacy uncertainty, channel isolation, manual history and rollback");

const earliest=new Map([[key,JSON.stringify({seen:"1.0.0"})]]);const early=fixture(earliest);assert(early.dialog.open);assert.equal(early.content.children.length,meta.history.length-1);assert.equal(early.content.children.at(-1).children[0].textContent,"v1.1.0 — Ручные обновления");early.getElementById("whats-new-close").handlers.click();assert(!fixture(earliest).dialog.open);console.log("Earliest historical version to current: all recorded intervening releases");

const instant=new Map([[key,JSON.stringify({seen:"1.8.19"})]]);const deferred=fixture(instant);deferred.dialog.close=()=>{deferred.dialog.open=false;};deferred.getElementById("whats-new-close").handlers.click();assert.equal(JSON.parse(instant.get(key)).seen,current);assert(!fixture(instant).dialog.open);console.log("What\x27s new: explicit acknowledgement persists before asynchronous browser close event");
