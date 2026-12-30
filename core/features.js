const FeaturesCore=(()=>{
  const fmt=n=>n===null||n===undefined?"—":Number(n).toLocaleString("ru-RU",{maximumFractionDigits:2});
  const nickOf=r=>decode((r[0].match(/\[([^\]]+)\]/)||[])[1]||r[0]);
  const rankOf=r=>r[1].replace(/^\$\\color\{#[0-9a-f]{6}\}\\text\{([^}]+)\}\$/i,"$1").replace(/^(Зам\. ком\.|Заместитель командира)$/,"Заместитель");
  function rankStats(rows){const groups=new Map();for(const r of rows){const rank=rankOf(r),a=battleNumber(r[6]),b=battleNumber(r[7]);if(!groups.has(rank))groups.set(rank,{rank,count:0,rb:0,sb:0,nrb:0,nsb:0,complete:0,active:0});const g=groups.get(rank);g.count++;if(a!==null){g.rb+=a;g.nrb++;}if(b!==null){g.sb+=b;g.nsb++;}if(a!==null&&b!==null){g.complete++;if(a+b>0)g.active++;}}const order=["Командир","Заместитель","Офицер","Сержант","Рядовой"];return [...groups.values()].sort((a,b)=>(order.indexOf(a.rank)<0?99:order.indexOf(a.rank))-(order.indexOf(b.rank)<0?99:order.indexOf(b.rank)));}
  function pairList(pairs){const dl=node("dl");for(const [k,v] of pairs)dl.append(node("dt",k),node("dd",v));return dl;}
  function renderRanks(report){const root=document.getElementById("ranks-content");root.replaceChildren();const groups=rankStats(report.players),filter=node("select");filter.setAttribute("aria-label","Звание");filter.add(new Option("Все звания",""));for(const g of groups)filter.add(new Option(g.rank,g.rank));root.append(filter);const content=node("div");content.className="feature-grid";root.append(content);function draw(){content.replaceChildren();for(const g of groups.filter(g=>!filter.value||g.rank===filter.value)){const box=node("div");box.className="feature-card";box.append(node("h3",g.rank),pairList([["Строк в отчёте",String(g.count)],["РБ · всего / среднее",fmt(g.nrb?g.rb:null)+" / "+fmt(g.nrb?g.rb/g.nrb:null)],["СБ · всего / среднее",fmt(g.nsb?g.sb:null)+" / "+fmt(g.nsb?g.sb/g.nsb:null)],["Активные / сопоставимые",g.active+" / "+g.complete],["Известных РБ / СБ",g.nrb+" / "+g.nsb]]));content.append(box);}}filter.addEventListener("change",draw);draw();}
  function profileSeries(past){const sorted=[...past].sort((a,b)=>a.date.localeCompare(b.date));const series={};for(const mode of ["rb","sb"]){let baseline=null,previous=null,broken=false;series[mode]=sorted.map(e=>{const n=e[mode];if(n===null||n===undefined)return {date:e.date,value:null,trial:!!e.trial};if(baseline===null)baseline=n;if(previous!==null&&n<previous)broken=true;previous=n;return {date:e.date,value:broken?null:n-baseline,trial:!!e.trial};});}return series;}
  function profileShare(a,b){if(a===null||b===null||a+b===0)return null;return {total:a+b,rb:100*a/(a+b),sb:100*b/(a+b)};}
  function historyChart(past){const series=profileSeries(past),points=[...series.rb,...series.sb].filter(p=>p.value!==null);if(new Set(points.map(p=>p.date)).size<2)return node("p","Недостаточно замеров для графика.");const wrap=node("div");wrap.className="profile-chart";const ns="http://www.w3.org/2000/svg";function svg(tag,attrs={},text){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e;}
    const chart=svg("svg",{viewBox:"0 0 360 170",role:"img","aria-label":"Накопленный прирост РБ и СБ по датам замеров"}),dates=[...new Set(points.map(p=>p.date))].sort(),first=Date.parse(dates[0]),last=Date.parse(dates.at(-1)),max=Math.max(1,...points.map(p=>p.value)),step=Math.max(1,Math.ceil(max/4)),top=step*4,x=d=>48+284*(Date.parse(d)-first)/(last-first),y=v=>128-104*v/top;
    for(let i=0;i<=4;i++){const n=step*i;chart.append(svg("line",{x1:48,y1:y(n),x2:332,y2:y(n),class:"profile-gridline"}),svg("text",{x:42,y:y(n)+3,"text-anchor":"end",class:"profile-axis"},fmt(n)));}
    const labelDates=dates.filter((_,i)=>i===0||i===dates.length-1||dates.length<=4||i%Math.ceil(dates.length/3)===0);let lastLabel=-100;for(const d of labelDates){const px=x(d);if(d!==dates.at(-1)&&(px-lastLabel<48||x(dates.at(-1))-px<48)&&d!==dates[0])continue;chart.append(svg("text",{x:px,y:147,"text-anchor":"middle",class:"profile-axis"},d.slice(5).split("-").reverse().join(".")));lastLabel=px;}
    for(const mode of ["rb","sb"]){let path="",started=false;for(const p of series[mode]){if(p.value===null){started=false;continue;}path+=(started?" L":" M")+x(p.date)+" "+y(p.value);started=true;}chart.append(svg("path",{d:path,fill:"none",class:"profile-line "+mode}));for(const p of series[mode])if(p.value!==null){const dot=svg("circle",{cx:x(p.date),cy:y(p.value),r:p.trial?4:3,class:"profile-dot "+mode+(p.trial?" trial":"")});dot.append(svg("title",{},p.date+(p.trial?" · тест":"")+" · "+mode.toUpperCase()+" +"+fmt(p.value)));chart.append(dot);}}
    wrap.append(chart,node("p","🟠 РБ · 🔵 СБ · ○ тестовый замер"),node("small","Накопленный прирост от первого доступного замера каждого режима. Пропуски не равны нулю; после снижения счётчика линия прекращается."));return wrap;}
  function renderProfile(out,r,report,records,historySource){const nick=nickOf(r),rank=rankOf(r),a=battleNumber(r[6]),b=battleNumber(r[7]),share=profileShare(a,b),status=activityMatch(r,"new")?"Новый участник":activityMatch(r,"review")?"На рассмотрении":activityMatch(r,"warning")?"Предупреждение":activityMatch(r,"unknown")?"Нет полного сравнения":activityMatch(r,"active")?"Активен за интервал":"Без боёв за интервал";
    const header=node("div");header.className="profile-header";const avatar=node("div","👤");avatar.className="profile-avatar";const identity=node("div");identity.className="profile-identity";const rankText=node("p","🎖 "+rank);rankText.className="profile-rank";rankText.dataset.rank=rank;const state=node("p","● "+status);state.className="profile-state";state.dataset.kind=activityMatch(r,"review")||activityMatch(r,"warning")?"warning":activityMatch(r,"active")?"active":"neutral";identity.append(node("h3",nick),rankText,state);const link=node("a","↗ Профиль War Thunder");link.className="profile-link";link.href="https://warthunder.com/ru/community/userinfo/?nick="+encodeURIComponent(nick);link.target="_blank";link.rel="noopener noreferrer";header.append(avatar,identity,link);out.append(header);
    const caption=node("p","Активность за период "+(DataCore.measurementStart(report,r)||report.headings[2].label.replace(/ РБ$/,""))+" → "+report.headings[4].label.replace(/ РБ$/,""));caption.className="profile-caption";out.append(caption);const stats=node("div");stats.className="profile-stats";for(const [mode,label,delta,total,prev] of [["rb","Реалистичные бои",a,battleNumber(r[4]),battleNumber(r[2])],["sb","Симуляторные бои",b,battleNumber(r[5]),battleNumber(r[3])]]){const box=node("div");box.className="profile-stat "+mode;const amount=node("strong",delta===null?"—":(delta>0?"+":"")+fmt(delta));amount.className="profile-amount";if(delta===0)amount.classList.add("zero");if(mode==="sb"&&share&&a>b)amount.classList.add("behind");box.append(node("span",label),amount,node("small","Всего: "+fmt(total)),node("small","Предыдущий замер: "+fmt(prev)));stats.append(box);}out.append(stats);
    const balance=node("div");balance.className="profile-balance";const headline=node("div");headline.className="profile-balance-head";headline.append(node("span","Всего боёв за период"),node("strong",a===null||b===null?"—":fmt(a+b)));balance.append(headline);if(share){const legend=node("div");legend.className="profile-share-label";const ra=node("span","РБ · "+fmt(share.rb)+"%"),sa=node("span","СБ · "+fmt(share.sb)+"%");ra.className="rb";sa.className="sb";legend.append(ra,sa);const bar=node("div");bar.className="profile-share";bar.setAttribute("role","img");bar.setAttribute("aria-label",ra.textContent+"; "+sa.textContent);for(const [mode,val] of [["rb",share.rb],["sb",share.sb]]){const part=node("span");part.className=mode;part.style.width=val+"%";bar.append(part);}balance.append(legend,bar,node("small",a===b?"РБ и СБ поровну":b>a?"Преимущественно симуляторные бои":"Преимущественно реалистичные бои"));}else balance.append(node("small",a===null||b===null?"Недостаточно данных для соотношения.":"За интервал боёв нет."));out.append(balance);
    const past=records.filter(e=>e.nick.toLocaleLowerCase("ru")===nick.toLocaleLowerCase("ru")).sort((a,b)=>b.date.localeCompare(a.date));out.append(node("h4","История статистики"));if(historySource)out.append(node("small",historySource));if(!past.length){out.append(node("p","Исторические записи отсутствуют или ещё не загружены."));return;}out.append(historyChart(past));
  }
  function initFeatures(report){
    const $=id=>document.getElementById(id),profile=$("profile-select"),search=$("profile-search"),out=$("profile-content"),month=$("archive-month"),cal=$("calendar-month");
    let records=[],historySource="",rows=[],profileRows=new Map(),historyResult=null,flight=null,historyRevision=0,forceHistory=false;const consumers=new Set();
    function useHistory(callback,force=false){
      const revision=report.measurementRevision||0;
      if(force||revision!==historyRevision){
        historyRevision=revision;forceHistory=true;historyResult=null;records=[];historySource="Обновление истории";
        if(flight){const old=flight;flight=null;old.controller.abort();}
      }
      consumers.add(callback);
      if(historyResult&&(typeof CacheCore==="undefined"||navigator.onLine!==false&&CacheCore.isFresh("history",historyResult.saved)&&!historyResult.source.startsWith("Локальная копия"))){callback(historyResult);}
      else if(!flight){const controller=new AbortController(),job={controller};flight=job;
        loadHistory(controller.signal,{force:forceHistory}).then(result=>{if(flight!==job||controller.signal.aborted)return;flight=null;
          if(report.approvedHistory?.length){
            const dates=new Set(report.approvedHistory.map(r=>r.date));
            result={...result,records:[...result.records.filter(r=>!dates.has(r.date)),...report.approvedHistory],source:result.source+" · подтверждённые замеры полка"};
            forceHistory=false;
          }
          historyResult=result.source!=="История недоступна"?result:null;if(result.source==="GitHub · актуальная история")forceHistory=false;
          records=result.records;historySource=result.source;for(const fn of [...consumers])try{fn(result);}catch{logEvent("error","Не удалось отобразить архив");}
        }).catch(()=>{if(flight===job)flight=null;});
      }
      return ()=>{consumers.delete(callback);if(!consumers.size&&flight){const job=flight;flight=null;job.controller.abort();}};
    }
    function timed(fn){return PerformanceCore.measure("report.features",fn);}
    function fill(){
      const old=profile.value,raw=search.value.trim(),needle=raw.toLocaleLowerCase("ru");
      const options=document.createDocumentFragment();options.append(new Option("Выберите участника",""));
      let exact="",prior="",single="",count=0;
      for(const entry of rows){
        if(!entry.needle.includes(needle))continue;
        options.append(entry.option);count++;single=entry.nick;
        if(entry.nick===raw)exact=entry.nick;
        if(entry.nick===old)prior=entry.nick;
      }
      profile.replaceChildren(options);
      profile.value=exact||prior||(count===1?single:"");drawProfile();
    }
    function drawProfile(){
      out.replaceChildren();const r=profileRows.get(profile.value);
      if(!r){out.append(node("p","Выберите участника или введите никнейм."));return;}
      renderProfile(out,r,report,records,historySource);
    }

    function drawArchive(){const root=document.getElementById("archive-content");root.replaceChildren();const selected=records.filter(e=>e.month===month.value);if(!selected.length){root.append(node("p","Нет замеров."));return;}for(const d of snapshots(selected).reverse()){const sec=node("details");sec.className="core-part";sec.append(node("summary",d.date+" · обычных "+d.normal.length+" · тестовых "+d.trial.length));for(const e of [...d.normal,...d.trial].sort((a,b)=>a.nick.localeCompare(b.nick,"ru"))){const item=node("p",e.nick+" · "+(e.rank||"звание не записано")+" · РБ "+fmt(e.rb)+" · СБ "+fmt(e.sb)+(e.trial?" · тест от "+e.trial:""));sec.append(item);}root.append(sec);}}
    function drawCalendar(){const root=document.getElementById("calendar-content");root.replaceChildren();if(!cal.value){root.append(node("p","Нет замеров."));return;}const [year,m]=cal.value.split("-").map(Number),days=new Date(Date.UTC(year,m,0)).getUTCDate(),offset=(new Date(Date.UTC(year,m-1,1)).getUTCDay()+6)%7,grid=node("div");grid.className="calendar-grid";const all=snapshots(records),map=new Map(all.map(d=>[d.date,d]));for(const label of ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"])grid.append(node("small",label));for(let i=0;i<offset;i++)grid.append(node("span"));const detail=node("div");detail.className="feature-card";detail.textContent="Выберите дату замера.";const changes=intervals(records);for(let n=1;n<=days;n++){const date=cal.value+"-"+String(n).padStart(2,"0"),d=map.get(date),button=node("button",String(n));button.type="button";button.disabled=!d;button.dataset.kind=d?d.normal.length?"normal":"trial":"none";button.setAttribute("aria-label",date+(d?" · записей "+(d.normal.length+d.trial.length):" · нет замера"));if(d)button.addEventListener("click",()=>{detail.replaceChildren(node("strong",date),node("p","Обычных записей: "+d.normal.length+" · тестовых: "+d.trial.length));const x=changes.find(c=>c.to===date);if(x)detail.append(node("p","Интервал "+x.from+" → "+x.to+": РБ "+fmt(x.rb)+" · СБ "+fmt(x.sb)),node("p","Сопоставимых по обоим режимам: "+x.pairs+"; РБ: "+x.nrb+"; СБ: "+x.nsb));else detail.append(node("p","Нет предыдущего сопоставимого обычного замера."));});grid.append(button);}root.append(grid,detail);}

    function mountProfile(){rows=report.players.map(r=>{
        const nick=nickOf(r);profileRows.set(nick,r);
        return {nick,needle:nick.toLocaleLowerCase("ru"),option:new Option(nick,nick)};
      }).sort((a,b)=>a.nick.localeCompare(b.nick,"ru"));
      const onInput=()=>timed(fill),onChange=()=>timed(drawProfile);search.addEventListener("input",onInput);profile.addEventListener("change",onChange);onInput();const release=useHistory(()=>onChange());
      return ()=>{release();rows=[];profileRows.clear();search.removeEventListener("input",onInput);profile.removeEventListener("change",onChange);profile.replaceChildren();out.replaceChildren();};}
    function mountHistory(kind,select,draw){const root=$(kind+"-content"),label=$(kind+"-source");label.textContent="Загрузка истории…";const onChange=()=>timed(draw);select.addEventListener("change",onChange);
      const release=useHistory(result=>{label.textContent=result.source;const months=[...new Set(records.map(e=>e.month))].sort().reverse();select.replaceChildren();for(const m of months)select.add(new Option(m,m));onChange();});
      return ()=>{release();select.removeEventListener("change",onChange);select.replaceChildren();root.replaceChildren();label.textContent="История не загружена.";};}
    const clear=id=>()=>$(id).replaceChildren();
    const insightPrefs={};
    ModuleCore.registerTask("charts",{
      section:"activity-insights",group:"member-analytics",
      key:()=>[report.rosterRevision||0,report.measurementRevision||0,moduleEnabled("monitor"),moduleEnabled("history")].join(":"),
      mount:()=>timed(()=>InsightsCore.mount(report,$("ix-root"),useHistory,insightPrefs)),reset:clear("ix-root")
    });
    ModuleCore.registerTask("profile",{section:"module-profile",group:"member-analytics",key:()=>report.rosterRevision||0,mount:mountProfile,reset:clear("profile-content")});
    ModuleCore.registerTask("ranks",{section:"module-ranks",group:"member-analytics",key:()=>report.rosterRevision||0,mount:()=>{timed(()=>renderRanks(report));return clear("ranks-content");},reset:clear("ranks-content")});
    ModuleCore.registerTask("archive",{section:"module-archive",group:"member-history",key:()=>report.measurementRevision||0,mount:()=>mountHistory("archive",month,drawArchive),reset:clear("archive-content")});
    ModuleCore.registerTask("calendar",{section:"module-calendar",group:"member-history",key:()=>report.measurementRevision||0,mount:()=>mountHistory("calendar",cal,drawCalendar),reset:clear("calendar-content")});
    return useHistory;
  }
  return Object.freeze({initFeatures,rankStats,profileSeries,profileShare});
})();const {initFeatures,rankStats}=FeaturesCore;
