"""Isolated daily history and exact-boundary period engine. No monthly writes.

Dates are Warsaw local measurement dates; actual per-profile timestamps are retained.
No network provider is enabled by this module.
"""
import json
import os
import tempfile
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ZONE=ZoneInfo("Europe/Warsaw")
ROOT=Path(__file__).resolve().parent
STORAGE=ROOT/"snapshots"
METRIC="completed_missions_all_supported_vehicles"

def day(value):
    d=date.fromisoformat(value)
    if d.isoformat()!=value:
        raise ValueError("Invalid date")
    return d

def instant(value):
    d=datetime.fromisoformat(value)
    if d.tzinfo is None or d.utcoffset() is None:
        raise ValueError("Timestamp must have timezone")
    return d

def validate(snapshot):
    if snapshot.get("schema")!=1 or snapshot.get("metric")!=METRIC:
        raise ValueError("Unexpected schema or metric")
    d=day(snapshot["date"])
    source=snapshot["source"]
    if not isinstance(source,str) or not source.strip():
        raise ValueError("Missing source")
    collected=instant(snapshot["collected_at"])
    if collected.astimezone(ZONE).date()!=d:
        raise ValueError("Collection date mismatch")
    expected=snapshot["roster"]
    rows=snapshot["records"]
    if not isinstance(expected,list) or not expected or any(not isinstance(n,str) or not n.strip() for n in expected):
        raise ValueError("Invalid roster")
    names={n.casefold() for n in expected}
    if len(names)!=len(expected):
        raise ValueError("Duplicate roster nick")
    found=set()
    for r in rows:
        nick=r["nick"].casefold()
        if nick in found or nick not in names:
            raise ValueError("Unexpected or duplicate nick")
        found.add(nick)
        if any(type(r[k]) is not int or not 0<=r[k]<=10**9 for k in ("rb","sb")):
            raise ValueError("Invalid counter")
        observed=instant(r["observed_at"])
        if observed>collected or collected-observed>timedelta(hours=24):
            raise ValueError("Stale or future observation")
        if observed.astimezone(ZONE).date()!=d:
            raise ValueError("Observation outside measurement day")
    if found!=names:
        raise ValueError("Incomplete snapshot")
    return snapshot

def save_verified(snapshot, directory=STORAGE):
    """Call only after provider authorization and independent metric validation."""
    validate(snapshot)
    directory=Path(directory)
    directory.mkdir(parents=True,exist_ok=True)
    target=directory/(snapshot["date"]+".json")
    payload=json.dumps(snapshot,ensure_ascii=False,indent=2,sort_keys=True)+"\n"
    if target.exists():
        if target.read_text(encoding="utf-8")==payload:
            return target
        raise ValueError("Daily snapshot already exists; no overwrite")
    with tempfile.NamedTemporaryFile(mode="w",encoding="utf-8",dir=directory,delete=False) as temp:
        temp.write(payload)
        temp.flush()
        os.fsync(temp.fileno())
        pending=Path(temp.name)
    try:
        os.link(pending,target)
    finally:
        pending.unlink(missing_ok=True)
    return target

def load(directory=STORAGE):
    return [validate(json.loads(p.read_text(encoding="utf-8"))) for p in sorted(Path(directory).glob("????-??-??.json"))]

def period(snapshots, mode, start=None, end=None):
    data={}
    for s in snapshots:
        validate(s)
        d=day(s["date"])
        if d in data:
            raise ValueError("Duplicate snapshot date")
        data[d]=s
    if not data:
        return {"status":"no_data","rows":[]}
    finish=day(end) if end else max(data)
    if mode in ("1","7","14","30"):
        begin=finish-timedelta(days=int(mode))
    elif mode=="month":
        begin=finish.replace(day=1)
    elif mode=="all":
        begin=min(data)
    elif mode=="custom":
        begin=day(start)
    else:
        raise ValueError("Unknown period")
    result={"start":begin.isoformat(),"end":finish.isoformat(),"rows":[]}
    if begin>=finish or begin not in data or finish not in data:
        return {**result,"status":"missing_boundary"}
    a,b=data[begin],data[finish]
    if (a["source"],a["metric"])!=(b["source"],b["metric"]):
        return {**result,"status":"incompatible_sources"}
    before={r["nick"].casefold():r for r in a["records"]}
    after={r["nick"].casefold():r for r in b["records"]}
    middle=[data[d] for d in sorted(data) if begin<d<finish]
    for nick in sorted(set(before)|set(after)):
        x,y=before.get(nick),after.get(nick)
        row={"nick":(y or x)["nick"],"rb":None,"sb":None,"total":None}
        if x and y:
            for k in ("rb","sb"):
                known=[x[k]]
                compatible=True
                for s in middle:
                    m=next((r for r in s["records"] if r["nick"].casefold()==nick),None)
                    if m:
                        if s["source"]!=a["source"] or s["metric"]!=a["metric"]:
                            compatible=False
                        else:
                            known.append(m[k])
                known.append(y[k])
                if compatible and all(p<=q for p,q in zip(known,known[1:])):
                    row[k]=y[k]-x[k]
            if row["rb"] is not None and row["sb"] is not None:
                row["total"]=row["rb"]+row["sb"]
        result["rows"].append(row)
    result["status"]="ok"
    result["covered_dates"]=sum(begin<=d<=finish for d in data)
    result["expected_dates"]=(finish-begin).days+1
    for k in ("rb","sb","total"):
        vals=[r[k] for r in result["rows"] if r[k] is not None]
        result[k]={"sum":sum(vals) if vals else None,"known":len(vals)}
    return result
