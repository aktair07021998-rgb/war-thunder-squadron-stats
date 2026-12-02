import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError

import collector
from collector import parse, read_counters
from period_engine import load


def column(css, *values):
    cells = "".join(f"<li>{value}</li>" for value in values)
    return f'<ul class="user-stat__list {css}">{cells}</ul>'


def profile(*columns):
    return (
        '<li class="user-profile__data-nick">TestPilot</li>'
        '<div class="user-profile__stat user-stat">'
        '<div class="user-stat__list-row user-stat__list-row--with-head">'
        + "".join(columns) + "</div></div>"
    )


LABELS = column("user-stat__list--titles", "Statistics", "Victories", "Completed missions")
RB = column("historyFightTab", "Realistic battles", "190", "706")
SB = column("simulationFightTab", "Simulation battles", "13337", "26,408")


class OfficialProfile(unittest.TestCase):
    def test_reads_overview_with_vehicle_tabs_present(self):
        vehicles = (
            '<div class="user-profile__stat user-stat user-stat--tabs">'
            '<div class="user-stat__list-row">'
            + column("user-stat__list--titles", "Air battles", "Air battles in fighters")
            + column("historyFightTab", "57", "54")
            + column("simulationFightTab", "37", "30")
            + "</div></div>"
        )
        arcade = column("arcadeFightTab", "Arcade battles", "887", "1793")
        html = profile(LABELS, arcade, RB, SB) + vehicles
        self.assertEqual(parse(html, "TestPilot"), [706, 26408])

    def test_follows_labels_when_rows_and_columns_move(self):
        titles = column("", "Statistics", "<span>Completed missions</span>", "Victories")
        rb = column("", "Realistic battles", "0", "0")
        sb = column("", "Simulation battles", "26&#8239;408", "13337")
        self.assertEqual(parse(profile(sb, titles, rb), "testpilot"), [0, 26408])

    def test_rejects_missing_or_ambiguous_measurements(self):
        for html in (
            profile(LABELS.replace("Completed missions", "Deaths"), RB, SB),
            profile(LABELS.replace("Victories", "Completed missions"), RB, SB),
            profile(LABELS, RB, RB, SB),
            profile(LABELS, RB),
            profile(LABELS, RB, SB.replace("<li>13337</li>", "")),
            profile(LABELS, RB, SB.replace("26,408", "N/A")),
            profile(LABELS, RB, SB.replace("26,408", "26.4K")),
            profile(LABELS, RB, SB) + profile(LABELS, RB, SB).split("</li>", 1)[1],
        ):
            with self.subTest(html=html), self.assertRaises(ValueError):
                parse(html, "TestPilot")

    def test_checks_identity_and_historical_floor(self):
        html = profile(LABELS, RB, SB)
        with self.assertRaisesRegex(ValueError, "identity"):
            parse(html, "OtherPilot")
        row = {"игрок": "TestPilot", "РБ_бои": "707", "СБ_бои": "26408"}
        with self.assertRaisesRegex(ValueError, "below recorded baseline"):
            read_counters(html, row)


class DailyArchive(unittest.TestCase):
    def collect(self, root, names, profiles):
        rows = [{"игрок": nick, "РБ_бои": "0", "СБ_бои": "0"} for nick in names]
        replies = ["User-agent: *\nAllow: /", *profiles]
        with (
            patch.object(collector, "roster", return_value=("2026-12-01", rows)),
            patch.object(collector, "fetch", side_effect=replies) as fetch,
            patch.object(collector, "datetime", wraps=datetime) as clock,
            patch.object(collector.time, "sleep"),
            patch.object(collector, "DIAGNOSTIC", root / "probe.json"),
            redirect_stdout(io.StringIO()),
        ):
            clock.now.return_value = datetime(2026, 12, 2, 12, 0, tzinfo=timezone.utc)
            status = collector.main(["--snapshot-dir", str(root / "days")])
        report = json.loads((root / "probe.json").read_text(encoding="utf-8"))
        return status, fetch.call_count, report

    def test_complete_run_is_readable_by_period_engine(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            html = profile(LABELS, RB, SB)
            names = ["TestPilot", "SecondPilot"]
            status, _, report = self.collect(root, names, [html, html.replace(names[0], names[1])])
            self.assertEqual(status, 0)
            self.assertTrue(report["complete"])
            snapshot, = load(root / "days")
            self.assertEqual(snapshot["roster"], names)
            self.assertEqual([r["sb"] for r in snapshot["records"]], [26408, 26408])

    def test_challenge_after_first_member_leaves_no_daily_record(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            challenge = HTTPError("https://warthunder.com/", 403, "Forbidden",
                                  {"cf-mitigated": "challenge"}, None)
            status, calls, report = self.collect(
                root, ["TestPilot", "SecondPilot", "ThirdPilot"], [profile(LABELS, RB, SB), challenge]
            )
            self.assertEqual(status, 1)
            self.assertEqual(calls, 3)  # robots.txt and two profiles
            self.assertEqual([r["nick"] for r in report["records"]], ["TestPilot"])
            self.assertEqual(report["errors"][0]["reason"], "cloudflare_challenge")
            self.assertFalse(report["complete"])
            self.assertFalse((root / "days").exists())


if __name__ == "__main__":
    unittest.main()
