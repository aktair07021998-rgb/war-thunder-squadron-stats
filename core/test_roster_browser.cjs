// Isolated browser integration. All Supabase requests intercepted; no production writes.
const assert=require("node:assert/strict"),fs=require("node:fs"),http=require("node:http"),vm=require("node:vm");
const {chromium}=require("playwright"),core=require("./roster.js");
const report=fs.readFileSync(process.argv[2],"utf8"),shell=fs.readFileSync("index.html","utf8");
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync("core/data.js","utf8")+"\nthis.read=readReport",ctx);
const sample=core.seedFromReport(ctx.read(report)).filter(p=>p.rank==="Рядовой").slice(0,2);
assert.equal(sample.length,2);
const people=sample.map((p,i)=>({...p,id:"fixture-"+i,marks:[]}));
const uid="11111111-1111-4111-8111-111111111111",pid="officer-fixture";
const perms=Object.keys(require("./access.js").labels),events=[],readByAccount=new Map();const supportThreads=[];let supportSequence=0;const approvedAccounts=new Set(["outsider"]);
const server=http.createServer((req,res)=>{res.setHeader("Cache-Control","no-store");if(req.url.endsWith("version.json")){res.setHeader("Content-Type","application/json");return res.end(fs.readFileSync("version.json"));}res.setHeader("Content-Type","text/html; charset=utf-8");res.end(shell);});
(async()=>{let b;await new Promise(ok=>server.listen(0,"127.0.0.1",ok));try{
 b=await chromium.launch({headless:true});const origin="http://127.0.0.1:"+server.address().port;
 async function device(role,width){
 const c=await b.newContext({viewport:{width,height:844},isMobile:width<600,hasTouch:width<600,serviceWorkers:"block"}),calls=[],errors=[];
 await c.route("https://**/*",async r=>{const u=new URL(r.request().url()),name=u.pathname.split("/").at(-1),headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"GET,POST,OPTIONS"};if(r.request().method()==="OPTIONS")return r.fulfill({status:204,headers});if(u.hostname==="raw.githubusercontent.com"&&decodeURIComponent(u.pathname).endsWith("Состав полка.md"))return r.fulfill({headers,contentType:"text/plain; charset=utf-8",body:report});
 if(!u.hostname.endsWith(".supabase.co"))return r.fulfill({status:404,headers,body:""});
 calls.push(name);let v=null,status=200;const a=r.request().method()==="POST"?r.request().postDataJSON()||{}:{};
 if(name==="roster_public")v={schema:1,members:people.filter(x=>x.active).map(({nick,rank,profile_url})=>({nick,rank,profile_url}))};
 else if(role==="guest"){status=403;v={message:"fixture forbidden"};}
 else if(u.pathname==="/auth/v1/user")v={id:uid,email:"tester@accounts.example.com"};
 else if(name==="squadron_my_access")v={role:["demo","owner"].includes(role)?"owner":"member",permissions:perms};
 else if(name==="staff_my_access")v={owner:false,grants:["read","roster-add","roster-status"],link:{person_id:pid,nick:"Tester",rank:"Офицер",active:true}};
 else if(name==="staff_list")v=people;
 else if(name.startsWith("support_")){const own=role==="owner",allowedThreads=supportThreads.filter(t=>own||t.account===role),thread=allowedThreads.find(t=>t.id===a.p_thread),incoming=m=>own?m.sender!=="owner":m.sender==="owner";if(name==="support_accounts"&&own){v={has_more:false,accounts:[{user_id:"officer",nickname:"officer",approved:approvedAccounts.has("officer")}]};}else if(name==="support_set_approval"&&own){if(a.p_approved)approvedAccounts.add(a.p_user);else approvedAccounts.delete(a.p_user);v={approved:a.p_approved};}else if(!own&&!approvedAccounts.has(role)){if(name==="support_list")v={approved:false,unread:0,has_more:false,threads:[]};else{status=403;v={message:"approval required"};}}else if(name==="support_list"){v={approved:true,unread:allowedThreads.flatMap(t=>t.messages).filter(m=>incoming(m)&&!m.read_at).length,has_more:false,threads:allowedThreads.map(t=>({id:t.id,subject:t.subject,author:t.account,updated_at:t.updated_at,unread:t.messages.filter(m=>incoming(m)&&!m.read_at).length}))};}else if(name==="support_create"&&!own){const t={id:"thread-"+(++supportSequence),account:role,subject:a.p_subject,app_version:a.p_version,updated_at:new Date().toISOString(),messages:[{id:String(++supportSequence),author:role,sender:role,body:a.p_body,created_at:new Date().toISOString(),read_at:null}]};supportThreads.push(t);v={id:t.id};}else if(thread&&name==="support_read"){v={subject:thread.subject,app_version:thread.app_version,messages:thread.messages.map(m=>({...m,incoming:incoming(m)}))};}else if(thread&&name==="support_reply"){thread.messages.push({id:String(++supportSequence),author:own?"Разработчик":role,sender:role,body:a.p_body,created_at:new Date().toISOString(),read_at:null});v={id:thread.id};}else if(thread&&name==="support_ack"){for(const m of thread.messages)if(incoming(m)&&a.p_ids.includes(m.id))m.read_at=new Date().toISOString();v={marked:a.p_ids.length};}else{status=403;v={message:"denied"};}}
 else if(name==="staff_inbox"){const account=role==="receiver"?"receiver":"officer";const read=readByAccount.get(account)||new Set();const items=events.filter(e=>["add","delete"].includes(e.operation)).map(e=>({...e,id:String(e.event_id),read_at:read.has(String(e.event_id))?"2026-12-04T10:00:00Z":null}));v={unread:items.filter(x=>!x.read_at).length,items:a.p_unread?items.filter(x=>!x.read_at):items};}
 else if(name==="staff_inbox_read"){const account=role==="receiver"?"receiver":"officer";const read=readByAccount.get(account)||new Set();for(const id of a.p_ids)read.add(id);readByAccount.set(account,read);v={marked:a.p_ids.length};}
 else if(["staff_expiry","staff_records"].includes(name))v=[];
 else if(name==="staff_actions")v=events;
 else if(name==="staff_audit")v=events.filter(e=>e.person_id===a.p_person).map(e=>({...e,id:e.event_id,detail:{operation:e.operation,reason:e.body}}));
 else if(name==="app_activity_ping")v={ok:true};
 else if(name==="staff_roster_add"){const p={id:"new-fixture-"+(events.length+1),nick:a.p_nick,rank:a.p_rank,profile_url:a.p_profile_url,active:true,marks:[]};people.push(p);events.unshift({event_id:events.length+1,action:"roster",operation:"add",kind:"roster",person_id:p.id,nick:p.nick,author:"Tester",body:"Ручное добавление участника",created_at:new Date().toISOString(),mine:true});v={id:p.id};}
 else if(name==="staff_roster_promote"){const p=people.find(p=>p.id===a.p_person);assert(p&&p.rank==="Рядовой");p.rank="Сержант";events.unshift({event_id:events.length+1,action:"roster",operation:"update",kind:"roster",person_id:p.id,nick:p.nick,author:"Tester",body:a.p_reason,created_at:new Date().toISOString(),mine:true});v={id:p.id,rank:p.rank};}
 else if(name==="staff_roster_delete"){const p=people.find(p=>p.id===a.p_person);assert(p);people.splice(people.indexOf(p),1);events.unshift({event_id:events.length+1,action:"roster",operation:"delete",kind:"roster",person_id:null,nick:p.nick,author:"Tester",body:a.p_reason,created_at:new Date().toISOString(),mine:true});v={id:p.id,deleted:true};}
 else{status=404;v={message:"fixture missing"};}
 return r.fulfill({status,headers,contentType:"application/json",body:JSON.stringify(v)});});
 if(role!=="guest")await c.addInitScript(({uid,role})=>{localStorage.setItem("3bepb-account-session-v1",JSON.stringify({id:uid,nick:"tester",access:"fixture-access",refresh:"fixture-refresh",expires:Date.now()+86400000}));if(role==="demo")sessionStorage.setItem("3bepb-account-session-v1:role-preview","officer");},{uid,role});
 await c.addInitScript(()=>localStorage.setItem("3bepb-roster-guide-v1.12:web","seen"));
 const p=await c.newPage();p.on("pageerror",e=>errors.push(String(e)));p.setDefaultTimeout(20000);await p.goto(origin+"/");try{await p.waitForFunction(()=>document.getElementById("roster-sync-state").dataset.state==="live");}catch(e){console.error("Roster boot failure",role,await p.locator("#roster-sync-state").textContent(),await p.locator("#access-level").textContent(),calls,errors);throw e;}return {c,p,calls,errors};
 }
 const a=await device("officer",390),g=await device("guest",1280),p=a.p,q=g.p;
 const count=async(page,n)=>page.waitForFunction(n=>{const meta=document.getElementById("report-meta").textContent;return meta.includes("Актуальный состав: "+n)&&!/(?:Игроков|Участников):\s*\d+/i.test(meta)&&document.getElementById("roster-count").textContent===String(n);},n);
 await count(p,2);await count(q,2);
 assert(await q.locator("#support-launch").isHidden());await q.locator("#support-module summary").click();await q.locator("#support-module-guest").getByText("Для отправки обращений необходимо зарегистрироваться и подтвердить свой аккаунт у разработчика.").waitFor({state:"visible"});assert(await q.locator("#support-module-open").isHidden());assert(await q.locator("#support-dialog").isHidden());await q.locator("#support-module summary").click();await p.locator("#support-module summary").waitFor({state:"visible"});
 assert(!g.calls.some(x=>x.startsWith("support_")));
 await p.locator("#support-module summary").click();await p.locator("#support-module-open").click();
 await p.locator("#support-status").getByText("Доступ к обращениям ожидает подтверждения разработчиком.").waitFor();
 assert(await p.locator("#support-new").isHidden());
 const dev=await device("owner",1280),dp=dev.p;
 await dp.locator("#profile-launch").click();await dp.locator("#support-launch").click();
 await dp.locator("#support-approval-panel summary").click();
 await dp.locator("#support-accounts-list").getByRole("button",{name:"Подтвердить",exact:true}).click();
 await dp.locator("#support-accounts-list").getByText("Подтверждён",{exact:true}).waitFor();
 await dp.locator("#support-close").click();
 await p.locator("#support-refresh").click();
 await p.locator("#support-title-input").fill("Test private report");await p.locator("#support-body-input").fill("Only developer sees this");
 await p.locator("#support-send").click();await p.locator("#support-messages").getByText("Only developer sees this",{exact:true}).waitFor();
 await dp.evaluate(()=>document.dispatchEvent(new Event("access-state-change")));await dp.locator("#support-header-badge").waitFor({state:"visible"});await dp.locator("#profile-launch").click();await dp.locator("#support-launch").click();
 await dp.locator("#support-list button").filter({hasText:"Test private report"}).click();
 await dp.locator("#support-messages").getByText("Only developer sees this",{exact:true}).waitFor();await dp.locator("#support-reply-input").fill("Fixed in next release");await dp.locator("#support-reply").click();await dp.locator("#support-messages").getByText("Fixed in next release",{exact:true}).waitFor();
 await p.locator("#support-refresh").click();await p.locator("#support-messages").getByText("Fixed in next release",{exact:true}).waitFor();
 const outsider=await device("outsider",390);await outsider.p.locator("#profile-launch").click();await outsider.p.locator("#support-launch").click();await outsider.p.locator("#support-list").getByText("Обращений пока нет.").waitFor();await outsider.c.close();await dev.c.close();await p.locator("#support-close").click();
 await p.locator("#players-section > summary").click();
 await q.locator("#players-section > summary").click();
 for(const devicePage of [p,q]){
   const icon=devicePage.locator("#view .roster-nick-icon").first();
   await icon.waitFor({state:"visible"});assert(await icon.getAttribute("aria-label"));assert.equal(await icon.getAttribute("aria-expanded"),"false");
   const label=icon.locator("..").locator(".roster-icon-label");
   await icon.click();assert(await label.isVisible());assert.equal(await icon.getAttribute("aria-expanded"),"true");
   await icon.click();assert(await label.isHidden());assert.equal(await icon.getAttribute("aria-expanded"),"false");
   assert.equal(await icon.locator("..").locator("a[href*='warthunder.com']").count(),1);
 }
 await p.locator("#filter-toggle").click();
 await p.locator("#roster-pin").uncheck();assert.equal(await p.locator("#roster-toolbar").evaluate(e=>getComputedStyle(e).position),"static");
 await p.locator("#roster-pin").check();assert.equal(await p.locator("#roster-toolbar").evaluate(e=>getComputedStyle(e).position),"sticky");
 await p.locator("#filter-toggle").click();
 assert(await q.locator("#roster-add-main").isHidden());
 await p.locator("#roster-add-main").click();
 assert.equal(await p.locator("#staff-editor select").inputValue(),"Рядовой");
 assert.deepEqual(await p.locator("#staff-editor select option").allTextContents(),["Рядовой","Сержант"]);
 const editor=p.locator("#staff-editor");
 await editor.locator('input[type="text"]').fill("Roster_Test_Only");
 await editor.locator('input[type="url"]').fill(core.profileUrl("Roster_Test_Only"));
 await editor.getByRole("button",{name:"Сохранить",exact:true}).click();
 await count(p,3);await q.locator("#roster-sync-refresh").click();await count(q,3);
 await p.locator("#staff-person").selectOption("new-fixture-1");
 await p.locator("#staff-dossier h3 .roster-nick-icon").waitFor({state:"visible"});assert.equal(await p.locator("#staff-dossier h3 .roster-nick-icon").textContent(),"🆕");
 await p.locator("#staff-tabs").waitFor({state:"hidden"});assert.equal(await p.locator("#staff-dialog-title").textContent(),"Личное дело");
 await p.locator("#staff-back").click();await p.locator("#staff-tabs").waitFor({state:"visible"});assert.equal(await p.locator("#staff-dialog-title").textContent(),"Офицерский центр");
 await p.locator("#staff-person").selectOption("new-fixture-1");await p.getByRole("button",{name:"Исключить из состава",exact:true}).click();
 await editor.locator("textarea").fill("Тест удаления");await editor.locator('input[type="checkbox"]').check();await editor.getByRole("button",{name:"Сохранить",exact:true}).click();
 await count(p,2);await q.locator("#roster-sync-refresh").click();await count(q,2);
 assert.equal(people.some(x=>x.id==="new-fixture-1"),false);
 await p.getByRole("button",{name:"+ Добавить участника",exact:true}).click();
 await editor.locator('input[type="text"]').fill("Roster_Test_Only");
 await editor.locator('input[type="url"]').fill(core.profileUrl("Roster_Test_Only"));
 await editor.getByRole("button",{name:"Сохранить",exact:true}).click();await count(p,3);
 assert.equal(people.filter(x=>x.nick==="Roster_Test_Only").length,1);assert.equal(people.find(x=>x.nick==="Roster_Test_Only").id,"new-fixture-3");assert.deepEqual(events.map(x=>x.operation),["add","delete","add"]);
 await p.locator("#staff-person").selectOption("new-fixture-3");await p.getByRole("button",{name:"Повысить до сержанта",exact:true}).click();
 await editor.locator("textarea").fill("Тест повышения");await editor.getByRole("button",{name:"Сохранить",exact:true}).click();
 await p.locator("#staff-dossier").getByText("Сержант",{exact:true}).waitFor({state:"visible"});assert.equal(people.find(x=>x.id==="new-fixture-3").rank,"Сержант");
 await p.locator("#staff-dialog-close").click();await p.locator("#measurement-refresh").click();await p.waitForFunction(()=>document.getElementById("measurement-state").textContent.includes("Новых замеров нет"));await count(p,3);
 assert(!g.calls.some(x=>x.startsWith("staff_")));assert.deepEqual(a.errors,[]);assert.deepEqual(g.errors,[]);
 console.log("Roster browser: officer add/permanent-delete/re-add, guest synchronization, manual measurement refresh, audit and role isolation (mock server).");
 await a.c.close();await g.c.close();
 const receiver=await device("receiver",390),second=await device("receiver",1280),author=await device("officer",390);
 const noticeCount=async(page,n)=>page.waitForFunction(n=>document.getElementById("staff-inbox-badge").textContent===String(n),n);
 await noticeCount(receiver.p,3);await noticeCount(second.p,3);await noticeCount(author.p,3);
 await receiver.p.locator("#staff-inbox-launch").click();
 await receiver.p.getByText("Участник исключён из состава",{exact:true}).waitFor({state:"visible"});
 await receiver.p.getByText("Тест удаления",{exact:true}).waitFor({state:"visible"});
 await receiver.p.locator("#staff-quick-all").click();
 await receiver.p.getByRole("button",{name:"Отметить показанные прочитанными",exact:true}).click();
 await noticeCount(receiver.p,0);
 await second.p.evaluate(()=>window.dispatchEvent(new Event("online")));await second.p.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
 await noticeCount(second.p,0);await noticeCount(author.p,3);
 assert.deepEqual(receiver.errors,[]);assert.deepEqual(second.errors,[]);assert.deepEqual(author.errors,[]);
 console.log("Roster notifications: independent recipient state and same-account read synchronization (mock server).");
 await receiver.c.close();await second.c.close();await author.c.close();
 const saved=JSON.stringify(people),d=await device("demo",390),page=d.p;
 await page.waitForFunction(()=>AccessCore.getRealRole()==="owner"&&AccountsCore.previewRole()==="officer"&&!document.getElementById("staff-center").hidden);
 await page.waitForFunction(()=>document.getElementById("report-meta").textContent.includes("Актуальный состав: 3"));
 assert(await page.locator("#filters").isHidden());assert.equal(await page.locator("#focus-mode").count(),0);
 await page.locator("#players-section > summary").click();await page.locator("#filters").waitFor({state:"visible"});
 assert.equal(await page.locator("#roster-toolbar").evaluate(e=>getComputedStyle(e).position),"sticky");
 assert(await page.locator("#roster-toolbar").evaluate(e=>e.parentElement.id==="players-section"));
 assert(await page.locator("#filter-options").isHidden());await page.locator("#filter-toggle").click();await page.locator("#filter-options").waitFor({state:"visible"});await page.locator("#rank-filter").selectOption("Рядовой");await page.locator("#filter-toggle").click();assert(await page.locator("#filter-options").isHidden());assert.equal(await page.locator("#rank-filter").inputValue(),"Рядовой");await page.locator("#filter-toggle").click();await page.locator("#reset-filters").click();await page.locator("#filter-toggle").click();
 const nick=sample[0].nick;await page.locator("#search").fill(nick);
 await page.waitForFunction(()=>document.getElementById("found").textContent.includes("1 из 3"));
 await page.getByRole("button",{name:"Личное дело "+nick,exact:true}).click();
 await page.locator("#staff-tabs").waitFor({state:"hidden"});
 assert.equal(await page.locator("#staff-dialog-title").textContent(),"Личное дело");
 const del=page.getByRole("button",{name:"Исключить из состава",exact:true});
 await del.waitFor({state:"visible"});assert(await del.evaluate(e=>e.getBoundingClientRect().height>=44&&e.getBoundingClientRect().width>=e.parentElement.clientWidth-2&&getComputedStyle(e).backgroundColor==="rgb(185, 28, 28)"));
 await del.click();const de=page.locator("#staff-editor");await de.locator("textarea").fill("Demo only");
 await de.getByRole("button",{name:"Сохранить",exact:true}).click();assert(await de.isVisible());
 await de.locator('input[type="checkbox"]').check();await de.getByRole("button",{name:"Сохранить",exact:true}).click();await count(page,2);
 await page.locator("#staff-tabs").waitFor({state:"visible"});
 await page.locator("#staff-feed").click();await page.getByText("Demo only",{exact:true}).waitFor({state:"visible"});
 await page.locator("#staff-cases").click();await page.getByRole("button",{name:"+ Добавить участника",exact:true}).click();
 await de.locator('input[type="text"]').fill(nick);await de.locator('input[type="url"]').fill(core.profileUrl(nick));await de.getByRole("button",{name:"Сохранить",exact:true}).click();await count(page,3);
 assert.equal(JSON.stringify(people),saved);assert(!d.calls.some(n=>n.startsWith("staff_")));assert.deepEqual(d.errors,[]);
 console.log("Officer demo: isolated deletion, confirmation, red full-width action, dossier navigation, re-add, audit, search and sticky controls; zero staff RPC.");
 await d.c.close();
 }finally{await b?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
