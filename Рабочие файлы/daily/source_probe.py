"""Read-only diagnostic of ThunderSkill's documented JSON export. No refresh calls."""
import json
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote, urlsplit
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser
from urllib.error import HTTPError
from collector import roster

BASE = "https://www.thunderskill.com"
AGENT = "3BEPb-DailyStats/0.1"
LIMIT = 2_000_000

def get(url):
    with urlopen(Request(url, headers={"User-Agent": AGENT, "Accept": "application/json,text/plain"}), timeout=20) as r:
        if urlsplit(r.geturl()).hostname != "www.thunderskill.com":
            raise ValueError("Unexpected redirect")
        raw = r.read(LIMIT+1)
        if len(raw)>LIMIT:
            raise ValueError("Oversized response")
        return raw.decode("utf-8-sig")

def parse(payload, nick):
    stats = payload["stats"]
    if stats["nick"].casefold()!=nick.casefold():
        raise ValueError("Wrong profile")
    rb, sb = stats["r"]["mission"],stats["s"]["mission"]
    if any(type(n) is not int or n<0 or n>10**9 for n in (rb,sb)):
        raise ValueError("Invalid mission counter")
    stamp = datetime.fromisoformat(stats["last_stat"])
    return {"nick":stats["nick"],"rb":rb,"sb":sb,"last_stat":stamp.isoformat(),
            "timezone_known":stamp.tzinfo is not None}

def main():
    baseline, rows = roster()
    row = next((r for r in rows if r["игрок"]=="Altair0702"),rows[0])
    nick=row["игрок"]
    url=BASE+"/en/stat/"+quote(nick,safe="")+"/export/json"
    result={"source":"ThunderSkill JSON export","url":url,"roster_date":baseline,
            "roster_size":len(rows),"checked_at":datetime.now(timezone.utc).isoformat(),
            "status":"blocked","records":[]}
    try:
        robot=RobotFileParser()
        robot.parse(get(BASE+"/robots.txt").splitlines())
        if not robot.can_fetch(AGENT,url):
            raise ValueError("robots.txt disallows export")
        data=parse(json.loads(get(url)),nick)
        result["records"].append(data)
        result["baseline"]={"rb":int(row["РБ_бои"]),"sb":int(row["СБ_бои"])}
        result["below_baseline"]=data["rb"]<result["baseline"]["rb"] or data["sb"]<result["baseline"]["sb"]
        result["status"]="diagnostic_only"
        result["eligible_for_daily"]=False
        result["reason"]="Freshness, timezone, metric equivalence and permission for full-roster automated refresh must be confirmed."
    except HTTPError as e:
        result["error"]="HTTP "+str(e.code)
    except Exception as e:
        result["error"]=str(e)
    Path("daily-source-probe.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(result,ensure_ascii=False))
    return 0 if result["records"] else 1

if __name__=="__main__":
    raise SystemExit(main())
