// Pass the generated test index.html and reference squadron Markdown (Dec 14).
// All calls stay in this process, no sign-in, storage or production updates.
const {chromium}=require("playwright"),fs=require("node:fs"),assert=require("node:assert/strict");
const shell=fs.readFileSync(process.argv[2],"utf-8"),report=fs.readFileSync(process.argv[3],"utf-8");
const {dirname}=require("node:path"),screens=process.env.SCREEN_DIR;
const url="http://localhost:38941/analytics-test/";
const version=fs.readFileSync(dirname(process.argv[2])+"/version.json","utf8");
const opt={...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{})};
(async()=>{
  const browser=await chromium.launch(opt);
  try{
    for(const [w,h,theme,mode,hash] of [[390,844,"light","member","activity-insights"],[320,660,"dark","officer","dynamics"],
      [1280,950,"dark","member","activity-insights"],[375,790,"light","guest","activity-insights"]]){
      const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:w<600,hasTouch:w<600,colorScheme:theme,reducedMotion:"reduce"});
      const p=await ctx.newPage(),errors=[];
      p.setDefaultTimeout(5000);
      p.on("pageerror",err=>{errors.push(err.message);console.error(err.message);});
      const requests=[];
      await p.route("**/*",route=>{
        const req=route.request(),u=decodeURIComponent(req.url());requests.push(u);
        assert.equal(req.method(),"GET");
        if(req.isNavigationRequest()&&u.startsWith(url))return route.fulfill({contentType:"text/html; charset=utf-8",body:shell});
        if(u.endsWith(".md")||u.includes(".md?ref="))return route.fulfill({headers:{"access-control-allow-origin":"*"},body:report});
        if(u.includes("version.json"))return route.fulfill({contentType:"application/json",body:version});
        return route.abort();
      });
      const snap=async name=>{if(screens)await p.screenshot({path:screens+"/"+w+"-"+name+".png"});};
      const check=async()=>{const overflow=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll("#ix-root *")].filter(e=>
          e instanceof HTMLElement&&e.clientWidth&&e.scrollWidth-e.clientWidth>2).map(e=>[e.className,e.scrollWidth,e.clientWidth]));
        assert.deepEqual(overflow,[]);
        const labels=await p.evaluate(()=>Array.from(document.querySelectorAll("#ix-root .ix-flow svg text")).filter(e=>{
          const b=e.getBoundingClientRect(),v=e.ownerSVGElement.getBoundingClientRect();return b.left<v.left-2||b.right>v.right+2||b.top<v.top-2||b.bottom>v.bottom+2;
        }).map(e=>e.textContent));
        assert.deepEqual(labels,[],"SVG labels must stay inside chart");};
      const at=s=>p.locator(s);
      try{
        await p.goto(url+"?demo="+mode+(w<600?"&layout=compact":"")+"#"+hash);
        await at("#filters").waitFor({state:"attached"});
        if(mode==="guest"){
          await at("#access-level").getAttribute("id");
          assert(await at("#activity-insights").isHidden());
          assert.equal(await at("#ix-root button").count(),0);
          console.log("Guest: charts hidden");continue;
        }
        await at(".ix-tabs button").first().waitFor();
        if(hash==="dynamics"){await at(".ix-pending").waitFor();await at(".ix-tabs button").first().click();}
        await at(".ix-hero").waitFor();
        assert.equal(await at(".ix-center strong").innerText(),"81,1%");
        assert.deepEqual(await at(".ix-legend .ix-row strong").allTextContents(),["18","40","15","17"]);
        assert.equal(await at(".ix-sector").count(),4);
        assert.equal(await at(".ix-bar").count(),14);
        await check();await snap("groups");
        await at(".ix-row[data-ix-choice=both]").click();
        assert.equal(await at("#ix-list-group li").count(),40);
        await check();await snap("list");await at("#ix-list-group .ix-close").click();
        assert(await at("#ix-list-group").isHidden());
        // Top right arc is SB only. A pointer hit must activate its list.
        const dial=await at(".ix-dial svg").boundingBox();
        await at(".ix-dial svg").click({position:{x:dial.width*.71,y:dial.height*.18}});
        assert.equal(await at("#ix-list-group li").count(),18);
        await at("#ix-list-group .ix-close").click();
        await at("[data-ix-choice=sb0]").click();
        assert.equal(await at("#ix-list-bin li").count(),32);
        await at("[data-ix-choice=rb0]").click();
        assert.equal(await at("#ix-list-bin li").count(),35);
        await at("#ix-list-bin .ix-close").click();
        await at(".ix-pyramid").evaluate(el=>el.parentElement.scrollIntoView({block:"start"}));await snap("ranges");
        await at(".ix-tabs button").last().click();
        await at("#activity-insights").evaluate(e=>e.scrollIntoView({block:"start"}));
        assert.match(await at(".ix-pending").innerText(),/Первый период/);
        assert.equal(await at(".ix-flow").count(),0);
        await snap("base");await check();
        await at(".ix-demo-cta button").click();
        assert.match(await at(".ix-example").innerText(),/условные/);
        assert(await at(".ix-ribbon").count()>6);await check();await snap("speed");
        await at(".ix-flow").evaluate(el=>el.parentElement.scrollIntoView({block:"start"}));await snap("flows");
        await at("[data-ix-choice=rb-sb]").click();
        assert.equal(await at("#ix-list-flow li").count(),3);
        await at(".ix-example button").click();
        assert.equal(await at(".ix-flow").count(),0);
        await at(".ix-tabs button").first().click();
        await at("#activity-insights > summary").click();
        await at(".ix-hero").waitFor({state:"detached"});
        await at("#activity-insights > summary").click();await at(".ix-hero").waitFor();
        assert.equal(await at(".ix-hero").count(),1);
        assert(!requests.some(r=>/supabase|\.csv|Интервалы/.test(r)));
        assert.deepEqual(errors,[]);
        console.log("OK",w,theme,mode,"groups, ring, ranges, timeline, example, flows, cleanup");
      }catch(e){await snap("error");console.error((await at("body").innerText()).slice(0,600),requests.slice(0,3));throw e;}
      finally{await ctx.close();}
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
