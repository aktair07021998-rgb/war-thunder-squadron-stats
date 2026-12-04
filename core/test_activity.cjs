const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const code=fs.readFileSync("core/activity.js","utf8"),html=fs.readFileSync("index.html","utf8");
assert.match(html,/id="activity-launch" hidden/);assert.match(html,/class="activity-disclosure"/);
function el(tag,text){return {tag,textContent:text||"",children:[],value:"",open:false,handlers:{},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},addEventListener(k,f){this.handlers[k]=f},showModal(){this.open=true},close(){this.open=false;this.handlers.close?.()}};}
(async()=>{for(const scenario of [{role:"guest"},{role:"member"},{role:"owner",preview:"member"},{role:"owner"}]){
 const nodes=new Map(),calls=[],timers=[],intervals=[];const getElementById=id=>{if(!nodes.has(id))nodes.set(id,el("div"));return nodes.get(id)};
 let role=scenario.role;
 const ctx=vm.createContext({document:{getElementById,hidden:false,addEventListener(){}},window:{addEventListener(){}},navigator:{onLine:true},node:el,Date,setInterval(f,ms){intervals.push([f,ms]);},setTimeout(f){timers.push(f);return timers.length},clearTimeout(){},AccessCore:{getRole:()=>role},AccountsCore:{previewRole:()=>scenario.preview||null,rpc:async(n,args)=>{calls.push([n,args]);if(n==="app_activity_report")return {accounts:[{id:"u",nick:"Tester",recent:true,section:"roster",last_login:"2026-12-03T00:00:00Z"}],events:[{section:"roster",seen_at:"2026-12-03T00:00:00Z"}]};return {ok:true};}}});
 vm.runInContext(code,ctx);vm.runInContext("ActivityCore.init()",ctx);await new Promise(r=>setImmediate(r));
 const permitted=role!=="guest"&&!scenario.preview;
 assert.equal(calls.length,permitted?1:0);
 vm.runInContext('ActivityCore.visit("secret text")',ctx);assert.equal(timers.length,0);
 vm.runInContext('ActivityCore.visit("roster")',ctx);
 if(permitted){assert.equal(timers.length,1);await timers.pop()();await new Promise(r=>setImmediate(r));assert.equal(calls.at(-1)[1].p_section,"roster");}
 getElementById("activity-launch").handlers.click();await new Promise(r=>setImmediate(r));
 const isOwner=role==="owner"&&!scenario.preview;
 assert.equal(getElementById("activity-dialog").open,isOwner);assert.equal(calls.some(x=>x[0]==="app_activity_report"),isOwner);
 if(isOwner){assert(getElementById("activity-content").children.length>0);const previous=calls.filter(x=>x[0]==="app_activity_report").length;intervals.find(x=>x[1]===30000)[0]();await new Promise(r=>setImmediate(r));assert.equal(calls.filter(x=>x[0]==="app_activity_report").length,previous+1);assert.match(getElementById("activity-status").textContent,/Обновлено:/);getElementById("activity-close").handlers.click();assert.equal(getElementById("activity-content").children.length,0);}
}console.log("Activity interface: registered visits only, preview excluded, owner report and close cleanup");})().catch(e=>{console.error(e);process.exitCode=1;});
