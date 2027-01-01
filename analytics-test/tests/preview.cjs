"use strict";
// Run with Playwright, a local Chromium and the dated test snapshot.
// Every network request is intercepted. No external API or credentials are used.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const origin="https://roster.test/analytics-test/";
const dataDir=path.resolve(process.argv[2]||path.join(root,"measurements/2026-12-29"));
const read=name=>fs.readFileSync(path.join(dataDir,name),"utf8");
const report="Состав полка.md",historyCSV="История замеров.csv",windows="Интервалы замеров.json";
const data=new Map([[report,read(report)],[historyCSV,read("Рабочие файлы/"+historyCSV)],[windows,read("Рабочие файлы/"+windows)]]);
const version=require("../version.json");
const errors=[];
async function open(browser,query,width=1440){
  const context=await browser.newContext({viewport:{width,height:width<600?844:920},colorScheme:width===320?"light":"dark",serviceWorkers:"block"});
  const page=await context.newPage(),requests=[],state={report:data.get(report)};
  page.setDefaultTimeout(5000);
  page.on("pageerror",error=>errors.push(String(error.stack)));
  await context.route("**/*",route=>{
    const req=route.request(),u=new URL(req.url()),file=decodeURIComponent(u.pathname).split("/").pop()||"index.html";
    requests.push(file);
    if(req.method()==="GET"){
      if(u.host==="roster.test"&&["index.html","app.js","project-core.js","version.json","manual.js"].includes(file)){
        return route.fulfill({path:path.join(root,file)});
      }
      if(u.host==="roster.test"&&file==="icon-192.png")return route.fulfill({status:204});
      if(u.host==="roster.test"&&u.pathname.startsWith("/analytics-test/measurements/2026-12-29/")&&data.has(file)){
        return route.fulfill({headers:{"access-control-allow-origin":"*"},
          contentType:file===windows?"application/json":"text/plain; charset=utf-8",
          body:file===report?state.report:data.get(file)});
      }
    }
    errors.push("Unexpected request "+req.method()+" "+u.origin+u.pathname);return route.abort();
  });
  await page.goto(origin+query);
  assert.equal(requests.filter(f=>f==="app.js").length,1);
  await page.waitForFunction(()=>document.querySelector("#roster-sync-state").dataset.state==="live");
  const count=await page.evaluate(()=>measurementSnapshot.players.length);
  assert.equal(await page.textContent("#roster-count"),String(count));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(await page.evaluate(()=>SystemCore.runtimeHealth().state),"running");
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll("[id]")].filter(e=>e!==document.getElementById(e.id)).map(e=>e.id)),[]);
  assert.equal(await page.evaluate(()=>INSTALLED_RELEASE.version),version.version);
  assert.equal(requests.filter(f=>f===report).length,1);
  await page.click("#work-open");
  await page.click("#work-learn");
  const topics=await page.locator(".guide-row strong").allTextContents();
  assert.equal(topics.includes(""),false);
  assert.equal(topics.some(t=>t.includes("личное дело")),query.includes("demo=officer"));
  assert.equal(topics.some(t=>t.includes("Discord")),!query.includes("demo=guest"));
  await page.click('[data-topic="find"]');await page.click("#roster-guide-prev");
  assert(await page.isVisible("#guide-menu"));
  await page.click("#roster-guide-skip");
  return {context,page,state,requests,count};
}
const countRows=page=>page.locator("#view tr[data-player], #view article:not(.average-card)").count();
const waitCount=(page,n)=>page.waitForFunction(n=>document.querySelectorAll("#view tr[data-player], #view article:not(.average-card)").length===n,n);
const click=(page,selector)=>page.locator(selector).click();
const button=(page,text)=>page.getByRole("button",{name:text,exact:true}).click();
async function close(context,page){
  assert.deepEqual(await page.evaluate(()=>ModuleCore.taskSnapshot().filter(t=>t.errors)),[]);
  assert.equal(await page.evaluate(()=>RenderCore.snapshot().errors),0);
  assert.deepEqual(errors,[]);await context.close();
}
async function squadSummary(browser){
  const {context,page,count}=await open(browser,"?demo=member",375);
  const root=page.locator("#squad-brief");
  assert(await root.isVisible());
  assert.equal(await page.locator("#competitive-report").count(),0);
  const counts=await root.locator(".brief-group strong").allTextContents();
  assert.equal(counts.map(Number).reduce((a,b)=>a+b),count);
  assert.equal(await root.locator(".brief-mean strong").textContent(),await page.evaluate(()=>reportNumber(InsightsCore.reportAverages(competitiveModel(measurementSnapshot.players).summary).total,2)));
  for(const key of ["active","idle","unknown"]){
    const group=root.locator('[data-activity="'+key+'"]'),n=Number(await group.locator("strong").textContent());
    if(n===0){assert(await group.isDisabled());continue;}
    await group.click();await waitCount(page,n);
    assert.equal(await page.inputValue("#activity-filter"),key);
    await click(page,"#players-section>summary");
  }
  await click(page,"#module-profile>summary");
  assert(await page.isVisible("#profile-search"));
  await page.selectOption("#profile-select","Altair0702");
  await page.waitForSelector("#profile-content .profile-identity");
  assert(await page.evaluate(()=>{
    const heading=document.querySelector("#profile-content h3");
    const link=document.querySelector("#profile-content .profile-link");
    return heading.textContent==="Altair0702"&&heading.clientWidth>120&&link.getBoundingClientRect().top>=heading.getBoundingClientRect().bottom;
  }),"Keep the profile link below the nickname on phones");
  assert.equal(await page.locator("#activity-insights,#ix-root,#module-ranks,#ranks-content").count(),0);
  assert.deepEqual(await page.locator("#member-analytics>details").evaluateAll(nodes=>nodes.map(n=>n.id)),["module-periods","module-profile"]);
  assert.deepEqual(await page.evaluate(()=>ModuleCore.taskSnapshot().filter(t=>["ranks","charts"].includes(t.id))),[]);
  assert.deepEqual(await page.evaluate(()=>AccessCore.normalizeAccess({role:"member",permissions:["ranks","profile"]})),{role:"member",grants:["profile"]});
  assert.equal(await page.evaluate(()=>AccessCore.normalizeGrants(["profile","invalid-permission"])),null);
  await click(page,"#module-profile>summary");
  // An explicit shortcut can open the report once without changing the saved layout.
  for(const id of ["profile-launch","profile-menu-settings","preferences-workspace"])await click(page,"#"+id);
  await page.locator("#workspace-list label").filter({hasText:"Рейтинги и отчёты"}).locator("input").uncheck();
  await page.keyboard.press("Escape");
  assert(await page.isHidden("#module-statistics"));
  await root.locator(".brief-report").click();
  await page.waitForSelector("#competitive-report canvas");
  assert(await page.locator("#module-statistics").evaluate(el=>el.open));
  await click(page,"#module-statistics>summary");
  await page.waitForSelector("#competitive-report",{state:"detached"});
  assert(await page.isHidden("#module-statistics"));
  await close(context,page);
  console.log("Squad summary filters, independent profile and temporary Discord shortcut OK");
}

async function periodReview(browser){
 for(const [role,width] of [["member",320],["officer",390],["guest",1366]]){
  const {context,page,requests,count}=await open(browser,"?demo="+role,width);
  assert.equal(await page.locator("#staff-attention").count(),0);
  assert.equal(await page.locator(".heat-table").count(),0);
  if(role==="guest"){
   assert(await page.isHidden("#module-periods"));
   await page.evaluate(()=>{for(const id of ["member-analytics","module-periods"])document.getElementById(id).open=true;ModuleCore.refreshTasks();});
   assert.equal(await page.locator(".heat-table").count(),0);await close(context,page);continue;
  }
  await page.waitForSelector(".summary-finding");
  assert.match(await page.textContent(".summary-finding"),/28,5%.*РБ/);
  await click(page,".brief-breakdown>summary");
  assert.deepEqual(await page.locator(".pace-row .ops-change").allTextContents(),["+28,5%","+3,4%","+72,8%"]);
  await click(page,"#module-periods>summary");
  await page.waitForSelector(".change-player");
  assert.equal(await page.textContent("#periods-body [data-side=gain]"),"Рост · 43");
  assert.equal(await page.textContent("#periods-body [data-side=drop]"),"Снижение · 28");
  assert.equal(await page.locator(".change-list li").count(),5);
  await click(page,"#periods-body [data-side=drop]");
  assert.match(await page.locator(".change-list strong").first().textContent(),/^−/);
  for(const mode of ["sb","rb","total"]){
    await click(page,"#periods-body [data-mode="+mode+"]");
    assert.equal(await page.getAttribute("#periods-body [data-mode="+mode+"]","aria-pressed"),"true");
  }
  await click(page,"#periods-body [data-side=gain]");
  await click(page,".change-body .change-more");
  assert.equal(await page.locator(".change-list li").count(),17);
  const player=page.locator(".change-player").first(),nick=await player.textContent();
  await player.click();
  await page.waitForFunction(n=>document.querySelector("#profile-select").value===n,nick);
  await page.fill("#profile-search","");
  await click(page,"#module-profile>summary");
  await click(page,"#module-periods>summary");
  assert.equal(await page.locator("#module-calendar,#module-archive,.calendar-grid").count(),0);
  await click(page,"#member-history>summary");
  await click(page,"#module-map>summary");
  await page.waitForSelector(".heat-table tbody tr");
  assert.equal(await page.locator(".heat-table tbody tr").count(),12);
  await click(page,".heat-panel .heat-more");
  assert.equal(await page.locator(".heat-table tbody tr").count(),36);
  const search=".heat-tools input";
  await page.fill(search,"altair0702");
  assert.equal(await page.locator(".heat-table tbody tr").count(),1);
  assert.equal(await page.locator(".heat-table tbody td").last().textContent(),"12,33");
  await page.selectOption(".heat-tools select","sb");
  assert.equal(await page.locator(".heat-table tbody td").last().textContent(),"12,13");
  await page.selectOption(".heat-tools select","rb");
  assert.equal(await page.locator(".heat-table tbody td").last().textContent(),"0,2");
  await page.fill(search,"");
  assert.equal(await page.locator(".heat-table tbody tr").count(),12);
  assert(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(".heat-scroll,.ops-panel,.heat-tools")].every(e=>e.scrollWidth<=e.clientWidth+2)));
  await click(page,"#module-profile>summary");
  await page.selectOption("#profile-select","Altair0702");
  await page.waitForSelector(".personal-benchmark");
  assert.deepEqual(await page.locator(".personal-benchmark tbody tr:first-child td").allTextContents(),["185","129,36","+55,64"]);
  assert.equal(requests.filter(f=>f===historyCSV).length,1);
  await click(page,"#module-map>summary");
  await page.waitForSelector(".heat-table",{state:"detached"});
  if(role==="officer"){
   await click(page,"#staff-center");await click(page,"#staff-attention>summary");
   const review=page.locator("#staff-attention");
   await page.waitForSelector(".attention-row");
   assert.equal(await review.locator('[data-reason="missing"]').count(),1);
   assert.equal(await review.locator('[data-reason="idle"]').count(),12);
   assert.equal(await review.locator('[data-reason="sim"]').count(),14);
   const name=await review.locator(".attention-row strong").first().textContent();
   await review.locator(".attention-row .staff-mark").first().click();
   await page.waitForFunction(nick=>document.querySelector("#staff-dossier").textContent.includes(nick),name);
   await click(page,"#staff-dialog-close");
   await page.waitForSelector("#staff-attention",{state:"detached"});
   await click(page,"#staff-center");await click(page,"#staff-attention>summary");
   const noSB=page.locator(".monitor-filters button").first();
   const n=Number((await noSB.textContent()).split("·").pop().trim());
   await noSB.click();
   assert.equal(await page.inputValue("#activity-filter"),"noSB");
   await waitCount(page,n);
  }else assert(await page.isHidden("#staff-center"));
  assert.equal(await page.textContent("#roster-count"),String(count));
  await close(context,page);
 }
 console.log("Pace, heat map, comparison, staff reasons, dossier, history reuse and access OK");
}

async function profileUi(browser){
  for(const [width,query] of [[320,"?demo=member&confirm=1"],[390,"?demo=officer"],[1366,"?demo=member"]]){
    const {context,page}=await open(browser,query,width);
    const fit=async()=>assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
      "#squad-brief,.brief-group,.brief-metrics,.app-header,.app-header-actions,.ui-copy,dialog[open],dialog[open] .staff-dialog-body,dialog[open] .profile-menu,dialog[open] .profile-menu button,.profile-identity,#demo-toolbar"
    )].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.id||e.className||e.tagName)),[],width+"px");
    await fit();
    await click(page,"#profile-launch");
    assert.equal(await page.textContent("#profile-portrait"),await page.textContent("#profile-avatar"));
    assert.equal(await page.textContent("#profile-role"),await page.textContent("#access-level"));
    assert.equal(await page.isVisible("#profile-menu-account"),query.includes("confirm=1"));
    await fit();
    await click(page,"#profile-menu-settings");
    await fit();
    await click(page,"#preferences-workspace");
    await fit();
    await click(page,"#appearance-tab-style");
    await page.selectOption("#appearance-font","large");
    await page.selectOption("#appearance-theme",width===320?"dark":"light");
    await page.selectOption("#appearance-radius","sharp");
    await fit();
    await page.keyboard.press("Escape");
    await fit();
    await click(page,"#profile-launch");
    await fit();
    await click(page,"#profile-close");
    assert.equal(await page.isVisible("#staff-center"),query.includes("officer"));
    await close(context,page);
  }
  console.log("Profile and preferences navigation, roles, light/dark and large text OK");
}

async function mobileList(browser){
 const {context,page,count,state,requests}=await open(browser,"?demo=member&show=1",375);
 const cards=page.locator("#view article:not(.average-card)");
 await waitCount(page,count);
 const initial=await page.locator("#view .deferred-player").count();
 assert(initial>count/2);
 const last=cards.last();
 const nick=(await last.textContent()).split(" · ")[0];
 const search=page.locator("#search");
 await search.fill(nick);await waitCount(page,1);
 assert.equal(await page.locator(".short-identity h2 a").first().textContent(),nick);
 await page.click(".expand-player");await page.waitForSelector(".player-extra table");
 await search.fill("");await waitCount(page,count);
 await last.scrollIntoViewIfNeeded();
 assert.equal(await last.locator(".expand-player").getAttribute("aria-expanded"),"true");
 const middle=cards.nth(Math.floor(count/2));
 await middle.evaluate(e=>e.scrollIntoView({block:"center"}));await middle.locator(".expand-player").waitFor();
 const height=await middle.evaluate(e=>Math.round(e.getBoundingClientRect().height));
 await page.click("#filter-toggle");
 await page.check('#density [value="full"]');await waitCount(page,count);
 await last.evaluate(e=>e.scrollIntoView({block:"center"}));await last.locator("table").waitFor();
 const full=await last.evaluate(e=>Math.round(e.getBoundingClientRect().height));
 await page.check('#density [value="short"]');
 await page.evaluate(()=>{
   const s=document.getElementById("search");
   for(const q of ["z","oo","gs","Altair0702"]){s.value=q;s.dispatchEvent(new Event("input",{bubbles:true}));}
 });
 await waitCount(page,1);assert.equal(await page.locator("#view .short-identity a").textContent(),"Altair0702");
 await search.fill("");await waitCount(page,count);
 await page.evaluate(()=>document.querySelector("#view .deferred-player").focus());
 assert(await page.evaluate(()=>!!document.activeElement?.closest("#view .short-card")));
 await page.selectOption("#sort","сб-за-месяц-убывание");
 await waitCount(page,count);
 await page.evaluate(()=>window.dispatchEvent(new Event("beforeprint")));
 const names=await page.locator("#view .short-identity h2 a").allTextContents();
 const expected=await page.evaluate(()=>RosterCore.sortDisplayRows(measurementSnapshot.players,"сб-за-месяц-убывание").map(row=>RosterCore.rowIdentity(row).nick));
 assert.deepEqual(names,expected);
 assert.equal(await page.locator("#view .expand-player[aria-expanded=true]").count(),1);
 assert.equal(await page.locator("#view .short-card").count(),count);
 assert.equal(await page.locator("#view .deferred-player").count(),0);
 await page.reload();await page.waitForFunction(()=>systemState.sourceType==="online"&&PerformanceCore.latest("startup.navigation")!=null);
 assert.deepEqual(await page.evaluate(()=>["report.parse","report.audit"].map(n=>PerformanceCore.snapshot().operations[n].count)),[1,1]);
 assert(await page.evaluate(()=>Object.isFrozen(measurementSnapshot.players[0])));
 state.report=data.get(report)+"\n";
 await page.evaluate(()=>document.querySelector("#measurement-refresh").click());
 await page.waitForFunction(()=>!document.getElementById("measurement-refresh").disabled);
 assert.deepEqual(await page.evaluate(()=>["report.parse","report.audit"].map(n=>PerformanceCore.snapshot().operations[n].count)),[2,2]);
 assert.equal(requests.filter(f=>f===report).length,3);
 await page.addInitScript(()=>{window.IntersectionObserver=undefined});
 await page.reload();await waitCount(page,count);
 assert.equal(await page.locator("#view .short-card").count(),count);
 assert.equal(await page.locator("#view .deferred-player").count(),0);
 console.log("Mobile list, scroll, filter, focus, density, print and cache OK",{initial,height,full});
 await close(context,page);
}

async function guest(browser){
  const {context,page,count}=await open(browser,"?demo=guest",320);
  assert.equal(await countRows(page),0);
  assert.equal(await page.isVisible("#staff-center"),false);
  assert.equal(await page.isVisible("#member-analytics"),false);
  assert.equal(await page.locator("#squad-brief").textContent(),"");
  assert.equal(await page.isVisible("#export-tools"),false);
  await click(page,"#project-core-open");await click(page,"#project-core-close");
  await click(page,"#public-inbox-launch");await click(page,"#public-inbox-close");
  await click(page,"#players-section>summary");await waitCount(page,count);
  assert.equal(await page.locator("#view .staff-mark").count(),0);
  await page.locator(".expand-player").first().click();
  assert.equal(await page.locator(".refine-player-link").count(),0);
  assert.equal(await page.evaluate(()=>RenderCore.snapshot().drawn),1);
  await close(context,page);console.log("Guest, 320px, permissions, lazy roster and help OK");
}
async function member(browser){
  const {context,page,count,requests}=await open(browser,"?demo=member&show=1",390);
  assert.equal(await page.isVisible("#staff-center"),false);
  assert.equal(await page.evaluate(()=>RenderCore.snapshot().created),count+2);
  const first=await page.locator(".short-identity h2 a").first().textContent();
  await page.locator(".expand-player").first().click();
  await page.locator(".refine-player-link").first().click();
  await page.waitForFunction(nick=>document.querySelector("#profile-select").value===nick,first);
  await page.waitForFunction(()=>document.querySelector("#profile-content").textContent.length>20);
  await page.evaluate(()=>{
    document.getElementById("member-history").open=true;
    ModuleCore.refreshTasks();
  });
  await page.waitForSelector(".archive-day.regular>summary");
  assert.equal(await page.locator(".archive-results p").count(),0);
  await page.locator(".archive-day.regular>summary").first().click();
  await page.waitForSelector(".archive-results p");
  await page.fill(".archive-records input","Altair0702");
  assert.equal(await page.locator(".archive-results p strong").count(),1);
  assert.equal(requests.filter(f=>f===historyCSV).length,1);
  await page.evaluate(()=>{document.getElementById("module-statistics").open=true;ModuleCore.refreshTasks();});
  const totals=await page.evaluate(()=>[7,6].map(i=>measurementSnapshot.players.filter(r=>battleNumber(r[i])>0).length));
  for(const [i,name] of ["sb","rb"].entries()){
    const group=page.locator(".competition-"+name),rows=group.locator("tbody tr");
    assert.equal(await rows.count(),Math.min(5,totals[i]));
    if(totals[i]>5){
      await group.locator(".leaders-expand").click();assert.equal(await rows.count(),totals[i]);
      await group.locator(".leaders-expand").click();assert.equal(await group.locator("tr[hidden]").count(),totals[i]-5);
    }
  }
  await page.waitForSelector(".competitive-report-tools button:last-child:enabled");
  const title=await page.getAttribute(".competitive-card-image","aria-label");
  assert.match(title,/ТОП-5 СБ/);
  assert.match(title,/Оба режима в среднем на игрока/);
  assert.equal(await page.evaluate(()=>document.querySelector(".competitive-card-image").getBoundingClientRect().right<=innerWidth),true);
  const [download]=await Promise.all([page.waitForEvent("download"),button(page,"↓ Скачать PNG")]);
  const png=fs.readFileSync(await download.path());
  assert.equal(png.readUInt32BE(16),1600);assert.equal(png.readUInt32BE(20),2660);
  const expected=await page.evaluate(()=>document.querySelector(".competitive-card-image").toDataURL().split(",")[1]);
  assert.ok(png.equals(Buffer.from(expected,"base64")));
  await page.evaluate(()=>{document.getElementById("module-statistics").open=false;ModuleCore.refreshTasks();});
  assert.equal(await page.locator(".competitive-card-image").count(),0);
  await close(context,page);console.log("Member, 390px, personal stats, shared history, rankings and PNG OK");
}
async function officer(browser){
  const {context,page,requests,count}=await open(browser,"?demo=officer");
  assert.equal(await page.textContent("#staff-inbox-badge"),"3");
  await click(page,"#staff-inbox-launch");
  await page.locator(".staff-quick-read").first().click();
  await page.waitForFunction(()=>document.getElementById("staff-inbox-badge").textContent==="2");
  await click(page,"#staff-quick-close");
  await click(page,"#staff-center");await click(page,"#staff-cases");
  assert.ok(await page.locator("#staff-person option").count()>=count+1);
  await page.fill("#staff-search","Тестовый игрок 02");
  await page.locator("#staff-player-results button").first().click();
  await page.waitForSelector('#staff-dossier [data-kind="warning"]');
  await click(page,"#staff-dialog-close");
  await click(page,"#players-section>summary");await waitCount(page,count);
  await click(page,"#roster-add-main");
  assert.equal(await page.inputValue("#staff-editor select"),"Рядовой");
  const nick="DemoTest1234";
  await page.fill("#staff-editor input[type=text]",nick);
  await click(page,"#staff-editor .staff-save");
  assert.match(await page.textContent("#staff-editor .staff-feedback"),/ссылку/);
  await page.fill("#staff-editor input[type=url]","https://warthunder.com/ru/community/userinfo/?nick="+nick);
  await click(page,"#staff-editor .staff-save");
  await waitCount(page,count+1);await click(page,"#staff-dialog-close");
  await click(page,"#filter-toggle");
  await page.fill("#search","demotest1234");await waitCount(page,1);
  // The new member has no reading. The roster is filtered to one visible row.
  await page.locator("#module-statistics>summary").click();
  await page.waitForSelector(".competitive-report-tools button:last-child:enabled");
  const description=await page.getAttribute(".competitive-card-image","aria-label");
  assert(description.includes("Участников: "+(count+1)));
  const expected=await page.evaluate(n=>{
    const model=competitiveModel(measurementSnapshot.players);
    return reportNumber((model.sb.total+model.rb.total)/n,2);
  },count+1);
  assert(description.includes("Оба режима в среднем на игрока: "+expected));
  await page.locator("#module-statistics>summary").click();
  await page.locator("tr[data-player] td").nth(4).click();
  await page.selectOption("#sort","сб-за-месяц-убывание");
  assert.equal(await page.locator('#view tr[aria-current="true"] a').textContent(),nick);
  await page.locator("table.wide th a").nth(7).click();
  assert.equal(await page.inputValue("#sort"),"сб-за-месяц-возрастание");
  assert.equal(await page.inputValue("#search"),"demotest1234");
  assert.equal(requests.filter(f=>f===report).length,1);
  await context.setOffline(true);
  await page.selectOption("#sort","alphabet");await waitCount(page,1);
  assert.equal(await page.textContent("#roster-count"),String(count+1));
  assert.equal(await page.textContent("tr[data-player] a"),nick);
  await context.setOffline(false);
  await click(page,"#view .staff-mark");
  await button(page,"+ Заметка");await page.fill("#staff-editor textarea","Тестовая запись");
  await click(page,"#staff-editor .staff-save");await page.waitForSelector('#staff-dossier [data-kind="note"]');
  await click(page,".staff-roster-management>summary");
  await button(page,"Повысить до сержанта");await click(page,"#staff-editor .staff-save");
  await page.waitForFunction(()=>document.querySelector("#staff-dossier").textContent.includes("Сержант"));
  await click(page,".staff-roster-management>summary");
  await button(page,"Исключить из состава");await click(page,"#staff-editor .staff-save");
  await page.waitForSelector("#staff-editor .staff-feedback:not(:empty)");
  assert.equal(await page.textContent("#roster-count"),String(count+1));
  await page.check("#staff-editor input[type=checkbox]");await click(page,"#staff-editor .staff-save");
  await waitCount(page,0);await click(page,"#staff-dialog-close");
  await click(page,"#reset-filters");await waitCount(page,count);
  assert.equal(await page.textContent("#roster-count"),String(count));
  await click(page,"#staff-inbox-launch");await click(page,"#staff-quick-read-all");
  await page.waitForFunction(()=>document.getElementById("staff-inbox-badge").textContent==="0");
  assert.equal(await page.evaluate(n=>Object.values(localStorage).some(v=>v.includes(n)||v.includes("Тестовая запись")),nick),false);
  assert.equal(requests.filter(f=>f==="index.html").length,1);
  await close(context,page);console.log("Officer, 1440px, dossier before opening roster, sort, search, note, promotion, deletion and inbox OK");
}
async function recovery(browser){
  const {context,page,state,count}=await open(browser,"?demo=member&show=1&sort=sb&dir=desc");
  state.report="bad data";
  await page.reload();await page.waitForFunction(()=>systemState.sourceType==="cache");
  await waitCount(page,count);
  assert.ok((await page.textContent("#offline-state")).length);
  state.report=data.get(report);
  await page.evaluate(()=>document.getElementById("measurement-refresh").click());
  await page.waitForFunction(()=>systemState.sourceType==="online");
  assert.equal(await page.textContent("#offline-state"),"");
  await page.evaluate(()=>document.getElementById("update-check").click());
  await page.waitForFunction(()=>document.getElementById("update-status").dataset.state==="ok");
  assert.equal(await page.textContent("#update-latest"),"v"+version.version);
  assert.equal(await page.evaluate(()=>ReleaseCore.compare("1.16.0-alpha.9","1.16.0-alpha.22")),-1);
  await page.evaluate(()=>{
    localStorage.setItem(ReleaseCore.storageKey(location.pathname,false),JSON.stringify({seen:"1.15.1"}));
    localStorage.setItem("3bepb-whats-new-v1:web","unchanged");
  });
  await page.reload();await page.waitForSelector("#whats-new-dialog[open]");
  assert.ok((await page.textContent("#whats-new-content")).includes(version.version));
  await click(page,"#news-learn");await page.waitForSelector("#roster-guide-dialog[open]");
  await click(page,"#roster-guide-skip");await page.reload();await waitCount(page,count);
  assert.equal(await page.isVisible("#whats-new-dialog"),false);
  assert.equal(await page.evaluate(()=>localStorage.getItem("3bepb-whats-new-v1:web")),"unchanged");
  await close(context,page);console.log("Bad data, validated cache, retry, version comparison and one-time upgrade notes OK");
}
async function filtering(browser){
  const {context,page,count,requests}=await open(browser,"?demo=member&show=1",1366);
  await click(page,"#filter-toggle");
  const values=await page.locator("#activity-filter option").evaluateAll(options=>options.map(o=>[o.value,Number(o.text.match(/[(](\d+)[)]$/)[1])]));
  for(const [key,n] of values){
    await page.selectOption("#activity-filter",key);await waitCount(page,n);
  }
  await click(page,"#reset-filters");await waitCount(page,count);
  await page.locator("table.wide th a").first().click();
  assert.equal(await page.inputValue("#sort"),"alphabet");
  for(let i=1;i<8;i++){
    for(const dir of ["descending","ascending"]){
      const header=page.locator("table.wide th").nth(i);
      await header.locator("a").click();assert.equal(await header.getAttribute("aria-sort"),dir);
      if(i>1){
        const nums=await page.evaluate(i=>Array.from(document.querySelectorAll("tr[data-player]")).map(r=>r.cells[i].textContent.replace(/\s/g,"")).filter(x=>/^\d+$/.test(x)).map(Number),i);
        assert.deepEqual(nums,[...nums].sort((a,b)=>dir==="descending"?b-a:a-b));
      }
    }
  }
  await page.selectOption("#sort","");
  await page.setViewportSize({width:375,height:844});await page.waitForSelector("#view .short-card");
  await page.check('#density [value="full"]');await page.waitForSelector("#view article .player-heading");
  await page.setViewportSize({width:1366,height:900});await page.waitForSelector("#view table.wide");
  await waitCount(page,count);
  assert.equal(requests.filter(f=>f===report).length,1);
  assert.equal(requests.filter(f=>f==="index.html").length,1);
  await close(context,page);console.log("Activity filters, column sorting and responsive layouts OK");
}
async function dualReport(browser){
  for(const width of [375,1366]){
    const {context,page}=await open(browser,"?demo=member&card=compare#competitive-report",width);
    const card=page.locator(".competitive-card-image");
    await page.waitForSelector('.report-variants button:last-child[aria-pressed="true"]');
    await card.scrollIntoViewIfNeeded();
    const text=await card.getAttribute("aria-label");
    assert(text.includes("01.12.2026 – 14.12.2026")&&text.includes("14.12.2026 – 29.12.2026"));
    assert(text.includes("6,71 → 8,62")&&text.includes("90/90 → 86/87"));
    assert(!/NaN|undefined|Infinity/.test(text));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.evaluate(()=>Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{window.copiedText=text}}}));
    const exportCard=async (label,height,prefix)=>{
      await button(page,"📋 Скопировать чистый текст");
      assert.equal(await page.evaluate(()=>window.copiedText),await card.getAttribute("aria-label"));
      const [download]=await Promise.all([page.waitForEvent("download"),button(page,label)]);
      assert(download.suggestedFilename().includes(prefix));
      const png=fs.readFileSync(await download.path());
      assert.equal(png.readUInt32BE(16),1600);assert.equal(png.readUInt32BE(20),height);
      const screen=await card.evaluate(el=>el.toDataURL().split(",")[1]);
      assert(png.equals(Buffer.from(screen,"base64")));
      if(process.env.EXPORT_DIR&&width===1366)fs.writeFileSync(path.join(process.env.EXPORT_DIR,download.suggestedFilename()),png);
    };
    await exportCard("↓ Скачать сравнение PNG",2304,"сравнение");
    await button(page,"Обычный");assert.match(await card.getAttribute("aria-label"),/ТОП-5 СБ/);
    await exportCard("↓ Скачать PNG",2660,"отчёт");
    await button(page,"Сравнение");assert.equal(await card.getAttribute("aria-label"),text);
    await close(context,page);
  }
  console.log("Comparison: 375 & 1366 px, both PNGs match the previews, toggling works.");
}

async function center(browser){
 for(const [role,width] of [["pending",375],["member",1366],["officer",320],["guest",390]]){
  const {context,page,state,requests}=await open(browser,role==="pending"?"?demo=member&confirm=1":"?demo="+role,width);
  const el=id=>page.locator("#"+id);
  const shot=async label=>{if(process.env.PANEL_SHOTS)await page.screenshot({path:"../"+label+"-"+role+".png"})};
  await page.evaluate(()=>location.hash="system-core");
  await page.waitForFunction(()=>document.querySelector("#system-core").open);
  const tab=async id=>page.click('[data-system-tab="'+id+'"]');
  const fit=async()=>assert(await page.evaluate(()=>{const root=document.querySelector("#system-core");return document.documentElement.scrollWidth<=innerWidth&&root.scrollWidth<=root.clientWidth+1&&[...root.querySelectorAll(".sc-card,.system-table-scroll,.system-tabs")].filter(x=>x.offsetWidth).every(x=>x.scrollWidth<=x.clientWidth+1)}),role+" layout");
  if(role==="guest"){
   assert(await el("sc-top").isHidden());assert(await el("system-panel-version").isVisible());
   await page.evaluate(()=>SystemCore.openSystem("speed"));assert(await el("system-panel-speed").isHidden());
   await close(context,page);continue;
  }
  await page.waitForSelector("#sc-first progress, #sc-chart button",{timeout:3500});
  await fit();await shot("overview");
  const dial=await page.evaluate(()=>{const p=document.querySelector("#sc-progress");return {fraction:p.value/p.max,arc:parseFloat(document.querySelector("#sc-arc").getAttribute("stroke-dasharray"))}});
  assert(Math.abs(dial.arc/100-dial.fraction)<1e-6);
  assert.equal(await page.evaluate(()=>new Set([...document.querySelectorAll("#system-core [data-system-tab]")].filter(b=>b.offsetWidth).map(b=>b.offsetTop)).size),width>1056?5:1);
  assert.equal(await page.locator("#system-core [data-system-tab]:visible").count(),5);
  assert(await el("system-panel-journal").isHidden());
  assert.equal(await el("sc-progress").evaluate(e=>e.max),await page.evaluate(()=>systemState.audit.rows));
  const before=requests.filter(r=>r===report).length;
  await el("core-recheck").click();
  await page.waitForFunction(()=>!document.querySelector("#core-recheck").disabled);
  assert.match(await el("sc-result").innerText(),/Отчёт проверен/);
  assert.equal(requests.filter(r=>r===report).length,before+1);
  assert.equal(requests.filter(r=>r==="index.html").length,1);
  await page.click('[data-sc-go="speed"]');
  await page.waitForSelector("#system-speed-rows tr");
  await fit();await shot("speed");
  await page.evaluate(()=>{window.original=[...document.querySelector("#system-speed-rows").rows];PerformanceCore.record("report.render",812.5);});
  await page.click("#system-refresh-metrics");
  assert(await page.evaluate(()=>window.original.every(r=>r.isConnected)));
  assert.match(await page.locator('[id="sc-op-report.render"]').innerText(),/812,5/);
  for(const name of ["cores","data","version","overview"]){await tab(name);await fit();if(name==="cores")assert(await page.locator("#system-core-versions li b").count()>0);await shot(name);}
  if(role==="pending"){
   state.report="bad data";await page.click("#core-recheck");
   await page.waitForFunction(()=>!document.querySelector("#core-recheck").disabled);
   assert.match(await el("sc-result").innerText(),/не удалась/);
   assert.equal(await el("sc-top").getAttribute("data-state"),"warning");
   assert.equal(await page.evaluate(()=>measurementSnapshot.players.length),87);
   state.report=data.get(report);
   await page.click("#core-recheck");await page.waitForFunction(()=>document.querySelector("#sc-top").dataset.state==="ok");
   await context.setOffline(true);
   await page.waitForFunction(()=>document.querySelector("#sc-top").dataset.state==="warning");
   await shot("offline");await context.setOffline(false);
   await page.reload();await page.waitForSelector("#sc-chart button:nth-child(2)");
   await shot("history");
   await page.evaluate(()=>{
    const key="3bepb-analytics-test-performance-v1",items=JSON.parse(localStorage.getItem(key)),sample=items.at(-1);
    const old=(ms,source="online")=>({...sample,build:"20270101-guide-1.19.0-alpha.5",source,operations:{"startup.navigation":{count:1,errors:0,samples:1,lastMs:ms,medianMs:ms,p95Ms:ms}}});
    localStorage.setItem(key,JSON.stringify([old(300),old(500),old(9000,"cache"),...items]));
   });
   await page.reload();await page.waitForSelector("#sc-chart button:nth-child(5)");
   assert.match(await el("sc-compare").innerText(),/400 мс/);
   await page.locator("#sc-chart button").first().click();assert.match(await el("sc-caption").innerText(),/300 мс/);
   await shot("compare");
  }
  await page.waitForFunction(()=>document.querySelector("#update-status").dataset.state==="ok");
  await page.click("#system-summary");
  await page.waitForTimeout(100);
  await page.evaluate(()=>{window.mcChanges=[];new MutationObserver(x=>mcChanges.push(...x.map(r=>r.target.id||r.target.nodeName))).observe(document.querySelector("#system-core"),{subtree:true,attributes:true,childList:true});for(let i=0;i<50;i++)document.dispatchEvent(new Event("network-change"));});
  await page.waitForTimeout(650);
  assert.deepEqual(await page.evaluate(()=>mcChanges),[]);
  await close(context,page);console.log("Center",role,width,"OK");
 }
}

async function guide(browser){
 for(const [role,width] of [["pending",375],["officer",390],["guest",320],["member",1366]]){
  const {context,page}=await open(browser,role==="pending"?"?demo=member&confirm=1":"?demo="+role,width);
  await page.evaluate(()=>location.hash="guide");
  await page.waitForSelector("#guide-menu:visible");
  const shot=async label=>{if(process.env.GUIDE_SHOTS)await page.screenshot({path:"../"+label+"-"+role+".png"})};
  await shot("menu");
  const ids=await page.locator(".guide-row").evaluateAll(els=>els.map(e=>e.dataset.topic));
  assert.equal(ids.includes("confirm"),role==="pending");
  assert.equal(ids.includes("measure"),role==="officer");
  assert.equal(ids.includes("report"),role!=="guest");
  const row=id=>page.locator('[data-topic="'+id+'"]');
  assert.equal(ids.length,{pending:13,member:12,guest:6,officer:17}[role]);
  await page.selectOption("#guide-group","Приложение");
  assert.equal(await page.locator(".guide-row:visible").count(),2);
  await page.fill("#guide-search","xyzz");await page.click("#guide-reset");
  assert.equal(await page.locator(".guide-row:visible").count(),ids.length);
  await page.fill("#guide-search","zzzxyz");
  assert(await page.isVisible("#guide-empty"));
  const term=role==="officer"?"отпуск":role==="guest"?"регистрация":"пнг";
  await page.fill("#guide-search",term);
  assert(await row(role==="officer"?"dossier":role==="guest"?"login":"report").isVisible());
  await page.fill("#guide-search","");
  await row("period").click();
  await page.locator(".guide-choices button").first().click();
  await page.locator(".guide-choices button").nth(1).click();
  assert.match(await page.locator("#guide-example [role=status]").innerText(),/Верно/);
  await shot("period");
  await page.click("#guide-done");assert.equal(await row("period").getAttribute("data-done"),"true");
  assert.equal(await page.locator("#roster-guide-count").innerText(),"Изучено 1 из "+ids.length);
  for(const id of ids){
    await row(id).click();
    assert(await page.evaluate(()=>{const e=document.getElementById("roster-guide-dialog");return e.scrollWidth<=e.clientWidth&&e.querySelector(".staff-dialog-body").scrollWidth<=e.querySelector(".staff-dialog-body").clientWidth}),role+" "+id);
    if(id==="login"){
      assert.equal(role,"guest");assert(await page.isVisible("#guide-main"));
      assert.equal(await page.locator("#guide-main").getAttribute("href"),"../");
      await page.click("#roster-guide-prev");continue;
    }
    await page.click("#guide-launch");
    const modal={confirm:"account-dialog",measure:"mc",team:"mc",dossier:"staff-dialog",inbox:"staff-quick-dialog",theme:"appearance-dialog"}[id];
    await page.waitForSelector((modal?"#"+modal+" ":"")+"#guide-coach:visible",{timeout:3500});
    const steps=await page.locator("#guide-steps li").count();
    const checkStep=async i=>{
      assert.equal(await page.locator("#guide-number").innerText(),i+" / "+steps,role+" "+id);
      assert(await page.locator("#guide-return").evaluate(e=>e.clientWidth>=e.scrollWidth),role+" "+id);
      assert(await page.isVisible(".guide-point"),role+" "+id+" step "+i);
      assert.equal(await page.locator(".average-card .guide-point, .summary-row.guide-point").count(),0,role+" "+id);
    };
    if(id==="period")await page.waitForSelector("#view .expand-player.guide-point, #view table.wide thead.guide-point",{timeout:3500});
    await checkStep(1);
    if(["measure","find","report","confirm","period"].includes(id))await shot("practice-"+id);
    if(id==="period"&&width<=390)await page.click("#view .expand-player.guide-point");
    for(let i=2;i<=steps;i++){
      await page.click("#guide-forward");await checkStep(i);
      if(id==="measure"&&i===2)await shot("measure2");
    }
    if(id==="measure"){await page.click("#guide-forward");assert(await page.isHidden("#guide-instruction"));await page.click("#guide-fold");}
    await page.click("#guide-earlier");await checkStep(steps-1);
    if(id==="find"){await page.click("#guide-fold");assert(await page.isHidden("#guide-instruction"));await page.click("#guide-fold");assert(await page.isVisible("#guide-instruction"));}
    if(modal){
      await page.waitForSelector("#"+modal+"[open]");
      const closeId={confirm:"account-close",measure:"mc-close",team:"mc-close",dossier:"staff-dialog-close",inbox:"staff-quick-close",theme:"appearance-close"}[id];
      await page.click("#"+closeId);
    }else if(id==="system")assert(await page.locator("#system-core").evaluate(e=>e.open));
    else await page.waitForSelector(".guide-point:visible",{timeout:3000}).catch(()=>{throw Error(role+" "+id+" not shown")});
    if(modal)assert(await page.isHidden("#guide-fold"));
    await page.click("#guide-resume");assert(await page.locator("#guide-lesson").isVisible());
    await page.click("#roster-guide-prev");
  }
  await page.click("#roster-guide-skip");
  await page.reload();await page.waitForSelector("#guide-menu:visible");
  assert.equal(await row("period").getAttribute("data-done"),"true");
  await page.keyboard.press("Escape");assert(await page.isHidden("#roster-guide-dialog"));
  await close(context,page);
  console.log("Guide",role,ids.length,"topics and shortcuts OK");
 }
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
  try{for(const scenario of [periodReview,squadSummary,profileUi,mobileList,center,guide,dualReport,guest,member,officer,recovery,filtering])await scenario(browser);}
  finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
