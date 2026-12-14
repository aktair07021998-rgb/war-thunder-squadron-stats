// Test the actual bundled menu and help UI without accounts or network requests.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const html=fs.readFileSync("index.html","utf8");
const roster=require("./roster.js");
const data=vm.runInNewContext(fs.readFileSync("core/data.js","utf8")+"\nDataCore");
const names=["member-analytics","module-statistics","module-monitor","module-profile","module-ranks","export-tools","member-history","module-history","module-archive","module-calendar","activity-insights"];
const menu=names.map(n=>html.match(new RegExp('<details[^>]*id="'+n+'"[^>]*><summary>([^<]+)</summary>'))[1]);
assert.equal(new Set(menu.map(title=>title.split(" ")[0])).size,names.length);
assert.equal(menu.at(-1),"📈 Структура и динамика");
assert.equal(menu[1],"🧮 Общая статистика состава");
assert.equal(menu[7],"📜 История замеров");
const section=html.split('id="app-help"')[1].split('id="system-core"')[0];
for(const s of ["Значки у ника","дата","две недели","полный месяц","Жирный счётчик","средние по составу","РБ","СБ","🟢","🔴","❗❗","🧪","🗂️","За период"])
  assert(section.toLowerCase().includes(s.toLowerCase()),s);
assert(!section.includes("Новый ник в текущем месяце"));
assert(section.includes('id="help-staff" hidden'));
const nodes=new Map(),events={};
function node(tag,text=""){
  return {tag,text,children:[],dataset:{},open:false,hidden:false,events:{},append(...args){this.children.push(...args);},
    replaceChildren(...args){this.children=args;},setAttribute(n,v){this[n]=v;},addEventListener(e,fn){this.events[e]=fn;}};
}
function get(id){
  assert(html.includes('id="'+id+'"'),id);
  if(!nodes.has(id))nodes.set(id,node(id));
  return nodes.get(id);
}
const document={getElementById:get,addEventListener:(e,fn)=>events[e]=fn};
let allowed=new Set(),marks=[];
const env=vm.createContext({document,node,DataCore:data,RosterCore:roster,
  AccessCore:{can:k=>allowed.has(k),getRole:()=>allowed.size?"member":"guest"},StaffCore:{markLegend:()=>marks}});
const start=html.indexOf("function initRosterHelp()"),end=html.indexOf("function createRosterIcon",start);
assert(start>0&&end>start);
get("support-launch").hidden=true;
vm.runInContext(html.slice(start,end)+"\ninitRosterHelp();",env);
const help=get("app-help");
help.open=true;help.events.toggle();
assert(get("help-staff").hidden&&get("help-history").hidden&&get("help-replies").hidden);
assert(get("help-insights").hidden);
allowed=new Set(["charts","monitor"]);events["access-state-change"]();
assert(!get("help-insights").hidden&&get("help-insights-trends").hidden);
allowed.add("history");events["access-state-change"]();
assert(!get("help-insights-trends").hidden);
const rankRows=get("help-rank-list").children;
assert.equal(rankRows.length,7);
for(const [i,m] of roster.rankIcons.entries()){
  const [icon,body]=rankRows[i].children;
  assert.equal(icon.dataset.kind,m.key);assert.equal(icon.text,m.symbol);assert.equal(body.children[0].text,m.label);
}
const filters=get("help-filter-list").children;
assert.equal(filters.length,Object.keys(data.activityLabels).length-1);
for(const item of filters){
  const [icon,body]=item.children;
  assert(Object.values(data.activityLabels).includes(icon.text+" "+body.children[0].text));
  assert(body.children[1]?.length>8);
}
allowed=new Set(["calendar"]);get("support-launch").hidden=false;events["access-state-change"]();
assert(!get("help-history").hidden&&!get("help-calendar").hidden&&get("help-chart").hidden&&get("help-history-list").hidden);
assert(get("help-staff").hidden&&!get("help-replies").hidden);
marks=[{key:"note",symbol:"📝",label:"Заметка"},{key:"exclude",symbol:"×",label:"Исключение"}];
events["staff-refresh-view"]();
assert(!get("help-staff").hidden);get("help-staff").open=true;
assert.equal(get("help-staff-list").children[1].children[1].children[0].text,"Рекомендация исключить");
for(let i=0;i<3;i++){help.open=false;help.events.toggle();help.open=true;help.events.toggle();}
assert.equal(get("help-staff-list").children.length,2);
assert.equal(get("help-rank-list").children.length,7);
marks=[];events["staff-refresh-view"]();
assert(get("help-staff").hidden&&!get("help-staff").open&&!get("help-staff-list").children.length);
console.log("OK: 11 distinct menu icons, 7 badges, 9 activity filters, help visibility on role changes, no duplication.");
