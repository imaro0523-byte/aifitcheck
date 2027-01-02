"""New comments and listing changes reach the owner once, in the daytime, and nothing is posted by itself."""

import datetime as dt
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import feedback_triage as ft  # noqa: E402

NOON = dt.datetime(2027, 1, 1, 12, tzinfo=ft.KST)
NIGHT = dt.datetime(2027, 1, 1, 4, tzinfo=ft.KST)


def comment(**over) -> dict:
    return {"sourceLabel": "YouTube 댓글", "author": "a", "text": "좋아요", "contextUrl": "https://x", "draftReply": "고맙습니다",
            "verdict": "question_or_thanks", "ownerStatus": "new", "replyStatus": "pending", "canAutoReply": True, **over}


class NotifyTests(unittest.TestCase):
    def send(self, inbox: dict, now: dt.datetime = NOON, ok: bool = True) -> list[str]:
        with mock.patch.object(ft.tg_mod, "say", return_value=ok) as say:
            ft.notify_owner(inbox, now)
        return [c.args[0] for c in say.call_args_list]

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
        self.assertIn("권하지 않습니다", text)
        self.assertNotIn("고맙습니다", text)

    def test_handled_comments_stay_silent(self):
        self.assertEqual(self.send({"items": [comment(replyStatus="replied"), comment(ownerStatus="ignored")]}), [])


class InstagramTests(unittest.TestCase):
    CREDS = {"accessToken": "k", "userId": "1", "username": "aispeclab", "apiVersion": "v1", "apiMode": "unified"}

    def fetch(self, comments: list[dict]):
        posts = [{"id": "p1", "caption": "제목\n\n본문", "permalink": "https://ig/p1", "comments_count": 1}, {"id": "p2", "comments_count": 0}]
        answers = lambda url, **_: {"data": comments if "/p1/comments" in url else posts}  # noqa: E731
        with mock.patch.object(ft.social_mod, "http_json", side_effect=answers) as http:
            items, status = ft.fetch_instagram_comments(self.CREDS)
        self.assertEqual(http.call_count, 2)  # a post without comments is not asked about
        self.assertTrue(all(c.kwargs.get("method", "GET") == "GET" for c in http.call_args_list))
        return items, status

    def test_comments_and_replies_come_with_what_was_said_before(self):
        replies = {"data": [{"id": "c2", "text": "풀칩 아님?", "timestamp": "2"}]}
        items, status = self.fetch([{"id": "c1", "text": "1660Ti도?", "timestamp": "1", "replies": replies}])
        self.assertEqual([i["id"] for i in items], ["ig:c1", "ig:c2"])
        self.assertIn("1660Ti도?", items[1]["contextDetail"])
        self.assertEqual(items[0]["contextTitle"], "제목")
        self.assertIn("2건", status)

    def test_our_own_reply_is_skipped_and_closes_the_comment(self):
        replies = {"data": [{"id": "c2", "text": "네", "timestamp": "2", "username": "aispeclab"}]}
        items, _ = self.fetch([{"id": "c1", "text": "되나요", "timestamp": "1", "username": "u", "replies": replies}])
        self.assertEqual([(i["id"], i["alreadyRepliedRemote"]) for i in items], [("ig:c1", True)])

    def test_a_failure_or_missing_key_does_not_stop_the_other_channels(self):
        self.assertIn("키 없음", ft.fetch_instagram_comments({"accessToken": "", "userId": ""})[1])
        with mock.patch.object(ft.social_mod, "http_json", side_effect=RuntimeError("down")):
            self.assertEqual(ft.fetch_instagram_comments(self.CREDS), ([], "조회 실패: down"))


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


class CollectTests(unittest.TestCase):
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
                ft.post_youtube_reply(items[0]["id"], "thanks")
            self.assertEqual(login.call_args.kwargs["token_path"].name, "youtube_token_en.json")


if __name__ == "__main__":
    unittest.main()
