const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const html=fs.readFileSync("index.html","utf8");
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync("core/data.js","utf8")+"\nthis.d=DataCore",ctx);
vm.runInContext(fs.readFileSync("core/integrity.js","utf8")+"\nthis.integrity=IntegrityCore",ctx);
const from=html.indexOf("    function contribution(rows,index,limit=3)"),to=html.indexOf("    // One self-contained",from);
for(const name of ["history","insights"])vm.runInContext(fs.readFileSync("core/"+name+".js","utf8"),ctx);
const insights=vm.runInContext("InsightsCore",ctx);
const compile=new Function("battleNumber","decode","InsightsCore",html.slice(from,to)+"\nreturn competitiveReport;");
const render=compile(ctx.d.battleNumber,ctx.d.decode,insights);
const [reference,generated]=process.argv.slice(2).map(p=>ctx.d.readReport(fs.readFileSync(p,"utf8")));
const signature=r=>JSON.stringify(r.players.slice().sort((a,b)=>a[0]<b[0]?-1:1));
assert.equal(signature(reference),signature(generated));
for(const r of [reference,generated]){
  const a=ctx.integrity.auditReport(r);assert.equal(a.errors,0);assert.equal(a.rb,2845);assert.equal(a.sb,5006);assert.equal(r.players.length,90);
  const s=render(r);assert.match(s,/ТОП-5 СБ/);assert.match(s,/АКТИВНОСТЬ РБ/);assert(s.indexOf("ТОП-5 СБ")<s.indexOf("АКТИВНОСТЬ РБ"));
  assert.match(s,/CXK114514/);assert.match(s,/VorloGer/);assert.match(s,/55,62/);assert.match(s,/31,61/);
  assert.match(s,/87,23/);assert.equal(insights.reportWindows(r).length,0);
  assert(!/\*\*|^#{1,3} |^-# |ТОП-3 РБ|NaN/m.test(s));
}
const sample={...reference,players:[["A","",0,0,0,0,"9","12"],["B","",0,0,0,0,"0","0"],["C","",0,0,0,0,"—","—"]]};
const s=render(sample);
assert.match(s,/на игрока: 4\n/);assert.match(s,/на игрока: 3\n/);assert.match(s,/Оба режима в среднем на игрока: 7/);
assert.match(s,/Замеры: СБ 2\/3 · РБ 2\/3/);
assert(!/NaN|Infinity/.test(render({...sample,players:[]})));
assert.match(render({...sample,players:sample.players.slice(2)}),/на игрока: —/);
console.log("Competitive reports verified against regenerated data");
