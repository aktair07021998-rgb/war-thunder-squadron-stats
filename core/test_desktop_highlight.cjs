// Read-only interaction test with the actual wideTable / rosterHighlight code.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const html=fs.readFileSync("index.html","utf8");
const source=html.slice(html.indexOf("function rosterHighlight("),html.indexOf("function analyticsVisual("));
assert(source.includes("function wideTable("));
assert.match(html,/#view > table\.wide\s*\{border-spacing:0 3mm/);
assert.match(html,/#view > \.wide tr\[data-player\]:hover/);
const events={},cache=new Map();
let selected=false;
const node=tag=>({tag,attrs:{},dataset:{},children:[],
 append(...nodes){this.children.push(...nodes);},
 replaceChildren(...nodes){this.children=nodes;},
 setAttribute(k,v){this.attrs[k]=String(v);},
 removeAttribute(k){delete this.attrs[k];},
 matches(sel){return sel==="table.wide tr[data-player]"&&!!this.dataset.player;},
});
const table={tBodies:[],createTHead(){return this.tHead={insertRow:()=>node("tr"),rows:[{cells:[]}]};},
 createTBody(){return this.tBodies[0]=node("tbody");}};
const present=()=>table.tBodies[0].children;
const current=()=>present().filter(r=>r.attrs["aria-current"]==="true");
const view={addEventListener:(k,fn)=>{assert(!events[k]);events[k]=fn;},querySelector:()=>current()[0]};
const ctx=vm.createContext({
  window:{getSelection:()=>({isCollapsed:!selected,containsNode:()=>selected})},node,groupRanks:true,rankGroup:r=>r[1],
  DataCore:{measurementStart:()=>null},RosterCore:require("./roster.js"),viewLink:()=>"",playerBar:()=>null,
  RenderCore:{reuse(k,create){if(!cache.has(k))cache.set(k,create());return cache.get(k);}},
  renderRosterIdentity:(cell,row)=>row[0],cell:(row,tag)=>{const td=node(tag);row.append(td);return td;}
});
const {rosterHighlight,wideTable}=vm.runInContext(source+"\n;({rosterHighlight,wideTable})",ctx);
const highlight=rosterHighlight(view),a=["Alpha","Рядовой"],b=["Beta","Офицер"],c=["Gamma","Рядовой"];
function render(players){
  wideTable({players,headings:[],target:["threshold"],average:["mean"]},{table,highlight});
  assert.equal(present().filter(r=>r.dataset.player).length,players.length);
  assert(present().filter(r=>r.className==="rank-divider"||r.className==="summary-row").every(r=>!r.dataset.player&&r.tabIndex===undefined));
  return present().filter(r=>r.dataset.player);
}
const click=(row,kind="",other={})=>events.click({button:0,target:{
  closest:sel=>row.matches(sel)?row:kind&&sel.split(",").includes(kind)?{}:null},...other});
const press=(target,key,extra={})=>events.keydown({target,key,preventDefault(){},...extra});
const [one,two,three]=render([a,b,c]);
assert.equal(current().length,0);
click(one);assert.deepEqual(current(),[one]);
for(const kind of ["a","button","input","[role=\"button\"]"])click(two,kind);
click(two,"",{ctrlKey:true});click(two,"",{button:2});
selected=true;click(two);selected=false;
click(present()[0]);press(node("button"),"Enter");
assert.deepEqual(current(),[one]);
click(three);assert.deepEqual(current(),[three]);
render([a]);assert.equal(current().length,0);
click(one);render([c,b,a]);assert.deepEqual(current(),[one]);
cache.clear();
const [updated]=render([["ALPHA","Офицер"],b]);
assert.deepEqual(current(),[updated]);
click(updated);assert.equal(current().length,0);
press(updated,"Enter");press(updated,"Enter",{repeat:true});assert.deepEqual(current(),[updated]);
press(updated,"Escape");assert.equal(current().length,0);
press(updated," ");assert.deepEqual(current(),[updated]);
press(updated," ");assert.equal(current().length,0);
console.log("Desktop roster: one pinned player, key controls, links and buttons ignored, selection, grouped and reused rows OK.");
