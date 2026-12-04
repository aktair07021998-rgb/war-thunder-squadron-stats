// Roster sync controller. Public projection only, no credentials or private cache.
function createRosterSync({load,project,apply,onState=()=>{},clock=()=>Date.now()}){
 let flight=null,epoch=0,dirty=false,signature=null,lastSuccess=null;
 function refresh({invalidate=false}={}){
  if(invalidate){epoch++;dirty=true;}
  if(flight)return flight;
  dirty=true;
  flight=Promise.resolve().then(async()=>{
   while(dirty){
    dirty=false;const current=epoch;
    try{
     const payload=await load();
     if(current!==epoch)continue;
     const next=project(payload),key=JSON.stringify(next);
     if(key!==signature){apply(next);signature=key;}
     lastSuccess=clock();onState({state:"live",at:lastSuccess});
    }catch{
     if(current===epoch)onState({state:lastSuccess===null?"snapshot":"stale",at:lastSuccess});
    }
   }
  }).finally(()=>{flight=null;if(dirty)void refresh();});
  return flight;
 }
 function offline(){epoch++;dirty=false;onState({state:lastSuccess===null?"snapshot":"stale",at:lastSuccess});}
 return Object.freeze({refresh,offline});
}
function decodePublicRoster(payload,core){
 if(!payload||payload.schema!==1||!Array.isArray(payload.members)||payload.members.length>10000)throw Error("Неверный формат состава");
 return core.normalizeRoster(payload.members.map(p=>{
  if(!p||typeof p.nick!=="string"||typeof p.rank!=="string"||typeof p.profile_url!=="string"||!p.profile_url.trim())throw Error("Неверная запись состава");
  return {id:core.nickKey(p.nick),nick:p.nick,rank:p.rank,profile_url:p.profile_url,active:true};
 }));
}
const RosterSyncCore=Object.freeze({createRosterSync,decodePublicRoster});
if(typeof module!=="undefined"&&module.exports)module.exports=RosterSyncCore;
