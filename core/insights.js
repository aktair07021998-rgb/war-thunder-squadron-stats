// Read-only views of the projected roster. No stored selections or changes to badges.
const InsightsCore=(()=>{
  const modes=[["sb","Только СБ"],["both","Оба режима"],["rb","Только РБ"],["idle","Без боёв"]];
  const directions=[["up","Стали играть больше"],["down","Стали играть меньше"],["back","Вернулись в игру"],
    ["stop","Перестали играть"],["level","Тот же темп"],["idle","Без боёв оба периода"]];
  const bands=[0,1,10,30,50,100,200];
  const key=s=>s.trim().normalize("NFC").toLowerCase();
  const valid=n=>Number.isSafeInteger(n)&&n>=0;
  const num=(n,d=0)=>n==null?"—":n.toLocaleString("ru-RU",{maximumFractionDigits:d});
  const percent=(n,total)=>total?num(n*100/total,1)+"%":"—";
  const iso=s=>{
    const d=String(s).split(".").reverse().join("-");
    return /^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d?d:null;
  };
  const display=d=>d?d.split("-").reverse().join("."):"—";
  const short=d=>d?display(d).slice(0,5):"—";
  const range=(a,b)=>a&&b?(a.slice(0,4)===b.slice(0,4)?short(a)+" – "+short(b):display(a)+" – "+display(b)):"Даты не указаны";
  const days=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
  const category=(rb,sb)=>!valid(rb)||!valid(sb)?"unknown":rb?(sb?"both":"rb"):(sb?"sb":"idle");
  const lead=(rb,sb)=>rb===sb?(rb?"tie":"idle"):(rb>sb?"rb":"sb");
  const labelBand=(lo,i)=>i===0?"0":i===bands.length-1?lo+"+":lo+"–"+(bands[i+1]-1);
  function structure(report){
    const date=i=>iso((report.headings[i]?.label||"").split(" ")[0]);
    const start=date(2),end=date(4),rows=report.players.map(row=>{
      const nick=decode((row[0].match(/\[([^\]]+)\]/)||[])[1]||row[0]);
      const [rb0,sb0,rb1,sb1,rb,sb]=row.slice(2).map(battleNumber);
      const from=iso(DataCore.measurementStart(report,row))||start;
      return {nick,from,rb0,sb0,rb1,sb1,rb,sb,group:category(rb,sb)};
    });
    const groups=Object.fromEntries([...modes,["unknown"]].map(([id])=>[id,rows.filter(r=>r.group===id)]));
    const known=rows.filter(r=>r.group!=="unknown");
    const bins=bands.map((lo,i)=>{
      const within=n=>n>=lo&&n<(bands[i+1]??Infinity);
      return {label:labelBand(lo,i),sb:known.filter(r=>within(r.sb)),rb:known.filter(r=>within(r.rb))};
    });
    return {start,end,rows,known,groups,bins,active:known.length-groups.idle.length,
      late:known.filter(r=>r.from&&r.from!==start).length};
  }

  // Only the report can certify a full measurement. Do not equate a large
  // partial sample with a full one, or infer periods from adjacent CSV dates.
  function fullDates(report){
    const dates=new Map();
    for(const line of report.sections?.[2]||[]){
      const m=line.match(/^📅\s+\*\*(\d\d\.\d\d\.\d{4})\*\*\s+—\s+(\d+)\b.*·\s*основной\s*$/u);
      if(m&&iso(m[1]))dates.set(iso(m[1]),Number(m[2]));
    }
    return dates;
  }
  // The competition card measures the whole roster, independent of filters or
  // the matched-player sample used by the pace comparison below.
  function reportAverages({count,sb,rb}){
    const mean=(n,known)=>count&&known?n/count:null;
    return {count,sb:mean(sb.total,sb.known),rb:mean(rb.total,rb.known),
      total:mean(sb.total+rb.total,sb.known&&rb.known),
      partial:sb.known<count||rb.known<count};
  }
  function reportWindows(report){
    const date=i=>iso(report.headings[i].label.split(" ")[0]);
    const start=date(2),end=date(4),sizes=fullDates(report);
    if(!start||!end||start>=end||!sizes.get(start)||!sizes.get(end))return [];
    // At most four preceding periods and the live report fit in the PNG.
    // A month-to-date report may keep the same start after the next full reading.
    const dates=[...sizes.keys()].filter(d=>d<end).sort().slice(-5);
    return dates.slice(1).map((to,i)=>({from:dates[i],to,before:sizes.get(dates[i]),count:sizes.get(to)}));
  }
  function reportHistory(windows,records){
    if(!windows.length||!records?.length)return [];
    const days=HistoryCore.snapshots(records).filter(d=>d.normal.length);
    const previous=[];
    for(const {from,to,before,count} of windows.slice().reverse()){
      const start=days.find(d=>d.date===from),end=days.find(d=>d.date===to);
      // Never bridge an incomplete snapshot or use a partial day as an endpoint.
      if(!start||!end||start.normal.length!==before||end.normal.length!==count)break;
      const first=new Map(start.normal.map(r=>[key(r.nick),r]));
      if(first.size!==before||new Set(end.normal.map(r=>key(r.nick))).size!==count)break;
      // A late joiner's first personal reading can be inside the full period.
      for(const day of days){
        if(day.date<=from||day.date>=to)continue;
        for(const row of day.normal)if(!first.has(key(row.nick)))first.set(key(row.nick),row);
      }
      const sums={count,sb:{total:0,known:0},rb:{total:0,known:0}};
      for(const row of end.normal){
        const base=first.get(key(row.nick));
        if(!base)continue;
        for(const mode of ["sb","rb"]){
          if(!valid(base[mode])||!valid(row[mode])||row[mode]<base[mode])continue;
          sums[mode].total+=row[mode]-base[mode];
          sums[mode].known++;
        }
      }
      previous.unshift({from:display(from),to:display(to),...reportAverages(sums)});
    }
    return previous;
  }
  function windows(report,model){
    const dates=fullDates(report),all=[...dates.keys()].filter(d=>d<=model.end).sort();
    const [a,b,c]=all.slice(-3);
    if(!model.start||!model.end||model.start>=model.end||all.at(-1)!==model.end||
       all.at(-2)!==model.start)return {state:"unmatched",dates:all};
    if(!c)return {state:"first",dates:all};
    return {state:"ready",dates:[a,b,c],sizes:[a,b,c].map(d=>dates.get(d))};
  }
  function change(before,now,d1,d2){
    if(!before&&!now)return "idle";
    if(!before)return "back";
    if(!now)return "stop";
    const diff=now*d1-before*d2;
    return diff===0?"level":diff>0?"up":"down";
  }
  function rollup(dates,pairs){
    const [a,b,c]=dates,d1=days(a,b),d2=days(b,c);
    const rows=pairs.map(p=>{
      const prev=p.oldRB+p.oldSB,next=p.rb+p.sb;
      return {...p,prev,next,prior:lead(p.oldRB,p.oldSB),current:lead(p.rb,p.sb),
        pace:change(prev,next,d1,d2),delta:next/d2-prev/d1};
    });
    const totals={};
    for(const k of ["rb","sb","oldRB","oldSB"])totals[k]=rows.reduce((n,r)=>n+r[k],0);
    return {dates,d1,d2,rows,totals,state:rows.length?"ready":"empty"};
  }
  function compare(model,window,records,metadata){
    if(window.state!=="ready")return window;
    const [a,b,c]=window.dates;
    const snapshots=window.dates.map(d=>new Map());
    for(const r of records){
      const i=window.dates.indexOf(r.date);
      if(i<0||r.trial)continue;
      const k=key(r.nick);
      if(snapshots[i].has(k))return {state:"stale"};
      snapshots[i].set(k,r);
    }
    if(snapshots.some((s,i)=>s.size!==window.sizes[i]))return {state:"stale"};
    // Some original CSV counters were entered under the squadron's nominal
    // date. Check the per-player interval overrides for both windows.
    if(!metadata||typeof metadata!=="object"||Array.isArray(metadata))return {state:"stale"};
    const shorter=new Set();
    for(const [from,to] of [[a,b],[b,c]]){
      const spec=metadata[to];
      if(!spec)continue;
      if(spec["начало"]!==from)return {state:"unmatched"};
      const starts=spec["фактические_даты_старта"]||{};
      for(const [name,day] of Object.entries(starts))if(day!==from)shorter.add(key(name));
    }
    const pairs=[];
    for(const p of model.known){
      const id=key(p.nick);
      if(p.from!==b||shorter.has(id))continue;
      const [x,y,z]=snapshots.map(s=>s.get(id));
      if(!x||!y||!z||![x.rb,x.sb,y.rb,y.sb,z.rb,z.sb].every(valid))continue;
      if(x.rb>y.rb||x.sb>y.sb||y.rb>z.rb||y.sb>z.sb)continue;
      if(y.rb!==p.rb0||y.sb!==p.sb0||z.rb!==p.rb1||z.sb!==p.sb1||
         z.rb-y.rb!==p.rb||z.sb-y.sb!==p.sb)return {state:"stale"};
      pairs.push({nick:p.nick,oldRB:y.rb-x.rb,oldSB:y.sb-x.sb,rb:p.rb,sb:p.sb});
    }
    const result=rollup(window.dates,pairs);
    result.excluded=model.rows.length-pairs.length;
    return result;
  }

  // A teaching example exists only in the isolated web build.
  const example=null;
  const el=(tag,cls,value)=>{const e=node(tag,value);if(cls)e.className=cls;return e;};
  const button=(cls,label,fn)=>{
    const e=el("button",cls,label);e.type="button";e.addEventListener("click",fn);return e;
  };
  const svg=(tag,attrs={})=>{
    const e=document.createElementNS("http://www.w3.org/2000/svg",tag);
    for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
    return e;
  };
  const dot=id=>el("i","ix-dot ix-"+id);
  function title(text,training=false){
    const heading=el("h3","ix-heading",text);
    if(training)heading.append(el("span","ix-tag","Пример"));
    return heading;
  }
  const note=text=>el("p","ix-note",text);
  const moveFocus=e=>{e.tabIndex=-1;e.focus({preventScroll:true});e.scrollIntoView({block:"nearest"});};
  function ring(model,choose){
    const n=model.known.length,hero=el("div","ix-hero"),dial=el("div","ix-dial");
    const graph=svg("svg",{viewBox:"0 0 168 168","aria-hidden":true});
    const ticks=svg("g",{stroke:"#acccdf","stroke-opacity":.42});
    for(let i=0;i<60;i++)ticks.append(svg("line",{x1:84,y1:2,x2:84,y2:i%5?4:7,transform:"rotate("+6*i+" 84 84)"}));
    graph.append(ticks,svg("circle",{cx:84,cy:84,r:64,fill:"none",stroke:"#304355","stroke-width":16}));
    let cursor=0;
    for(const [id] of modes){
      const count=model.groups[id].length;
      if(!count)continue;
      const fraction=count/n,len=fraction*2*Math.PI*64;
      const gap=fraction===1?0:Math.min(len*.28,5);
      const part=svg("circle",{class:"ix-sector ix-"+id,cx:84,cy:84,r:64,fill:"none",
        "stroke-width":16,"stroke-dasharray":(len-gap)+" 500",transform:"rotate("+(cursor*360-90+gap*90/(Math.PI*64))+" 84 84)"});
      part.addEventListener("click",()=>choose(id));
      graph.append(part);cursor+=fraction;
    }
    const caption=el("div","ix-center");
    caption.append(el("strong","",percent(model.active,n)),el("span","","играли"),el("small","",model.active+" из "+n));
    dial.append(graph,caption);
    const side=el("div","ix-side");
    for(const [id,label] of [["sb","Играли в СБ"],["rb","Играли в РБ"]]){
      const group=el("div","ix-score ix-"+id),count=model.groups[id].length+model.groups.both.length;
      const name=el("span");name.append(dot(id),label);
      group.append(name,el("strong","",num(count)));side.append(group);
    }
    hero.append(dial,side);
    return hero;
  }

  // The drill-down stays in the chart, separate from search and filters in the roster.
  function picker(root,id,trend=null){
    const detail=el("section","ix-result");
    detail.id="ix-list-"+id;detail.hidden=true;root.append(detail);
    const triggers=new Map();let selected=null,returnTo=null;
    function close(){
      if(selected)triggers.get(selected)?.setAttribute("aria-expanded","false");
      detail.replaceChildren();detail.hidden=true;selected=null;
    }
    function restore(){
      close();
      const target=returnTo?.closest?.("details:not([open])")?.querySelector("summary")||returnTo;
      target?.focus({preventScroll:true});target?.scrollIntoView({block:"nearest"});
    }
    function select(code){
      const trigger=triggers.get(code);
      if(trigger&&!trigger.disabled)trigger.click();
    }
    function choice(code,label,items,cls){
      const b=button(cls,undefined,()=>{
        const same=selected===code;close();if(same)return;
        selected=code;returnTo=b;b.setAttribute("aria-expanded","true");
        const head=el("div","ix-list-head");
        const heading=el("h4","",label+" · "+items.length);
        const back=button("ix-close","×",restore);
        back.setAttribute("aria-label","Закрыть список участников");
        head.append(heading,back);
        const list=el("ol","ix-list");list.tabIndex=0;
        list.setAttribute("aria-label",label);
        const ordered=items.slice().sort((x,y)=>trend?Math.abs(y.delta)-Math.abs(x.delta)||x.nick.localeCompare(y.nick,"ru"):
          (y.sb||0)+(y.rb||0)-(x.sb||0)-(x.rb||0)||x.nick.localeCompare(y.nick,"ru"));
        const max=Math.max(1,...ordered.map(p=>(p.sb||0)+(p.rb||0)));
        for(const p of ordered){
          const li=el("li","ix-person");
          const name=el("b","",p.nick);name.dir="auto";
          li.append(name);
          if(trend){
            const d=el("div","ix-pair");
            d.append(el("span","","СБ "+p.oldSB+" → "+p.sb),el("span","","РБ "+p.oldRB+" → "+p.rb));
            const metric=el("small","","В день · "+num(p.prev/trend.d1,2)+" → "+num(p.next/trend.d2,2));
            li.append(d,metric);
          }else{
            const pair=el("div","ix-pair");
            for(const [mode,tag] of [["sb","СБ"],["rb","РБ"]]){
              const part=el("span");part.append(dot(mode),tag+" "+num(p[mode]));pair.append(part);
            }
            li.append(pair);
            if(p.from)li.append(el("small","","С "+display(p.from)));
            if(p.group!=="unknown"&&p.sb+p.rb){
              const strip=el("div","ix-strip");strip.setAttribute("aria-hidden","true");
              for(const m of ["sb","rb"]){const seg=el("i","ix-"+m);seg.style.width=p[m]*100/max+"%";strip.append(seg);}
              li.append(strip);
            }
          }
          list.append(li);
        }
        detail.replaceChildren(head,list);
        detail.hidden=false;
        moveFocus(heading);detail.scrollIntoView({block:"nearest"});
      });
      b.disabled=!items.length;
      b.setAttribute("aria-controls",detail.id);b.setAttribute("aria-expanded","false");
      b.setAttribute("aria-label",label+" · "+items.length);
      b.dataset.ixChoice=code;triggers.set(code,b);
      return b;
    }
    detail.addEventListener("keydown",ev=>{if(ev.key==="Escape")restore();});
    return {choice,select,detail};
  }
  function legendRow(select,id,label,rows,total,color=id){
    const b=select.choice(id,label,rows,"ix-row");
    b.append(dot(color),el("span","ix-category",label),el("strong","",num(rows.length)),
      el("span","ix-share",percent(rows.length,total)),el("span","ix-arrow","›"));
    return b;
  }
  function paintStructure(root,model){
    const {rows,groups,known,bins,late}=model;
    const main=el("section","ix-box"),graph=el("section","ix-box");
    const hdr=el("div","ix-top");
    hdr.append(title("Участие в боях"),el("span","ix-date",range(model.start,model.end)));
    main.append(hdr);
    if(!rows.length){root.append(note("В составе пока нет участников."));return;}
    const legend=el("div","ix-legend"),p=picker(main,"group");
    if(known.length){
      main.insertBefore(ring(model,id=>p.select(id)),p.detail);
      for(const [id,label] of modes)legend.append(legendRow(p,id,label,groups[id],known.length));
    }
    if(groups.unknown.length){
      const b=p.choice("unknown","Нет полного замера",groups.unknown,"ix-missing");
      b.append(el("span","","Нет полного замера"),el("strong","",groups.unknown.length),el("span","ix-arrow","›"));legend.append(b);
    }
    main.insertBefore(legend,p.detail);
    if(known.length)main.append(note("Нажми на сектор или строку, чтобы увидеть участников.")); 
    if(groups.unknown.length)main.append(note("Без двух счётчиков участник не входит в проценты и графики."));
    if(late)main.append(note("Участников с более поздним первым замером — "+late+". В списках указаны их даты."));
    root.append(main);
    if(!known.length)return;

    const chart=el("div","ix-pyramid"),axis=el("div","ix-axis");
    for(const [mode,label] of [["sb","СБ"],["","Бои"],["rb","РБ"]]){
      const head=el("b");if(mode)head.append(dot(mode));head.append(label);axis.append(head);
    }
    graph.append(title("Сколько боёв сыграли"),note("Числа по краям показывают, сколько участников попало в каждый диапазон."),axis,chart);
    const peak=Math.max(1,...bins.flatMap(v=>[v.sb.length,v.rb.length]));
    const binPicker=picker(graph,"bin");
    for(const [i,bin] of bins.entries()){
      const line=el("div","ix-band");
      for(const m of ["sb","rb"]){
        if(m==="rb")line.append(el("span","ix-bin",bin.label));
        const values=bin[m],label=m==="sb"?"СБ":"РБ";
        const b=binPicker.choice(m+i,label+" · "+bin.label+" боёв",values,"ix-bar ix-"+m);
        const track=el("span","ix-track"),bar=el("i");
        bar.style.width=values.length*100/peak+"%";track.append(bar);
        b.append(el("strong","",num(values.length)),track);
        line.append(b);
      }
      chart.append(line);
    }
    graph.append(note("Нажми на полосу, чтобы раскрыть список. В каждом режиме учтены все участники с полным замером."));
    root.append(graph);
  }

  function pacePanel(result,training){
    const {totals:t,d1,d2,dates:[a,b,c]}=result;
    const panel=el("section","ix-box");
    panel.append(title("Бои в день",training),note("Сравнение одной группы за два периода. Участников в группе — "+result.rows.length+"."));
    const bars=el("div","ix-pace"),max=Math.max(.001,(t.oldRB+t.oldSB)/d1,(t.rb+t.sb)/d2);
    for(const [label,rb,sb,n] of [[range(a,b),t.oldRB,t.oldSB,d1],[range(b,c),t.rb,t.sb,d2]]){
      const top=el("div","ix-top");top.append(el("span","",label),el("strong","",num((rb+sb)/n,1)));
      const strip=el("div","ix-strip");
      const legend=el("div","ix-pair");
      for(const [m,k,v] of [["sb","СБ",sb],["rb","РБ",rb]]){
        const seg=el("i","ix-"+m);seg.style.width=v/n*100/max+"%";strip.append(seg);
        const part=el("span");part.append(dot(m),k+" "+num(v/n,1));legend.append(part);
      }
      bars.append(top,strip,legend);
    }
    panel.append(bars);
    const cats=el("div","ix-legend");panel.append(cats);
    const dr=picker(panel,"pace",result);
    for(const [id,label] of directions)cats.append(legendRow(dr,id,label,result.rows.filter(p=>p.pace===id),result.rows.length));
    panel.append(note("Темп — сумма РБ и СБ за день между датами замеров. Возвращение и пауза учитываются отдельно от роста и снижения."));
    return panel;
  }

  // Alluvial chart. Both edges share one scale and every ribbon accounts
  // for the same people at the two ends. Dots and labels remain accessible via buttons.
  function flowPanel(result,training){
    const panel=el("section","ix-box");
    const {rows,dates:[a,b,c]}=result;
    const types=[["sb","СБ"],["rb","РБ"],["tie","Поровну"],["idle","Без боёв"]];
    const flow=el("div","ix-flow");
    panel.append(title("Смена режима",training),note("Показан режим, в котором участник сыграл больше боёв за период."),flow);
    const head=el("div","ix-top");head.append(el("span","",range(a,b)),el("span","",range(b,c)));
    const matrix=types.map(([first])=>types.map(([second])=>rows.filter(r=>r.prior===first&&r.current===second)));
    const ns=types.map((_,i)=>[matrix[i].flat().length,matrix.reduce((sum,row)=>sum+row[i].length,0)]);
    const scale=142/rows.length;
    const positions=[0,1].map(side=>{
      let acc=0;
      return ns.map(([left,right],i)=>{
        const n=side?right:left;
        const height=n*scale;
        const pos=acc+22*(i+.5)+3;
        acc+=height;return {top:pos,center:pos+height/2,height,offset:pos};
      });
    });
    const graph=svg("svg",{viewBox:"0 0 310 236","aria-hidden":"true"});
    const gradients=svg("defs");graph.append(gradients);
    const chartKey="ix-flow-";
    const choices=el("div","ix-flows");
    flow.append(head,graph);
    panel.append(choices);
    const pick=picker(panel,"flow",result);
    const buttons=[];
    types.forEach(([from,source],i)=>types.forEach(([to,target],j)=>{
      const people=matrix[i][j];if(!people.length)return;
      const l=positions[0][i],r=positions[1][j],a=l.offset,b=r.offset,h=people.length*scale,code=from+"-"+to;
      l.offset+=h;r.offset+=h;
      const g=svg("linearGradient",{id:chartKey+code,x1:"0%",x2:"100%"});
      for(const [k,id] of [[0,from],[1,to]])g.append(svg("stop",{offset:k,class:"ix-"+id}));
      gradients.append(g);
      const path=svg("path",{d:"M68 "+a+" C153 "+a+" 157 "+b+" 242 "+b+" v"+h+
        " C157 "+(b+h)+" 153 "+(a+h)+" 68 "+(a+h)+"Z",fill:"url(#"+chartKey+code+")",class:"ix-ribbon"});
      path.addEventListener("click",()=>pick.select(code));graph.append(path);
      const link=pick.choice(code,source+" → "+target,people,"ix-route");
      link.append(dot(from),el("span","",source+" → "+target),el("strong","",people.length),el("span","ix-arrow","›"));
      const active=()=>{graph.classList.add("ix-emphasis");path.classList.add("ix-focus");};
      const off=()=>{graph.classList.remove("ix-emphasis");path.classList.remove("ix-focus");};
      for(const [event,fn] of [["pointerenter",active],["pointerleave",off],["focus",active],["blur",off]])link.addEventListener(event,fn);
      buttons.push({link,from,to});
    }));
    for(const side of [0,1])types.forEach(([id,label],i)=>{
      const {top,center,height}=positions[side][i];
      if(height)graph.append(svg("rect",{x:side?242:62,y:top,width:6,height,rx:Math.min(height/2,2),class:"ix-"+id}));
      const line=svg("text",{x:side?252:58,y:center-3,"text-anchor":side?"start":"end"});
      line.textContent=label;graph.append(line);
      const value=svg("text",{x:side?252:58,y:center+11,"text-anchor":side?"start":"end",class:"ix-value"});
      value.textContent=ns[i][side];graph.append(value);
    });
    const main=["sb-rb","rb-sb"];
    for(const code of main){
      const link=buttons.find(b=>b.from+"-"+b.to===code)?.link;
      if(link)choices.append(link);
      else{
        const [from,to]=code.split("-");
        const label=k=>types.find(t=>t[0]===k)[1];
        choices.append(legendRow(pick,code,label(from)+" → "+label(to),[],rows.length,from));
      }
    }
    const more=el("details","ix-rest");
    more.append(el("summary","","Остальные переходы"));
    for(const {link,from,to} of buttons)if(!main.includes(from+"-"+to))more.append(link);
    if(more.children.length>1)choices.append(more);
    panel.append(note("Нажми на ленту или название перехода, чтобы увидеть участников. Чем шире лента, тем их больше."));
    return panel;
  }

  function pending(root,model,state,onRetry){
    const first=state==="first";
    const panel=el("section","ix-box ix-pending");
    panel.append(title(first?"Первый период записан":"Сравнение пока недоступно"));
    if(first){
      const timeline=el("div","ix-timeline");
      for(const date of [model.start,model.end,null]){
        const point=el("span",date?"":"ix-future");
        point.append(el("i"),date?short(date):"Далее");timeline.append(point);
      }
      panel.append(timeline,note("Для сравнения нужен следующий полный замер. Частичные и тестовые замеры пропускаем."));
    }else{
      const msg={unmatched:"Нет двух соседних полных периодов с общей датой. Когда они появятся в отчёте, здесь будет сравнение.",
        empty:"Никто в текущем составе пока не имеет трёх сопоставимых замеров по обоим режимам.",
        stale:"История расходится с отчётом. Обнови замеры и повтори попытку.",
        error:"Не удалось загрузить историю и даты. Проверь подключение."};
      panel.append(note(msg[state]||msg.error));
      if(state==="error"||state==="stale")panel.append(button("ix-try","Повторить",onRetry));
    }
    if(model.known.length){
      const baseline=el("div","ix-pace"),totals=["sb","rb"].map(m=>model.known.reduce((sum,p)=>sum+p[m],0));
      const total=totals[0]+totals[1],strip=el("div","ix-strip"),legend=el("div","ix-pair");
      const head=el("div","ix-top");head.append(el("span","",range(model.start,model.end)),el("strong","","Всего · "+num(total)));
      totals.forEach((v,i)=>{
        const m=i?"rb":"sb",part=el("span");
        const seg=el("i","ix-"+m);seg.style.width=(total?v*100/total:0)+"%";strip.append(seg);
        part.append(dot(m),(i?"РБ ":"СБ ")+num(v));legend.append(part);
      });
      baseline.append(head,strip,legend);
      panel.append(baseline,note("Итоги по участникам с известными результатами в обоих режимах. У новичков отсчёт с первого замера."));
    }
    root.append(panel);
  }
  async function starts(signal){
    const url="https://raw.githubusercontent.com/aktair07021998-rgb/war-thunder-squadron-stats/refs/heads/main/"+
      encodeURIComponent("Рабочие файлы")+"/"+encodeURIComponent("Интервалы замеров.json");
    const response=await NetworkCore.request(url,{cache:"no-cache",credentials:"omit",signal},{kind:"history",priority:2,timeoutMs:8000});
    if(!response.ok)throw Error("intervals");
    return response.json();
  }
  function mount(report,root,useHistory,prefs){
    if(!moduleEnabled("monitor"))return ()=>root.replaceChildren();
    const allowed=moduleEnabled("history");
    const model=structure(report);
    const tabs=el("div","ix-tabs"),body=el("div","ix-body");
    tabs.setAttribute("role","group");tabs.setAttribute("aria-label","Вид аналитики");
    let last=null,stop=null,revision=0,controller=null;
    const structureBtn=button("","Структура",()=>switchTo("structure"));
    const trendBtn=button("","Динамика",()=>switchTo("trend"));
    function cancel(){
      ++revision;stop?.();stop=null;controller?.abort();controller=null;
    }
    function displayResult(result,training=false,source=""){
      if(!allowed||!moduleEnabled("history")||!moduleEnabled("monitor"))return;
      body.replaceChildren();
      const grid=el("div","ix-grid");
      if(training){
        const cue=el("div","ix-example");
        cue.append(el("strong","","Учебный пример"),el("span","","Все имена и результаты условные."),
          button("ix-try","К замерам полка",()=>displayResult(last.result,false,last.source)));
        body.append(cue);
      }else last={result,source};
      if(result.state==="ready"){
        grid.append(pacePanel(result,training),flowPanel(result,training));body.append(grid);
        if(!training){
          if(result.excluded)body.append(note("Вне сравнения — "+result.excluded+". Для каждого участника нужны три полных замера без пропусков и уменьшения счётчиков."));
          if(source)body.append(note(source));
        }
      }else{
        pending(body,model,result.state,()=>switchTo("trend",true));
        if(example){
          const sample=el("div","ix-demo-cta");
          sample.append(button("ix-try","Посмотреть учебный пример",()=>displayResult(example(),true)),
            note("Покажем график темпа и переходы между режимами на вымышленных данных."));
          body.append(sample);
        }
      }
    }
    function switchTo(tab,force=false){
      if(!moduleEnabled("monitor")||!moduleEnabled("charts"))return;
      if(tab==="trend"&&(!allowed||!moduleEnabled("history")))tab="structure";
      if(!force&&prefs.tab===tab&&body.childElementCount)return;
      cancel();prefs.tab=tab;
      structureBtn.setAttribute("aria-pressed",String(tab==="structure"));
      trendBtn.setAttribute("aria-pressed",String(tab==="trend"));
      body.replaceChildren();
      if(tab==="structure"){
        const grid=el("div","ix-grid");
        paintStructure(grid,model);body.append(grid);return;
      }
      const win=windows(report,model);
      if(win.state!=="ready"){displayResult(win);return;}
      const epoch=revision;
      controller=new AbortController();
      const {signal}=controller;
      const loading=note("Сверяем три замера…");loading.setAttribute("role","status");body.append(loading);
      const intervals=starts(signal).catch(()=>null);
      stop=useHistory(async result=>{
        const specs=await intervals;
        if(epoch!==revision||signal.aborted||!moduleEnabled("charts")||!moduleEnabled("monitor")||!moduleEnabled("history"))return;
        if(!specs||!result.records?.length){displayResult({state:"error"});return;}
        try{displayResult(compare(model,win,result.records,specs),false,result.source);}
        catch{displayResult({state:"error"});}
      },force);
    }
    if(allowed){tabs.append(structureBtn,trendBtn);root.append(tabs);}
    root.append(body);switchTo(prefs.tab||"structure");
    return ()=>{cancel();root.replaceChildren();};
  }
  return Object.freeze({structure,windows,compare,rollup,mount,reportAverages,reportWindows,reportHistory});
})();
