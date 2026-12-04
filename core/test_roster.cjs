const core=require('./roster.js');
const assert=require('node:assert/strict');
function runRosterTests(core,assert){
 const row=nick=>["["+nick+"](https://warthunder.com/ru/community/userinfo/?nick="+encodeURIComponent(nick)+")","Рядовой","10","20","11","22","1","2"];
 const report={players:[row("Alpha"),row("Bravo"),row("OldOnly")]},p=(id,nick,active=true)=>({id,nick,active,rank:"Рядовой",profile_url:core.profileUrl(nick)}),roster=[p("1","Alpha"),p("2","Bravo",false),p("3","Charlie")],before=JSON.stringify(report),result=core.join(report,roster);
 assert(result.active.length===2,"Active count");assert(result.archive.length===1,"Archive count");assert(result.active[0].measurement.join(",")==="10,20,11,22,1,2","Measured stats");assert(result.active[1].measurement.every(x=>x==="—")&&!result.active[1].hasMeasurement,"No measurement is not zero");assert(result.archive[0].hasMeasurement,"Archive preserves measurement");assert(result.unmatchedMeasurements.join(",")==="OldOnly","Unmatched snapshot is not silently activated");assert(JSON.stringify(report)===before,"Report unchanged");assert(core.seedFromReport(report).length===3,"Initial seed");
 const reject=fn=>{let failed=false;try{fn();}catch{failed=true;}assert(failed,"Expected rejection");};
 reject(()=>core.normalizeRoster([...roster,p("4","alpha")]));reject(()=>core.normalizeRoster([...roster,p("1","Delta")]));reject(()=>core.profileUrl("Alpha","https://warthunder.com.evil.example/ru/community/userinfo/?nick=Alpha"));reject(()=>core.profileUrl("Alpha","https://warthunder.com/ru/community/userinfo/?nick=Bravo"));reject(()=>core.profileUrl("Alpha","javascript:alert(1)"));assert(core.join(report,[]).active.length===0,"Empty authoritative roster remains empty");assert(core.join(report,[p("1","ALPHA")]).active[0].hasMeasurement,"Case-insensitive match");assert(core.rowIdentity(["[&#95;Alpha](https://warthunder.com/ru/community/userinfo/?nick=_Alpha)","$\\color{#3984D8}\\text{Офицер}$","—","—","—","—","—","—"]).nick==="_Alpha","Legacy encoding");
}
runRosterTests(core,assert.ok);
console.log('Roster Core checks passed');
