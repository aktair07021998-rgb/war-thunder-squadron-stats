const assert=require('node:assert/strict');
const {canChangeStatus,prepareStatus}=require('./roster.js');
function statusTests(assert){
 const officer={allowed:true,owner:false,person_id:"self"},owner={allowed:true,owner:true,person_id:"owner"},p={id:"p",rank:"Рядовой",active:true},arch={...p,active:false};
 const check=(v,m)=>assert(v,m),reject=fn=>{let failed=false;try{fn()}catch{failed=true}check(failed,"Expected rejection")};
 check(canChangeStatus(p,officer),"Officer can archive private");
 check(canChangeStatus({...p,rank:"Сержант"},officer),"Officer can archive sergeant");
 check(!canChangeStatus({...p,rank:"Офицер"},officer),"Officer cannot archive peer");
 check(canChangeStatus({...p,rank:"Офицер"},owner),"Owner may manage officers");
 check(!canChangeStatus({...p,id:"self"},officer),"No self exclusion");
 check(!canChangeStatus({...p,id:"owner"},owner),"No owner self exclusion");
 check(!canChangeStatus(p,{allowed:false,owner:true}),"No bypass");
 check(prepareStatus(p,false,"  Ушёл  ",officer).p_reason==="Ушёл","Trim reason");
 check(prepareStatus(arch,true,"Вернулся",officer).p_person==="p","Same archived ID");
 reject(()=>prepareStatus(p,true,"why",officer));reject(()=>prepareStatus(p,false," ",officer));reject(()=>prepareStatus(p,false,"x".repeat(2001),officer));reject(()=>prepareStatus(p,"false","why",officer));reject(()=>prepareStatus(null,false,"why",officer));
 check(p.active===true&&arch.active===false,"Pure status preparation");
}
statusTests(assert.ok);
console.log('Roster status checks passed');
