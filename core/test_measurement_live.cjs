// Run from site root with an archived markdown report. All routes, including auth, are fixtures.
const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("fs"),vm=require("vm"),roster=require("./roster.js");
const read=p=>fs.readFileSync(p,"utf8"),md=read(process.argv[2]),perms=Object.keys(require("./access.js").labels);
const dc=vm.runInNewContext(read("core/data.js")+"\nDataCore"),base=dc.readReport(md),day=roster.measurementDate(base);
const players=Array.from(base.players,row=>{const p=roster.rowIdentity(row);return {n:p.nick,role:p.rank,url:p.profile_url,base:row.slice(4,6).map(dc.battleNumber)}});
const now=Date.parse(day+"T12:00Z")+86400000,finish=new Date(now).toISOString().slice(0,10),entries=[],errors=[];
const stamp=finish.split("-").reverse().join(".");
let holds=[],rev=0,closed=null,published=null,commands=[];
function add(p,values,manual=false){entries.push({n:p.n,values,author:"Officer",time:now,started:now,checked:false,flags:manual?["Ручной ввод"]:[],rule:2,rev:++rev})}
const origin="https://roster.test/";
async function setup(browser,rank,width){
 const owner=rank==="owner",guest=rank==="guest",account=owner?"owner":"member";
 const c=await browser.newContext({viewport:{width,height:844},isMobile:width<600,hasTouch:width<600,serviceWorkers:"block"});
 const uid=(owner?"2":"1")+"1111111-1111-4111-8111-111111111111";
 await c.addInitScript(({guest,uid})=>{
  localStorage.setItem("3bepb-whats-new-v1:web","1.18.0");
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
  if(name==="staff_my_access")v={owner,grants:["read"],link:{nick:"tester",active:true,rank}};
  if(name==="staff_inbox")v={items:[],unread:0};
  if(name==="roster_public")v={schema:1,members:players.map(p=>({nick:p.n,rank:p.role,profile_url:p.url}))};
  if(name==="measurement_published")v=published||{id:0,same:true};
  if(name==="measurement_live"){
   const cmd=r.request().postDataJSON().cmd;
   commands.push([rank,cmd.op]);const n=cmd.n;
   if(cmd.op==="take"){holds=[{n,author:"Officer",until:now+300000}];rev++}
   if(cmd.op==="save"){assert.equal(cmd.sourceNick,n);add(players[0],cmd.values,true);holds=[]}
   if(cmd.op==="verify"){entries[0].checked=true;entries[0].rev=++rev}
   if(cmd.op==="confirm"){
     assert.equal(cmd.rev,rev);assert(owner);assert.equal(entries.length,players.length);
     closed={day:finish,time:now};rev++;
     published={id:1,base:day,day:finish,count:players.length,history:[],rows:players.map((p,i)=>[p.n,p.role,p.base,entries[i].values])};
   }
   v={epoch:1,at:now,day,rev,who:{owner,name:rank,rank},players,entries:entries.map(x=>({...x,mine:!owner})),holds:holds.map(x=>({...x,mine:!owner})),audit:[],closed};
  }
  return r.fulfill({headers,json:v});
 });
 const p=await c.newPage();p.on("pageerror",e=>errors.push(String(e)));p.setDefaultTimeout(7500);
 await p.goto(origin);await p.waitForFunction(()=>document.querySelector("#report-meta").textContent.includes("29.12"));
 if(!guest)await p.locator("#staff-center").waitFor();
 assert.equal(moduleLoads,0);
 return p;
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
 for(const rank of ["guest","Рядовой","Сержант"]){
  const p=await setup(b,rank,390);assert(await p.locator("#measurement-center").isHidden());await p.context().close();
 }
 const a=await setup(b,"Офицер",390),o=await setup(b,"owner",1320);
 for(const p of [a,o]){
  await p.locator("#measurement-center").click();
  await p.locator("#mc").waitFor();assert(await p.locator("#mc-role").isHidden());
  assert(await p.locator("#mc").evaluate(d=>d.scrollWidth<=d.clientWidth+1));
 }
 assert(await a.locator("#mc-confirm").isHidden());
 await a.locator("#mc-take").click();
 await o.locator("#mc-state").filter({hasText:"Officer"}).waitFor();
 assert(await o.locator("#mc-entry").isHidden());
 await a.fill("#mc-name",players[0].n);
 await a.fill("#mc-rb",String(players[0].base[0]-1));await a.fill("#mc-sb",String(players[0].base[1]+1));
 assert(await a.locator("#mc-submit").isDisabled());
 await a.fill("#mc-rb",String(players[0].base[0]+1));await a.click("#mc-submit");
 await a.locator("#mc-count").filter({hasText:"1 из "}).waitFor();
 for(const p of players.slice(1))add(p,p.base);
 await o.locator("#mc-verify").waitFor();
 assert(await o.locator("#mc-confirm").isDisabled());assert.equal(published,null);
 await o.click("#mc-verify");await o.click("#mc-confirm");await o.click("#mc-final");
 await o.waitForFunction(s=>document.querySelector("#report-meta").textContent.includes(s),stamp);
 await o.click("#mc-close");await a.click("#mc-close");await a.click("#measurement-refresh");
 await a.waitForFunction(s=>document.querySelector("#system-snapshot").textContent.includes(s),stamp);
 const projection=roster.publishedReport(base,published);
 assert.equal(projection.rosterSummary.rb,1);assert.equal(projection.rosterSummary.sb,1);
 assert.equal(projection.players.length,players.length);assert.equal(projection.approvedHistory.length,players.length);
 assert.throws(()=>roster.publishedReport(base,{...published,count:1}));
 assert.deepEqual(errors,[]);console.log("PASS roles, lazy loading, mobile, reservation, validation, two contexts, approval, report, history",players.length)
 }catch(e){console.error(errors,commands.slice(-8));for(const c of b.contexts())for(const p of c.pages())console.error((await p.locator("body").innerText()).slice(0,400),await p.locator("dialog[open]").evaluateAll(ns=>ns.map(d=>d.id)));throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
