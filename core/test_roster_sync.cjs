const assert=require('node:assert/strict');
const core=require('./roster.js');
const {createRosterSync,decodePublicRoster}=require('./roster_sync.js');
async function syncTests(core,assert){
 let calls=0,applied=[],states=[],queue=[],now=0;
 const sync=createRosterSync({load:()=>{calls++;return new Promise((resolve,reject)=>queue.push({resolve,reject}));},project:x=>x,apply:x=>applied.push(x),onState:x=>states.push(x),clock:()=>++now});
 const a=sync.refresh();assert(a===sync.refresh(),"coalesced requests");await Promise.resolve();assert(calls===1,"one request");
 queue.shift().resolve(["A"]);await a;assert(applied.length===1&&states.at(-1).state==="live","first valid read");
 const b=sync.refresh();await Promise.resolve();queue.shift().resolve(["A"]);await b;assert(applied.length===1,"same roster no rerender");
 const c=sync.refresh();await Promise.resolve();sync.refresh({invalidate:true});queue.shift().resolve(["OLD"]);await Promise.resolve();assert(queue.length===1,"write during read triggers second read");queue.shift().resolve(["B"]);await c;assert(applied.length===2&&applied.at(-1)[0]==="B","old response ignored");
 const d=sync.refresh();await Promise.resolve();queue.shift().reject(Error("network"));await d;assert(states.at(-1).state==="stale"&&applied.length===2,"failure retains last valid state");
 const e=sync.refresh();await Promise.resolve();sync.offline();queue.shift().resolve(["OFFLINE"]);await e;assert(applied.length===2&&states.at(-1).state==="stale","offline invalidates outstanding read");
 const f=sync.refresh();await Promise.resolve();queue.shift().resolve([]);await f;assert(applied.at(-1).length===0&&states.at(-1).state==="live","empty authoritative roster");
 const fail=createRosterSync({load:async()=>{throw Error("offline")},project:x=>x,apply:()=>{throw Error("unexpected apply")},onState:x=>states.push(x)});await fail.refresh();assert(states.at(-1).state==="snapshot","initial failure labelled");
 const record={nick:"Alpha",rank:"Рядовой",profile_url:"https://warthunder.com/ru/community/userinfo/?nick=Alpha"};
 assert(decodePublicRoster({schema:1,members:[record]},core)[0].active===true,"public record");
 assert(decodePublicRoster({schema:1,members:[]},core).length===0,"valid empty payload");
 for(const bad of [{schema:2,members:[]},{schema:1,members:null},{schema:1,members:[{...record,profile_url:""}]}]){let rejected=false;try{decodePublicRoster(bad,core);}catch{rejected=true;}assert(rejected,"malformed payload rejected");}
}
syncTests(core,assert.ok).then(()=>console.log('Roster sync checks passed')).catch(e=>{console.error(e);process.exitCode=1;});
