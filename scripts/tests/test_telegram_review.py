"""Offline tests for the Telegram review of Shorts (no messages, no uploads).

Run: .venv-shorts\\Scripts\\python.exe -m unittest discover -s scripts/tests
"""

from __future__ import annotations

import json
import os
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

SCRIPTS_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(SCRIPTS_DIR))

import auto_shorts_scheduler as sched  # noqa: E402
import comment_buttons  # noqa: E402
import telegram_review as tg  # noqa: E402

CHAT = "1234567890"
META = {"title": "제목", "description": "본문\n출처: Tom's Hardware https://example.com/a", "comment": "c"}
QA_OK = {"passed": True, "pronunciationScore": 97, "fluencyScore": 95, "blockingReasons": []}


class Sandbox(unittest.TestCase):
    """Temporary folders plus a fake bot that records every call."""

    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name)
        self.calls: list[tuple[str, dict]] = []
        self.updates: list[dict] = []
        for patcher in (
            mock.patch.multiple(
                tg, VIDEOS_DIR=self.dir, ITEMS_DIR=self.dir / "items", INBOX=self.dir / "inbox",
                HISTORY_PATH=self.dir / "h.json", MARKET_STRIP_LISTENING=self.dir / "listening",
                credentials=mock.Mock(return_value=("t", CHAT)), api=mock.Mock(side_effect=self.fake_api),
            ),
            mock.patch.object(tg.time, "sleep"), mock.patch.object(comment_buttons, "RECORDS_DIR", self.dir / "replies"),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)

    def fake_api(self, method: str, payload: dict, video: Path | None = None, timeout: int = 30):
        self.calls.append((method, payload))
        if method == "getUpdates":
            return [u for u in self.updates if u["update_id"] >= payload.get("offset", 0)]
        return {"message_id": 77}

    def said(self) -> list[str]:
        return [p["text"] for m, p in self.calls if m == "sendMessage"]

    def video(self, name: str = "story-2026-12-24-a-ko.mp4") -> Path:
        mp4 = self.dir / name
        mp4.write_bytes(b"x")
        return mp4

    def press(self, action: str, key: str, update_id: int = 1, chat: str = CHAT) -> dict:
        return {"update_id": update_id, "callback_query": {
            "id": "q", "data": f"ais:{action}:{key}", "message": {"chat": {"id": int(chat)}}}}


class RequestTests(Sandbox):
    def test_video_is_sent_with_buttons_and_remembered_until_it_is_rendered_again(self) -> None:
        mp4 = self.video()
        item = tg.request_review(mp4, META, QA_OK)
        method, payload = self.calls[0]
        data = [b["callback_data"] for row in payload["reply_markup"]["inline_keyboard"] for b in row]
        self.assertEqual((method, [d.split(":")[1] for d in data]), ("sendVideo", ["ok", "now", "no"]))
        self.assertTrue(all(len(d.encode()) <= 64 for d in data), "Telegram rejects longer callback data")
        self.assertIn("Tom's Hardware", payload["caption"])
        self.assertEqual(tg.review_of(mp4)["status"], "waiting")
        os.utime(mp4, (1_800_000_000, 1_800_000_000))
        self.assertIsNone(tg.review_of(mp4))
        self.assertEqual(tg.tidy(), [])
        self.assertEqual(tg.load_item(item["id"])["status"], "replaced")

    def test_failed_send_leaves_no_record(self) -> None:
        mp4 = self.video()
        with mock.patch.object(tg, "api", side_effect=tg.TelegramError(0, "down")), self.assertRaises(tg.TelegramError):
            tg.request_review(mp4, META, QA_OK)
        self.assertIsNone(tg.review_of(mp4))


class PressTests(Sandbox):
    def setUp(self) -> None:
        super().setUp()
        self.item = tg.request_review(self.video(), META, QA_OK)
        self.calls.clear()

    def _handle(self, *updates: dict, waiting: list | None = None):
        report = {"actions": [], "waiting": waiting or [], "summary": ""}
        with mock.patch.object(sched, "run_autopilot", return_value=report) as run, mock.patch.object(
            sched, "is_locked", return_value=False
        ):
            for u in updates:
                tg.handle(u)
        return run, tg.load_item(self.item["id"])

    def test_approval_hands_only_that_video_to_the_autopilot(self) -> None:
        run, item = self._handle(self.press("ok", self.item["id"]), waiting=[f"{self.item['file']}: 간격 대기"])
        run.assert_called_once_with(only=self.item["file"])
        self.assertEqual((item["status"], item["now"]), ("approved", False))
        self.assertEqual(self.said(), ["✅ 승인했습니다. 아직 공개 전입니다.\n간격 대기"])

    def test_publish_now_is_remembered(self) -> None:
        self.assertTrue(self._handle(self.press("now", self.item["id"]))[1]["now"])

    def test_turning_down_never_reaches_the_autopilot_even_if_approval_follows(self) -> None:
        run, item = self._handle(self.press("no", self.item["id"], 1), self.press("ok", self.item["id"], 2))
        run.assert_not_called()
        self.assertEqual(item["status"], "rejected")

    def test_approval_can_be_cancelled_while_it_waits(self) -> None:
        item = self._handle(self.press("ok", self.item["id"], 1), self.press("no", self.item["id"], 2))[1]
        self.assertEqual(item["status"], "rejected")

    def test_strangers_unknown_videos_and_repeats_are_ignored(self) -> None:
        run, item = self._handle(self.press("ok", self.item["id"], chat="999"), self.press("ok", "0" * 12), self.press("ok", "../../x"))
        run.assert_not_called()
        self.assertEqual((item["status"], self.calls), ("waiting", []))
        same = self.press("ok", self.item["id"], 5)
        self.assertEqual(self._handle(same, same)[0].call_count, 1)

    def test_approval_during_another_run_is_kept_and_retried(self) -> None:
        with mock.patch.object(sched, "is_locked", return_value=True), mock.patch.object(sched, "run_autopilot") as run:
            tg.handle(self.press("ok", self.item["id"]))
            tg.publish(tg.load_item(self.item["id"]))
        run.assert_not_called()
        item = tg.load_item(self.item["id"])
        self.assertEqual((item["status"], len(self.said())), ("approved", 1))
        self.assertGreater(item["retryAt"], time.time())

    def test_failed_upload_is_reported_and_stays_approved(self) -> None:
        with mock.patch.object(sched, "is_locked", return_value=False), mock.patch.object(
            sched, "run_autopilot", side_effect=RuntimeError("boom")
        ):
            tg.handle(self.press("now", self.item["id"]))
        self.assertIn("공개하지 못했습니다", self.said()[0])
        self.assertEqual(tg.load_item(self.item["id"])["status"], "approved")


class SharedBotTests(Sandbox):
    """Market Strip reads the same bot, so its updates must survive our reading."""

    def test_updates_of_the_other_project_are_never_acknowledged(self) -> None:
        theirs = {"update_id": 11, "callback_query": {"id": "m", "data": "approve_now:vid_kr_1"}}
        briefing = {"update_id": 12, "message": {"text": "오늘 시황"}}
        self.updates = [self.press("ok", "a" * 12, 10), theirs, briefing, self.press("no", "b" * 12, 13)]
        reader = tg.Reader()
        self.assertEqual([u["update_id"] for u in reader.read()], [10, 13])
        self.assertEqual(reader.read(), [])
        self.updates.append(self.press("ok", "c" * 12, 14))
        self.assertEqual([u["update_id"] for u in reader.read()], [14])
        self.assertLessEqual(max(p.get("offset", 0) for m, p in self.calls if m == "getUpdates"), 11)

    def test_our_own_updates_are_acknowledged(self) -> None:
        self.updates = [self.press("ok", "a" * 12, 10), self.press("no", "b" * 12, 11)]
        reader = tg.Reader()
        reader.read()
        self.assertEqual(reader.offset, 12)

    def test_reading_never_changes_what_the_bot_delivers(self) -> None:
        tg.Reader().read()
        self.assertNotIn("allowed_updates", self.calls[0][1])

    def test_while_market_strip_listens_presses_come_from_the_folder(self) -> None:
        (self.dir / "listening").write_text("", encoding="utf-8")
        self.assertEqual(tg.Reader().read(), [])
        tg.INBOX.mkdir()
        (tg.INBOX / "5.json").write_text(json.dumps(self.press("ok", "a" * 12, 5)), encoding="utf-8")
        self.assertEqual([u["update_id"] for u in tg.Reader().read()], [5])
        self.assertEqual((list(tg.INBOX.iterdir()), self.calls), ([], []))

    def test_a_conflict_with_the_other_reader_is_waited_out(self) -> None:
        with mock.patch.object(tg, "api", side_effect=tg.TelegramError(409, "Conflict")):
            self.assertEqual(tg.Reader().read(), [])


class TidyTests(Sandbox):
    def test_one_reminder_in_the_day_and_none_at_night(self) -> None:
        item = tg.request_review(self.video(), META, QA_OK)
        at = lambda h: tg.dt.datetime(2027, 1, 5, h, 0, tzinfo=tg.KST).timestamp()  # noqa: E731
        item["sentAt"] = at(0)
        tg.save_item(item)
        self.calls.clear()
        tg.tidy(at(4))
        self.assertEqual(self.said(), [])
        tg.tidy(at(12))
        tg.tidy(at(13))
        self.assertEqual(len(self.said()), 1)

    def test_unanswered_video_is_dropped_and_published_one_is_closed(self) -> None:
        old, done = (tg.request_review(self.video(n), META, QA_OK) for n in ("a-ko.mp4", "b-ko.mp4"))
        (self.dir / "h.json").write_text(json.dumps([{"file": "C:/x/b-ko.mp4"}]), encoding="utf-8")
        self.assertEqual(tg.tidy(time.time() + tg.EXPIRE_SEC + 60), [])
        self.assertEqual([tg.load_item(i["id"])["status"] for i in (old, done)], ["expired", "published"])


class ChannelTests(Sandbox):
    def test_each_channel_has_its_own_history_and_daily_count(self) -> None:
        en, ko = (tg.request_review(self.video(n), META, QA_OK) for n in ("story-a-en.mp4", "story-a-ko.mp4"))
        (self.dir / "upload-history-en.json").write_text(json.dumps([{"file": "C:/x/story-a-en.mp4"}]), encoding="utf-8")
        self.assertEqual((tg.is_uploaded(en), tg.is_uploaded(ko)), (True, False))
        self.assertEqual((tg.asked_today("en"), tg.asked_today()), (1, 1))


class ListenTests(Sandbox):
    def test_a_press_is_handled_and_listening_ends_when_nothing_is_open(self) -> None:
        self.assertEqual(tg.listen(), 0)
        self.assertEqual(self.calls, [])
        item = tg.request_review(self.video(), META, QA_OK)
        self.updates = [self.press("no", item["id"], 9)]
        self.assertEqual(tg.listen(), 0)
        self.assertEqual(tg.load_item(item["id"])["status"], "rejected")

    def test_a_waiting_comment_alone_keeps_it_listening(self) -> None:
        comment_buttons.send("yt:1", "comment", "reply", "https://x")
        self.updates = [self.press("skip", comment_buttons.key_of("yt:1"), 9)]
        self.assertEqual(tg.listen(), 0)
        self.assertEqual(comment_buttons.load("yt:1")["status"], "skipped")


class ReviewGateTests(Sandbox):
    """The autopilot asks first and uploads only what was approved."""

    def _run(self, videos: list[str], reviews: dict | None = None, uploads: int = 0, spacing: float = 9.0,
             window: bool = True, qa: dict | None = None, story: bool = True, meanwhile=lambda: None, **kwargs):
        for i, name in enumerate(videos):
            mp4 = self.video(name)
            os.utime(mp4, (1_800_000_000 + i, 1_800_000_000 + i))
            if status := (reviews or {}).get(name):
                item = tg.request_review(mp4, META, QA_OK)
                item.update(status=status.removesuffix("!"), now=status.endswith("!"))
                tg.save_item(item)
        self.calls.clear()
        live = {"activeTitles": set(), "bookedDatesKst": set(), "futureScheduled": [], "liveById": {}}
        with mock.patch.multiple(
            sched, VIDEOS_DIR=self.dir, HISTORY_PATH=self.dir / "h.json", CONFIG_PATH=self.dir / "c.json",
            LOG_PATH=self.dir / "l.json", LOCK_PATH=self.dir / ".lock",
            fetch_live_channel_schedule=mock.Mock(return_value=live), in_publish_window=mock.Mock(return_value=window),
            count_uploads_today_kst=mock.Mock(return_value=uploads), hours_since_last_upload=mock.Mock(return_value=spacing),
            notify_windows_toast=mock.Mock(), story_ready=mock.Mock(return_value=story),
            make_story=mock.Mock(side_effect=lambda *_: meanwhile() or (False, "note")),
        ), mock.patch.object(sched.yt_mod, "get_youtube_service"), mock.patch.object(
            sched.yt_mod, "upload_video", return_value={"videoId": "x", "watchUrl": "https://y/x"}
        ) as upload, mock.patch.object(sched.qa_mod, "run_self_qa", return_value=qa or QA_OK):
            self.report = sched.run_autopilot(**kwargs)
            self.made = sched.make_story.call_count
        asked = [m for m, _ in self.calls].count("sendVideo")
        return asked, [c.kwargs["mp4_path"].name for c in upload.call_args_list]

    def test_finished_video_is_asked_about_and_not_uploaded(self) -> None:
        self.assertEqual(self._run(["a-ko.mp4", "b-ko.mp4"]), (1, []))

    def test_nothing_is_uploaded_when_telegram_is_down(self) -> None:
        with mock.patch.object(tg, "request_review", side_effect=tg.TelegramError(0, "down")):
            self.assertEqual(self._run(["a-ko.mp4"])[1], [])
        self.assertIn("텔레그램 전송 실패", self.report["summary"])

    def test_force_now_does_not_skip_the_review(self) -> None:
        self.assertEqual(self._run(["a-ko.mp4"], force_now=True)[1], [])

    def test_approved_video_goes_out_and_the_turned_down_one_does_not(self) -> None:
        got = self._run(["a-ko.mp4", "b-ko.mp4"], {"a-ko.mp4": "rejected", "b-ko.mp4": "approved"})
        self.assertEqual(got, (0, ["b-ko.mp4"]))
        self.assertIn("https://y/x", self.said()[0])
        self.assertFalse(any("X 초안" in t for t in self.said()))

    def test_approval_waits_for_the_slot_but_publish_now_does_not(self) -> None:
        for limits in ({"spacing": 1.0}, {"uploads": 2}, {"window": False}):
            with self.subTest(limits):
                self.assertEqual(self._run(["a-ko.mp4"], {"a-ko.mp4": "approved"}, **limits)[1], [])
                self.assertEqual(self._run(["b-ko.mp4"], {"b-ko.mp4": "approved!"}, **limits)[1], ["b-ko.mp4"])
                for f in self.dir.glob("*.mp4"):
                    f.unlink()

    def test_approval_taken_back_while_a_story_is_being_made_stops_the_upload(self) -> None:
        def take_back() -> None:
            item = tg.review_of(self.dir / "a-ko.mp4")
            item["status"] = "rejected"
            tg.save_item(item)

        self.assertEqual(self._run(["a-ko.mp4"], {"a-ko.mp4": "approved"}, story=False, meanwhile=take_back)[1], [])

    def test_a_setting_changed_during_a_run_is_kept(self) -> None:
        def switch_off() -> None:
            (self.dir / "c.json").write_text('{"enabled": false}', encoding="utf-8")

        self._run(["a-ko.mp4"], story=False, meanwhile=switch_off)
        saved = json.loads((self.dir / "c.json").read_text(encoding="utf-8"))
        self.assertEqual((saved["enabled"], saved["lastSummary"]), (False, self.report["summary"]))

    def test_no_more_videos_are_out_than_slots_left_today(self) -> None:
        names = ["a-ko.mp4", "b-ko.mp4", "c-ko.mp4"]
        self.assertEqual(self._run(names, {"a-ko.mp4": "waiting", "b-ko.mp4": "waiting"})[0], 0)
        self.assertEqual(self._run(names, {"a-ko.mp4": "waiting"}, uploads=1)[0], 0)
        self.assertEqual(self._run(["d-ko.mp4", "e-ko.mp4"], {"d-ko.mp4": "waiting"}, window=False)[0], 0)

    def test_handling_one_press_asks_about_and_publishes_nothing_else(self) -> None:
        reviews = {"a-ko.mp4": "approved", "b-ko.mp4": "approved"}
        self.assertEqual(self._run(["a-ko.mp4", "b-ko.mp4", "c-ko.mp4"], reviews, only="b-ko.mp4"), (0, ["b-ko.mp4"]))

    def test_a_story_is_made_before_the_older_queue_is_asked_about(self) -> None:
        self.assertEqual((self._run(["a-ko.mp4"], story=False)[0], self.made), (1, 1))

    def test_an_english_video_goes_to_the_english_channel_only(self) -> None:
        seen = []
        with mock.patch.object(sched.yt_mod, "use_channel", side_effect=seen.append):
            self.assertEqual(self._run(["story-a-en.mp4", "b-ko.mp4"], {"story-a-en.mp4": "approved"}, only="story-a-en.mp4"), (0, ["story-a-en.mp4"]))
            self.assertEqual(seen, ["en", "ko"])
        self.assertEqual(self.report["channel"], "en")
        self.assertIn("영어 채널", self.said()[0])
        self.assertIn("X 초안", self.said()[1])

    def test_old_english_cards_and_a_login_to_another_channel_publish_nothing(self) -> None:
        self.assertEqual(self._run(["guide-a-en.mp4"], lang="en"), (0, []))
        live = {"channelId": "UC-other", "channelTitle": "x"}
        with mock.patch.multiple(sched, VIDEOS_DIR=self.dir, HISTORY_PATH=self.dir / "h.json", CONFIG_PATH=self.dir / "c.json",
                                 LOG_PATH=self.dir / "l.json", LOCK_PATH=self.dir / ".lock", notify_owner=mock.Mock(),
                                 fetch_live_channel_schedule=mock.Mock(return_value=live)), mock.patch.object(
            sched.yt_mod, "get_youtube_service"
        ), mock.patch.object(sched.yt_mod, "upload_video") as upload:
            report = sched.run_autopilot(lang="en")
        upload.assert_not_called()
        self.assertIn("다른 채널", report["summary"])
        saved = json.loads((self.dir / "c.json").read_text(encoding="utf-8"))
        self.assertEqual((saved["authErrorEn"], saved.get("authError", False)), (True, False))

    def test_the_english_switch_stops_the_hourly_pass(self) -> None:
        (self.dir / "c.json").write_text('{"englishShorts": false}', encoding="utf-8")
        self.assertEqual(self._run(["story-a-en.mp4"], lang="en"), (0, []))

    def test_held_video_is_reported_once_and_a_listening_outage_is_not(self) -> None:
        held = {"passed": False, "blockingReasons": ["발음"], "gates": {"audioListeningAi": {"ran": True}}}
        self.assertEqual(self._run(["a-ko.mp4", "b-ko.mp4"], qa=held), (0, []))
        self.assertEqual(len(self.said()), 2)
        held["gates"]["audioListeningAi"]["ran"] = False
        self._run(["a-ko.mp4", "b-ko.mp4"], qa=held)
        self.assertEqual(self.said(), [])


if __name__ == "__main__":
    unittest.main()
