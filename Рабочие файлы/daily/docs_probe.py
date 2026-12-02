"""Discover published ThunderInsights documentation, not private or player endpoints."""
import json
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlsplit
from urllib.error import HTTPError

URL="https://api.thunderinsights.dk/docs"
result={"url":URL,"status":"unavailable"}
try:
    with urlopen(Request(URL,headers={"User-Agent":"3BEPb-DailyStats/0.1","Accept":"text/html,application/json"}),timeout=15) as response:
        if urlsplit(response.geturl()).hostname!="api.thunderinsights.dk":
            raise ValueError("Unexpected redirect")
        raw=response.read(1_000_001)
        if len(raw)>1_000_000:
            raise ValueError("Oversized documentation")
        result.update(status="documentation_reachable",http=response.status,content_type=response.headers.get("Content-Type",""),bytes=len(raw))
except HTTPError as e:
    result["error"]="HTTP "+str(e.code)
except Exception as e:
    result["error"]=str(e)
print(json.dumps(result,ensure_ascii=False))
Path("daily-docs-probe.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
