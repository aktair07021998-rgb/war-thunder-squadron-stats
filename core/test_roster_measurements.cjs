const assert=require('node:assert/strict');
const core=require('./roster.js');
const {createRosterSync}=require('./roster_sync.js');
function runTransitionTests(core,assert){
 const mk=(d,players=[])=>({headings:[{},{},{},{},{label:d+" РБ"},{label:d+" СБ"},{},{}],players});
 const a=mk("01.12.2026"),b=mk("02.12.2026");
 assert(core.measurementDate(a)==="2026-12-01","date");
 assert(core.measurementDate(mk("31.02.2026"))===null,"invalid date");
 assert(core.measurementDate({...a,headings:a.headings.map((h,i)=>i===5?{label:"02.12.2026 СБ"}:h)})===null,"mismatched mode dates");
 assert(core.measurementTransition(a,a)==="same","same snapshot");
 assert(core.measurementTransition(a,b)==="changed","next snapshot");
 assert(core.measurementTransition(a,mk("01.12.2026",["corrected"]))==="changed","same-day correction");
 let rejected=false;try{core.measurementTransition(b,a)}catch{rejected=true}assert(rejected,"older snapshot rejected");
 rejected=false;try{core.measurementTransition(a,mk("31.02.2026"))}catch{rejected=true}assert(rejected,"bad date rejected");
}
async function runBridgeTests(create,core,assert){
 const roster=[{id:"A",nick:"Alpha",rank:"Сержант",active:true},{id:"C",nick:"Charlie",rank:"Рядовой",active:true}];
 const row=(nick,rank,n)=>["["+nick+"](https://warthunder.com/ru/community/userinfo/?nick="+nick+")",rank,"10","20",String(10+n),String(20+n),String(n),String(n)];
 const make=(d,players)=>({headings:[{},{},{},{},{label:d+" РБ"},{label:d+" СБ"},{},{}],target:["Планка СБ","","","","","","","15"],average:["**Среднее на игрока**","","","","","","",""],meta:d,sections:[[],["**Планка СБ**: 15"],["История "+d]],players});
 let snapshot=make("01.12.2026",[row("Alpha","Рядовой",2),row("Bravo","Рядовой",9)]),applied=[],states=[],calls=0,fail=false;
 const sync=create({load:async()=>{calls++;if(fail)throw Error("offline");return roster;},project:members=>core.projectReport(snapshot,members),apply:(r,changed)=>applied.push({r,changed}),onState:s=>states.push(s)});
 assert(!sync.reproject(()=>{throw Error("must not run")}),"no confirmed roster yet");
 await sync.refresh();assert(applied.at(-1).r.players.length===2,"initial authoritative members");
 fail=true;await sync.refresh();assert(states.at(-1).state==="stale","offline marked stale");
 const newer=make("02.12.2026",[row("Alpha","Рядовой",4),row("Bravo","Рядовой",20),row("Charlie","Офицер",3)]);
 const n=JSON.stringify(newer),r=JSON.stringify(roster);
 assert(sync.reproject(members=>core.projectReport(newer,members)),"reproject using confirmed roster");snapshot=newer;
 const last=applied.at(-1);assert(last.changed===true,"measurement update");
 assert(last.r.players.length===2&&!last.r.players.some(r=>r[0].includes("Bravo")),"excluded member not restored");
 assert(last.r.players.find(r=>r[0].includes("Charlie"))[6]==="3","new measurement joins new member");
 assert(last.r.players.find(r=>r[0].includes("Charlie"))[1]==="Рядовой","snapshot rank cannot overwrite roster rank");
 assert(last.r.players.find(r=>r[0].includes("Alpha"))[1].includes("Сержант"),"current promotion preserved");
 assert(last.r.rosterSummary.rb===7&&last.r.rosterSummary.sb===7,"new totals");
 assert(states.at(-1).state==="stale"&&calls===2,"reprojection does not fake freshness or fetch");
 assert(JSON.stringify(newer)===n&&JSON.stringify(roster)===r,"no mutation");
 fail=false;await sync.refresh();assert(applied.at(-1)===last,"identical refreshed projection not redrawn");
}
runTransitionTests(core,assert.ok);
runBridgeTests(createRosterSync,core,assert.ok).then(()=>console.log('Roster measurement compatibility checks passed')).catch(e=>{console.error(e);process.exitCode=1;});
