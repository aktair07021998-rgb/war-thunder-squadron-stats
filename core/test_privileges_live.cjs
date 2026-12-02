// Explicit one-time verification of the deployed privileges schema.
// Creates one disposable ordinary account; never logs tokens/passwords.
const assert=require("node:assert/strict"),fs=require("node:fs"),crypto=require("node:crypto");
const [,url,key]=fs.readFileSync("core/accounts.js","utf8").match(/const config=Object\.freeze\(\{url:"([^"]+)",key:"([^"]+)"\}\)/);
async function request(path,body,access){
 const r=await fetch(url+path,{method:"POST",headers:{apikey:key,"Content-Type":"application/json",...(access?{Authorization:"Bearer "+access}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 return {status:r.status,ok:r.ok,data:await r.json().catch(()=>({}))};
}
const rpc=(name,args={},access)=>request("/rest/v1/rpc/"+name,args,access);
const denied=(r,label)=>{assert([401,403].includes(r.status),label+": expected denial, got "+r.status+" ("+String(r.data.code||"")+")");};
(async()=>{
 denied(await rpc("squadron_my_access"),"guest own access");
 denied(await rpc("squadron_list_accounts"),"guest account list");
 denied(await rpc("squadron_set_permissions",{p_user:"00000000-0000-0000-0000-000000000001",p_permissions:[]}),"guest permission change");
 console.log("Guest: all protected RPCs denied");
 const nick="smoke-"+crypto.randomBytes(5).toString("hex");
 const r=await request("/auth/v1/signup",{email:nick+"@accounts.example.com",password:crypto.randomBytes(24).toString("base64url"),data:{role:"owner",permissions:["manage-accounts"]}});
 assert(r.ok&&r.data.access_token&&r.data.user?.id,"test signup failed: "+r.status);
 console.log("Disposable test account: "+nick);
 const token=r.data.access_token,id=r.data.user.id;
 try{
  const own=await rpc("squadron_my_access",{},token);
  assert(own.ok,"my_access failed: "+own.status+" ("+String(own.data.code||"")+")");assert.equal(own.data.role,"member");assert(Array.isArray(own.data.permissions));assert(!own.data.permissions.includes("manage-accounts"));
  console.log("Member: own access works; forged registration metadata ignored");
  denied(await rpc("squadron_list_accounts",{},token),"member list");
  denied(await rpc("squadron_set_permissions",{p_user:id,p_permissions:["manage-accounts"]},token),"member self-promotion");
  denied(await rpc("squadron_set_permissions",{p_user:id,p_permissions:[]},token),"member self-edit");
  denied(await rpc("squadron_set_permissions",{p_user:"00000000-0000-0000-0000-000000000001",p_permissions:[]},token),"member other edit");
  console.log("Member: account list, self-promotion and privilege changes denied");
  const after=await rpc("squadron_my_access",{},token);assert.deepEqual(after.data,own.data);
  console.log("Member permissions unchanged");
 }finally{await request("/auth/v1/logout?scope=global",{},token);}
 console.log("Live guest/member checks passed. Owner grant/revoke requires owner browser test.");
})().catch(e=>{console.error(e.message);process.exitCode=1;});
