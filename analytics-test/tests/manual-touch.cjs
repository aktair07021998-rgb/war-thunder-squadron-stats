const {chromium}=require("playwright"),assert=require("node:assert/strict"),path=require("node:path"),fs=require("fs");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
 try{
 for(const width of [320,390]){
 const c=await browser.newContext({viewport:{width,height:width===320?635:844},serviceWorkers:"block",isMobile:true,hasTouch:true});
 const page=await c.newPage(),root=path.resolve(__dirname,'..'),errors=[];
 page.setDefaultTimeout(9500);
 page.on("pageerror",e=>errors.push(e.message));
 await c.route("**/*",route=>{
   const url=new URL(route.request().url()),file=decodeURIComponent(url.pathname).split("/analytics-test/")[1]||'index.html';
   if(url.host!=="roster.test"||file.includes(".."))return route.abort();
   if(url.pathname.endsWith("icon-192.png"))return route.fulfill({status:204});
   return route.fulfill({path:path.join(root,file)});
 });
 await page.clock.setFixedTime(new Date('2027-01-12T12:00Z'));
 await page.goto('https://roster.test/analytics-test/?demo=officer#measurement-center');
 await page.waitForSelector('#mc-form:visible');assert(await page.isVisible('#mc-tip'));
 const check=async()=>assert(await page.evaluate(()=>document.querySelector('#mc').scrollWidth<=document.querySelector('#mc').clientWidth+1));
 await check();
 const name=await page.innerText('#mc-nick');await page.fill('#mc-name',name);
 await page.tap('#mc-sb-same');await page.tap('#mc-rb-same');
 const rb=Number(await page.inputValue('#mc-rb'));await page.fill('#mc-rb',String(rb+1681));assert(await page.isDisabled('#mc-submit'));await check();
 await page.fill('#mc-rb',String(rb+1680));assert(await page.isEnabled('#mc-submit'));
 await page.clock.setFixedTime(new Date('2027-01-12T12:16Z'));await page.fill('#mc-rb',String(rb+10));assert(await page.isDisabled('#mc-submit'));await page.tap('#mc-clear');
 assert.equal(await page.inputValue('#mc-sb'),'');await check();
 assert.deepEqual(errors,[]);await c.close();console.log(width,'touch open, 14 days, cap, timeout, clear, overflow OK')
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
