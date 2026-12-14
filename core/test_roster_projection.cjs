const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const core=require('./roster.js');
function runProjectionTests(core,assert,report){
 const mk=(nick,rank="Рядовой",cells=["10","20","12","24","2","4"],mark="")=>[mark+"["+nick+"](https://warthunder.com/ru/community/userinfo/?nick="+encodeURIComponent(nick)+")",rank,...cells];
 const snapshot={headings:Array.from({length:8},()=>({})),target:["Планка СБ","","","","","","","15"],average:["**Среднее на игрока**","","","","","","",""],meta:"Участников: 3 · Замер 01.12",sections:[["**Игроков в последнем замере**: 3"],["**Планка СБ**: 15"],["old history"]],players:[mk("Alpha"),mk("Bravo","Рядовой",["20","40","30","50","10","10"],"❗ "),mk("Zero","Рядовой",["0","0","0","0","0","0"]),mk("Partial","Рядовой",["0","0","2","—","2","—"])]};
 const p=(nick,active=true,rank="Рядовой")=>({id:nick,nick,active,rank,profile_url:core.profileUrl(nick)});
 const roster=[p("Alpha"),p("Bravo",false),p("Zero"),p("Partial"),p("New_[X]")];
 const hierarchy=[mk("Zulu"),mk("Officer","Офицер"),mk("Commander","Командир"),mk("Deputy","Зам. ком."),mk("Altair0702","Офицер"),mk("Sergeant","Сержант"),mk("NewZ","Рядовой",undefined,"🆕 "),mk("NewA","Рядовой",undefined,"🆕 "),mk("Alpha")];
 assert(hierarchy.map(r=>core.rankIcon(r).key).join(",")==="private,officer,commander,deputy,developer,sergeant,new,new,private","rank icon types");
 assert(core.rankIcon(mk("Altair0702","Офицер",undefined,"🆕 ")).key==="developer","developer icon priority");
 assert(core.rankIcon(hierarchy[6]).symbol==="🆕","preserve original newcomer icon");
 assert(core.sortDisplayRows(hierarchy,"alphabet").map(r=>core.rowIdentity(r).nick).join(",")==="Alpha,Altair0702,Commander,Deputy,NewA,NewZ,Officer,Sergeant,Zulu","alphabet");
 assert(core.sortDisplayRows(hierarchy,"звание-убывание")[0][1]==="Командир","rank descending");
 assert(core.sortDisplayRows(snapshot.players,"рб-за-месяц-убывание")[0][0].includes("Bravo"),"numeric descending");
 const original=JSON.stringify(hierarchy);
 assert(core.defaultOrder(hierarchy).map(r=>core.rowIdentity(r).nick).join(",")==="Altair0702,NewA,NewZ,Commander,Deputy,Officer,Sergeant,Alpha,Zulu","default hierarchy");
 assert(core.defaultGroup(hierarchy[4])==="Разработчик"&&core.rowIdentity(hierarchy[4]).rank==="Офицер","developer display only");
 assert(JSON.stringify(hierarchy)===original,"default sorting immutable");
 assert(core.defaultOrder([]).length===0,"empty default order");
 assert(core.defaultGroup(mk("Altair0702","Офицер",undefined,"🆕 "))==="Разработчик","developer priority first");
 const before=JSON.stringify(snapshot),out=core.projectReport(snapshot,roster,"сб-за-месяц-убывание"),summary=out.rosterSummary;
 assert(summary.active===4,"active count");assert(out.meta==="Замер 01.12 · Актуальный состав: 4","single current count in header");assert(core.formatRosterMeta("Декабрь 2026 · Участников: 94 · Замер 01.12",89)==="Декабрь 2026 · Замер 01.12 · Актуальный состав: 89","old count removed");assert(core.formatRosterMeta("Декабрь 2026 · Игроков: 94 · Замер 01.12")==="Декабрь 2026 · Замер 01.12","no false live count before sync");assert(core.formatRosterMeta("Актуальный состав: 94",0)==="Актуальный состав: 0","empty roster count");assert(summary.archived===1,"archive count");assert(summary.rb===4&&summary.sb===4,"totals exclude archive");assert(summary.comparable===2&&summary.knownRB===3&&summary.knownSB===2,"denominators");assert(summary.combined===3,"combined mean comparable pairs");assert(!out.sections[0].some(s=>s.includes("Общее среднее на участника")),"removed combined metric");assert(!out.sections[1].some(s=>s.includes("РБ и СБ поровну (не ноль)")),"removed tie metric");assert(summary.activity.active===1&&summary.activity.idle===1&&summary.activity.unknown===2,"unknown not idle");assert(summary.activity.warning===0,"archive warning not counted");assert(out.players[0][0].includes("Alpha")&&out.players[1][0].includes("Zero"),"numeric descending, missing last");const newcomer=out.players.find(r=>r[0].startsWith("🆕"));assert(newcomer.slice(2).every(s=>s==="—"),"missing newcomer");assert(newcomer[0].includes("&#91;"),"safe nickname");assert(out.target[7]==="15"&&out.sections[2][0]==="old history","historical plan and history preserved");assert(out.sections[0].some(s=>s==="**Игроков в последнем замере**: 3"),"historical count");assert(JSON.stringify(snapshot)===before,"immutable report");
 const restored=core.projectReport(snapshot,roster.map(x=>({...x,active:true})));assert(restored.rosterSummary.rb===14&&restored.rosterSummary.sb===14,"restore includes prior data");
 const sergeant=core.projectReport(snapshot,[p("Bravo",true,"Сержант")]);assert(sergeant.rosterSummary.activity.warning===0,"sergeant exemption");
 const empty=core.projectReport(snapshot,[]);assert(empty.players.length===0&&empty.rosterSummary.rb===null&&empty.average.slice(2).every(s=>s==="—"),"empty roster");
 const asc=core.projectReport(snapshot,roster,"сб-за-месяц-возрастание");assert(asc.players[0][0].includes("Zero")&&asc.players[1][0].includes("Alpha"),"zero before positive, missing last");
 if(report){const all=core.seedFromReport(report).map((p,i)=>({...p,id:"fixture-"+i})),result=core.projectReport(report,all);assert(result.players.length===report.players.length,"real roster coverage");const cut=core.projectReport(report,all.map((p,i)=>({...p,active:i!==0})));assert(cut.players.length===report.players.length-1,"real removal");assert(JSON.stringify(result.sections[2])===JSON.stringify(report.sections[2]),"real history unchanged");assert(result.rosterSummary.active===all.length,"real count");}
}
let report;
if(process.argv[2]){const context=vm.createContext({});vm.runInContext(fs.readFileSync(__dirname+'/data.js','utf8')+'\nthis.read=readReport;',context);report=context.read(fs.readFileSync(process.argv[2],'utf8'));}
runProjectionTests(core,assert.ok,report);
console.log('Roster projection checks passed');
