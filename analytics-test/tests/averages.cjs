"use strict";
// Exercise the test page itself. Optional argument: checkout of the measurement branch.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"../app.js"),"utf8");
const ctx=vm.createContext({});
function use(start,end){
  const a=html.indexOf(start),b=html.indexOf(end,a+1);
  assert(a>=0&&b>a);
  vm.runInContext(html.slice(a,b),ctx);
}
use("const DataCore=(()=>{","const IntegrityCore=(()=>{");
use("const HistoryCore=(()=>{","const FeaturesCore=(()=>{");
use("    function contribution(rows,index","    // Keep a single selection");
const {readReport,parseHistory,InsightsCore:core}=vm.runInContext("({readReport,parseHistory,InsightsCore})",ctx);
const full=(day,n)=>"📅 **"+day+".12.2026** — "+n+" игрок(ов) · основной";
const row=(nick,rb,sb)=>[nick,"Рядовой","0","0",rb,sb,rb,sb];
const report={
  headings:["","","14.12.2026 РБ","","28.12.2026 РБ"].map(label=>({label})),
  players:[row("A","9","12"),row("B","0","0"),row("C","—","—")],
  sections:[[],[],[full("28",3),full("14",4),"🗂️ **10.12.2026** — 1 игрок(ов) · основной (частичный)",
    "🧪 **09.12.2026** — 1 игрок(ов) · тестовый",full("01",2)]]
};
const avg=players=>core.reportAverages(ctx.competitiveModel(players).summary);
const a=avg(report.players);
assert.equal(ctx.reportPeriod(report).days,14);
assert.equal(ctx.periodInfo("01.12.2026","14.12.2026").duration,"13 дней");
assert.equal(ctx.periodInfo("14.12.2026","29.12.2026").duration,"15 дней");
assert.equal(ctx.periodInfo("31.12.2026","01.01.2027").duration,"1 день");
assert.equal(ctx.periodInfo("28.02.2024","01.03.2024").duration,"2 дня");
assert.equal(ctx.periodInfo("31.02.2026","01.03.2026").days,null);
assert.equal(ctx.periodInfo("29.12.2026","29.12.2026").days,null);
assert.equal(ctx.reportCoverage(report.players).both,2);
assert.equal(ctx.reportCoverage(report.players).count,3);
assert.deepEqual([a.count,a.sb,a.rb,a.total,a.partial],[3,4,3,7,true]);
assert.equal(avg(report.players.slice(1)).total,0);
assert.equal(avg([]).total,null);
assert.equal(avg([row("C","—","3")]).rb,null);
assert.equal(avg([row("C","—","3")]).total,null);
const windows=core.reportWindows(report);
assert.equal(windows.length,1);
const record=(d,nick,rb,sb,trial="")=>({date:"2026-12-"+d,nick,rb,sb,trial});
const records=[record("01","A",10,8),record("01","B",9,6),record("09","A",50,90,"2026-12-01"),
  record("10","D",3,2),record("14","a",18,16),record("14","B",9,5),record("14","C",20,10),record("14","D",7,6)];
const previous=core.reportHistory(windows,records.reverse()),p=previous[0];
assert.deepEqual([p.from,p.to,p.count,p.rb,p.sb,p.total,p.partial],["01.12.2026","14.12.2026",4,3,3,6,true]);
assert.equal(core.reportHistory(windows,records.slice(1)).length,0);
assert.equal(core.reportHistory(windows,[]).length,0);
const again={...report,headings:report.headings.slice()};
again.headings[2]={label:"01.12.2026 РБ"};
assert.equal(core.reportWindows(again).length,1);
again.sections=[[],[],["01","02","03","04","05","06","07","28"].map(day=>full(day,3))];
assert.equal(core.reportWindows(again).length,4);
const text=ctx.competitiveReport(report,undefined,previous);
assert.match(text,/Оба режима в среднем на игрока: 7/);
assert.match(text,/01.12.2026 – 14.12.2026 \(4\): всего 6 · СБ 3 · РБ 3/);
assert.match(text,/Замеры: СБ 2\/3 · РБ 2\/3/);
assert(!/NaN|Infinity|undefined/.test(text));
if(process.argv[2]){
  const read=name=>fs.readFileSync(path.join(process.argv[2],name),"utf8");
  const live=readReport(read("Состав полка.md"));
  const csv=parseHistory(read("Рабочие файлы/История замеров.csv"));
  const previous=core.reportHistory(core.reportWindows(live),csv);
  const a=avg(live.players);
  assert.equal(a.count,live.players.length);
  assert(!/NaN|Infinity|undefined/.test(ctx.competitiveReport(live,undefined,previous)));
  if(live.headings[4].label==="29.12.2026 РБ"&&a.count===87){
    const details=ctx.competitiveReport(live,undefined,previous);
    assert.deepEqual([a.sb,a.rb,a.total],[5771/87,5483/87,11254/87]);
    assert.deepEqual([previous.length,previous[0].count,previous[0].total],[1,90,7851/90]);
    assert.equal(ctx.reportCoverage(live.players).both,86);
    const summary=ctx.competitiveModel(live.players).summary;
    const comparison=ctx.comparisonModel(live,summary,previous);
    assert.match(ctx.paceConclusion(comparison).text,/28,5%.*РБ/);
    assert.equal(ctx.paceConclusion(comparison).partial,true);
    const [old,now]=comparison.pair;
    assert.deepEqual([old.count,old.days,old.total,old.sb,old.rb],[90,13,7851,5006,2845]);
    assert.deepEqual([now.count,now.days,now.total,now.sb,now.rb],[87,15,11254,5771,5483]);
    assert.equal(now.daily.total,11254/87/15);
    assert.equal(comparison.pace[0].change,"+28,5%");
    assert.equal(comparison.totals[0].diff,3403);
    assert.equal(ctx.comparisonModel(live,summary,[]),null);
    assert.equal(ctx.comparisonModel(live,summary,[{...previous[0],to:"13.12.2026"}]),null);
    const zero={count:90,sb:{known:90,total:0},rb:{known:90,total:0}};
    const fromZero=ctx.comparisonModel(live,summary,[{...previous[0],sums:zero}]);
    assert.equal(fromZero.pace[0].change,"с нуля");
    assert(!/NaN|Infinity|undefined/.test(fromZero.text));
    assert.match(details,/13 дней между замерами · на игрока в день 6,71/);
    assert.match(details,/15 дней между замерами · на игрока в день 8,62/);
  }
  if(live.headings[4].label==="14.12.2026 РБ"&&a.count===90){
    const archived=core.reportHistory([{from:"2026-12-01",to:"2026-12-14",before:97,count:90}],csv)[0];
    assert.equal(previous.length,0);
    for(const result of [a,archived]){
      assert.deepEqual([result.sb,result.rb,result.total],[5006/90,2845/90,7851/90]);
    }
  }
}
console.log("Report averages OK: entire roster, zero, missing, late start, reset, trials, partial dates and historical headcount.");

const sampleProgress=core.rollup(["2026-12-01","2026-12-14","2026-12-29"],[
  {nick:"same",oldRB:13,oldSB:0,rb:15,sb:0},
  {nick:"up",oldRB:0,oldSB:0,rb:0,sb:15},
  {nick:"down",oldRB:26,oldSB:0,rb:15,sb:0}
]);
const progress=ctx.playerProgress(sampleProgress);
assert.equal(progress.gain[0].change,1);
assert.equal(progress.drop[0].change,-1);
assert.equal(progress.flat,1);
assert.equal(ctx.playerProgress(sampleProgress,"sb").flat,2);
assert.equal(ctx.playerProgress(sampleProgress,"rb").gain.length,0);
assert.equal(ctx.playerProgress({state:"stale"}),null);
assert.equal(ctx.paceConclusion(null),"");
const sampleBrief=ctx.squadBrief(report.players,14);
assert.equal(sampleBrief.total,21);
assert.equal(sampleBrief.perDay,1.5);
assert.equal(sampleBrief.averages.total,7);
assert.equal(sampleBrief.averages.partial,true);
assert.deepEqual({...sampleBrief.activity},{active:1,idle:1,unknown:1});
assert.equal(ctx.squadBrief([],14).total,null);
assert.equal(ctx.squadBrief(report.players,0).perDay,null);
assert.equal(ctx.squadBrief([row("zero","0","0")],14).perDay,0);
assert.equal(ctx.squadBrief([row("one","1","—")],14).averages.total,null);
const mixed=ctx.squadBrief([row("one","2","—"),row("two","1","3")],3);
assert.equal(mixed.averages.total,3);
assert.equal(mixed.activity.unknown,1);
assert.equal(mixed.activity.active,1);
console.log("Squad brief totals, partial coverage, missing modes, zero and daily pace OK");

const reasonRow=(rb,sb,rank="Рядовой",marks=[])=>ctx.attentionReason(row("Example",rb,sb),rank,marks);
assert.equal(reasonRow("0","0").kind,"idle");
assert.equal(reasonRow("12","0").kind,"sim");
assert.equal(reasonRow("—","0").kind,"missing");
assert.equal(reasonRow("0","3"),null);
for(const rank of ["Сержант","Офицер","Командир","Заместитель"]){
  assert.equal(reasonRow("0","0",rank),null);
  assert.equal(reasonRow("0","—",rank).kind,"missing");
}
for(const mark of ["leave","exemption"])assert.equal(reasonRow("1","0","Рядовой",[mark]),null);
console.log("Officer review distinguishes missing, idle, RB only, leave and protected ranks");
const heat=core.reportHistory(windows,records,true)[0].values;
assert.equal(heat.get("a").sb,8);
assert.equal(heat.get("b").rb,0);
assert.equal(heat.get("b").sb,null);
assert.equal(heat.has("c"),false);
assert.equal(heat.get("d").sb,4);
assert.equal("values" in previous[0],false);
console.log("Optional map skips trial, reset and missing baselines, keeps known zero and late joins");
