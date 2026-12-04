// Read-only production smoke test; no accounts or valid writes.
const assert=require("node:assert/strict"),fs=require("node:fs"),core=require("./roster.js");
const {decodePublicRoster}=require("./roster_sync.js");
const [,url,key]=fs.readFileSync("core/accounts.js","utf8").match(/const config=Object\.freeze\(\{url:"([^"]+)",key:"([^"]+)"\}\)/);
async function rpc(name,args={}){
 const r=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify(args),signal:AbortSignal.timeout(15000)});
 return {status:r.status,ok:r.ok,data:await r.json().catch(()=>null)};
}
(async()=>{
 const r=await rpc("roster_public");assert(r.ok,"public roster HTTP "+r.status);
 const members=decodePublicRoster(r.data,core);
 assert(r.data.members.every(p=>Object.keys(p).sort().join(",")==="nick,profile_url,rank"),"private fields exposed");
 console.log("Public roster validated: "+members.length+" active participants; no private fields.");
 for(const name of ["staff_list","staff_actions","staff_audit","staff_inbox"]){
 const r=await rpc(name);assert([401,403].includes(r.status),name+" guest denial HTTP "+r.status);
 console.log(name+": guest denied");
 }
 for(const [name,args] of [["staff_roster_add",{p_nick:null,p_rank:null,p_profile_url:null}],["staff_roster_status",{p_person:null,p_active:null,p_reason:null}],["staff_roster_delete",{p_person:null,p_reason:null}],["staff_roster_promote",{p_person:null,p_reason:null}],["staff_inbox_read",{p_ids:[]}]]){
 const r=await rpc(name,args);assert([401,403].includes(r.status),name+" guest denial HTTP "+r.status);
 console.log(name+": guest denied");
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
