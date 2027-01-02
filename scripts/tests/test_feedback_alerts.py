"""New comments and listing changes reach the owner once, in the daytime, and nothing is posted by itself."""

import datetime as dt
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import comment_buttons as btn  # noqa: E402
import feedback_triage as ft  # noqa: E402

NOON = dt.datetime(2027, 1, 1, 12, tzinfo=ft.KST)
NIGHT = dt.datetime(2027, 1, 1, 4, tzinfo=ft.KST)


def comment(**over) -> dict:
    return {"id": "yt:1", "source": "youtube", "externalId": "1", "createdAt": dt.datetime.now(dt.timezone.utc).isoformat(),
            "sourceLabel": "YouTube 댓글", "author": "a", "text": "좋아요", "contextUrl": "https://x", "draftReply": "고맙습니다",
            "verdict": "question_or_thanks", "ownerStatus": "new", "replyStatus": "pending", "canAutoReply": True, "needsReply": True, "checkVersion": ft.CHECK_VERSION,
            "review": {"passed": True, "claims": [], "problems": []}, **over}


class Sandbox(unittest.TestCase):
    """Telegram and the files are replaced, so a test never reaches the owner or a real comment."""

    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.telegram_works, self.calls = True, []
        for patcher in (
            mock.patch.object(btn, "RECORDS_DIR", Path(tmp.name) / "replies"),
            mock.patch.multiple(ft, INBOX_DIR=Path(tmp.name), INBOX_PATH=Path(tmp.name) / "inbox.json"),
            mock.patch.multiple(ft.tg_mod, credentials=mock.Mock(return_value=("t", "1")), api=mock.Mock(side_effect=self.fake_api)),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)

    def fake_api(self, method: str, payload: dict, **_):
        self.calls.append((method, payload))
        if not self.telegram_works:
            raise ft.tg_mod.TelegramError(0, "down")
        return {"message_id": 7}

    def send(self, inbox: dict, now: dt.datetime = NOON, ok: bool = True) -> list[str]:
        self.telegram_works, before = ok, len(self.calls)
        ft.notify_owner(inbox, now)
        self.telegram_works = True
        return [p["text"] for m, p in self.calls[before:] if m == "sendMessage"]


class NotifyTests(Sandbox):
    def test_a_comment_is_sent_once(self):
        inbox = {"items": [comment()]}
        self.assertIn("고맙습니다", self.send(inbox)[0])
        self.assertEqual(self.send(inbox), [])

    def test_night_and_failed_messages_wait(self):
        inbox = {"items": [comment()], "alerts": ["목록 변경"]}
        self.assertEqual(self.send(inbox, NIGHT), [])
        self.send(inbox, ok=False)
        self.assertEqual(len(self.send(inbox)), 2)
        self.assertEqual(inbox["alerts"], [])

    def test_an_insult_gets_no_reply_suggestion(self):
        text = self.send({"items": [comment(verdict="spam_or_troll")]})[0]
        self.assertIn("필요 없는", text)
        self.assertNotIn("고맙습니다", text)

    def test_comments_without_need_for_a_reply_come_in_one_short_message(self):
        inbox = {"items": [comment(id=f"yt:{i}", text=f"ㅋㅋ{i}", needsReply=False) for i in range(3)]}
        texts = self.send(inbox)
        self.assertEqual(len(texts), 1)
        self.assertTrue(all(f"ㅋㅋ{i}" in texts[0] for i in range(3)))
        self.assertFalse(any("reply_markup" in p for _, p in self.calls))
        self.assertEqual(self.send(inbox), [])

    def test_handled_comments_stay_silent(self):
        self.assertEqual(self.send({"items": [comment(replyStatus="replied"), comment(ownerStatus="ignored")]}), [])

    def test_a_comment_told_without_a_button_comes_again_once_it_can_be_answered(self):
        inbox = {"items": [comment(canAutoReply=False)]}
        self.assertIn("직접", self.send(inbox)[0])
        self.assertEqual(self.send(inbox), [])
        inbox["items"][0].update(canAutoReply=True, mention="@u ")
        self.assertIn("답글 초안: @u 고맙습니다", self.send(inbox)[0])
        self.assertEqual(btn.load("yt:1")["reply"], "@u 고맙습니다")
        self.assertEqual(self.send(inbox), [])
        self.assertEqual(self.send({"items": [comment(id="yt:2", notifiedAt="x", createdAt="2026-01-01T00:00:00Z")]}), [])


class CheckTests(Sandbox):
    """Experts read the replies, so only a checked one may be posted with a press."""

    CLAIM = {"claim": "소프트웨어로 해제", "type": "stated", "quote": "through software alone"}

    def buttons(self) -> int:
        return sum("reply_markup" in p and bool(p["reply_markup"]["inline_keyboard"]) for m, p in self.calls if m == "sendMessage")

    def test_the_owner_sees_what_the_reply_rests_on(self):
        text = self.send({"items": [comment(review={"passed": True, "claims": [self.CLAIM], "problems": []})]})[0]
        self.assertIn("through software alone", text)
        self.assertEqual(self.buttons(), 1)

    def test_looked_up_facts_name_their_page(self):
        claims = [{**self.CLAIM, "url": "https://www.nvidia.com/a"}, {**self.CLAIM, "type": "derived", "url": "https://www.nvidia.com/a"}]
        text = ft.review_text({"passed": True, "claims": claims, "problems": []})
        self.assertIn("nvidia.com: “through", text)
        self.assertIn("nvidia.com에서 추론", text)
        self.assertEqual(text.count("https://www.nvidia.com/a"), 1)

    def test_no_button_without_a_passed_check(self):
        failed = comment(review={"passed": False, "claims": [], "problems": ["원문에 없음"]})
        old = comment(id="yt:2")
        del old["review"]
        texts = self.send({"items": [failed, old]})
        self.assertIn("원문에 없음", texts[0])
        self.assertTrue(all("그대로 올리지 말고" in t for t in texts))
        self.assertEqual(self.buttons(), 0)

    def test_a_check_that_breaks_never_passes(self):
        for run in (mock.Mock(side_effect=TimeoutError()), mock.Mock(return_value=mock.Mock(stdout="{}"))):
            with mock.patch.object(ft.subprocess, "run", run):
                self.assertFalse(ft.evaluate_item(comment(), "")["review"]["passed"])

    def test_the_writer_gets_the_post_and_its_article(self):
        answer = {"verdict": "question_or_thanks", "draftReply": "네", "review": {"passed": True, "claims": [], "problems": []}}
        with mock.patch.object(ft.subprocess, "run", return_value=mock.Mock(stdout=json.dumps(answer))) as run:
            ft.evaluate_item(comment(postText="제목\n\n출처: Wccftech (https://wccftech.com/a-b/)\n사진 https://x.org/p"), "")
        asked = json.loads(run.call_args.kwargs["input"])
        self.assertEqual(asked["sourceUrl"], "https://wccftech.com/a-b/")
        self.assertIn("제목", asked["post"])

    def sync(self, fetched: list[dict], meanwhile=lambda: None) -> mock.Mock:
        def check(*_):
            meanwhile()
            return {"draftReply": "새 답글", "verdict": "question_or_thanks", "needsReply": True, "checkVersion": ft.CHECK_VERSION,
                    "review": {"passed": True, "claims": [], "problems": []}}

        empty = mock.Mock(return_value=([], "ok"))
        with mock.patch.multiple(
            ft, fetch_youtube_comments=mock.Mock(side_effect=[(fetched, "ok"), ([], "ok")]), fetch_instagram_comments=empty,
            fetch_threads_replies=empty,
            fetch_bluesky_replies=empty, fetch_github_issues=empty, fetch_devto_comments=empty, fetch_hn_mentions=empty, fetch_web_mentions=empty,
            check_listing_requests=mock.Mock(return_value=({}, [], "ok")), check_medium_rss=mock.Mock(return_value="ok"),
            load_config=mock.Mock(return_value=dict(ft.DEFAULT_CONFIG)), evaluate_item=mock.Mock(side_effect=check),
        ):
            ft.sync_all_feedback()
            return ft.evaluate_item

    def test_an_unchecked_draft_is_written_again_once_and_a_withdrawn_button_returns(self):
        old = comment(notifiedAt="x")
        old["checkVersion"] = 1
        ft.save_inbox({"items": [old]})
        btn.save({"id": btn.key_of("yt:1"), "status": "withdrawn"})
        raw = {**comment(), "alreadyRepliedRemote": False}
        self.assertEqual(self.sync([raw]).call_count, 1)
        self.assertEqual(self.sync([raw]).call_count, 0)
        inbox = ft.load_inbox()
        self.assertIn("새 답글", self.send(inbox)[0])
        self.assertEqual(btn.load("yt:1")["status"], "waiting")

    def test_a_long_check_keeps_the_owners_decision_and_leaves_the_rest_for_later(self):
        ft.save_inbox({"items": [comment(id="yt:0")]})
        decide = lambda: ft.save_inbox({"items": [comment(id="yt:0", ownerStatus="done")]})  # noqa: E731
        raws = [{**comment(id=f"yt:{i}"), "alreadyRepliedRemote": False} for i in range(ft.MAX_CHECKS_PER_SYNC + 3)]
        self.sync(raws, decide)
        items = {i["id"]: i for i in ft.load_inbox()["items"]}
        self.assertEqual(items["yt:0"]["ownerStatus"], "done")
        self.assertEqual(len(items), 1 + ft.MAX_CHECKS_PER_SYNC)


class ButtonTests(Sandbox):
    def setUp(self) -> None:
        super().setUp()
        self.inbox = {"items": [comment()]}
        self.send(self.inbox)
        ft.save_inbox(self.inbox)
        self.poster = mock.Mock(return_value="r1")
        patcher = mock.patch.dict(ft.SENDERS, {"youtube": self.poster})
        patcher.start()
        self.addCleanup(patcher.stop)

    def press(self, button: int, chat: int = 1) -> str:
        """Press the real button through the listener and return the last thing the owner was told."""
        data = self.calls[0][1]["reply_markup"]["inline_keyboard"][0][button]["callback_data"]
        self.assertLessEqual(len(data.encode()), 64)
        ft.tg_mod.handle({"update_id": 1, "callback_query": {"id": "q", "data": data, "message": {"chat": {"id": chat}}}})
        return [p["text"] for m, p in self.calls if m == "sendMessage"][-1]

    def test_the_shown_reply_is_posted_once(self):
        self.assertTrue(btn.is_open())
        self.assertIn("✅", self.press(0))
        self.press(0)
        self.assertEqual([c.args[1] for c in self.poster.call_args_list], ["고맙습니다"])
        self.assertEqual(ft.load_inbox()["items"][0]["replyStatus"], "replied")
        self.assertFalse(btn.is_open())

    def test_skip_and_strangers_post_nothing(self):
        self.press(0, chat=999)
        self.press(1)
        self.press(0)
        self.poster.assert_not_called()
        ft.apply_presses(self.inbox)
        self.assertEqual(self.inbox["items"][0]["ownerStatus"], "ignored")

    def test_a_refusal_can_be_tried_again(self):
        self.poster.side_effect = ft.social_mod.SocialError("HTTP 400: no", http_status=400)
        self.assertIn("올리지 못했습니다", self.press(0))
        self.poster.side_effect = None
        self.assertIn("올렸습니다", self.press(0))

    def test_an_unclear_result_is_never_sent_again(self):
        self.poster.side_effect = TimeoutError("slow")
        self.assertIn("알 수 없습니다", self.press(0))
        self.press(0)
        with self.assertRaises(ft.ReplyUncertain):  # Creator Studio is stopped as well
            ft.post_reply("yt:1", "다시")
        self.assertEqual(self.poster.call_count, 1)

    def test_a_sync_that_ran_during_the_press_keeps_the_result(self):
        self.press(0)
        ft.apply_presses(self.inbox)  # loaded before the press
        self.assertEqual(self.inbox["items"][0]["replyStatus"], "replied")

    def test_a_button_is_taken_back_when_no_reply_is_needed_after_all(self):
        self.inbox["items"][0]["needsReply"] = False
        ft.apply_presses(self.inbox)
        self.assertEqual((btn.load("yt:1")["status"], self.calls[-1][0]), ("withdrawn", "editMessageReplyMarkup"))
        self.press(0)
        self.poster.assert_not_called()

    def test_buttons_go_away_when_it_was_answered_elsewhere_or_after_three_days(self):
        self.inbox["items"][0]["replyStatus"] = "replied"
        ft.apply_presses(self.inbox)
        self.assertEqual((btn.load("yt:1")["status"], self.calls[-1][0]), ("answered", "editMessageReplyMarkup"))
        self.send({"items": [comment(id="yt:9")]})
        self.assertFalse(btn.is_open(dt.datetime.now().timestamp() + btn.LISTEN_SEC + 60))
        self.assertEqual(btn.load("yt:9")["status"], "expired")


class InstagramTests(unittest.TestCase):
    CREDS = {"accessToken": "k", "userId": "1", "username": "aispeclab", "apiVersion": "v1", "apiMode": "unified"}

    def fetch(self, comments: list[dict], may_reply: bool = False):
        posts = [{"id": "p1", "caption": "제목\n\n본문", "permalink": "https://ig/p1", "comments_count": 1}, {"id": "p2", "comments_count": 0}]
        granted = [{"permission": "instagram_manage_comments", "status": "granted" if may_reply else "declined"}]
        answers = lambda url, **_: {"data": granted if "permissions" in url else comments if "/p1/comments" in url else posts}  # noqa: E731
        with mock.patch.object(ft.social_mod, "http_json", side_effect=answers) as http:
            items, status = ft.fetch_instagram_comments(self.CREDS)
        self.assertEqual(http.call_count, 3)  # a post without comments is not asked about
        self.assertTrue(all(c.kwargs.get("method", "GET") == "GET" for c in http.call_args_list))
        return items, status

    def test_comments_and_replies_come_with_what_was_said_before(self):
        replies = {"data": [{"id": "c2", "text": "풀칩 아님?", "timestamp": "2"}]}
        items, status = self.fetch([{"id": "c1", "text": "1660Ti도?", "timestamp": "1", "replies": replies}])
        self.assertEqual([i["id"] for i in items], ["ig:c1", "ig:c2"])
        self.assertIn("1660Ti도?", items[1]["threadBefore"])
        self.assertNotIn("1660Ti도?", items[1]["postText"])  # a stranger's words are no source
        self.assertEqual(items[0]["contextTitle"], "제목")
        self.assertIn("2건", status)

    def test_our_own_reply_is_skipped_and_closes_the_comment(self):
        replies = {"data": [{"id": "c2", "text": "네", "timestamp": "2", "username": "aispeclab"}]}
        items, _ = self.fetch([{"id": "c1", "text": "되나요", "timestamp": "1", "username": "u", "replies": replies}])
        self.assertEqual([(i["id"], i["alreadyRepliedRemote"]) for i in items], [("ig:c1", True)])

    def test_a_reply_goes_under_the_top_comment_and_names_the_person(self):
        replies = {"data": [
            {"id": "c2", "text": "풀칩 아님?", "timestamp": "2", "username": "b"}, {"id": "c3", "text": "가능", "timestamp": "3", "username": "c"},
            {"id": "c4", "text": "@b 맞아요", "timestamp": "4", "username": "aispeclab"},
        ]}
        items, _ = self.fetch([{"id": "c1", "text": "되나요", "timestamp": "1", "username": "a", "replies": replies}], may_reply=True)
        self.assertEqual([(i["id"], i["externalId"], i["mention"], i["alreadyRepliedRemote"]) for i in items],
                         [("ig:c1", "c1", "", False), ("ig:c2", "c1", "@b ", True), ("ig:c3", "c1", "@c ", False)])
        self.assertTrue(all(i["canAutoReply"] for i in items))
        with mock.patch.object(ft.social_mod, "http_json", return_value={"id": "n"}) as http, \
                mock.patch.object(ft.social_mod, "load_credentials", return_value=self.CREDS):
            ft.send_instagram_reply(items[2], "@c 네")
        self.assertTrue(http.call_args.args[0].endswith("/v1/c1/replies"))
        self.assertEqual((http.call_args.kwargs["method"], http.call_args.kwargs["form_data"]), ("POST", {"message": "@c 네"}))

    def test_a_failure_or_missing_key_does_not_stop_the_other_channels(self):
        self.assertIn("키 없음", ft.fetch_instagram_comments({"accessToken": "", "userId": ""})[1])
        with mock.patch.object(ft.social_mod, "http_json", side_effect=RuntimeError("down")):
            self.assertEqual(ft.fetch_instagram_comments(self.CREDS), ([], "조회 실패: down"))


class ThreadsTests(unittest.TestCase):
    CREDS = {"accessToken": "k", "userId": "1", "username": "aispeclab"}

    def test_replies_by_others_come_with_the_article_of_the_short(self):
        posts = [{"id": "p1", "text": "제목\n\n출처: Wccftech\n", "has_replies": True}, {"id": "p2", "has_replies": False}]
        rows = [
            {"id": "r3", "text": "네", "timestamp": "3", "is_reply_owned_by_me": True, "replied_to": {"id": "r2"}},
            {"id": "r1", "text": "우리 링크", "timestamp": "1", "is_reply_owned_by_me": True, "replied_to": {"id": "p1"}},
            {"id": "r2", "text": "되나요", "timestamp": "2", "username": "a", "replied_to": {"id": "p1"}},
            {"id": "r4", "text": "저는요?", "timestamp": "4", "username": "b", "replied_to": {"id": "r3"}, "permalink": "https://t/r4"},
        ]
        answers = lambda url, **_: {"data": rows if "/p1/conversation" in url else posts}  # noqa: E731
        with tempfile.TemporaryDirectory() as d, mock.patch.object(ft, "ROOT", Path(d)), \
                mock.patch.object(ft.social_mod, "http_json", side_effect=answers) as http:
            (Path(d) / "shorts-videos").mkdir()
            (Path(d) / "shorts-scripts" / "stories").mkdir(parents=True)
            (Path(d) / "shorts-videos" / "social-history.json").write_text(json.dumps([{"mediaId": "p1", "stem": "s"}]), encoding="utf-8")
            story = {"beats": [{"narration": "대본"}], "source": {"name": "Wccftech", "url": "https://wccftech.com/x/"}}
            (Path(d) / "shorts-scripts" / "stories" / "s.json").write_text(json.dumps(story), encoding="utf-8")
            items, _ = ft.fetch_threads_replies(self.CREDS)
        self.assertEqual(http.call_count, 2)
        self.assertEqual([(i["id"], i["externalId"], i["alreadyRepliedRemote"]) for i in items], [("th:r2", "r2", True), ("th:r4", "r4", False)])
        self.assertIn("대본", items[0]["postText"])
        with mock.patch.object(ft.subprocess, "run", side_effect=TimeoutError()) as run:
            ft.evaluate_item(items[0], "")
        self.assertEqual(json.loads(run.call_args.kwargs["input"])["sourceUrl"], "https://wccftech.com/x/")

    def reply(self, *results):
        with mock.patch.object(ft.social_mod, "load_credentials", return_value=self.CREDS), \
                mock.patch.object(ft.social_mod, "http_json", side_effect=results) as http:
            try:
                return ft.send_threads_reply({"externalId": "r4"}, "답"), http
            except Exception as exc:  # noqa: BLE001
                return exc, http

    def test_a_reply_is_made_and_then_published(self):
        result, http = self.reply({"id": "d"}, {"status": "FINISHED"}, {"id": "n"})
        self.assertEqual(result, "n")
        self.assertEqual(http.call_args_list[0].kwargs["form_data"], {"media_type": "TEXT", "text": "답", "reply_to_id": "r4"})
        self.assertEqual(http.call_args_list[2].kwargs["form_data"], {"creation_id": "d"})

    def test_only_a_failure_in_the_last_step_is_unclear(self):
        self.assertTrue(ft.was_refused(self.reply(TimeoutError())[0]))
        self.assertTrue(ft.was_refused(self.reply({"id": "d"}, {"status": "ERROR"})[0]))
        self.assertFalse(ft.was_refused(self.reply({"id": "d"}, {"status": "FINISHED"}, TimeoutError())[0]))

    def test_a_missing_key_or_failure_does_not_stop_the_others(self):
        self.assertIn("키 없음", ft.fetch_threads_replies({"accessToken": "", "userId": ""})[1])
        with mock.patch.object(ft.social_mod, "http_json", side_effect=RuntimeError("down")):
            self.assertEqual(ft.fetch_threads_replies(self.CREDS), ([], "조회 실패: down"))


class ListingTests(unittest.TestCase):
    REQ = [{"repo": "o/r", "number": 1, "autoCloseDays": 14}]

    def check(self, known: dict, state: str = "open", merged=None, updated: str = "2026-12-31T00:00:00Z"):
        pr = {"state": state, "merged_at": merged, "updated_at": updated}
        with mock.patch.object(ft, "LISTING_REQUESTS", self.REQ), mock.patch.object(ft, "http_get_json", return_value=pr):
            return ft.check_listing_requests(known, dt.datetime(2027, 1, 1, tzinfo=dt.timezone.utc))

    def test_first_look_is_silent_and_a_change_is_reported_once(self):
        known, alerts, _ = self.check({})
        self.assertEqual(alerts, [])
        known, alerts, _ = self.check(known, "closed")
        self.assertIn("닫힘", alerts[0])
        self.assertEqual(self.check(known, "closed")[1], [])

    def test_a_merge_is_a_listing(self):
        known = self.check({})[0]
        _, alerts, status = self.check(known, "closed", merged="2027-01-01T00:00:00Z")
        self.assertIn("등록 완료", alerts[0])
        self.assertIn("등록 1", status)

    def test_warns_once_before_the_auto_close(self):
        known, alerts, _ = self.check({}, updated="2026-12-21T00:00:00Z")
        self.assertIn("자동으로 닫힙니다", alerts[0])
        self.assertEqual(self.check(known, updated="2026-12-21T00:00:00Z")[1], [])

    def test_a_failed_lookup_keeps_the_last_state(self):
        known = self.check({})[0]
        with mock.patch.object(ft, "LISTING_REQUESTS", self.REQ), mock.patch.object(ft, "http_get_json", side_effect=OSError):
            states, alerts, status = ft.check_listing_requests(known)
        self.assertEqual((states, alerts), (known, []))
        self.assertIn("조회 실패 1", status)


class CollectTests(Sandbox):
    def test_a_web_mention_keeps_its_number_in_every_run(self):
        rss = "<item><title>AISpecLab review</title><link>https://example.com/a</link></item>"
        with mock.patch.object(ft.urllib.request, "urlopen") as opened:
            opened.return_value.__enter__.return_value.read.return_value = rss.encode()
            items, _ = ft.fetch_web_mentions()
        # A fixed number: Python's own hash() changes with every start, so the same page looked new each time.
        self.assertEqual([i["id"] for i in items], ["web:1767998846"])

    def test_bluesky_replies_by_others_are_collected(self):
        post = {"uri": "at://me/app.bsky.feed.post/1", "replyCount": 2, "record": {"text": "post"}}
        reply = lambda who: {"post": {"uri": f"at://{who}/app.bsky.feed.post/2", "author": {"handle": who}, "record": {"text": "hi"}}}  # noqa: E731
        with mock.patch.object(ft, "http_get_json", side_effect=[{"feed": [{"post": post}]}, {"thread": {"replies": [reply("me"), reply("you")]}}]):
            items, _ = ft.fetch_bluesky_replies("me")
        self.assertEqual([i["author"] for i in items], ["you"])

    def test_english_comments_are_answered_with_the_english_login_only(self):
        thread = {"id": "t", "snippet": {"topLevelComment": {"snippet": {"authorChannelId": {"value": "x"}, "textDisplay": "hi", "videoId": "v"}}}}
        own = {"id": "o", "snippet": {"topLevelComment": {"snippet": {"authorChannelId": {"value": "KR"}, "textDisplay": "link"}}}}
        yt = mock.MagicMock()
        yt.commentThreads().list().execute.return_value = {"items": [thread, own]}
        with tempfile.TemporaryDirectory() as d, mock.patch.object(ft.yt_mod, "SECRETS_DIR", Path(d)), mock.patch.object(
            ft.yt_mod, "get_youtube_service", return_value=yt
        ) as login:
            (Path(d) / "youtube_token.json").write_text("{}")
            for can_reply in (False, True):
                items, _ = ft.fetch_youtube_comments("EN", ("KR",), lang="en")
                self.assertEqual([(i["source"], i["canAutoReply"]) for i in items], [("youtube-en", can_reply)])
                (Path(d) / "youtube_token_en.json").write_text("{}")
            self.assertEqual([c.kwargs["token_path"].name for c in login.call_args_list], ["youtube_token.json", "youtube_token_en.json"])
            with mock.patch.object(ft, "load_inbox", return_value={"items": items}), mock.patch.object(ft, "save_inbox"):
                ft.post_reply(items[0]["id"], "thanks")
            self.assertEqual(login.call_args.kwargs["token_path"].name, "youtube_token_en.json")


if __name__ == "__main__":
    unittest.main()
