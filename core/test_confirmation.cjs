// Run from site root with Playwright, a local Chromium and a sample roster. No live requests.
const fs=require("node:fs"),assert=require("node:assert/strict"),{chromium}=require("playwright");
const uid="11111111-1111-4111-8111-111111111111",origin="https://roster.test/";
const fixture="012345abcdef";
async function check(browser,role,width){
 const demo=role==="demo",guest=role==="guest",owner=role==="owner";
 const c=await browser.newContext({viewport:{width,height:790},serviceWorkers:"block",colorScheme:"dark"});
 const p=await c.newPage(),errors=[];p.setDefaultTimeout(7500);
 p.on("pageerror",err=>errors.push(err.message));
 let linked=role==="linked",calls=0,staff=0;
 const root=demo?"analytics-test/":"";
 if(!demo&&!guest)await c.addInitScript(uid=>localStorage.setItem("3bepb-account-session-v1",JSON.stringify({id:uid,nick:"tester",access:"fixture-access",refresh:"fixture-refresh",expires:Date.now()+86400000})),uid);
 await c.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{window.copied=text}}}));
 await c.route("**/*",route=>{
   const req=route.request(),u=new URL(req.url()),file=decodeURIComponent(u.pathname).split("/").pop()||"index.html";
   const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"GET,POST,OPTIONS"};
   if(req.method()==="OPTIONS")return route.fulfill({status:204,headers});
   if(u.host==="roster.test"&&["index.html","project-core.js","version.json"].includes(file)&&fs.existsSync(root+file))return route.fulfill({path:root+file});
   if(file==="Состав полка.md")return route.fulfill({headers,contentType:"text/plain; charset=utf-8",body:fs.readFileSync(demo?root+"measurements/2026-12-29/"+file:"sample.md","utf8")});
   if(!demo&&u.hostname.endsWith(".supabase.co")){
     let value={};
     if(file==="user")value={id:uid,email:"tester@accounts.example.com"};
     if(file==="squadron_my_access")value={role:owner?"owner":"member",permissions:["statistics"]};
     if(file==="staff_my_access"){staff++;value={owner,grants:[],link:linked?{nick:"Tester",active:true,rank:"Рядовой"}:null};}
     if(file==="staff_challenge"){
       calls++;
       if(role==="retry"&&calls===1)return route.fulfill({headers,status:503,json:{error:"offline"}});
       value={code:fixture,expires_at:new Date(Date.now()+(role==="retry"?1200:300000)).toISOString()};
     }
     return route.fulfill({headers,json:value});
   }
   if(demo&&req.method()!=="GET")errors.push("demo attempted a write");
   return route.fulfill({status:404,headers,body:""});
 });
 await p.goto(origin+root+(demo?"?demo=member&confirm=1":"?q=gs"));
 await p.waitForFunction(()=>typeof SystemCore!=="undefined"&&SystemCore.runtimeHealth().state==="running");
 const loc=id=>p.locator("#"+id),launch=loc("identity-launch"),code=loc("staff-code-value");
 // A signed-in member has no staff permissions and is granted only "statistics".
 const tabs=p.locator("#system-core [data-system-tab]:visible");
 assert.match(await loc("system-summary").innerText(),guest?/Обновление приложения/:/Центр системы/);
 await loc("system-summary").click();
 if(guest){
   assert.equal(await tabs.count(),0);
   assert(await loc("system-panel-version").isVisible());
   assert(await loc("system-panel-overview").isHidden());
   await p.evaluate(()=>SystemCore.openSystem("data"));
   assert(await loc("system-panel-data").isHidden());
 }else{
   const expected=["overview","cores","speed",...(owner?["journal"]:[]),"data","version"];
   assert.deepEqual(await tabs.evaluateAll(items=>items.map(t=>t.dataset.systemTab)),expected);
   for(const name of expected){
     await p.locator('[data-system-tab="'+name+'"]').click();
     assert(await loc("system-panel-"+name).isVisible());
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     if(name==="cores")assert(await loc("system-core-versions").locator("li").count()>0);
   }
   if(!owner){
     await p.evaluate(()=>SystemCore.openSystem("journal"));
     assert(await loc("system-panel-journal").isHidden());
     assert(await loc("system-panel-overview").isVisible());
     assert(await loc("staff-owner").isHidden());
     assert(await loc("staff-center").isHidden());
     if(!demo)assert(await loc("measurement-center").isHidden());
   }
 }
 await loc("system-summary").click();
 await loc("profile-launch").click();await loc("profile-menu-settings").click();
 if(!guest){
   await loc("preferences-system").click();
   assert(await loc("system-panel-overview").isVisible());
   await loc("system-summary").click();
 }else{
   assert(await loc("preferences-system").isHidden());
   await loc("preferences-close").click();
 }
 assert.equal(calls,0);
 if(["guest","linked","owner"].includes(role)){
   if(!guest)assert(staff>0);
   assert(await launch.isHidden());
 }else{
   await launch.waitFor({state:"visible"});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(process.env.CHECK_SHOTS)await p.screenshot({path:"../home-"+role+".png"});
   await launch.click();
   assert(await loc("account-dialog").isVisible());
   if(role==="retry"){
     await p.getByRole("button",{name:"Повторить",exact:true}).click();
   }
   await loc("staff-code-copy").waitFor({state:"visible"});
   assert.equal(await code.textContent(),demo?"0000abcde123":fixture);
   assert(await p.evaluate(()=>{const el=document.querySelector("#staff-code-value");return el.getBoundingClientRect().bottom<=innerHeight&&el.scrollWidth<=el.clientWidth}));
   if(process.env.CHECK_SHOTS)await p.screenshot({path:"../code-"+role+".png"});
   await loc("staff-code-copy").click();
   assert.equal(await p.evaluate(()=>window.copied),await code.textContent());
   if(role==="retry"){
     await p.waitForFunction(()=>document.querySelector("#staff-code-result").textContent.includes("истёк"));
     assert(await loc("staff-code-copy").isHidden());
     assert.equal(await code.textContent(),"");
   }else{
     await loc("account-close").click();await launch.click();
     assert.equal(calls,demo?0:1);
     if(!demo){
       linked=true;
       await p.evaluate(()=>SchedulerCore.trigger("staff.refresh"));
       await launch.waitFor({state:"hidden"});
       assert.equal(await code.textContent(),"");
       assert(await loc("staff-code-copy").isHidden());
     }
   }
 }
 assert.deepEqual(errors,[]);await c.close();console.log(role,width,"OK");
}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});try{
 for(const [role,width] of [["pending",375],["demo",390],["retry",1280],["linked",320],["guest",390],["owner",1280]])await check(browser,role,width);
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
