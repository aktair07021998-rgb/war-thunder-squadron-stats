"use strict";
// Local CPU-throttled replay of the public, dated test report. No external traffic.
// CHROMIUM=/path/to/chrome node tests/mobile-speed.cjs [previous analytics-test directory] [pairs]
const {chromium}=require("playwright"),fs=require("fs"),path=require("path"),assert=require("node:assert/strict");
const origin="https://roster.test/analytics-test/", app=path.resolve(__dirname,".."), rounds=Number(process.argv[3]||5);
const targets=process.argv[2]?[path.resolve(process.argv[2]),app]:[app];
async function trial(browser,root,round){
 const ctx=await browser.newContext({viewport:{width:375,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:"block"});
 const page=await ctx.newPage(),cdp=await ctx.newCDPSession(page);
 await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
 const errors=[];let reports=0;
 page.on("pageerror",e=>errors.push(e.message));
 await ctx.route("**/*",async route=>{
  const u=new URL(route.request().url()),file=decodeURIComponent(u.pathname.slice("/analytics-test/".length))||"index.html";
  if(u.host!=="roster.test"||!u.pathname.startsWith("/analytics-test/")||file.includes(".."))return route.abort();
  if(file.endsWith(".md")){reports++;await new Promise(r=>setTimeout(r,150))}
  const src=path.join(root,file);
  return route.fulfill({path:fs.existsSync(src)?src:path.join(app,file)});
 });
 await page.addInitScript(()=>{
  window.m={};
  const ob=new MutationObserver(()=>{
   if(!m.ready&&document.getElementById("roster-count")?.textContent==="87")m.ready=performance.now();
   if(document.getElementById("roster-sync-state")?.dataset.state==="live"&&typeof systemState!=="undefined"&&systemState.sourceType==="online"){
    ob.disconnect();m.sync=performance.now();
   }
  });ob.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:["data-state"]});
 });
 for(const phase of ["cold","warm"]){
  await page.goto(origin+"?demo=member");
  await page.waitForFunction(()=>window.m.sync&&PerformanceCore.latest("startup.navigation")!=null,null,{timeout:10000});
  const result=await page.evaluate(async()=>{
    const $=id=>document.getElementById(id), frame=()=>new Promise(r=>requestAnimationFrame(r));
    const measure=async(fn,ready)=>{
      await frame();const t=performance.now();fn();
      while(!ready()){await frame();if(performance.now()-t>7000)throw Error("Timed out "+ready)}
      await frame();await frame();return performance.now()-t;
    };
    const roster=$("players-section"),view=$("view"),s=$("search"),count=()=>view.querySelectorAll("article:not(.average-card)").length;
    const search=q=>{s.value=q;s.dispatchEvent(new Event("input",{bubbles:true}))};
    if(roster.open)roster.open=false;
    await frame();await frame();
    const startup=PerformanceCore.snapshot().operations;
    m.open=await measure(()=>{roster.open=true;roster.scrollIntoView()},()=>count()===87&&view.querySelectorAll(".short-identity").length>=8);
    m.nodes=view.getElementsByTagName("*").length;
    m.search=await measure(()=>search("Altair0702"),()=>count()===1&&view.querySelector(".short-identity a")?.textContent==="Altair0702");
    m.reset=await measure(()=>search(""),()=>count()===87&&view.querySelectorAll(".short-identity").length>=8);
    m.sort=await measure(()=>{$("sort").value="сб-за-месяц-убывание";$("sort").dispatchEvent(new Event("change"))},()=>!view.querySelector(".rank-group"));
    const ops={};for(const [name,v] of Object.entries(startup))ops[name]=[v.count,Math.round(v.lastMs)];
    return {...m,ops,errors:RenderCore.snapshot().errors};
  });
  assert.equal(result.errors,0);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({version:path.basename(root),round,phase,...result}));
 }
 assert.equal(reports,2);await ctx.close();
}
(async()=>{
 const browser=await chromium.launch({args:["--disable-gpu"],executablePath:process.env.CHROMIUM||undefined});
 try{for(let n=1;n<=rounds;n++)for(const target of n%2?targets:[...targets].reverse())await trial(browser,target,n)}
 finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
