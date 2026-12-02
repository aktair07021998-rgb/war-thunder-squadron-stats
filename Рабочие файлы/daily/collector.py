"""Read-only trial of official WT profile counters. No main report writes."""
import argparse
import csv
import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser
from urllib.error import HTTPError
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parents[2]
HISTORY = ROOT / "Рабочие файлы" / "История замеров.csv"
BASE = "https://warthunder.com"
AGENT = "3BEPb-DailyStats/0.1"
LIMIT = 2_000_000

def fetch(url):
    with urlopen(Request(url, headers={"User-Agent": AGENT, "Accept": "text/html,text/plain"}), timeout=20) as response:
        if urlsplit(response.geturl()).hostname != "warthunder.com":
            raise ValueError("Unexpected redirect host")
        raw = response.read(LIMIT + 1)
        if len(raw) > LIMIT:
            raise ValueError("Response too large")
        return raw.decode(response.headers.get_content_charset() or "utf-8", errors="strict")

class Profile(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack = []
        self.lists = {}
        self.nick = []
        self.nick_depth = None
    def handle_starttag(self, tag, attrs):
        if tag in {"area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"}:
            return
        classes = set(dict(attrs).get("class","").split())
        self.stack.append((tag, classes))
        if "user-profile__data-nick" in classes:
            self.nick_depth = len(self.stack)
        if tag == "ul" and any("user-profile__stat" in c for _,c in self.stack):
            for mode in ("historyFightTab","simulationFightTab"):
                if mode in classes:
                    self.lists.setdefault(mode, []).append([])
        mode = self.mode()
        if mode and tag == "li" and self.stack[-2][0] == "ul":
            self.lists[mode][-1].append("")
    def handle_endtag(self, tag):
        for i in range(len(self.stack)-1,-1,-1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                if self.nick_depth and len(self.stack) < self.nick_depth:
                    self.nick_depth = None
                break
    def mode(self):
        if not any("user-profile__stat" in c for _,c in self.stack):
            return None
        for tag, classes in reversed(self.stack):
            if tag == "ul":
                for mode in ("historyFightTab","simulationFightTab"):
                    if mode in classes:
                        return mode
                return None
        return None
    def handle_data(self, data):
        if self.nick_depth:
            self.nick.append(data)
        mode = self.mode()
        if mode and self.lists.get(mode) and self.lists[mode][-1] and any(t=="li" for t,_ in self.stack):
            self.lists[mode][-1][-1] += data

def parse(html, nick):
    p = Profile()
    p.feed(html)
    if "".join(p.nick).strip().casefold() != nick.casefold():
        raise ValueError("Profile identity not confirmed")
    result = []
    for mode in ("historyFightTab","simulationFightTab"):
        lists = p.lists.get(mode,[])
        if len(lists) != 1 or len(lists[0]) < 3:
            raise ValueError("Missing or ambiguous mode: "+mode)
        raw = lists[0][2].strip()
        if not re.fullmatch(r"[0-9]+|[0-9]{1,3}(?:[,\s\u00a0\u202f][0-9]{3})+",raw):
            raise ValueError("Invalid counter: "+mode)
        result.append(int(re.sub(r"[,\s]","",raw)))
    return result

def roster():
    with HISTORY.open(encoding="utf-8-sig",newline="") as f:
        rows = [r for r in csv.DictReader(f) if not r["проверка_от"]]
    date = max(r["дата"] for r in rows)
    selected = [r for r in rows if r["дата"] == date]
    if not selected or len({r["игрок"].casefold() for r in selected}) != len(selected):
        raise ValueError("Invalid roster")
    return date, selected

def read_counters(html, row):
    rb, sb = parse(html, row["игрок"])
    for key, value in (("РБ_бои", rb), ("СБ_бои", sb)):
        if row[key] and value < int(row[key]):
            raise ValueError(f"{key}: counter below recorded baseline")
    return rb, sb


def describe_http_error(error):
    details = {"error": f"HTTP {error.code}"}
    if error.headers.get("cf-mitigated", "").lower() == "challenge":
        details["reason"] = "cloudflare_challenge"
    return details


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check-html", nargs=2, metavar=("NICK", "FILE"),
                        help="Validate one locally saved English profile without network access")
    args = parser.parse_args()
    date, rows = roster()
    if args.check_html:
        nick, filename = args.check_html
        row = next((r for r in rows if r["игрок"].casefold() == nick.casefold()), None)
        if row is None:
            parser.error(f"{nick}: member not found in baseline {date}")
        try:
            with Path(filename).open("rb") as profile_file:
                raw = profile_file.read(LIMIT + 1)
            if len(raw) > LIMIT:
                raise ValueError("Profile HTML too large")
            rb, sb = read_counters(raw.decode("utf-8-sig"), row)
        except (OSError, ValueError) as error:
            parser.error(str(error))
        print(json.dumps({"nick": row["игрок"], "rb": rb, "sb": sb,
                          "baseline": date}, ensure_ascii=False))
        return 0

    report = {"source":BASE,"baseline":date,"expected":len(rows),"started":datetime.now(timezone.utc).isoformat(),"records":[],"errors":[]}
    try:
        robot = RobotFileParser()
        stage = "robots"
        robot.parse(fetch(BASE+"/robots.txt").splitlines())
        delay = max(3,robot.crawl_delay(AGENT) or 0,robot.crawl_delay("*") or 0)
        if delay > 15:
            raise ValueError("Crawl delay exceeds trial budget")
        urls = [BASE+"/en/community/userinfo/?"+urlencode({"nick":r["игрок"]}) for r in rows]
        if not all(robot.can_fetch(AGENT,url) for url in urls):
            raise ValueError("robots.txt disallows profile collection")
        stage = "profile"
        for r,url in zip(rows,urls):
            nick = r["игрок"]
            try:
                rb,sb = read_counters(fetch(url),r)
                report["records"].append({"nick":nick,"rb":rb,"sb":sb,"at":datetime.now(timezone.utc).isoformat()})
                print(nick,rb,sb,flush=True)
            except HTTPError as e:
                report["errors"].append({"nick": nick, "stage": stage, **describe_http_error(e)})
                if e.code in (401,403,429,503):
                    break
            except Exception as e:
                report["errors"].append({"nick":nick,"error":str(e)})
                if not report["records"] or len(report["errors"])>=3:
                    break
            time.sleep(delay)
    except HTTPError as e:
        report["errors"].append({"stage": stage, **describe_http_error(e)})
    except Exception as e:
        report["errors"].append({"error":str(e)})
    report["complete"] = len(report["records"])==len(rows) and not report["errors"]
    report["finished"] = datetime.now(timezone.utc).isoformat()
    Path("daily-probe.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print("RESULT",len(report["records"]),"/",len(rows), "errors",report["errors"])
    return 0 if report["complete"] else 1

if __name__ == "__main__":
    raise SystemExit(main())
