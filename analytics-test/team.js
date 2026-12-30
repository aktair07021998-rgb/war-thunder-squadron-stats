import {openCenter} from "./manual.js?v=118a3";
const config={url:"https://wkstujxvlncxnoldapfm.supabase.co",key:"sb_publishable_-Arule2ERWic1R_TrBvWUw_owJsZaD1"};
const $=id=>document.getElementById(id);
const intro=$("status"),launch=$("launch");
function session(){
 try {
   const s=JSON.parse(localStorage.getItem("3bepb-account-session-v1"));
   return s&&typeof s.access==="string"&&s.id&&s.expires>Date.now()?s:null;
 } catch{return null}
}
function summary(list,day){
 const pane=document.createElement("section");
 const total=i=>list.reduce((sum,r)=>sum+(r.delta[i]||0),0);
 const rb=total(0),sb=total(1);
 const line=document.createElement("p");
 line.textContent="Подтверждено · "+day.split("-").reverse().join(".")+" · "+list.length+" игроков · всего "+(rb+sb)+" боёв · "+((rb+sb)/list.length).toLocaleString("ru-RU",{maximumFractionDigits:2})+" на игрока";
 pane.append(line);
 for(const [name,value] of [["СБ",sb],["РБ",rb]]){
   const el=document.createElement("p");el.textContent=name+" · "+value+" боёв";pane.append(el);
 }
 const top=document.createElement("p");
 top.textContent="ТОП-5 СБ · "+list.filter(r=>r.delta[1]>0).sort((a,b)=>b.delta[1]-a.delta[1]).slice(0,5).map(r=>r.n+" +"+r.delta[1]).join(" · ");
 pane.append(top);return pane;
}
function transport(account){
 let offset=0,stopped=false,socket=null,beat=null,poll=null,backoff=0,ref=0,online=false;
 let lastSignal=0,active=false,pending=false,callback;
 const allowed=()=>!stopped&&session()?.id===account;
 const now=()=>Date.now()+offset;
 const banner=(t,warn=false)=>{
   const el=$("mc-sync");if(el){el.textContent=t;el.dataset.tone=warn?"warn":"ok"}
 };
 function shutdown(){
   stopped=true;clearInterval(poll);closeSocket();
   document.removeEventListener("visibilitychange",visibility);
   window.removeEventListener("storage",identity);window.removeEventListener("online",visibility);
   window.removeEventListener("offline",offline);window.removeEventListener("pagehide",hide);
 }
 function deny(message){
   if(stopped)return;
   shutdown();$("mc")?.close();
   intro.textContent=message;launch.disabled=false;launch.textContent="Проверить доступ";
 }
 const expired="Войдите в основную программу в этом браузере и откройте центр заново.";
 function identity(){if(!allowed()&&!stopped)deny(expired)}
 const hide=()=>{shutdown();$("mc")?.close()};
 async function rpc(cmd){
   const s=session();
   if(!s||s.id!==account||stopped){identity();throw Error(expired)}
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
   try{
    const res=await fetch(config.url+"/rest/v1/rpc/measurement_alpha",{
      method:"POST",cache:"no-store",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",
      headers:{apikey:config.key,Authorization:"Bearer "+s.access,"Content-Type":"application/json"},
      body:JSON.stringify({cmd}),signal:controller.signal});
    if(!allowed()||res.status===401){deny(expired);throw Error(expired)}
    if(res.status===403){const msg="Нет доступа. Нужен подтверждённый аккаунт офицера, заместителя, командира или владельца.";deny(msg);throw Error(msg)}
    const body=await res.json();
    if(!res.ok)throw Error(body.code==="P0001"?body.message:"Сервер отклонил запрос. Обновите список.");
    if(!body?.who||!Number.isSafeInteger(body.rev)||!Number.isSafeInteger(body.at))throw Error("Некорректный ответ сервера.");
    offset=body.at-Date.now();
    banner(online?"Сервер · в сети":"Сервер · обновление каждые 4 с");
    return body;
   }catch(e){
     if(e.name==="AbortError"||e instanceof TypeError){
       banner("Нет связи · повторная проверка автоматически",true);
       throw Error(cmd.op==="read"?"Сервер недоступен. Повторите попытку.":"Сервер не подтвердил действие. Сверьте запись после подключения.");
     }
     throw e;
   }finally{clearTimeout(timeout)}
 }
 function closeSocket(){
   clearInterval(beat);const old=socket;socket=null;online=false;
   if(old){old.onclose=old.onmessage=old.onopen=null;old.close()}
 }
 function offline(){closeSocket();banner("Нет связи · сохранение недоступно",true)}
 async function sync(){
   if(stopped||document.hidden)return;
   if(active){pending=true;return}
   active=true;
   try{await callback()}catch(e){if(!stopped)banner(e.message,true)}
   finally{active=false;if(pending){pending=false;void sync()}}
 }
 function connect(){
   if(stopped||socket||!allowed()||!navigator.onLine||document.hidden||Date.now()<backoff)return;
   backoff=Date.now()+15000;
   let ws;
   try{ws=new WebSocket(config.url.replace("https:","wss:")+"/realtime/v1/websocket?apikey="+encodeURIComponent(config.key)+"&vsn=1.0.0")}catch{return}
   socket=ws;const topic="realtime:squad-measure-v3";
   function send(event,payload,channel=topic){
     if(ws===socket&&ws.readyState===1)ws.send(JSON.stringify({topic:channel,event,payload,ref:String(++ref)}));
   }
   ws.onopen=()=>{
     if(!allowed())return identity();
     send("phx_join",{config:{broadcast:{self:false,ack:false},presence:{key:""},postgres_changes:[{event:"UPDATE",schema:"squadron_measure",table:"signal"}],private:false},access_token:session().access});
     beat=setInterval(()=>send("heartbeat",{},"phoenix"),22000);
   };
   ws.onmessage=e=>{
     if(socket!==ws)return;
     let msg;try{msg=JSON.parse(e.data)}catch{return}
     if(msg.topic!==topic)return;
     if(msg.event==="postgres_changes"){lastSignal=Date.now();void sync()}
     if(msg.event==="system"&&msg.payload?.extension==="postgres_changes"){
        online=msg.payload.status==="ok";if(online){lastSignal=Date.now();void sync()}else closeSocket()
     }
     if(["phx_error","phx_close"].includes(msg.event)||msg.payload?.status==="error")closeSocket();
   };
   ws.onclose=()=>{if(socket===ws){closeSocket();if(!stopped)void sync()}};
 }
 function visibility(){
   if(document.hidden)return closeSocket();
   identity();if(stopped)return;connect();void sync();
 }
 function watch(fn){
   callback=fn;
   document.addEventListener("visibilitychange",visibility);window.addEventListener("storage",identity);
   window.addEventListener("online",visibility);window.addEventListener("offline",offline);
   window.addEventListener("pagehide",hide);connect();void sync();
   poll=setInterval(()=>{
     identity();if(stopped||document.hidden||!navigator.onLine)return;
     connect();
     if(!online||Date.now()-lastSignal>12000){lastSignal=Date.now();void sync()}
   },4000);
 }
 return {account,allowed,rpc,watch,shutdown,now,sync};
}
async function start(){
 if(launch.disabled||$("mc"))return;
 const s=session();
 if(!s){intro.textContent="Откройте основную программу и войдите в свой аккаунт. Затем вернитесь сюда и нажмите «Проверить доступ».";return}
 launch.disabled=true;
 const remote=transport(s.id);
 try{
   intro.textContent="Проверяем права и загружаем общий сбор…";
   const initial=await remote.rpc({op:"read"});
   const players=initial.players;
   if(!players?.length)throw Error("Состав пуст.");
   intro.textContent="Чтобы вернуться к сбору, откройте центр.";
   launch.textContent="Открыть центр";
   await openCenter({players,day:initial.day,allowed:remote.allowed,preview:summary,team:{...remote,initial}});
 }catch(e){remote.shutdown();intro.textContent=e.message}
 finally{launch.disabled=false}
}
launch.onclick=start;
window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
start();
