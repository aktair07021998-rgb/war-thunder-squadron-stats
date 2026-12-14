const {chromium}=require("playwright"),fs=require("node:fs"),assert=require("node:assert/strict"),path=require("node:path");
(async()=>{const browser=await chromium.launch();
try{
 const shell=fs.readFileSync(process.argv[2],"utf8"),md=fs.readFileSync(process.argv[3],"utf8"),meta=fs.readFileSync(path.join(path.dirname(process.argv[2]),"version.json"),"utf8");
 const origin="http://localhost:38941",url=origin+"/analytics-test/";
 for(const width of [390,1280]){
  const c=await browser.newContext({viewport:{width,height:900},permissions:["clipboard-read","clipboard-write"],acceptDownloads:true});
  const p=await c.newPage(),errors=[];p.setDefaultTimeout(10000);p.on("pageerror",e=>errors.push(e.message));
  await p.route("**/*",route=>{const r=route.request(),u=decodeURIComponent(r.url());assert.equal(r.method(),"GET");if(r.isNavigationRequest()&&u.startsWith(url))return route.fulfill({contentType:"text/html; charset=utf-8",body:shell});if(u.endsWith(".md")||u.includes(".md?ref="))return route.fulfill({headers:{"access-control-allow-origin":"*"},body:md});if(u.includes("version.json"))return route.fulfill({contentType:"application/json",body:meta});return route.abort();});
  await p.goto(url+"?demo=member");
  const outer=p.locator("#member-analytics"),stats=p.locator("#module-statistics");
  await outer.waitFor({state:"attached"});
  if(!await outer.evaluate(e=>e.open))await outer.locator(":scope > summary").click();
  await stats.waitFor({state:"visible"});
  if(!await stats.evaluate(e=>e.open))await stats.locator(":scope > summary").click();
  const card=p.locator(".competitive-card-image");await card.waitFor();
  assert.equal(await card.evaluate(e=>e.width),1600);assert.equal(await card.evaluate(e=>e.height),2220);
  assert((await card.boundingBox()).width<=width);
  assert.match(await card.getAttribute("aria-label"),/ТОП-3 СБ/);
  await p.getByRole("button",{name:"Скопировать чистый текст"}).click();
  const copy=await p.evaluate(()=>navigator.clipboard.readText());
  assert.match(copy,/CXK114514/);assert(!/\*\*|^## /m.test(copy));assert(copy.indexOf("ТОП-3 СБ")<copy.indexOf("АКТИВНОСТЬ РБ"));
  const [dl]=await Promise.all([p.waitForEvent("download"),p.getByRole("button",{name:"Скачать PNG"}).click()]);
  assert(dl.suggestedFilename().endsWith(".png"));const bytes=fs.readFileSync(await dl.path());assert.equal(bytes.subarray(1,4).toString(),"PNG");assert.equal(bytes.readUInt32BE(16),1600);assert.equal(bytes.readUInt32BE(20),2220);
  assert.deepEqual(errors,[]);await c.close();console.log("Report browser verified",width);
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
