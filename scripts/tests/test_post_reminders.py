"""Reminders for sites that only accept posts by a person: good hours, no spam, no ready-made text."""

import datetime as dt
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import launch_scheduler  # noqa: E402
import post_reminders as pr  # noqa: E402
import telegram_review as tg  # noqa: E402


def at(day: int, hour: int) -> dt.datetime:
    return dt.datetime(2027, 1, day, hour, 13, tzinfo=pr.KST)  # 4 January 2027 is a Monday


class ReminderTests(unittest.TestCase):
    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.api = mock.Mock(return_value={"message_id": 5})
        for patcher in (
            mock.patch.object(pr, "STATE_PATH", Path(tmp.name) / "r.json"),
            mock.patch.object(tg, "api", self.api), mock.patch.object(tg, "credentials", return_value=("t", "1")),
            mock.patch.object(launch_scheduler, "toggle_milestone"),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)

    def month(self) -> list[tuple[int, str]]:
        """What the radar task (04, 10, 16 and 22 o'clock) sends in January."""
        return [(d, k) for d in range(4, 32) for h in (4, 10, 16, 22) if (k := pr.send_due(at(d, h)))]

    def test_each_site_is_reminded_three_times_at_most_with_days_between(self):
        sent = self.month()
        self.assertEqual(sent[0], (4, "geeknews"))
        self.assertTrue(all(sum(k == s for _, k in sent) <= pr.MAX_REMINDERS for s in pr.SITES))
        self.assertEqual({k for _, k in sent}, set(pr.SITES))
        self.assertTrue(all(b - a >= pr.GAP_DAYS for (a, _), (b, _) in zip(sent, sent[1:])))

    def test_nothing_goes_out_at_night_or_on_a_weekend(self):
        self.assertEqual([pr.send_due(at(d, h)) for d, h in ((4, 4), (4, 22), (9, 10), (10, 22))], [None] * 4)

    def test_a_button_ends_the_reminders(self):
        pr.send_due(at(4, 10))
        self.assertTrue(pr.is_open(at(4, 11).timestamp()))
        data = self.api.call_args.args[1]["reply_markup"]["inline_keyboard"][0][0]["callback_data"]
        update = {"update_id": 1, "callback_query": {"id": "q", "data": data, "message": {"chat": {"id": 1}}}}
        tg.handle(update)
        calls = self.api.call_count
        tg.handle(update)
        self.assertLessEqual(self.api.call_count - calls, 1)  # only the press itself is answered again
        self.assertEqual(json.loads(pr.STATE_PATH.read_text(encoding="utf-8"))["geeknews"]["status"], "posted")
        self.assertFalse(pr.is_open(at(4, 11).timestamp()))
        launch_scheduler.toggle_milestone.assert_called_once_with("geeknews-launch", True)
        self.assertNotIn("geeknews", [k for _, k in self.month()])

    def test_a_message_that_was_not_sent_is_tried_again(self):
        self.api.side_effect = tg.TelegramError(0, "down")
        self.assertIsNone(pr.send_due(at(4, 10)))
        self.api.side_effect = None
        self.assertEqual(pr.send_due(at(5, 10)), "geeknews")

    def test_the_sheet_has_current_numbers_and_says_to_write_it_yourself(self):
        text = pr.message("hackernews", 1)
        devices = json.loads((pr.ROOT / "src/data/devices.json").read_text(encoding="utf-8"))
        self.assertIn(f"기기 {len(devices)}종", text)
        self.assertIn("직접 쓰기", text)


if __name__ == "__main__":
    unittest.main()
