const ExportCore=(()=>{
const {decode,battleNumber}=DataCore;
function csvText(report,rows) {
      function quote(value) {
        let s=String(value??"");
        if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;
        return '"'+s.replace(/"/g,'""')+'"';
      }
      const fields=["НИК","ЗВАНИЕ",...report.headings.slice(2,6).map(h=>h.label),"ИТОГ РБ","ИТОГ СБ"];
      const data=rows.map(row=>{
        const nick=decode((row[0].match(/\[([^\]]+)\]/)||[])[1]||row[0]);
        const rank=row[1].replace(/^\$\\color\{#[0-9a-f]{6}\}\\text\{([^}]+)\}\$/i,"$1");
        return [nick,rank,...row.slice(2,8).map(battleNumber)];
      });
      return "\uFEFF"+[fields,...data].map(row=>row.map(quote).join(";")).join("\r\n")+"\r\n";
    }
    function downloadCSV(report,rows,kind) {
      const file=new Blob([csvText(report,rows)],{type:"text/csv;charset=utf-8"});
      const url=URL.createObjectURL(file),a=node("a");
      a.href=url;a.download="3BEPb-"+kind+"-"+new Date().toISOString().slice(0,10)+".csv";
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    }
    
return Object.freeze({csvText,downloadCSV});
})();
const {csvText,downloadCSV}=ExportCore;
