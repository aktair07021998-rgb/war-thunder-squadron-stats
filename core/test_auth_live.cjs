// Opt-in integration test. Creates one disposable user; no password/token in logs.
// Run only for an explicitly authorized smoke-test commit. Delete the test account in Dashboard afterward.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const crypto=require("node:crypto");
const src=fs.readFileSync("core/accounts.js","utf8");
const config=src.match(/const config=Object\.freeze\(\{url:"([^"]+)",key:"([^"]+)"\}\)/);
assert(config,"Missing public configuration");
const [,url,key]=config;
assert(/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url));
assert(key.startsWith("sb_publishable_"));
async function request(path,body,access){
 const r=await fetch(url+"/auth/v1/"+path,{method:body===undefined?"GET":"POST",headers:{apikey:key,"Content-Type":"application/json",...(access?{Authorization:"Bearer "+access}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(20000)});
 const data=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(path.split("?")[0]+" HTTP "+r.status+" ("+String(data.error_code||data.code||"unknown").replace(/[^a-zA-Z0-9_-]/g,"")+")");
 return data;
}
(async()=>{
 const settings=await request("settings");assert.equal(settings.disable_signup,false,"Signup is disabled");assert.equal(settings.external?.email,true,"Email password provider is disabled");console.log("Auth API available; signup and password provider enabled");
 const nickname="smoke-"+crypto.randomBytes(5).toString("hex"),email=nickname+"@accounts.example.com",password=crypto.randomBytes(24).toString("base64url");
 console.log("Disposable test account: "+nickname);
 const signup=await request("signup",{email,password});assert(signup.user?.id&&signup.access_token&&signup.refresh_token,"Signup did not create an immediate authenticated session");
 console.log("Signup without email verification: OK");
 // Both spellings must identify one account; a second password must not create or take it over.
 const secondPassword=crypto.randomBytes(24).toString("base64url");
 const upper=nickname.toUpperCase()+"@accounts.example.com";
 for(const candidate of [email,upper]){
   await assert.rejects(request("signup",{email:candidate,password:secondPassword}),/HTTP (400|409|422) \((user_already_exists|email_exists)\)/);
 }
 await assert.rejects(request("token?grant_type=password",{email,password:secondPassword}),/HTTP (400|401)/);
 console.log("Duplicate and mixed-case signup rejected; alternative password rejected: OK");
 const login=await request("token?grant_type=password",{email,password});assert.equal(login.user?.id,signup.user.id);assert(login.access_token&&login.refresh_token);
 console.log("Password login: OK");
 const second=await request("token?grant_type=password",{email,password});assert.equal(second.user.id,login.user.id);assert(second.access_token&&second.refresh_token);assert.equal((await request("user",undefined,login.access_token)).id,login.user.id);assert.equal((await request("user",undefined,second.access_token)).id,login.user.id);console.log("Two separate simultaneous password sessions: OK");
 const user=await request("user",undefined,login.access_token);assert.equal(user.id,signup.user.id);
 const refreshed=await request("token?grant_type=refresh_token",{refresh_token:login.refresh_token});assert.equal(refreshed.user?.id,signup.user.id);assert(refreshed.access_token&&refreshed.refresh_token);
 console.log("Authenticated user and session refresh: OK");
 await request("logout?scope=global",{},refreshed.access_token);
 console.log("Logout: OK; delete the disposable account in Authentication > Users");
})().catch(e=>{console.error("Auth integration failed:",e.message);process.exitCode=1;});
