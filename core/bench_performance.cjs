// CPU microbenchmark against a fixed report and source directory.
const fs=require("node:fs"),vm=require("node:vm"),{performance}=require("node:perf_hooks");
const [root,reportFile]=process.argv.slice(2);if(!root||!reportFile)throw Error("Usage: node core/bench_performance.cjs SOURCE_ROOT REPORT");
const markdown=fs.readFileSync(reportFile,"utf8"),ctx=vm.createContext({markdown});
for(const p of ["data","integrity"])vm.runInContext(fs.readFileSync(root+"/core/"+p+".js","utf8"),ctx);
const api=vm.runInContext("({parse:()=>readReport(markdown),audit:r=>auditReport(r)})",ctx),r=api.parse(),a=api.audit(r);
if(a.errors)throw Error("Invalid benchmark report");
function measure(fn){for(let i=0;i<50;i++)fn();const samples=[];for(let k=0;k<7;k++){const t=performance.now();for(let j=0;j<300;j++)fn();samples.push((performance.now()-t)/300);}const sorted=[...samples].sort((a,b)=>a-b);return {medianMs:sorted[3],samplesMs:samples};}
console.log(JSON.stringify({rows:r.players.length,errors:a.errors,warnings:a.warnings,parse:measure(api.parse),audit:measure(()=>api.audit(r)),parseAudit:measure(()=>api.audit(api.parse()))},null,2));
