// Isolated browser benchmark: identical report, guest/owner fixtures, no real external traffic.
const assert=require("node:assert/strict"),fs=require("node:fs"),http=require("node:http");
const {chromium}=require("playwright");
const [baseline,reportFile]=process.argv.slice(2);
if(!baseline||!reportFile)throw Error("Usage: node core/bench_browser.cjs BASELINE_DIR REPORT");
const report=fs.readFileSync(reportFile,"utf8");
const variants=Object.fromEntries([["baseline",baseline],["candidate","."]].map(([key,root])=>[key,{html:fs.readFileSync(root+"/index.html"),meta:fs.readFileSync(root+"/version.json")}]));
variants["fault-appearance"]={...variants.candidate,html:Buffer.from(variants.candidate.html.toString().replace("()=>AppearanceCore.init(),{depends:",`()=>{throw Error("fixture appearance failure");},{depends:`))};
variants["fault-access"]={...variants.candidate,html:Buffer.from(variants.candidate.html.toString().replace("()=>AccessCore.init()),{required:",`()=>{throw Error("fixture access failure");}),{required:`))};
assert.notEqual(variants["fault-appearance"].html.toString(),variants.candidate.html.toString());assert.notEqual(variants["fault-access"].html.toString(),variants.candidate.html.toString());
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1"),parts=u.pathname.split("/"),v=variants[parts[1]],file=parts[2]||"index.html";res.setHeader("Cache-Control","no-store");if(!v){res.writeHead(404);return res.end();}if(file==="index.html"){res.setHeader("Content-Type","text/html; charset=utf-8");return res.end(v.html);}if(file==="version.json"){res.setHeader("Content-Type","application/json");return res.end(v.meta);}res.writeHead(404);res.end();});
const uid="11111111-1111-4111-8111-111111111111",pid="22222222-2222-4222-8222-222222222222",permissions=Object.keys(require("./access.js").labels);
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"GET,POST,OPTIONS"};
async function context(browser,role){
 const ctx=await browser.newContext({viewport:{width:1280,height:800},screen:{width:1280,height:800},serviceWorkers:"block"}),calls=[];
 await ctx.route("https://**/*",async route=>{const req=route.request(),u=new URL(req.url()),path=u.pathname,name=path.split("/").at(-1);
  if(req.method()==="OPTIONS")return route.fulfill({status:204,headers});
  if(u.hostname==="raw.githubusercontent.com"&&decodeURIComponent(path).endsWith("История замеров.csv")){calls.push("history.fetch");await new Promise(resolve=>setTimeout(resolve,150));try{return await route.fulfill({headers,contentType:"text/csv; charset=utf-8",body:"месяц,дата,игрок,РБ_бои,СБ_бои,проверка_от,звание\n2026-12,2026-12-01,Tester,10,20,,Офицер\n2026-12,2026-12-02,Tester,12,24,,Офицер\n"});}catch{return;}}
  if(u.hostname==="raw.githubusercontent.com"&&decodeURIComponent(path).endsWith("Состав полка.md"))return route.fulfill({headers,contentType:"text/plain; charset=utf-8",body:report});
  if(u.hostname.endsWith(".supabase.co")){calls.push(name);let data,status=200;
   if(path==="/auth/v1/user")data={id:uid,email:"tester@accounts.example.com"};
   else if(name==="squadron_my_access")data={role,permissions};
   else if(name==="staff_my_access")data={owner:role==="owner",grants:["read","comment","audit"],link:{person_id:pid,nick:"Tester",rank:"Офицер",active:true}};
   else if(name==="staff_list")data=[{id:pid,nick:"Tester",rank:"Офицер",active:true,marks:[]}];
   else if(name==="staff_inbox")data={unread:0,items:[]};
   else if(["staff_expiry","staff_records","staff_actions","staff_audit"].includes(name))data=[];
   else if(name==="app_activity_ping")data={ok:true};
   else {status=404;data={error:"fixture missing"};}
   return route.fulfill({status,headers,contentType:"application/json",body:JSON.stringify(data)});
  }return route.fulfill({status:404,headers,body:""});
 });
 await ctx.addInitScript(({role,uid})=>{
  if(role==="owner"&&!localStorage.getItem("3bepb-account-session-v1"))localStorage.setItem("3bepb-account-session-v1",JSON.stringify({id:uid,nick:"tester",access:"fixture-access",refresh:"fixture-refresh",expires:Date.now()+86400000}));
  const observer=new MutationObserver(()=>{const health=document.getElementById("core-health"),filters=document.getElementById("filters");if(health&&["ok","warning"].includes(health.dataset.state)&&filters&&!filters.hidden){window.__benchmarkReportReady=performance.now();observer.disconnect();}});
  observer.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden","data-state"]});
 },{role,uid});
 const page=await ctx.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e)));page.setDefaultTimeout(15000);return {ctx,page,errors,calls};
}
async function ready(page){await page.waitForFunction(()=>Number.isFinite(window.__benchmarkReportReady));return page.evaluate(()=>window.__benchmarkReportReady);}
async function candidateMetrics(page){await page.waitForFunction(()=>typeof PerformanceCore!=="undefined"&&PerformanceCore.snapshot().operations["startup.navigation"]?.count===1);return page.evaluate(()=>({snapshot:PerformanceCore.snapshot(),history:PerformanceCore.history()}));}
function summary(xs){const sorted=[...xs].sort((a,b)=>a-b);return {count:xs.length,medianMs:(sorted[4]+sorted[5])/2,p95Ms:sorted[9],samplesMs:xs};}
(async()=>{await new Promise(ok=>server.listen(0,"127.0.0.1",ok));const origin="http://127.0.0.1:"+server.address().port;let browser;try{
 browser=await chromium.launch({headless:true});const results={baseline:{cold:[],warm:[]},candidate:{cold:[],warm:[]}};
 for(let i=0;i<10;i++)for(const key of (i%2?["candidate","baseline"]:["baseline","candidate"])){
  const {ctx,page,errors,calls}=await context(browser,"guest");try{
   await page.goto(origin+"/"+key+"/");results[key].cold.push(await ready(page));
   if(key==="candidate"){const m=await candidateMetrics(page);assert.equal(m.snapshot.operations["report.parse"].count,1);assert.equal(m.snapshot.operations["report.audit"].count,1);assert.equal(m.snapshot.operations["report.fetch"].errors,0);assert.equal(m.history.length,1);assert.equal(await page.evaluate(()=>JournalCore.snapshot()),null);assert.equal(await page.evaluate(()=>JournalCore.exportText()),null);await page.evaluate(()=>SystemCore.openSystem("speed"));assert.equal(await page.locator("#system-panel-version").isVisible(),true);assert.equal(await page.locator("#system-panel-speed").isVisible(),false);assert.equal(await page.locator("#update-check").isVisible(),true);await page.evaluate(()=>{document.getElementById("system-core").open=false;});const health=await page.evaluate(()=>SystemCore.runtimeHealth());assert.equal(health.state,"running");assert.equal(health.total,18);assert.equal(health.errors,0);}
   await page.reload();results[key].warm.push(await ready(page));
   if(key==="candidate"){const m=await candidateMetrics(page);assert.equal(m.history.length,2);}
   assert.deepEqual(errors,[]);assert(!calls.some(x=>x.startsWith("staff_")));
  }finally{await ctx.close();}
 }
 const owner=await context(browser,"owner");try{await owner.page.goto(origin+"/candidate/");await ready(owner.page);const m=await candidateMetrics(owner.page);assert(m.snapshot.operations["network.account"]?.count>0);assert(m.snapshot.operations["network.rpc"]?.count>0);assert.equal(await owner.page.locator("html").getAttribute("data-role"),"owner");const health=await owner.page.evaluate(()=>SystemCore.runtimeHealth());assert.equal(health.state,"running");assert.equal(health.total,18);assert.equal(health.errors,0);assert.equal(await owner.page.evaluate(()=>document.getElementById("app-help").nextElementSibling.id),"system-core");assert.equal(await owner.page.locator("#system-core").getAttribute("open"),null);await owner.page.evaluate(()=>SystemCore.openSystem("cores"));assert.equal(await owner.page.locator("#system-core-versions li").count(),4);assert.equal(await owner.page.locator("#system-task-list li").count(),7);await owner.page.evaluate(()=>SystemCore.openSystem("speed"));assert(await owner.page.locator("#system-speed-rows tr").count()>4);assert((await owner.page.locator("#system-start-ms").textContent()).includes("мс"));await owner.page.evaluate(()=>{document.getElementById("system-core").open=false;});assert.equal(await owner.page.evaluate(()=>ModuleCore.taskSnapshot().filter(x=>x.state==="running").length),0);assert.equal(await owner.page.evaluate(()=>PerformanceCore.snapshot().operations["report.features"]?.count||0),0);await owner.page.evaluate(()=>{document.getElementById("member-analytics").open=true;document.getElementById("module-statistics").open=true;ModuleCore.refreshTasks();});assert(await owner.page.locator("#analytics-0").locator(".analytic-metric").count()>0);await owner.page.evaluate(()=>{document.getElementById("module-statistics").open=false;ModuleCore.refreshTasks();});assert.equal(await owner.page.locator("#analytics-0").locator("li").count(),0);
 assert.equal(owner.calls.filter(x=>x==="history.fetch").length,0);
 await owner.page.evaluate(()=>{const original=window.fetch;window.__historySignals=[];window.fetch=(url,options)=>{if(decodeURIComponent(String(url)).endsWith("История замеров.csv"))window.__historySignals.push(options.signal);return original(url,options);};document.getElementById("member-history").open=true;document.getElementById("module-archive").open=true;ModuleCore.refreshTasks();});
 await owner.page.waitForFunction(()=>window.__historySignals.length===1);
 await owner.page.evaluate(()=>{document.getElementById("module-archive").open=false;ModuleCore.refreshTasks();});
 assert.equal(await owner.page.evaluate(()=>window.__historySignals[0].aborted),true);
 await owner.page.evaluate(()=>{document.getElementById("member-analytics").open=true;document.getElementById("module-profile").open=true;document.getElementById("module-archive").open=true;ModuleCore.refreshTasks();});
 await owner.page.waitForFunction(()=>document.getElementById("archive-source").textContent.includes("актуальная история"));
 assert.equal(await owner.page.evaluate(()=>window.__historySignals.length),2);
 assert(await owner.page.locator("#archive-content details").count()>0);
 await owner.page.evaluate(()=>{document.getElementById("module-calendar").open=true;ModuleCore.refreshTasks();});
 assert.equal(await owner.page.locator("#calendar-content .calendar-grid").count(),1);
 assert.equal(await owner.page.evaluate(()=>window.__historySignals.length),2);
 await owner.page.evaluate(()=>{document.getElementById("module-statistics").open=true;ModuleCore.refreshTasks();const checkbox=[...document.querySelectorAll("#module-list label")].find(x=>x.textContent.includes("Рейтинги топ-10")).querySelector("input");checkbox.checked=false;checkbox.dispatchEvent(new Event("change"));});
 assert.equal(await owner.page.locator("#analytics-0 .module-leaders").count(),0);
 await owner.page.evaluate(()=>{const checkbox=[...document.querySelectorAll("#module-list label")].find(x=>x.textContent.includes("Рейтинги топ-10")).querySelector("input");checkbox.checked=true;checkbox.dispatchEvent(new Event("change"));});
 assert.equal(await owner.page.locator("#analytics-0 .module-leaders").count(),1);
 await owner.page.evaluate(()=>{document.getElementById("member-history").open=false;document.getElementById("member-analytics").open=false;ModuleCore.refreshTasks();});
 assert.equal(await owner.page.evaluate(()=>ModuleCore.taskSnapshot().filter(x=>x.state==="running").length),0);
 assert.equal(await owner.page.locator("#archive-content details").count(),0);assert.equal(await owner.page.locator("#calendar-content .calendar-grid").count(),0);
 console.log("Module Core browser: deferred work, request abort, single shared history, cached calendar, live leaders toggle and cleanup");
 assert.deepEqual(owner.errors,[]);assert(!JSON.stringify(m).includes("fixture-access"));const journal=await owner.page.evaluate(()=>{JournalCore.flush();return JournalCore.snapshot();});assert(journal.entries>0);assert(journal.events.some(e=>e.code==="startup.access"&&typeof e.durationMs==="number"));assert(!JSON.stringify(journal).includes("fixture-access"));await owner.page.evaluate(()=>{SystemCore.openSystem("journal");const root=document.getElementById("module-journal");root.open=true;root.dispatchEvent(new Event("toggle"));const s=document.getElementById("journal-system");s.value="access";s.dispatchEvent(new Event("change"));});const filtered=await owner.page.evaluate(()=>({events:JournalCore.snapshot().events,exported:JournalCore.exportText(),displayed:document.getElementById("journal-list").textContent}));assert(filtered.events.length>0&&filtered.events.every(e=>e.system==="access"));assert(filtered.exported.includes("access ·"));assert(!filtered.exported.includes("data ·"));assert(filtered.displayed.includes("Проверка доступа"));assert.equal(await owner.page.evaluate(()=>JournalCore.clear()),true);assert.equal(await owner.page.evaluate(()=>JournalCore.snapshot().entries),0);}finally{await owner.ctx.close();}
 const optional=await context(browser,"owner");try{await optional.page.goto(origin+"/fault-appearance/");await ready(optional.page);await candidateMetrics(optional.page);const s=await optional.page.evaluate(()=>({health:SystemCore.runtimeHealth(),items:SystemCore.runtimeSnapshot(),role:AccessCore.getRole()}));assert.equal(s.health.state,"limited");assert.equal(s.role,"owner");assert.equal(s.items.find(x=>x.id==="appearance").state,"error");assert.equal(s.items.find(x=>x.id==="workspace").state,"blocked");assert.equal(s.items.find(x=>x.id==="report").state,"running");assert.deepEqual(optional.errors,[]);}finally{await optional.ctx.close();}
 const denied=await context(browser,"owner");try{await denied.page.goto(origin+"/fault-access/");await denied.page.waitForFunction(()=>typeof SystemCore!=="undefined"&&SystemCore.runtimeHealth().state==="error"&&SystemCore.runtimeSnapshot().every(x=>!["waiting","starting"].includes(x.state)));const s=await denied.page.evaluate(()=>({role:AccessCore.getRole(),can:AccessCore.can("manage-accounts"),items:SystemCore.runtimeSnapshot()}));assert.equal(s.role,"guest");assert.equal(s.can,false);assert.equal(s.items.find(x=>x.id==="report").state,"blocked");assert(!denied.calls.some(x=>x.startsWith("staff_")));assert.deepEqual(denied.errors,[]);}finally{await denied.ctx.close();}
 console.log("Browser injected startup failures: optional appearance isolated; critical access failed closed");
 console.log("System Center browser: main placement, owner core/speed/journal panels, guest update-only navigation");
 console.log("Browser candidate regression OK: cold/warm guest, owner auth/RPC, startup metrics, local history, owner-only journal filtering/export/clear, no page errors");
 console.log(JSON.stringify({scenario:"Chromium desktop guest web, mocked network, report ready; cold=new browser context, warm=reload with local state",baseline:{cold:summary(results.baseline.cold),warm:summary(results.baseline.warm)},candidate:{cold:summary(results.candidate.cold),warm:summary(results.candidate.warm)}},null,2));
 }finally{await browser?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
