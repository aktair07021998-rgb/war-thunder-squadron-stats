"""Synchronize bundled module sources without changing the release or PWA protocol."""
from pathlib import Path
import argparse

root = Path(__file__).resolve().parent.parent
page = root / "index.html"
names = ("data.js", "integrity.js", "export.js", "modules.js", "release.js", "journal.js", "history.js", "features.js")
begin = "/* BEGIN BUNDLED MODULES */"
end = "/* END BUNDLED MODULES */"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--check", action="store_true")
args = parser.parse_args()
text = page.read_text(encoding="utf-8")
if text.count(begin) != 1 or text.count(end) != 1:
    raise SystemExit("Invalid bundle markers")
head, rest = text.split(begin)
_, tail = rest.split(end)
bundle = "\n".join((root / "core" / name).read_text(encoding="utf-8") for name in names).rstrip()
new = head + begin + "\n" + bundle + "\n" + end + tail
if args.check:
    if new != text:
        raise SystemExit("Module bundle differs from sources")
    print("Module bundle OK")
else:
    page.write_text(new, encoding="utf-8")
