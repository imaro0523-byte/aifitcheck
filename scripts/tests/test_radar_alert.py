import datetime as dt
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import launch_scheduler as ls  # noqa: E402

MODEL = {"id": "openai/gpt-new", "name": "GPT New"}
PR = {"number": 9, "title": "chore(radar): new models", "url": ""}


class RadarAlertTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        for name in ("RADAR_SEEN_PATH", "LAST_RADAR_PATH"):
            patcher = mock.patch.object(ls, name, Path(tmp.name) / f"{name}.json")
            patcher.start()
            self.addCleanup(patcher.stop)

    def check(self, models=(), prs=(), at="2026-12-24 10:13:02 KST", shown=True):
        radar = {"checkedAt": at, "combined": list(models), "totalUntracked": len(models)}
        with (
            mock.patch.object(ls, "scan_big6_frontier_radar", return_value=radar),
            mock.patch.object(ls, "fetch_open_github_prs", return_value=list(prs)),
            mock.patch.object(ls, "send_windows_toast", return_value=shown) as toast,
        ):
            ls.run_radar_check(notify=True)
        return toast.call_args.args if toast.called else None

    def test_a_waiting_pr_is_not_called_a_new_model(self):
        title, message = self.check(prs=[PR])
        self.assertNotIn("신모델", title + message)
        self.assertIn("승인 대기 1건", title)

    def test_a_waiting_pr_is_mentioned_once_a_day(self):
        self.assertIsNotNone(self.check(prs=[PR]))
        self.assertIsNone(self.check(prs=[PR], at="2026-12-24 16:13:02 KST"))
        self.assertIsNotNone(self.check(prs=[PR], at="2026-12-25 04:13:02 KST"))

    def test_a_new_model_is_announced_once_even_after_a_pr_notice(self):
        self.check(prs=[PR])
        title, message = self.check(models=[MODEL], prs=[PR], at="2026-12-24 16:13:02 KST")
        self.assertIn("신모델 감지", title)
        self.assertIn("GPT New", message)
        self.assertIsNone(self.check(models=[MODEL], prs=[PR], at="2026-12-24 22:13:02 KST"))

    def test_nothing_new_stays_silent(self):
        self.assertIsNone(self.check())

    def test_an_alert_that_failed_to_show_is_tried_again(self):
        self.check(models=[MODEL], prs=[PR], shown=False)
        self.assertIn("신모델 감지", self.check(models=[MODEL], prs=[PR])[0])


class RadarAgeTests(unittest.TestCase):
    def test_an_old_model_that_was_only_edited_is_not_new(self):
        now = dt.datetime.now(dt.timezone.utc)
        ages = {"google/edited-old": 330, "google/opened-late": 30, "google/fresh": 1, "google/no-date": None}

        def answer(req, timeout=0):
            if "author=google" not in req.full_url:
                return io.BytesIO(b'{"data": []}' if "openrouter" in req.full_url else b"[]")
            rows = [{"id": i, "lastModified": now.isoformat(), "likes": 500, "downloads": 9000} for i in ages]
            for row in rows:
                if ages[row["id"]] is not None:
                    row["createdAt"] = (now - dt.timedelta(days=ages[row["id"]])).strftime("%Y-%m-%dT%H:%M:%S.000Z")
            return io.BytesIO(json.dumps(rows).encode())

        with mock.patch.object(ls.urllib.request, "urlopen", answer), mock.patch.object(ls, "query_windows_task", return_value={}):
            found = {m["id"] for m in ls.scan_big6_frontier_radar()["combined"]}
        self.assertEqual(found, {"google/opened-late", "google/fresh", "google/no-date"})


if __name__ == "__main__":
    unittest.main()
