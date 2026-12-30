"use strict";
const {chromium}=require("playwright"),assert=require("node:assert/strict"),path=require("node:path"),fs=require("node:fs");
const root=path.resolve(__dirname,".."),origin="https://roster.test/analytics-test/";
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
 const context=await browser.newContext({viewport:{width:1366,height:880},serviceWorkers:"block",acceptDownloads:true});
 const errors=[],requests=[];
 await context.route("**/*",route=>{
   const url=new URL(route.request().url()),file=decodeURIComponent(url.pathname).split("/analytics-test/")[1]||'index.html';
   if(url.host!=="roster.test"||file.includes("..")){errors.push(url.origin);return route.abort()}
   requests.push(file);
   if(url.pathname.endsWith("icon-192.png"))return route.fulfill({status:204});
   return route.fulfill({path:path.join(root,file),...(file.endsWith(".mjs")?{contentType:"text/javascript"}:{})});
 });
 async function open(query){
   const tab=await context.newPage();tab.setDefaultTimeout(7500);
   tab.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
   await tab.clock.setFixedTime(new Date("2026-12-30T12:00Z"));
   await tab.goto(origin+query);
   await tab.waitForFunction(()=>document.querySelector("#roster-sync-state").dataset.state==="live");
   return tab;
 }
 const guest=await open("?demo=member#measurement-center");
 assert.equal(await guest.isVisible("#measurement-center"),false);
 assert(!requests.includes("manual.js"));await guest.close();
 const p=await open("?demo=officer");
 assert(!requests.includes("manual.js"));await p.click("#measurement-center");
 await p.waitForSelector("#mc[open]").catch(async e=>{console.error(await p.locator("#measurement-load").innerText());throw e});
 const get=key=>p.locator("#mc-"+key).innerText();
 const nick=await get("nick");
 const roster=await p.evaluate(()=>Object.fromEntries(measurementSnapshot.players.map(row=>[RosterCore.rowIdentity(row).nick,row.slice(4,6).map(battleNumber)])));
 const total=Object.keys(roster).length;assert.equal(total,87);
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"desktop.png"});
 assert.equal(new URL(await p.getAttribute("#mc-open","href")).searchParams.get("nick"),nick);
 const second=await open("?demo=officer#measurement-center");
 await second.waitForSelector("#mc[open]");
 const paste=async (text,html="")=>p.evaluate(({text,html})=>{
    const dt=new DataTransfer();dt.setData("text/plain",text);if(html)dt.setData("text/html",html);
    document.querySelector("#mc-paste").dispatchEvent(new ClipboardEvent("paste",{clipboardData:dt,bubbles:true,cancelable:true}));
 },{text,html});
 const other=Object.keys(roster).find(n=>n!==nick);
 await paste(other+";999999;999999");assert.match(await get('alert'),/в буфере/);
 await paste(nick+";0;0");await p.waitForFunction(()=>document.querySelector('#mc-alert').innerText.includes('меньше'));assert.match(await get('alert'),/меньше/);
 const [x,y]=roster[nick];
 await paste([nick,x+75,y+46].join(";"));await p.waitForFunction(()=>document.querySelector("#mc-alert").innerText.includes("Слишком много"));
 assert.equal(await p.locator("#mc-progress").getAttribute("value"),"0");
 const html='<div class="user-profile__data-nick">'+nick+'</div><div class="user-profile__stat"><div class="user-stat__list-row--with-head"><ul><li>Статистика</li><li>Миссий завершено</li></ul><ul><li>Реалистичные бои</li><li>'+x+'</li></ul><ul><li>Симуляторные бои</li><li>'+y+'</li></ul></div></div>';
 await paste("card",html);
 const wait=n=>p.waitForFunction(n=>Number(document.querySelector("#mc-progress").value)===n,n);
 await wait(1);
 await second.waitForFunction(()=>document.querySelector("#mc-progress").value===1);
 assert.equal(await second.isVisible("#mc-entry"),false);
 await second.close();
 await p.setViewportSize({width:360,height:800});
 await p.waitForSelector("#mc-form:visible");
 assert(await p.isVisible("#mc-tip"));
 assert(!await p.isVisible("#mc-paste"));
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"phoneNew.png"});
 const next=await get("nick");
 const [rb,sb]=roster[next];
 await p.fill("#mc-rb",String(rb+3));
 await p.click("#mc-next");
 assert.notEqual(await get("nick"),next);
 assert.equal(await p.inputValue("#mc-rb"),"");
 await p.click("#mc-to-list");await p.locator("#mc-list button").filter({hasText:next}).first().click();
 assert.equal(await p.inputValue("#mc-rb"),String(rb+3));
 await p.reload();await p.waitForSelector("#measurement-center");await p.click("#measurement-center");
 await p.waitForSelector("#mc-form:visible");assert.equal(await get("nick"),next);
 assert.equal(await p.inputValue("#mc-rb"),String(rb+3));
 await p.fill("#mc-name","WrongNick");await p.click("#mc-sb-same");
 assert(await p.isDisabled("#mc-submit"));assert.match(await get("name-error"),/совпадает/);
 await p.fill("#mc-name","");
 await p.evaluate(()=>{const a=document.querySelector("#mc-open");a.addEventListener("click",e=>e.preventDefault(),{once:true})});
 await p.click("#mc-open");await p.click("#mc-match");
 assert.equal(await p.inputValue("#mc-name"),next);
 await p.fill("#mc-sb",String(sb-1));assert(await p.isDisabled("#mc-submit"));assert.match(await get("sb-delta"),/Меньше/);
 await p.fill("#mc-sb",String(sb+118));assert(await p.isDisabled("#mc-submit"));assert.match(await get("limit"),/Слишком много/);
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"phoneHigh.png"});
 await p.click("#mc-sb-same");
 assert.equal(await p.inputValue("#mc-sb"),String(sb));assert(!await p.isDisabled("#mc-submit"));
 await p.click("#mc-card");assert(await p.isVisible("#mc-paste"));await p.click("#mc-hand");
 assert.equal(await p.inputValue("#mc-rb"),String(rb+3));
 await p.click("#mc-submit");await wait(2);
 assert.match(await get("badge"),/Проверить 1/);
 for(const width of [320,390]){
  await p.setViewportSize({width,height:820});
  assert.equal(await p.evaluate(()=>document.querySelector("#mc").scrollWidth<=document.querySelector("#mc").clientWidth+1),true);
 }
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"mobile.png"});
 await p.click("#mc-close");await p.reload();await p.waitForSelector("#measurement-center");
 await p.click("#measurement-center");await p.waitForSelector("#mc[open]");await wait(2);
 await p.setViewportSize({width:1366,height:880});
 await p.waitForSelector("#mc-paste:visible");
 for(let i=2;i<total;i++){
   const player=await get('nick');
   if(i===86)assert.equal(await p.isDisabled('#mc-confirm'),true);
   await paste([player,...roster[player]].join(";"));await wait(i+1);
 }
 assert.equal(await p.isDisabled('#mc-confirm'),true);
 await p.selectOption("#mc-role","owner");
 for(let i=0;i<total;i++){
   const btn=p.locator("#mc-list button").filter({hasText:"Проверить"}).first();
   if(!await btn.count())break;
   await btn.click();await p.click("#mc-verify");await p.waitForFunction(()=>document.querySelector("#mc-verify").hidden);
 }
 await p.click("#mc-confirm");await p.click("#mc-final");await p.waitForSelector("#mc-preview canvas");
 const file=p.waitForEvent("download");await p.click("#mc-csv");
 const body=fs.readFileSync(await (await file).path(),"utf8").trim().split("\n");
 assert.equal(body.length,total+1);
 assert(body.slice(1).every(row=>row.startsWith("2026-12,2026-12-30,")));
 assert.equal(await p.evaluate(()=>measurementSnapshot.headings[4].label),"29.12.2026 РБ");
 assert.deepEqual(errors,[]);
 console.log("OK · lazy load, wrong nick, lower counters, HTML paste, two tabs, phone, resume, 87 entries, owner approval, CSV and unchanged report.");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
