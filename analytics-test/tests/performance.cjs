const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')), origin='https://roster.test/analytics-test/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-gpu']});
 const ctx=await browser.newContext({viewport:{width:1366,height:840},serviceWorkers:'block'}), page=await ctx.newPage();
 page.on('pageerror',e=>console.log(e.message.slice(0,120)));
 let reports=0;
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url()),file=decodeURIComponent(u.pathname).slice('/analytics-test/'.length)||'index.html';
  if(u.host!=='roster.test'||file.includes('..')||u.pathname.startsWith('/icon-'))return r.fulfill({status:204});
  if(file.endsWith('.md')){reports++;await new Promise(r=>setTimeout(r,180))}
  if(!fs.existsSync(path.join(root,file)))return r.fulfill({status:404});
  return r.fulfill({path:path.join(root,file)})
 });
 await page.addInitScript(()=>{
  window.measures={};const value=k=>{if(!window.measures[k])window.measures[k]=performance.now()};
  const obs=new MutationObserver(()=>{
    if(document.getElementById('roster-count')?.textContent==='87')value('view');
    if(document.querySelector('#view .wide tbody tr[data-player]'))value('rows');
    if(document.getElementById('roster-sync-state')?.dataset.state==='live')value('sync');
    if(window.measures.rows&&window.measures.sync)obs.disconnect();
  });obs.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-state']});
 });
 let times=[];
 const next=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(performance.now())))));
 for(let i=0;i<12;i++){
   if(i>0&&i<5)await page.evaluate(()=>localStorage.clear());
   await page.goto(origin+'?demo=member&show=1');await page.waitForFunction(()=>window.measures.rows,{},{timeout:5000});
   await page.waitForFunction(()=>typeof systemState!=='undefined'&&systemState.sourceType==='online',{},{timeout:5000});
   await next();
   const t=await page.evaluate(()=>({...window.measures,network:performance.now()}));
   const a=await page.evaluate(()=>{const s=document.querySelector('#search');const t=performance.now();s.value="Altair0702";s.dispatchEvent(new Event('input',{bubbles:true}));return t});
   await page.waitForFunction(()=>document.querySelectorAll('tr[data-player]').length===1);t.search=(await next())-a;
   await page.fill('#search','');await page.waitForFunction(()=>document.querySelectorAll('tr[data-player]').length===87);
   const b=await page.evaluate(()=>{const s=document.querySelector('#sort');const t=performance.now();s.value="сб-за-месяц-убывание";s.dispatchEvent(new Event("change",{bubbles:true}));return t});
   t.sort=await next()-b;times.push(t);console.log(JSON.stringify(t))
 }
 assert.equal(reports,12,'Expected one request per navigation');
 for(const [label,group] of [['cold',times.slice(0,5)],['warm',times.slice(5)]]){
   console.log('median '+label,Object.fromEntries(['rows','search','sort'].map(k=>[k,Math.round(group.map(t=>t[k]).sort((a,b)=>a-b)[Math.floor(group.length/2)])])));
 }
 await browser.close()
})().catch(e=>{console.error(e);process.exit(1)});
