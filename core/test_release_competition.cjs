const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const html=fs.readFileSync("index.html","utf8");
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync("core/data.js","utf8")+"\nthis.d=DataCore",ctx);
vm.runInContext(fs.readFileSync("core/integrity.js","utf8")+"\nthis.integrity=IntegrityCore",ctx);
const from=html.indexOf("    function contribution(rows,index)"),to=html.indexOf("    // One self-contained",from);
const compile=new Function("battleNumber","decode",html.slice(from,to)+"\nreturn competitiveReport;");
const render=compile(ctx.d.battleNumber,ctx.d.decode);
const [reference,generated]=process.argv.slice(2).map(p=>ctx.d.readReport(fs.readFileSync(p,"utf8")));
const signature=r=>JSON.stringify(r.players.slice().sort((a,b)=>a[0]<b[0]?-1:1));
assert.equal(signature(reference),signature(generated));
for(const r of [reference,generated]){
  const a=ctx.integrity.auditReport(r);assert.equal(a.errors,0);assert.equal(a.rb,2845);assert.equal(a.sb,5006);assert.equal(r.players.length,90);
  const s=render(r);assert.match(s,/ТОП-3 СБ/);assert.match(s,/АКТИВНОСТЬ РБ/);assert(s.indexOf("ТОП-3 СБ")<s.indexOf("АКТИВНОСТЬ РБ"));
  assert.match(s,/CXK114514/);assert.match(s,/VorloGer/);assert.match(s,/55,62/);assert.match(s,/31,61/);assert.match(s,/63,8%/);assert.match(s,/36,2%/);assert(!/% боёв режима/.test(s));assert.equal((s.match(/боёв за период/g)||[]).length,6);
  assert(!/\*\*|^#{1,3} |^-# |ТОП-3 РБ|NaN/m.test(s));
}
console.log("Competitive reports verified against regenerated data");
