const core=require('./roster.js');
const assert=require('node:assert/strict');
function runAdditionTests(core,assert){
 const good={nick:" New_Player ",rank:"Рядовой",profile_url:"https://warthunder.com/en/community/userinfo/?nick=New_Player"};
 const p=core.prepareAddition(good,[]);
 assert(p.p_nick==="New_Player","Nick trimmed");assert(p.p_profile_url==="https://warthunder.com/ru/community/userinfo/?nick=New_Player","Canonical URL");assert(p.p_rank==="Рядовой","Rank");
 const reject=(v,r=[],e=false)=>{let failed=false;try{core.prepareAddition(v,r,e)}catch{failed=true}assert(failed,"Expected rejection")};
 reject({...good,profile_url:""});reject({...good,profile_url:"https://evil.example/?nick=New_Player"});reject({...good,profile_url:"https://warthunder.com/ru/community/userinfo/?nick=Other"});reject(good,[{nick:"new_player",active:true}]);reject(good,[{nick:"new_player",active:false}]);assert(core.prepareAddition({...good,rank:"Сержант"},[]).p_rank==="Сержант","Officer can add sergeant");reject({...good,rank:"Офицер"});reject(good,null);reject({...good,nick:""});assert(core.prepareAddition({...good,rank:"Офицер"},[],true).p_rank==="Офицер","Owner rank");
}
runAdditionTests(core,assert.ok);
console.log('Roster addition checks passed');
