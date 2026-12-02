const StatSharkCore=(()=>{
  const players=Object.freeze(["Altair0702","_DonStrapon_","__ЧИЖ__","-_Nikolleone_-"]);
  const fields=[["rb","РБ · бои"],["sb","СБ · бои"],["rbWin","РБ · победы (%)"],["sbWin","СБ · победы (%)"],["rbKD","РБ · K/D"],["sbKD","СБ · K/D"]];
  const key="3bepb-statshark-test-v1";
  function validate(entry){
    if(!entry||!players.includes(entry.nick))throw Error("Неизвестный участник");
    const url=String(entry.url||"").trim();
    if(!/^https:\/\/(?:www\.)?statshark\.(?:ru|net)\/player\/[0-9]+\/?(?:[?#][^\s]*)?$/i.test(url))throw Error("Укажите ссылку на профиль StatShark");
    if(!/^\d{4}-\d{2}-\d{2}$/.test(entry.date)||!Number.isFinite(Date.parse(entry.date))||new Date(entry.date).toISOString().slice(0,10)!==entry.date)throw Error("Укажите корректную дату замера");
    const metrics={};
    for(const [id] of fields){const raw=entry.metrics?.[id];if(raw===null||raw===undefined||raw===""){metrics[id]=null;continue;}if(typeof raw!=="string"&&typeof raw!=="number")throw Error("Некорректное число");const val=Number(String(raw).trim().replace(",","."));if(!Number.isFinite(val)||val<0||((id==="rb"||id==="sb")&&!Number.isSafeInteger(val))||(id.endsWith("Win")&&val>100))throw Error("Некорректный показатель "+id);metrics[id]=val;}
    if(Object.values(metrics).every(v=>v===null))throw Error("Введите хотя бы один показатель");
    return {nick:entry.nick,url,date:entry.date,metrics};
  }
  function load(){try{const raw=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(raw)?raw.flatMap(e=>{try{return [validate(e)];}catch{return [];}}):[];}catch{return [];}}
  let entries=load();
  function initStatShark(){
    const root=document.getElementById("shark-players"),feedback=document.getElementById("shark-feedback");
    function draw(){root.replaceChildren();for(const nick of players){
      const entry=entries.find(x=>x.nick===nick),section=node("details");section.className="core-part";
      section.append(node("summary",nick+" · "+(entry?"Ручной замер":"Нет данных StatShark")));
      const table=node("dl");
      for(const [id,label] of fields){table.append(node("dt",label),node("dd",entry?.metrics[id]===null||entry?.metrics[id]===undefined?"—":String(entry.metrics[id]).replace(".",",")));}
      section.append(table);
      if(entry){const a=node("a","Профиль StatShark · "+entry.date);a.href=entry.url;a.target="_blank";a.rel="noopener noreferrer";section.append(a);}
      const form=node("form");form.className="shark-form";
      function input(label,type,value){const l=node("label",label),i=node("input");i.type=type;i.value=value??"";l.append(i);form.append(l);return i;}
      const url=input("Ссылка на профиль","url",entry?.url);url.required=true;
      const date=input("Дата просмотра статистики","date",entry?.date||"");date.required=true;
      const inputs=fields.map(([id,label])=>[id,input(label,"text",entry?.metrics[id])]);
      for(const [,i] of inputs)i.inputMode="decimal";
      const save=node("button","Сохранить замер");save.type="submit";form.append(save);
      form.addEventListener("submit",event=>{event.preventDefault();try{const record=validate({nick,url:url.value,date:date.value,metrics:Object.fromEntries(inputs.map(([id,i])=>[id,i.value.trim()]))});const next=entries.filter(x=>x.nick!==nick).concat(record);localStorage.setItem(key,JSON.stringify(next));entries=next;draw();feedback.textContent="Ручной замер сохранён: "+nick;}catch(error){feedback.textContent=error.message;}});
      section.append(form);
      if(entry){const clear=node("button","Удалить локальный замер");clear.type="button";clear.addEventListener("click",()=>{try{const next=entries.filter(x=>x.nick!==nick);localStorage.setItem(key,JSON.stringify(next));entries=next;draw();feedback.textContent="Замер удалён: "+nick;}catch{feedback.textContent="Хранилище недоступно";}});section.append(clear);}
      root.append(section);
    }document.getElementById("shark-count").textContent=players.filter(n=>entries.some(e=>e.nick===n)).length+" / 4 ручных замеров";}
    draw();
  }
  return Object.freeze({initStatShark,validate,players});
})();
const {initStatShark}=StatSharkCore;
