// Standalone analytics regression. Run from the application root.
// Optional argument: the Markdown report in the 14 December 2026 reference set.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const read=p=>fs.readFileSync(p,"utf8");
const ctx=vm.createContext({});
for(const m of ["data","history","insights"])vm.runInContext(read("core/"+m+".js"),ctx);
const {structure,windows,compare,rollup}=vm.runInContext("InsightsCore",ctx);
const header=["","", "01.12.2026 РБ","01.12.2026 СБ","14.12.2026 РБ","14.12.2026 СБ","",""].map(label=>({label}));
const rows=[
 ["SB",10,10,10,20,0,10],["RB",15,15,20,15,5,0],["Both",0,10,1,11,1,1],
 ["Idle",2,3,2,3,0,0],["No",1,2,"—",2,"—",0]
].map(([nick,...values])=>["["+nick+"](link)","Рядовой",...values.map(String)]);
const report={players:rows,headings:header,starts:{rb:"08.12.2026"},sections:[[],[],[
 "📅 **14.12.2026** — 5 игрок(ов) · основной",
 "🗂️ **13.12.2026** — 1 игрок(ов) · основной (частичный)",
 "📅 **01.12.2026** — 5 игрок(ов) · основной",
 "🗂️ **30.11.2026** — 5 игрок(ов) · основной (частичный)",
 "🧪 **29.11.2026** — 5 игрок(ов) · тестовый"
]]};
const m=structure(report);
assert.deepEqual(Object.values(m.groups).map(g=>g.length),[1,1,1,1,1]);
assert.equal(m.late,1);assert.equal(m.known.length,4);assert.equal(m.active,3);
assert.equal(m.bins[0].sb.length,2);assert.equal(m.bins[2].sb[0].nick,"SB");
assert.equal(windows(report,m).state,"first");
report.sections[2].push("📅 **21.11.2026** — 5 игрок(ов) · основной");
const win=windows(report,m);
assert.equal(win.state,"ready");
const records=[];
for(const [i,p] of m.rows.entries()){
  const [rb,sb]=[[0,10],[14,12],[0,10],[2,2],[0,0]][i];
  for(const [j,[r,s]] of [[rb,sb],[p.rb0,p.sb0],[p.rb1,p.sb1]].entries())records.push({date:win.dates[j],nick:p.nick.toLowerCase(),rb:r,sb:s,trial:""});
}
const prior=[...records,{...records[0],trial:"2026-11-01",sb:500}];
const result=compare(m,win,prior,{});
assert.equal(result.excluded,2);assert.equal(result.rows.length,3);
assert.equal(result.d1,10);assert.equal(result.d2,13);
const [switched,returned,stopped]=result.rows;
assert.equal(switched.pace,"down"); // Same absolute increase, longer period
assert.equal(switched.prior,"rb");assert.equal(switched.current,"sb");
assert.equal(returned.pace,"back");assert.equal(returned.current,"tie");
assert.equal(stopped.pace,"stop");
assert.equal(compare(m,win,records.slice(1),{}).state,"stale");
assert.equal(compare(m,win,records.map((p,i)=>i===1?{...p,rb:9}:p),{}).state,"stale");
assert.equal(compare(m,win,records.map((p,i)=>i===0?{...p,rb:99}:p),{}).rows.length,2);
assert.equal(compare(m,win,records,{"2026-12-01":{"начало":"2026-11-21","фактические_даты_старта":{"Sb":"2026-11-26"}}}).rows.length,2);
assert.equal(compare(m,win,records,{"2026-12-01":{"начало":"2026-11-22"}}).state,"unmatched");
const equal=rollup(win.dates,[{oldRB:10,oldSB:0,rb:0,sb:13},{oldRB:1,oldSB:2,rb:3,sb:20},{oldRB:0,oldSB:0,rb:0,sb:0}]);
assert.equal(equal.rows[0].pace,"level");assert.equal(equal.rows[1].pace,"up");assert.equal(equal.rows[2].pace,"idle");
const empty=structure({...report,players:[]});assert.equal(empty.active,0);assert.equal(empty.known.length,0);
if(process.argv[2]){
  const real=vm.runInContext("readReport",ctx)(read(process.argv[2])),model=structure(real);
  if(model.end==="2026-12-14"&&model.rows.length===90){
    assert.equal(windows(real,model).state,"first");
    assert.deepEqual(Object.values(model.groups).map(g=>g.length),[18,40,15,17,0]);
    assert.equal(model.active,73);assert.equal(model.late,4);
    for(const mode of ["sb","rb"])assert.equal(new Set(model.bins.flatMap(b=>b[mode].map(p=>p.nick))).size,90);
    assert.equal(model.bins[0].sb.length,32);assert.equal(model.bins[0].rb.length,35);
    assert.equal(model.known.reduce((n,r)=>n+r.sb,0),5006);
    assert.equal(model.known.reduce((n,r)=>n+r.rb,0),2845);
  }
}
console.log("Insights OK: groups, bands, incomplete data, full windows, shorter starts, stale history, rate and mode changes.");

// Exercise the rendered production paths through a deterministic in-memory DOM.
class Elem{
  constructor(tag,text){Object.assign(this,{tag,children:[],textContent:text??"",attrs:{},events:{},dataset:{},style:{},classList:{add(){},remove(){}}});}
  setAttribute(a,v){this.attrs[a]=String(v);if(a==="class")this.className=String(v);}
  addEventListener(a,fn){this.events[a]=fn;}
  append(...els){this.children.push(...els);}
  replaceChildren(...els){this.children=els;}
  insertBefore(el,anchor){this.children.splice(this.children.indexOf(anchor),0,el);}
  get childElementCount(){return this.children.length;}
  click(){if(!this.disabled)this.events.click();}
  focus(){}scrollIntoView(){}
  all(){return [this,...this.children.flatMap(e=>e instanceof Elem?e.all():[])];}
  by(cls){return this.all().filter(n=>n.className?.split(" ").includes(cls));}
  choice(name){return this.all().find(n=>n.dataset.ixChoice===name);}
}
(async()=>{
  const flags={charts:true,monitor:true,history:true};
  let requests=0,subscriptions=0,releases=0,specs={};
  Object.assign(ctx,{node:(tag,text)=>new Elem(tag,text),document:{createElementNS:(_,tag)=>new Elem(tag)},
    AbortController,moduleEnabled:k=>!!flags[k],NetworkCore:{request:async()=>{requests++;return {ok:true,json:async()=>specs};}}});
  const mount=vm.runInContext("InsightsCore.mount",ctx);
  const el=new Elem("div");
  function history(callback){subscriptions++;callback({records,source:"Test"});return ()=>{releases++};}
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  let clean=mount(report,el,history,{});
  assert.equal(subscriptions,0);assert.equal(el.by("ix-sector").length,4);
  el.by("ix-sector")[0].click();assert.equal(el.by("ix-person").length,1);
  el.choice("sb").click();assert.equal(el.by("ix-person").length,0);
  el.choice("rb0").click();assert.equal(el.by("ix-person").length,2);
  el.by("ix-tabs")[0].children[1].click();await tick();
  assert.equal(requests,1);assert.equal(subscriptions,1);
  assert.equal(el.by("ix-flow").length,1);assert.equal(el.by("ix-ribbon").length,3);
  assert.equal(el.by("ix-example").length,0);assert.equal(el.by("ix-demo-cta").length,0);
  el.choice("rb-sb").click();assert.equal(el.by("ix-person")[0].children[0].textContent,"SB");
  el.choice("back").click();assert.equal(el.by("ix-person")[0].children[0].textContent,"Both");
  el.by("ix-tabs")[0].children[0].click();assert.equal(releases,1);
  el.by("ix-tabs")[0].children[1].click();clean();await tick();
  assert.equal(el.childElementCount,0);assert.equal(releases,2);
  flags.history=false;clean=mount(report,el,history,{tab:"trend"});
  assert.equal(el.by("ix-tabs").length,0);assert.equal(el.by("ix-sector").length,4);clean();
  flags.monitor=false;clean=mount(report,el,history,{});
  assert.equal(el.childElementCount,0);clean();
  console.log("Insights view OK: complete comparison, transitions, drill-downs, permissions and cancellation.");
})().catch(err=>{console.error(err);process.exitCode=1;});
