"""Collect lifetime RB and SB counters from English War Thunder profiles."""
from __future__ import annotations

import argparse
import csv
import json
import re
import time
from dataclasses import dataclass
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
DIAGNOSTIC = Path("daily-probe.json")

def fetch(url):
    with urlopen(Request(url, headers={"User-Agent": AGENT, "Accept": "text/html,text/plain"}), timeout=20) as response:
        if urlsplit(response.geturl()).hostname != "warthunder.com":
            raise ValueError("Unexpected redirect host")
        raw = response.read(LIMIT + 1)
        if len(raw) > LIMIT:
            raise ValueError("Response too large")
        return raw.decode(response.headers.get_content_charset() or "utf-8", errors="strict")

# Only the overview has a header row. The three vehicle tables reuse mode classes.
VOID_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input", "link",
    "meta", "param", "source", "track", "wbr",
}
MODE_HEADERS = ("realistic battles", "simulation battles")
COUNTER = re.compile(r"[0-9]+|[0-9]{1,3}(?:[, \u00a0\u202f][0-9]{3})+")


@dataclass
class ProfileElement:
    tag: str
    overview: bool = False
    columns: list | None = None  # The header row owns its columns.
    cells: list | None = None    # Each column owns its direct list items.
    text: list | None = None     # A cell or the profile nickname.


class Profile(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack = []
        self.overviews = []
        self.nicknames = []

    def handle_starttag(self, tag, attrs):
        if tag in VOID_TAGS:
            return
        classes = (dict(attrs).get("class") or "").split()
        parent = self.stack[-1] if self.stack else None
        overview = "user-profile__stat" in classes and "user-stat--tabs" not in classes
        element = ProfileElement(tag, overview)
        if "user-profile__data-nick" in classes:
            element.text = []
            self.nicknames.append(element.text)
        elif parent and parent.overview and "user-stat__list-row--with-head" in classes:
            element.columns = []
            self.overviews.append(element.columns)
        elif parent and parent.columns is not None and tag == "ul":
            element.cells = []
            parent.columns.append(element.cells)
        elif parent and parent.cells is not None and tag == "li":
            element.text = []
            parent.cells.append(element.text)
        self.stack.append(element)

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index].tag == tag:
                del self.stack[index:]
                return

    def handle_data(self, data):
        for element in reversed(self.stack):
            if element.text is not None:
                element.text.append(data)
                return


def parse(html, nick):
    profile = Profile()
    profile.feed(html)
    profile.close()
    if len(profile.nicknames) != 1 or "".join(profile.nicknames[0]).strip().casefold() != nick.casefold():
        raise ValueError("Profile identity not confirmed")
    if len(profile.overviews) != 1:
        raise ValueError("Missing or ambiguous profile overview")

    columns = {}
    headings = {"statistics", *MODE_HEADERS}
    for items in profile.overviews[0]:
        values = ["".join(parts).strip() for parts in items]
        if not values:
            continue
        heading = " ".join(values[0].split()).casefold()
        if heading in headings:
            if heading in columns:
                raise ValueError(f"Duplicate overview column: {heading}")
            columns[heading] = values
    if columns.keys() != headings:
        raise ValueError("Missing Statistics, Realistic battles or Simulation battles column")

    labels = [" ".join(label.split()).casefold() for label in columns["statistics"]]
    if labels.count("completed missions") != 1:
        raise ValueError("Missing or ambiguous Completed missions row")
    row = labels.index("completed missions")
    counts = []
    for mode in MODE_HEADERS:
        if len(columns[mode]) != len(labels):
            raise ValueError(f"Unaligned overview column: {mode}")
        raw = columns[mode][row]
        if not COUNTER.fullmatch(raw):
            raise ValueError(f"Invalid Completed missions counter: {mode}")
        counts.append(int(re.sub(r"[,\s]", "", raw)))
    return counts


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


def archive_report(report, rows, directory):
    from period_engine import METRIC, ZONE, save_verified

    collected = datetime.fromisoformat(report["finished"])
    snapshot = {
        "schema": 1,
        "date": collected.astimezone(ZONE).date().isoformat(),
        "source": BASE,
        "metric": METRIC,
        "collected_at": report["finished"],
        "roster": [row["игрок"] for row in rows],
        "records": [
            {"nick": row["nick"], "rb": row["rb"], "sb": row["sb"], "observed_at": row["at"]}
            for row in report["records"]
        ],
    }
    return save_verified(snapshot, directory)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    options = parser.add_mutually_exclusive_group()
    options.add_argument("--check-html", nargs=2, metavar=("NICK", "FILE"),
                         help="Validate one locally saved English profile without network access")
    options.add_argument("--snapshot-dir", type=Path, metavar="DIR",
                         help="Archive a complete live roster snapshot for the daily period engine")
    args = parser.parse_args(argv)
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
    if report["complete"] and args.snapshot_dir is not None:
        try:
            report["snapshot"] = archive_report(report, rows, args.snapshot_dir).name
        except (ValueError, OSError) as error:
            report["errors"].append({"stage": "archive", "error": str(error)})
    DIAGNOSTIC.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print("RESULT",len(report["records"]),"/",len(rows), "errors",report["errors"])
    return 0 if report["complete"] and not report["errors"] else 1

if __name__ == "__main__":
    raise SystemExit(main())
