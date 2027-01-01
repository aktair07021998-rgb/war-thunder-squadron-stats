// Run from site root with an archived markdown report. All routes, including auth, are fixtures.
const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("fs"),vm=require("vm"),roster=require("./roster.js");
const read=p=>fs.readFileSync(p,"utf8"),md=read(process.argv[2]),perms=Object.keys(require("./access.js").labels);
const dc=vm.runInNewContext(read("core/data.js")+"\nDataCore"),base=dc.readReport(md),day=roster.measurementDate(base);
const players=Array.from(base.players,row=>{const p=roster.rowIdentity(row);return {n:p.nick,role:p.rank,url:p.profile_url,base:row.slice(4,6).map(dc.battleNumber)}});
const errors=[],commands=[];
const origin="https://roster.test/";
async function setup(browser,rank,width){
 const owner=rank==="owner",guest=rank==="guest",account=owner?"owner":"member";
 const c=await browser.newContext({viewport:{width,height:844},isMobile:width<600,hasTouch:width<600,serviceWorkers:"block"});
 const uid=(owner?"2":"1")+"1111111-1111-4111-8111-111111111111";
 await c.addInitScript(({guest,uid})=>{
  localStorage.setItem("3bepb-whats-new-v1:web",JSON.stringify({seen:"1.18.2"}));
  localStorage.setItem("3bepb-roster-guide-v1.12:web","seen");
  if(!guest)localStorage.setItem("3bepb-account-session-v1",JSON.stringify({id:uid,nick:"tester",access:"fixture",refresh:"fixture",expires:Date.now()+86400000}));
  window.WebSocket=class{constructor(){throw Error("polling fixture")}};
 },{guest,uid});
 let moduleLoads=0;
 await c.route("**/*",async r=>{
  const u=new URL(r.request().url()),name=u.pathname.split("/").pop(),headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"GET,POST,OPTIONS"};
  if(r.request().method()==="OPTIONS")return r.fulfill({status:204,headers});
  if(u.host==="roster.test"){
   if(name==="measurements.mjs"){moduleLoads++;return r.fulfill({body:read("core/measurements.mjs"),contentType:"text/javascript"})}
   if(!name||name==="index.html")return r.fulfill({body:read("index.html"),contentType:"text/html; charset=utf-8"});
   if(name==="version.json")return r.fulfill({json:JSON.parse(read(name))});
   return r.fulfill({status:204});
  }
  if(decodeURIComponent(u.pathname).endsWith("Состав полка.md"))return r.fulfill({body:md,headers});
  if(!u.host.endsWith(".supabase.co"))return r.fulfill({status:404,headers});
  let v=[];
  if(name==="user")v={id:uid,email:"tester@accounts.example.com"};
  if(name==="squadron_my_access")v={role:account,permissions:perms};
  if(name==="staff_my_access")v={owner,grants:owner?["read","roster-add"]:rank==="Офицер"?["read"]:[],link:rank==="pending"?null:{nick:"tester",active:true,rank}};
  if(name==="staff_challenge")errors.push("unexpected code request");
  if(name==="staff_inbox")v={items:[],unread:0};
  if(name==="roster_public")v={schema:1,members:players.map(p=>({nick:p.n,rank:p.role,profile_url:p.url}))};
  if(name==="measurement_published")v={id:0,same:true};
  if(name==="measurement_live")commands.push([rank,r.request().postDataJSON().cmd.op]);
  return r.fulfill({headers,json:v});
 });
 const p=await c.newPage();p.on("pageerror",e=>errors.push(String(e)));p.setDefaultTimeout(7500);
 await p.goto(origin+"#guide");
 await p.waitForSelector("#whats-new-dialog:visible");
 await p.click("#whats-new-close");
 await p.waitForFunction(()=>typeof SystemCore!=="undefined"&&SystemCore.runtimeHealth().state==="running");
 assert.equal(moduleLoads,0);
 return p;
}

(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
 for(const [role,width] of [["Офицер",390],["guest",320],["pending",375],["Рядовой",1366],["owner",1280]]){
  const p=await setup(b,role,width);
  await p.waitForSelector("#guide-menu:visible");
  const ids=await p.locator(".guide-row").evaluateAll(els=>els.map(e=>e.dataset.topic));
  console.log(role,ids.join(" "));
  assert.equal(ids.includes("measure"),role==="Офицер"||role==="owner");
  assert.equal(ids.includes("access"),role==="owner");
  assert.equal(ids.includes("confirm"),role==="pending");
  assert.equal(ids.includes("login"),role==="guest");
  assert.equal(ids.includes("report"),role!=="guest");
  const row=id=>p.locator('[data-topic="'+id+'"]');
  await p.selectOption("#guide-group","Приложение");
  await p.fill("#guide-search","xyzz");await p.click("#guide-reset");
  assert.equal(await p.locator(".guide-row:visible").count(),ids.length);
  for(const id of ids){
    if(["pending","Рядовой"].includes(role)&&!["confirm","find","report","system"].includes(id))continue;
    if(role==="owner"&&!["add","access","measure","dossier"].includes(id))continue;

    await row(id).click();
    if(id==="period")await p.locator(".guide-choices button").nth(1).click();
    await p.click("#guide-launch");
    await p.waitForSelector("#guide-coach:visible",{timeout:3500});
    const steps=await p.locator("#guide-steps li").count();
    for(let i=1;i<=steps;i++){
      if(i>1)await p.click("#guide-forward");
      assert.equal(await p.locator("#guide-number").innerText(),i+" / "+steps,role+" "+id);
      assert(await p.locator("#guide-return").evaluate(e=>e.clientWidth>=e.scrollWidth),role+" "+id);
      await p.waitForSelector(".guide-point:visible",{timeout:3000});
      if(id==="measure"&&i===2){
       assert.equal(await p.locator("#mc").getAttribute("data-practice"),"true");
       if(width>740)await p.click("#mc-hand");
       await p.fill("#mc-name",players[0].n);
       await p.fill("#mc-rb",String(players[0].base[0]+1));await p.fill("#mc-sb",String(players[0].base[1]+1));
       await p.click("#mc-submit");await p.locator("#mc-count").filter({hasText:"1 из "}).waitFor();
       assert.deepEqual(commands,[]);
      }
    }
    if(id==="team")assert.match(await p.locator("#mc-count").innerText(),/^0 из/);
    const closeId={login:"account-close",confirm:"account-close",measure:"mc-close",team:"mc-close",dossier:"staff-dialog-close",inbox:"staff-quick-close",theme:"appearance-close",news:"public-inbox-close",access:"staff-owner-close"}[id];
    if(closeId){await p.click("#"+closeId);await p.click("#guide-resume");}
    else await p.click("#guide-forward");
    await p.waitForSelector("#guide-lesson:visible");
    if(id==="period")assert.match(await p.locator("#guide-example [role=status]").innerText(),/Верно/);
    await p.click("#guide-done");assert.equal(await row(id).getAttribute("data-done"),"true");
  }
  await p.click("#roster-guide-skip");await p.click("#learn");assert.equal(await row("find").getAttribute("data-done"),role==="owner"?"false":"true");
  await p.context().close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(commands,[]);console.log("PASS guide and practice isolation");
 }catch(e){console.error(errors,commands.slice(-8));for(const c of b.contexts())for(const p of c.pages())console.error((await p.locator("body").innerText()).slice(0,350),await p.locator("dialog[open]").evaluateAll(ns=>ns.map(d=>d.id)));throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
