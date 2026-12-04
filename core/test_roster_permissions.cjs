const assert=require('node:assert/strict');
const {rosterPermission,rosterEventName}=require('./roster.js');
function runTests(assert){
 const officer={grants:["read","roster-add"],owner:false,link:{active:true,rank:"Офицер"}};
 assert(rosterPermission(officer,"roster-add"),"active officer");assert(!rosterPermission(officer,"roster-status"),"separate status grant");
 assert(!rosterPermission({...officer,link:{active:false,rank:"Офицер"}},"roster-add"),"archived denied");
 assert(!rosterPermission({...officer,link:{active:true,rank:"Рядовой"}},"roster-add"),"lower rank denied");
 assert(!rosterPermission({...officer,link:null},"roster-add"),"unverified denied");
 assert(!rosterPermission({...officer,grants:["roster-add"]},"roster-add"),"read required");
 assert(rosterPermission({owner:true,grants:["read","roster-status"]},"roster-status",true),"real owner");
 assert(!rosterPermission({owner:true,grants:["read","roster-status"]},"roster-status",false),"preview no owner bypass");
 assert(rosterEventName({action:"roster",operation:"add"})==="Добавление участника","add label");
 assert(rosterEventName({action:"roster",detail:{operation:"archive"}},true)==="исключил из состава","archive label");
 assert(rosterEventName({action:"roster",operation:"restore"})==="Восстановление участника","restore label");
 assert(rosterEventName({action:"roster"})==="Изменение состава","legacy fallback");
 assert(rosterEventName({action:"add:note"})===null,"other events unchanged");
}
runTests(assert.ok);
console.log('Roster permission and journal checks passed');
