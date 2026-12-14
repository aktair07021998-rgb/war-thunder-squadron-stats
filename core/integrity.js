const IntegrityCore=(()=>{
const {decode,battleNumber,analyticsValues,activityMatch}=DataCore;
function auditReport(report) {
      const checks=[], rows=report.players;
      const add=(name,ok,detail="",severity="error")=>checks.push({name,state:ok?"ok":severity,detail});
      add("Структура таблицы",report.headings.length===8&&rows.length>0&&[report.target,...rows,report.average].every(r=>r.length===8),"Строк: "+rows.length);
      const nicks=rows.map(r=>decode((r[0].match(/\[([^\]]+)\]/)||[])[1]||"").toLocaleLowerCase("ru"));
      add("Уникальность участников",nicks.every(Boolean)&&new Set(nicks).size===rows.length);
      const values=rows.map(r=>r.slice(2,8).map(battleNumber));
      const invalid=rows.reduce((n,r)=>n+r.slice(2,8).filter(v=>v!=="—"&&(!Number.isSafeInteger(battleNumber(v))||battleNumber(v)<0)).length,0);
      add("Числовые значения",invalid===0,invalid?"Некорректных значений: "+invalid:"");
      function exactDate(s){const m=s.match(/^(\d{2})\.(\d{2})\.(\d{4}) (?:РБ|СБ)$/);if(!m)return null;const t=Date.UTC(+m[3],+m[2]-1,+m[1]);const d=new Date(t);return d.getUTCFullYear()===+m[3]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[1]?t:NaN;}
      let deltaErrors=0,resets=0,unchecked=0,dateErrors=0;
      for(let j=0;j<2;j++){
        const a=exactDate(report.headings[j+2].label),b=exactDate(report.headings[j+4].label);
        if(Number.isNaN(a)||Number.isNaN(b)||(a!==null&&b!==null&&b<=a))dateErrors++;
        for(const row of values){
          const before=row[j],after=row[j+2],delta=row[j+4];
          if(before===null||after===null){if(delta!==null)deltaErrors++;continue;}
          if(after<before){resets++;if(delta!==null)deltaErrors++;continue;}
          if(a===null||b===null){unchecked++;continue;}
          if(delta!==after-before)deltaErrors++;
        }
      }
      add("Хронология замеров",dateErrors===0);
      add("Прирост счётчиков",deltaErrors===0,deltaErrors?"Несовпадений: "+deltaErrors:"");
      if(resets||unchecked)add("Сбросы и неоднозначные даты",false,"Снижений: "+resets+"; без точной даты: "+unchecked,"warning");
      const columns=Array.from({length:6},(_,i)=>values.map(r=>r[i]).filter(n=>n!==null));
      const totals=columns.map(c=>c.reduce((a,b)=>a+b,0));
      function meanValue(raw){if(raw==="—")return null;const m=raw.match(/^\$\\color\{#3196A0\}\\text\{([\d\s,]+)\}\$/);return m?Number(m[1].replace(/\s/g,"").replace(",",".")):NaN;}
      const meanOK=columns.every((c,i)=>{const expected=c.length?totals[i]/c.length:null,shown=meanValue(report.average[i+2]);return expected===null?shown===null:Number.isFinite(shown)&&Math.abs(shown-expected)<=0.005000001;});
      add("Средние показатели",meanOK,"Проверено шесть столбцов");
      const stats=analyticsValues(report.sections[0]),activity=analyticsValues(report.sections[1]);
      const pairs=values.filter(r=>r[4]!==null&&r[5]!==null),rb=totals[4],sb=totals[5],sum=rb+sb;
      const statsOK=stats["Сопоставимых по обоим режимам"]===pairs.length&&
        (!columns[4].length?stats["РБ"]===undefined:stats["РБ"]===rb)&&(!columns[5].length?stats["СБ"]===undefined:stats["СБ"]===sb)&&
        (!columns[4].length||!columns[5].length?stats["Всего"]===undefined:stats["Всего"]===sum)&&
        [4,5].every((i,j)=>{const shown=stats[j?"Среднее СБ":"Среднее РБ"];return columns[i].length?Number.isFinite(shown)&&Math.abs(shown-totals[i]/columns[i].length)<=0.005000001:shown===undefined;})&&
        (!sum||!columns[4].length||!columns[5].length||[["Доля РБ",rb],["Доля СБ",sb]].every(([k,n])=>Number.isFinite(stats[k])&&Math.abs(stats[k]-100*n/sum)<=.050000001));
      add("Суммы и общая аналитика",statsOK,"РБ: "+rb+" · СБ: "+sb);
      const expected={"Активные":pairs.filter(r=>r[4]+r[5]>0).length,"Без боёв":pairs.filter(r=>r[4]+r[5]===0).length,"Преимущественно СБ":pairs.filter(r=>r[5]>r[4]).length,"Преимущественно РБ":pairs.filter(r=>r[4]>r[5]).length,"РБ и СБ поровну (не ноль)":pairs.filter(r=>r[4]===r[5]&&r[4]>0).length,"Без боёв в СБ":pairs.filter(r=>r[5]===0).length,"Нет полного сравнения":rows.length-pairs.length,"Предупреждения":rows.filter(r=>activityMatch(r,"warning")).length,"На рассмотрении":rows.filter(r=>activityMatch(r,"review")).length};
      add("Мониторинг активности",Object.entries(expected).every(([k,n])=>(k==="РБ и СБ поровну (не ноль)"&&activity[k]===undefined)||activity[k]===n));
      const ranks=new Set(["Рядовой","Сержант","Офицер","Заместитель","Заместитель командира","Зам. ком.","Командир"]);
      const unknownRanks=rows.filter(r=>!ranks.has(r[1].replace(/^\$\\color\{#[0-9a-f]{6}\}\\text\{([^}]+)\}\$/i,"$1"))).length;
      add("Звания",unknownRanks===0,unknownRanks?"Неизвестных: "+unknownRanks:"","warning");
      if(expected["Нет полного сравнения"])checks.push({name:"Неполные сравнения",state:"info",detail:String(expected["Нет полного сравнения"])});
      return {checks,errors:checks.filter(c=>c.state==="error").length,warnings:checks.filter(c=>c.state==="warning").length,rows:rows.length,complete:pairs.length,rb,sb};
    }
    
return Object.freeze({auditReport});
})();
const {auditReport}=IntegrityCore;
