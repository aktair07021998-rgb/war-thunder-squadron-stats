// One disposable unverified account; no real roster links or staff records created.
// Do not log passwords, tokens or verification code.
const assert=require("node:assert/strict"),fs=require("node:fs"),crypto=require("node:crypto");
const [,url,key]=fs.readFileSync("core/accounts.js","utf8").match(/const config=Object\.freeze\(\{url:"([^"]+)",key:"([^"]+)"\}\)/);
async function request(path,body,access){
 const r=await fetch(url+path,{method:"POST",headers:{apikey:key,"Content-Type":"application/json",...(access?{Authorization:"Bearer "+access}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 return {status:r.status,ok:r.ok,data:await r.json().catch(()=>({}))};
}
const rpc=(name,args={},access)=>request("/rest/v1/rpc/staff_"+name,args,access);
const denied=(r,label)=>assert([401,403].includes(r.status),label+": expected denial, got "+r.status+" ("+String(r.data.code||"")+")");
(async()=>{
 denied(await rpc("list"),"guest list");
 denied(await rpc("owner_data"),"guest owner data");
 denied(await rpc("records"),"guest records");
 console.log("Guest: staff data denied");
 const nick="smoke-"+crypto.randomBytes(5).toString("hex");
 const r=await request("/auth/v1/signup",{email:nick+"@accounts.example.com",password:crypto.randomBytes(24).toString("base64url"),data:{rank:"Командир",role:"owner",verified:true}});
 assert(r.ok&&r.data.access_token&&r.data.user?.id,"test signup failed: "+r.status);
 console.log("Disposable test account: "+nick);
 const t=r.data.access_token,id=r.data.user.id;
 try{
 const a=await rpc("my_access",{},t);assert(a.ok,"staff_my_access failed: "+a.status+" ("+String(a.data.code||"")+")");assert.equal(a.data.owner,false);assert.equal(a.data.link,null);assert.deepEqual(a.data.grants,[]);
 const c=await rpc("challenge",{},t);assert(c.ok&&/^[A-F0-9]{12}$/.test(c.data.code)&&Date.parse(c.data.expires_at)>Date.now(),"challenge unavailable");
 console.log("Unverified account: no staff grants despite forged metadata; challenge issued");
 for(const n of ["list","records","expiry","audit","owner_data"])denied(await rpc(n,{},t),"unverified "+n);
 const bogus="00000000-0000-0000-0000-000000000001";
 denied(await rpc("confirm",{p_user:id,p_person:bogus,p_code:c.data.code},t),"self confirmation");
 denied(await rpc("set_grants",{p_user:id,p_grants:["read"]},t),"self grant");
 denied(await rpc("add",{p_person:bogus,p_kind:"note",p_body:"test"},t),"unverified write");
 denied(await rpc("roster_update",{p_person:null,p_nick:"smoke-test",p_rank:"Командир",p_active:true,p_reason:"test"},t),"unverified roster change");
 console.log("Live officer RPC: all unverified reads/writes and privilege escalation denied");
 }finally{await request("/auth/v1/logout?scope=global",{},t);}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
