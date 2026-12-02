import csv
import tempfile
import unittest
from pathlib import Path
from collector import HISTORY, roster
from source_probe import parse
from period_engine import period, validate, save_verified, load, METRIC

def fixture(d, rb, sb, nick="test", source="fixture"):
    stamp=d+"T04:15:00+01:00"
    return {"schema":1,"date":d,"source":source,"metric":METRIC,
            "collected_at":stamp,"roster":[nick],
            "records":[{"nick":nick,"rb":rb,"sb":sb,"observed_at":stamp}]}

class Engine(unittest.TestCase):
    def test_exact_windows(self):
        rows=[fixture("2026-11-01",10,20),fixture("2026-11-17",20,30),
              fixture("2026-11-24",25,40),fixture("2026-11-30",29,49),
              fixture("2026-12-01",30,50)]
        for mode,expected in [("1",2),("7",15),("14",30),("30",50),("all",50)]:
            self.assertEqual(period(rows,mode)["total"]["sum"],expected)
        self.assertEqual(period(rows,"custom","2026-11-24","2026-11-30")["total"]["sum"],13)
        self.assertEqual(period(rows,"month")["status"],"missing_boundary")
        self.assertEqual(period(rows,"month",end="2026-11-30")["total"]["sum"],48)
    def test_missing(self):
        self.assertEqual(period([],"7")["status"],"no_data")
        self.assertEqual(period([fixture("2026-12-01",1,2)],"7")["status"],"missing_boundary")
    def test_reset(self):
        rows=[fixture("2026-11-30",10,20),fixture("2026-12-01",9,25)]
        self.assertIsNone(period(rows,"1")["rows"][0]["rb"])
        self.assertIsNone(period(rows,"1")["total"]["sum"])
        self.assertEqual(period(rows,"1")["sb"]["sum"],5)
    def test_member_change(self):
        rows=[fixture("2026-11-30",10,20,"old"),fixture("2026-12-01",15,25,"new")]
        self.assertTrue(all(r["total"] is None for r in period(rows,"1")["rows"]))
    def test_source_change(self):
        rows=[fixture("2026-11-30",10,20),fixture("2026-12-01",15,25,source="other")]
        self.assertEqual(period(rows,"1")["status"],"incompatible_sources")
    def test_stale_and_duplicates(self):
        a=fixture("2026-12-01",1,2)
        a["records"][0]["observed_at"]="2026-11-29T04:15:00+01:00"
        with self.assertRaises(ValueError): validate(a)
        a=fixture("2026-12-01",1,2)
        a["records"].append(a["records"][0].copy())
        with self.assertRaises(ValueError): validate(a)
    def test_no_overwrite(self):
        with tempfile.TemporaryDirectory() as d:
            a=fixture("2026-12-01",1,2)
            save_verified(a,d)
            save_verified(a,d)
            with self.assertRaises(ValueError): save_verified(fixture("2026-12-01",3,4),d)
            self.assertEqual(load(d),[a])
    def test_json(self):
        a={"stats":{"nick":"test","last_stat":"2026-12-01 01:00:00","r":{"mission":0},"s":{"mission":12}}}
        self.assertEqual(parse(a,"test")["sb"],12)
        self.assertFalse(parse(a,"test")["timezone_known"])
        with self.assertRaises(ValueError): parse(a,"other")
    def test_real_history_readonly(self):
        with HISTORY.open(encoding="utf-8-sig",newline="") as f:
            rows=list(csv.DictReader(f))
        dates=sorted({r["дата"] for r in rows if not r["проверка_от"]})
        a,b=[{r["игрок"].casefold():r for r in rows if r["дата"]==d and not r["проверка_от"]} for d in dates[-2:]]
        shared=set(a)&set(b)
        for key in ("РБ_бои","СБ_бои"):
            self.assertTrue(all(int(b[n][key])>=int(a[n][key]) for n in shared))
        print("Verified real historical comparison:",len(shared),sum(int(b[n]["РБ_бои"])-int(a[n]["РБ_бои"]) for n in shared),sum(int(b[n]["СБ_бои"])-int(a[n]["СБ_бои"]) for n in shared))
        self.assertEqual(len(roster()[1]),len(b))

if __name__=="__main__":
    unittest.main()
