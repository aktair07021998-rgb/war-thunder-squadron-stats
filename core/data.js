const DataCore=(()=>{

function decode(text) {
      const entities = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " " };
      return text.replace(/&(amp|lt|gt|quot|nbsp|#\d+|#x[\da-f]+);/gi, (whole, key) => {
        if (key[0] !== "#") return entities[key.toLowerCase()] ?? whole;
        const code = key[1].toLowerCase() === "x" ? parseInt(key.slice(2), 16) : Number(key.slice(1));
        return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
      });
    }

    // Читаем заголовки, порядок и значения из той же готовой таблицы, которую открывает GitHub.
    function neutralText(text) {
      const words={"игрок":"участник","игрока":"участника","игроку":"участнику","игроком":"участником","игроке":"участнике","игроки":"участники","игроков":"участников","игрокам":"участникам","игроками":"участниками","игроках":"участниках","полк":"состав","полка":"состава","полку":"составу","полком":"составом","полке":"составе"};
      return String(text).replace(/(?<![А-Яа-яЁё])(?:игрок(?:ами|ах|ам|ов|ом|а|у|е|и)?|полк(?:ом|а|у|е)?)(?![А-Яа-яЁё])/gi,word=>{const replacement=words[word.toLowerCase()];return word===word.toUpperCase()?replacement.toUpperCase():word[0]===word[0].toUpperCase()?replacement[0].toUpperCase()+replacement.slice(1):replacement;});
    }
    function readReport(markdown) {
      const lines = markdown.split(/\r?\n/).filter(line => line.startsWith("| "));
      const split = line => line.trim().slice(1, -1).split("|").map(cell => cell.trim());
      const headings = split(lines[0]).map(cell => {
        const match = /^\[([^\]]+)\]\(<([^>]+)>(?: "([^"]+)")?\)$/.exec(cell);
        if (!match) throw Error("Нет ссылки сортировки");
        const name = decode(match[1].replace(/\$\\color\{#[0-9A-Fa-f]{6}\}\\text\{(РБ|СБ)\}\$/g, "$1").replace(/<br\s*\/?>/gi, " ")).replace(/\s+/g, " ").trim();
        const label = (match[3] || name.replace(/\s*[↓↑]$/, "")).replace(/ за месяц$/, " за период");
        const filename = match[2].split("/").pop().split(".md")[0];
        return { name, label, order: filename, field: filename.replace(/-(убывание|возрастание)$/, "") };
      });
      const rows = lines.slice(2).map(split);
      if (headings.length < 8 || rows.length < 2 || rows.some(row => row.length !== headings.length)) throw Error("Неполная таблица");
      const meta = markdown.split(/\r?\n/).find(line => line.startsWith("**Отчётный период:**") || / · Игроков: \d+ · Замер /.test(line)) || "";
      const sections = ["Общая статистика полка","Мониторинг активности","История замеров"].map(title => {
        const marker = markdown.match(new RegExp("<summary>[^<]*" + title + "</summary>"));
        if (!marker) return [];
        const start = marker.index;
        const end = markdown.indexOf("</details>", start);
        if (end < 0) return [];
        return markdown.slice(start + marker[0].length, end).split(/\r?\n/).filter(line => line.startsWith("- ")).map(line => line.slice(2));
      });
      const players=rows.slice(1,-1), starts=Object.create(null);
      const note=markdown.match(/^<!-- measurement-starts (\{[^\n]*\}) -->$/m);
      if(note) for(const [nick,day] of Object.entries(JSON.parse(note[1]))){
        if(validDay(day)) starts[nick.normalize("NFC").toLowerCase()]=day;
      }
      // В старом отчёте <sub> хранит дату замера. Её нельзя выдавать за дату вступления.
      for(const row of players){
        const old=row[0].match(/ <sub>(\d{2}\.\d{2}\.\d{4})<\/sub>$/u);
        if(!old)continue;
        row[0]=row[0].slice(0,old.index);
        if(validDay(old[1])&&battleNumber(row[2])!==null) starts[rowKey(row)]=old[1];
      }
      return { headings, target: rows[0], players, starts, average: rows.at(-1), meta: neutralText(meta.replace(/\*\*/g, "")), sections };
    }

    function validDay(day){
      if(typeof day!=="string"||!/^\d{2}\.\d{2}\.\d{4}$/.test(day))return false;
      const iso=day.split(".").reverse().join("-");
      return Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().slice(0,10)===iso;
    }
    function rowKey(row){
      return decode((row[0].match(/\[([^\]]+)\]/)||[])[1]||"").normalize("NFC").toLowerCase();
    }
    function membershipDate(row){
      const date=String(row[0]).match(/^🆕 с (\d{2}\.\d{2}\.\d{4}) /u)?.[1];
      return validDay(date)?date:null;
    }
    function measurementStart(report,row){
      const day=report.starts?.[rowKey(row)];
      return validDay(day)?day:null;
    }

    function battleNumber(raw) {
      if(typeof raw!=="string")return null;
      const t=raw.replace(/^\*\*|\*\*$/g,"").replace(/^\$\\color\{(?:red|green|gray)\}|\$/g,"").replace(/[{}\s]/g,"");
      return /^\d+$/.test(t)&&Number.isSafeInteger(Number(t))?Number(t):null;
    }
    const activityLabels={"":"Все участники",active:"✅ Активные",idle:"⚪ Без боёв",sb:"🔵 Преимущественно СБ",rb:"🟠 Преимущественно РБ",noSB:"🚫 Без СБ",new:"🆕 Новые",unknown:"❔ Нет полного сравнения",warning:"❗ Предупреждения",review:"❗❗ На рассмотрении"};
    const activityKeys={"Активные":"active","Без боёв":"idle","Преимущественно СБ":"sb","Преимущественно РБ":"rb","Без боёв в СБ":"noSB","Нет полного сравнения":"unknown","Предупреждения":"warning","На рассмотрении":"review"};
    function activityMatch(row,key,a=battleNumber(row[6]),b=battleNumber(row[7]),prefix=row[0].split("[")[0]) {
      const known=a!==null&&b!==null;
      switch(key) {
        case "active":return known&&a+b>0;case "idle":return known&&a+b===0;
        case "sb":return known&&b>a;case "rb":return known&&a>b;case "noSB":return known&&b===0;
        case "new":return prefix.includes("🆕");case "unknown":return !known;
        case "warning":return prefix.includes("❗")&&!prefix.includes("❗❗");case "review":return prefix.includes("❗❗");
        default:return true;
      }
    }
    function analyticsValues(lines) {
      const result = {};
      for (const line of lines) for (const part of line.split(" · ")) {
        const m = part.match(/\*\*([^*]+)\*\*:\s*([\d\s]+(?:[,.]\d+)?%?)\s*$/);
        if (m) result[m[1]] = Number(m[2].replace(/[\s%]/g,"").replace(",","."));
      }
      return result;
    }

    
return Object.freeze({decode,neutralText,readReport,battleNumber,activityLabels,activityKeys,activityMatch,analyticsValues,membershipDate,measurementStart});
})();
const {decode,neutralText,readReport,battleNumber,activityLabels,activityKeys,activityMatch,analyticsValues}=DataCore;
