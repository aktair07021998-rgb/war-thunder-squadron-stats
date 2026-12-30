"""Deterministic app build. version.json is the single release metadata source."""
import argparse
import hashlib
import html as markup
import json
import re
import struct
import subprocess
import tempfile
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
NAMES = ("performance.js","network.js","cache.js","scheduler.js","recovery.js","render.js","access.js","owner.js","roster.js","roster_sync.js","staff.js","activity.js","data.js","integrity.js","export.js","modules.js","release.js","journal.js","history.js","insights.js","features.js","system.js","profile.js","appearance.js","workspace.js","notifications.js","support.js")
BEGIN = "/* BEGIN BUNDLED MODULES */"
END = "/* END BUNDLED MODULES */"
CHECKS = ["Метаданные версии", "Синхронизация модулей", "Синтаксис JS", "HTML и ID", "PWA и иконки"]
VERSION = re.compile(r"[0-9]+\.[0-9]+\.[0-9]+")

def read(name):
    return (ROOT / name).read_text(encoding="utf-8")

def digest(data):
    return hashlib.sha256(data).hexdigest()

def encode(text):
    return text.encode("utf-8")

def json_text(obj):
    return json.dumps(obj,ensure_ascii=False,indent=2,sort_keys=True)+"\n"

def replace_once(text, pattern, replacement):
    new, n = re.subn(pattern,replacement,text)
    if n != 1:
        raise ValueError(f"Expected exactly one match: {pattern}, got {n}")
    return new

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.scripts = []
        self.script = None
        self.refs = []
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        ident=a.get("id")
        if ident:
            if ident in self.ids:
                raise ValueError("Duplicate HTML id: "+ident)
            self.ids.add(ident)
        if a.get("aria-controls"):
            self.refs.extend(a["aria-controls"].split())
        if tag=="script" and not a.get("src"):
            self.script=[]
    def handle_data(self,data):
        if self.script is not None:
            self.script.append(data)
    def handle_endtag(self,tag):
        if tag=="script" and self.script is not None:
            self.scripts.append("".join(self.script))
            self.script=None

def validate_js(code,label):
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)/"check.js"
        path.write_text(code,encoding="utf-8")
        result=subprocess.run(["node","--check",str(path)],capture_output=True,text=True)
        if result.returncode:
            raise ValueError(label+": "+result.stderr)

def validate_pwa():
    manifest=json.loads(read("manifest.webmanifest"))
    if (manifest.get("id"),manifest.get("scope"),manifest.get("start_url"),manifest.get("display")) != ("./","./","./?mode=app","standalone"):
        raise ValueError("PWA identity, start URL or scope changed")
    for item in manifest["icons"]:
        src=urlsplit(item["src"])
        if src.scheme or src.netloc or "/" in src.path or not src.path.endswith(".png"):
            raise ValueError("Unexpected icon path")
        raw=(ROOT/src.path).read_bytes()
        if raw[:8]!=b"\x89PNG\r\n\x1a\n" or raw[12:16]!=b"IHDR":
            raise ValueError("Invalid PNG: "+src.path)
        w,h=struct.unpack(">II",raw[16:24])
        if item["sizes"]!=f"{w}x{h}":
            raise ValueError("Icon dimensions: "+src.path)
    if len(manifest["icons"])<3:
        raise ValueError("Missing PWA icons")
    validate_js(read("sw.js"),"Service Worker")
    if not (ROOT/".nojekyll").is_file() or not (ROOT/"icon.svg").is_file():
        raise ValueError("Missing deployment assets")

def build():
    meta=json.loads(read("version.json"))
    for key in ("version","core"):
        if not VERSION.fullmatch(meta[key]):
            raise ValueError("Invalid "+key)
    dt=date.fromisoformat(meta["date"])
    if dt.isoformat()!=meta["date"] or not re.fullmatch(r"[A-Za-z0-9._-]{1,64}",meta["build"]):
        raise ValueError("Invalid build metadata")
    if not isinstance(meta.get("dataFormat"),str) or not meta["dataFormat"] or not isinstance(meta.get("changes"),list) or not meta["changes"] or any(not isinstance(x,str) for x in meta["changes"]):
        raise ValueError("Invalid release description")
    if not isinstance(meta.get("details"),list) or any(not isinstance(x.get("title"),str) or not isinstance(x.get("body"),str) for x in meta["details"]):
        raise ValueError("Invalid release details")
    # Each new release states its type and whether it has a new tutorial.
    # Older history is kept as-is.
    if tuple(map(int,meta["version"].split("."))) >= (1,12,1):
        if meta.get("releaseType") not in ("patch","feature","major") or "tutorial" not in meta:
            raise ValueError("Declare releaseType and tutorial for new release")
        tutorial=meta["tutorial"]
        if tutorial not in (None,"roster-v1.12","guide-1.16") or (meta["releaseType"]=="patch" and tutorial is not None):
            raise ValueError("Invalid tutorial policy: patches have no new tutorial; new guides require implementation")
    history=meta.get("history")
    if history is not None:
        if not isinstance(history,list) or not history:
            raise ValueError("Missing version history")
        prior=None
        for item in history:
            if not isinstance(item,dict) or not isinstance(item.get("version"),str) or not VERSION.fullmatch(item["version"]):
                raise ValueError("Invalid history version")
            key=tuple(map(int,item["version"].split(".")))
            if prior is not None and key<=prior:
                raise ValueError("History versions must be unique and increasing")
            prior=key
            if not isinstance(item.get("title"),str) or not item["title"].strip() or not isinstance(item.get("changes"),list) or not item["changes"] or any(not isinstance(x,str) or not x.strip() for x in item["changes"]):
                raise ValueError("Invalid history entry")
        if history[-1]["version"]!=meta["version"]:
            raise ValueError("Add history entry for the current version")
        if "releaseType" in meta and (history[-1].get("releaseType") != meta["releaseType"] or "tutorial" not in history[-1] or history[-1]["tutorial"] != meta["tutorial"]):
            raise ValueError("Current release history metadata mismatch")
    sources={name:read("core/"+name) for name in NAMES}
    module_hashes={name:digest(encode(text)) for name,text in sources.items() if name!="release.js"}
    module_hashes["accounts.js"]=digest(encode(read("core/accounts.js")))
    embedded={**meta,"moduleDigest":digest(encode(json_text(module_hashes))),"buildChecks":CHECKS}
    payload=json.dumps(embedded,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c").replace("\u2028","\\u2028").replace("\u2029","\\u2029")
    sources["release.js"]=replace_once(sources["release.js"],r"const INSTALLED_RELEASE=Object\.freeze\([^\n]+\);",lambda _: "const INSTALLED_RELEASE=Object.freeze("+payload+");")
    page=read("index.html")
    account=read("core/accounts.js")
    a,b="/* BEGIN ACCOUNT CORE */","/* END ACCOUNT CORE */"
    if page.count(a)!=1 or page.count(b)!=1: raise ValueError("Invalid account bundle markers")
    first,rest=page.split(a); _,last=rest.split(b)
    page=first+a+"\n"+account.rstrip()+"\n    "+b+last
    validate_js(account,"Account Core")
    if page.count(BEGIN)!=1 or page.count(END)!=1:
        raise ValueError("Invalid module bundle markers")
    first,rest=page.split(BEGIN)
    _,last=rest.split(END)
    page=first+BEGIN+"\n"+"\n".join(sources.values()).rstrip()+"\n"+END+last
    display_date=dt.strftime("%d.%m.%Y")
    page=replace_once(page,r'(<meta name="app-version" content=")[^"]+(">)',lambda m:m[1]+meta["version"]+m[2])
    for ident,value in {"passport-version":"v"+meta["version"],"passport-core":"v"+meta["core"],"passport-build":meta["build"],"passport-date":display_date,"passport-format":meta["dataFormat"],"footer-release-date":display_date}.items():
        page=replace_once(page,rf'(<(?:dd|span) id="{ident}">)[^<]*(</(?:dd|span)>)',lambda m:m[1]+markup.escape(value)+m[2])
    page=replace_once(page,r'(<span id="release-mode">[^<]+</span> <strong>)[^<]+(</strong>)',lambda m:m[1]+"v"+meta["version"]+m[2])
    if len(re.findall(r'<meta name="app-version" content="[^"]+">',page))!=1:
        raise ValueError("Unexpected version meta")
    parser=Page()
    parser.feed(page)
    parser.close()
    if not parser.scripts:
        raise ValueError("Missing inline scripts")
    for i,script in enumerate(parser.scripts):
        validate_js(script,f"Inline script {i+1}")
    for name,src in sources.items():
        validate_js(src,name)
    literal_ids=set(re.findall(r'getElementById\("([^"]+)"\)',"\n".join(parser.scripts)))
    missing=(literal_ids|set(parser.refs))-parser.ids-{"itogi"}
    if missing:
        raise ValueError("Missing interface IDs: "+str(sorted(missing)))
    for ident in ("system-core","system-update","system-panel-overview","profile-settings","profile-modules","system-panel-data","system-panel-version","update-check","update-apply","module-list","journal-list"):
        if ident not in parser.ids:
            raise ValueError("Missing required UI: "+ident)
    validate_pwa()
    outputs={"index.html":page,"core/release.js":sources["release.js"]}
    paths=["index.html","version.json","manifest.webmanifest","sw.js","icon.svg","icon-192.png","icon-512.png","icon-maskable.png",".nojekyll","core/build.py"]+["core/"+name for name in NAMES]+["core/accounts.js"]
    paths.append("core/measurements.mjs")
    subprocess.run(["node","--check",str(ROOT/"core/measurements.mjs")],check=True)
    hashes={name:digest(encode(outputs[name]) if name in outputs else (ROOT/name).read_bytes()) for name in paths}
    outputs["build-info.json"]=json_text({"schema":1,"version":meta["version"],"core":meta["core"],"build":meta["build"],"moduleDigest":embedded["moduleDigest"],"checks":CHECKS,"sha256":hashes})
    return outputs

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check",action="store_true",help="Verify all outputs without writing")
    args=parser.parse_args()
    outputs=build()
    if args.check:
        invalid=[name for name,text in outputs.items() if not (ROOT/name).exists() or read(name)!=text]
        if invalid:
            raise SystemExit("Generated files differ: "+", ".join(invalid))
    else:
        for name,text in outputs.items():
            target=ROOT/name
            tmp=target.with_name(target.name+".tmp")
            tmp.write_text(text,encoding="utf-8")
            tmp.replace(target)
    print("Build Engine 2.0: "+str(len(CHECKS))+" checks passed; "+("verified" if args.check else "generated"))
if __name__=="__main__":
    main()
