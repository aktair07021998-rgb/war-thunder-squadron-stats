// Notice Core 1.0: foreground only; no modification of server read state.
const NoticeCore=(()=>{
 const defaults=Object.freeze({popup:true,sound:false,tone:"soft",badge:true});
 function normalize(v){return {popup:typeof v?.popup==="boolean"?v.popup:defaults.popup,sound:typeof v?.sound==="boolean"?v.sound:defaults.sound,tone:v?.tone==="standard"?"standard":"soft",badge:typeof v?.badge==="boolean"?v.badge:defaults.badge};}
 function tracker(){let seen=new Set(),initialized={expiry:false,inbox:false};return {observe(expiry,inbox){let n=0;for(const [kind,items] of [["expiry",expiry],["inbox",inbox?.items]]){if(!Array.isArray(items))continue;for(const x of items){if(x?.id==null||x.read_at)continue;const key=kind+":"+x.id;if(!seen.has(key)){seen.add(key);if(initialized[kind])n++;}}initialized[kind]=true;}return n;},clear(){seen.clear();initialized={expiry:false,inbox:false};}};}
 const $=id=>document.getElementById(id);let prefs=normalize(null),device="pc",ready=false,ctx,timer,pending=0;const tracked=tracker();
 function apply(){$("notice-popup").checked=prefs.popup;$("notice-sound").checked=prefs.sound;$("notice-tone").value=prefs.tone;$("notice-badge").checked=prefs.badge;document.documentElement.classList.toggle("notice-badge-off",!prefs.badge);if(!prefs.popup)dismiss();}
 function save(next){prefs=normalize(next);apply();$("notice-feedback").textContent=AccountsCore.setNotificationPrefs(device,prefs)?"":"Не удалось сохранить настройки на устройстве.";}
 async function unlock(){try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return false;if(!ctx||ctx.state==="closed")ctx=new Audio();if(ctx.state!=="running")await ctx.resume();return ctx.state==="running";}catch{return false;}}
 function signal(){if(!ctx||ctx.state!=="running")return false;try{const t=ctx.currentTime,tones=prefs.tone==="standard"?[740,988]:[523,659];for(const [i,hz] of tones.entries()){const o=ctx.createOscillator(),g=ctx.createGain(),start=t+i*.13;o.type="sine";o.frequency.value=hz;g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(.075,start+.015);g.gain.exponentialRampToValueAtTime(.0001,start+.19);o.connect(g);g.connect(ctx.destination);o.start(start);o.stop(start+.2);}return true;}catch{return false;}}
 function dismiss(){pending=0;clearTimeout(timer);$("notice-toast").hidden=true;}
 function show(n){pending+=n;$("notice-toast-text").textContent="Новых служебных событий: "+pending+". Подробности в уведомлениях.";$("notice-toast").hidden=false;clearTimeout(timer);timer=setTimeout(dismiss,9000);}
 function clear(){tracked.clear();if(ready)dismiss();}
 function observe(expiry,inbox){if(!ready)return;const n=tracked.observe(expiry,inbox);if(!n||document.hidden||$("staff-inbox-launch").hidden)return;if(prefs.popup&&!document.querySelector("dialog[open]"))show(n);if(prefs.sound)signal();}
 function init(){device=AppearanceCore.deviceClass(screen.width,screen.height);prefs=normalize(AccountsCore.getNotificationPrefs(device));ready=true;apply();
 for(const k of ["popup","sound","badge"])$("notice-"+k).addEventListener("change",()=>{save({...prefs,[k]:$("notice-"+k).checked});if(k==="sound"&&prefs.sound)unlock().then(ok=>{if(prefs.sound&&!ok)$("notice-feedback").textContent="Браузер пока не разрешил звук. Нажмите «Прослушать сигнал»."});});
 $("notice-tone").addEventListener("change",()=>save({...prefs,tone:$("notice-tone").value}));$("notice-reset").addEventListener("click",()=>save(defaults));
 $("notice-test").addEventListener("click",async()=>{$("notice-feedback").textContent=await unlock()&&signal()?"Сигнал воспроизведён.":"Звук недоступен или заблокирован браузером.";});
 $("notice-toast-close").addEventListener("click",dismiss);$("notice-toast-open").addEventListener("click",()=>{dismiss();if(!$("staff-inbox-launch").hidden)$("staff-inbox-launch").click();});
 for(const type of ["pointerdown","touchend","keydown"])document.addEventListener(type,()=>{if(prefs.sound&&ctx?.state!=="running")void unlock();},{passive:true});
 document.addEventListener("visibilitychange",()=>{if(document.hidden)dismiss();});}
 return Object.freeze({normalize,tracker,init,observe,clear});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=NoticeCore;
