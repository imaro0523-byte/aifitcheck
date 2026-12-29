"""Offline unit tests for scripts/traffic_report.py and scripts/publish_campaign_shorts.py."""

from __future__ import annotations

import datetime as dt
import json
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent.parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import publish_campaign_shorts as pub_mod  # noqa: E402
import traffic_report as tr_mod  # noqa: E402


class FakeAbacus:
    def __init__(self, data: dict[str, int]) -> None:
        self.namespace = "test-ns"
        self.data = data
        self.request_count = 0

    def get(self, key: str) -> int:
        self.request_count += 1
        return int(self.data.get(key, 0))


class TrafficReportTests(unittest.TestCase):
    def test_growth_metrics_compute_dod_wow_and_baseline(self) -> None:
        today = dt.date(2026, 12, 30)
        totals: dict[str, int] = {}
        # Prev 7 days (Dec 16..22): 100/day -> 700 total
        for i in range(14, 7, -1):
            totals[(today - dt.timedelta(days=i)).isoformat()] = 100
        # Last 7 days (Dec 23..29): 150/day -> 1050 total (+50.0% WoW)
        for i in range(7, 0, -1):
            totals[(today - dt.timedelta(days=i)).isoformat()] = 150
        totals["2026-12-28"] = 120
        totals["2026-12-29"] = 180
        totals["2026-12-30"] = 45

        baseline = {"recordedAtDate": "2026-12-29", "sampleDays": 13, "dailyAvg": 120.0}
        g = tr_mod.compute_growth_metrics(totals, "2026-12-30", baseline)
        self.assertEqual(g["todayVisits"], 45)
        self.assertEqual(g["yesterdayVisits"], 180)
        self.assertEqual(g["dayOverDayPct"], 50.0)
        self.assertEqual(g["last7DaysSum"], 1050)
        self.assertEqual(g["prev7DaysSum"], 700)
        self.assertEqual(g["weekOverWeekPct"], 50.0)
        self.assertEqual(g["yesterdayVsBaselinePct"], 50.0)

    def test_collect_traffic_report_caches_finalized_days_and_writes_html(self) -> None:
        today = dt.datetime.now(dt.timezone.utc).date()
        yday = (today - dt.timedelta(days=1)).isoformat()
        old = (today - dt.timedelta(days=4)).isoformat()

        fake_data = {
            "total": 4000,
            f"day-{today.isoformat()}": 55,
            f"day-{yday}": 210,
            f"day-{old}": 140,
            f"d-{today.isoformat()}-ch-youtube": 14,
            f"d-{today.isoformat()}-ch-threads": 9,
            f"d-{today.isoformat()}-sec-mac": 18,
            f"d-{today.isoformat()}-camp-device_fit_ko": 12,
            f"d-{today.isoformat()}-clip-mini": 11,
        }

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            client1 = FakeAbacus(fake_data)
            rep1 = tr_mod.collect_traffic_report(
                days=7,
                attribution_days=5,
                data_root=root,
                abacus_client=client1,
                skip_external_social=True,
            )
            self.assertEqual(rep1["site"]["totalVisits"], 4000)
            self.assertEqual(rep1["site"]["snsVisits7d"], 23)
            self.assertEqual(rep1["site"]["attribution7d"]["clips"]["mini"], 11)
            self.assertTrue((root / "promo-kits" / "traffic-history.json").exists())
            self.assertTrue((root / "promo-kits" / "traffic-dashboard.html").exists())
            html_out = (root / "promo-kits" / "traffic-dashboard.html").read_text(encoding="utf-8")
            self.assertIn("AISpecLab", html_out)
            self.assertIn("youtube", html_out)

            # Second run should make far fewer Abacus requests because finalized days are cached.
            client2 = FakeAbacus(fake_data)
            tr_mod.collect_traffic_report(
                days=7,
                attribution_days=5,
                data_root=root,
                abacus_client=client2,
                skip_external_social=True,
            )
            self.assertLess(client2.request_count, client1.request_count)

            msg = tr_mod.format_telegram_summary(rep1)
            self.assertIn("AISpecLab 일일 유입·성장 리포트", msg)
            self.assertIn("youtube 14", msg)

    def test_campaign_queue_slots_avoid_collisions_and_respect_lang_hours(self) -> None:
        now_kst = dt.datetime(2026, 12, 30, 1, 0, tzinfo=pub_mod.KST)
        taken: set[str] = set()
        s_ko1 = pub_mod.next_free_slot_kst(taken, lang="ko", min_dt_kst=now_kst)
        s_en1 = pub_mod.next_free_slot_kst(taken, lang="en", min_dt_kst=now_kst)
        s_ko2 = pub_mod.next_free_slot_kst(taken, lang="ko", min_dt_kst=now_kst)
        self.assertEqual(s_ko1.hour, 18)
        self.assertEqual(s_en1.hour, 23)
        self.assertEqual(s_ko2.hour, 18)
        self.assertEqual((s_ko2.date() - s_ko1.date()).days, 1)

    def test_campaign_catalog_titles_fit_youtube_100_char_cap(self) -> None:
        ids = set()
        for item in pub_mod.CAMPAIGN_CATALOG:
            self.assertNotIn(item["id"], ids)
            ids.add(item["id"])
            self.assertLessEqual(len(item["title"]), 100, item["id"])
            self.assertIn(item["lang"], ("ko", "en"))


if __name__ == "__main__":
    unittest.main()
