"""Offline tests for Korean social captions and Threads / Instagram Reels posting (mocked HTTP, zero network calls).

Run: .venv-shorts\\Scripts\\python.exe -m unittest discover -s scripts/tests
"""

from __future__ import annotations

import io
import json
import os
import sys
import tempfile
import unittest
import urllib.error
import urllib.parse
from pathlib import Path
from unittest import mock

SCRIPTS_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(SCRIPTS_DIR))

import post_social_video as social  # noqa: E402
import social_captions as cap  # noqa: E402

SAMPLE_SCRIPT = {
    "id": "story-2026-12-25-rtx5090-ko",
    "lang": "ko",
    "format": "story",
    "title": "중국에서 뜯기고 있다는 RTX 5090 근황",
    "headline": ["중국에서 뜯기는", "RTX 5090 근황"],
    "description": "게이밍용 RTX 5090에서 GPU와 32GB 메모리를 떼어 서버 기판에 옮기는 작업이 늘고 있다고 함.",
    "pinnedCommentText": "이러다 일반 소비자는 구경도 못 하겠음.",
    "hashtags": ["#AI", "#로컬AI", "#RTX5090", "#IT뉴스"],
    "source": {"name": "Tom's Hardware", "url": "https://www.tomshardware.com/example-story"},
    "beats": [
        {"narration": "요즘 중국에서 2000달러짜리 RTX 5090을 뜯고 있다고 함."},
    ],
}

SAMPLE_META = {
    "title": "중국에서 뜯기고 있다는 RTX 5090 근황",
    "description": (
        "게이밍용 RTX 5090에서 GPU와 32GB 메모리를 떼어 서버 기판에 옮기는 작업이 늘고 있다고 함.\n\n"
        "출처: Tom's Hardware https://www.tomshardware.com/example-story\n"
        "내 PC·폰에서 돌아가는 AI 확인: aispeclab.com\n\n"
        "사진 (Wikimedia Commons, 크기·색 편집):\n"
        "- Kim (CC BY 4.0) https://commons.wikimedia.org/wiki/File:Example.jpg\n\n"
        "#AI #로컬AI #RTX5090 #IT뉴스 #Shorts"
    ),
    "comment": "이러다 일반 소비자는 구경도 못 하겠음.",
}

FAKE_THREADS_TOKEN = "TH_FAKE_SECRET_TOKEN_9876543210"
FAKE_THREADS_NEW_TOKEN = "TH_REFRESHED_TOKEN_1122334455"


class FakeHTTPResponse:
    def __init__(self, body: dict | str, status: int = 200) -> None:
        self._raw = (json.dumps(body) if isinstance(body, dict) else body).encode("utf-8")
        self.status = status

    def read(self) -> bytes:
        return self._raw

    def __enter__(self) -> FakeHTTPResponse:
        return self

    def __exit__(self, *args) -> None:
        pass


def make_http_error(code: int, payload: dict) -> urllib.error.HTTPError:
    return urllib.error.HTTPError(
        "https://graph.threads.com/v1.0/err",
        code,
        "HTTP Error",
        {},
        io.BytesIO(json.dumps(payload).encode("utf-8")),
    )


class CaptionBuilderTests(unittest.TestCase):
    def test_instagram_caption_has_no_site_ad_in_first_line_and_no_invented_numbers(self) -> None:
        out = cap.build_instagram_caption(SAMPLE_META, SAMPLE_SCRIPT)
        first_line = out["caption"].splitlines()[0]
        self.assertEqual(first_line, SAMPLE_SCRIPT["title"])
        self.assertNotIn("aispeclab", first_line.lower())
        self.assertNotIn("프로필", first_line)
        self.assertIn("출처: Tom's Hardware", out["caption"])
        self.assertIn("Kim (CC BY 4.0)", out["caption"])
        self.assertNotIn("#Shorts", out["caption"])
        self.assertLessEqual(len(out["hashtags"]), 4)
        self.assertFalse(out["isAiGenerated"])

        source_blob = json.dumps(SAMPLE_SCRIPT, ensure_ascii=False) + "\n" + json.dumps(SAMPLE_META, ensure_ascii=False)
        self.assertTrue(cap.extract_numbers(out["caption"]).issubset(cap.extract_numbers(source_blob)))

    def test_threads_post_respects_500_char_limit_emoji_bytes_and_link_attachment(self) -> None:
        yt_url = "https://www.youtube.com/watch?v=abc123XYZ"
        out = cap.build_threads_post(SAMPLE_META, SAMPLE_SCRIPT, youtube_url=yt_url, include_link=True)
        first_line = out["text"].splitlines()[0]
        self.assertEqual(first_line, SAMPLE_SCRIPT["title"])
        self.assertNotIn("aispeclab", first_line.lower())
        self.assertNotIn("youtube.com", first_line.lower())
        self.assertIn("출처: Tom's Hardware", out["text"])
        self.assertEqual(out["linkAttachment"], yt_url)
        self.assertNotIn("#Shorts", out["text"])
        self.assertLessEqual(len(out["hashtags"]), 2)
        self.assertLessEqual(cap.threads_char_count(out["text"]), 500)
        self.assertFalse(out["isMadeWithAi"])

        # Long text + 4-byte emojis still fits within Meta's 500-unit Threads cap.
        long_script = dict(SAMPLE_SCRIPT, description=("🔥" * 80) + " 아주 긴 설명 문장 " * 40)
        clipped = cap.build_threads_post(SAMPLE_META, long_script, youtube_url=yt_url)
        self.assertLessEqual(cap.threads_char_count(clipped["text"]), 500)
        self.assertLessEqual(len(cap.unique_urls(clipped["text"], clipped["linkAttachment"])), 5)

    def test_ai_disclosure_flags_detect_ai_image_note(self) -> None:
        meta_with_ai = dict(SAMPLE_META, description=SAMPLE_META["description"] + "\n\n" + cap.AI_IMAGE_NOTE)
        ig = cap.build_instagram_caption(meta_with_ai, SAMPLE_SCRIPT)
        th = cap.build_threads_post(meta_with_ai, SAMPLE_SCRIPT)
        self.assertTrue(ig["isAiGenerated"])
        self.assertTrue(th["isMadeWithAi"])

    def test_legacy_promo_lines_stripped_from_first_line_and_body(self) -> None:
        legacy_meta = {
            "title": "RTX 4060 vs 3060 대결 #Shorts",
            "description": (
                "RTX 4060 vs 3060 대결\n\n"
                "👉 전체 내용 & 내 PC 3초 무료 진단은 채널 프로필 링크에서 확인하세요!\n(공식 사이트: aispeclab.com)\n\n"
                "#RTX4060 #로컬AI #AISpecLab #Shorts"
            ),
            "comment": "프로필 링크에서 확인하세요!",
        }
        out = cap.build_threads_post(legacy_meta, None, include_link=False)
        self.assertEqual(out["text"].splitlines()[0], "RTX 4060 vs 3060 대결")
        self.assertNotIn("aispeclab", out["text"].lower())
        self.assertNotIn("프로필 링크", out["text"])
        self.assertNotIn("#Shorts", out["text"])


class ThreadsPublisherTests(unittest.TestCase):
    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name)
        self.mp4 = self.dir / "story-2026-12-25-rtx5090-ko.mp4"
        self.mp4.write_bytes(b"\x00\x00\x00\x18ftypmp42")
        self.history_path = self.dir / "social-history.json"
        self.secrets_path = self.dir / "social-tokens.json"
        self.env_path = self.dir / ".env.shorts.local"
        self.notifications: list[tuple[str, str]] = []
        self.now = 1_800_000_000.0
        self.creds = {
            "accessToken": FAKE_THREADS_TOKEN,
            "userId": "90010177253934",
            "username": "aispeclab_test",
            "expiresAt": int(self.now + 40 * 86400),
            "dataAccessExpiresAt": int(self.now + 70 * 86400),
            "issuedAt": int(self.now - 20 * 86400),
            "lastRefreshedAt": 0,
            "appId": "",
            "appSecret": "",
        }
        self.post = cap.build_threads_post(
            SAMPLE_META, SAMPLE_SCRIPT, youtube_url="https://www.youtube.com/watch?v=vid123",
        )
        sleep_patch = mock.patch.object(social.time, "sleep")
        sleep_patch.start()
        self.addCleanup(sleep_patch.stop)
        env_patch = mock.patch.dict(os.environ, {}, clear=False)
        env_patch.start()
        self.addCleanup(env_patch.stop)
        for k in (
            "THREADS_ACCESS_TOKEN", "THREADS_USER_ID", "THREADS_TOKEN_EXPIRES_AT",
            "INSTAGRAM_ACCESS_TOKEN", "INSTAGRAM_USER_ID", "INSTAGRAM_TOKEN_EXPIRES_AT",
        ):
            os.environ.pop(k, None)

    def notify(self, title: str, msg: str) -> None:
        self.notifications.append((title, msg))

    def test_disabled_by_default_makes_zero_network_calls(self) -> None:
        self.assertFalse(social.DEFAULT_SOCIAL_CONFIG["threadsEnabled"])
        self.assertFalse(social.DEFAULT_SOCIAL_CONFIG["instagramReelsEnabled"])
        social.save_platform_credentials("threads", self.creds, path=self.secrets_path)
        with mock.patch.object(social.urllib.request, "urlopen") as opened:
            res = social.crosspost_after_youtube(
                self.mp4,
                SAMPLE_META,
                cfg={},
                secrets_path=self.secrets_path,
                env_path=self.env_path,
                history_path=self.history_path,
                notify=self.notify,
                platforms=("threads",),
            )
        opened.assert_not_called()
        self.assertEqual(res["platforms"]["threads"]["status"], "disabled")
        self.assertEqual(self.notifications, [])

    def test_missing_keys_silently_skips_with_zero_network_calls(self) -> None:
        with mock.patch.object(social.urllib.request, "urlopen") as opened:
            res = social.crosspost_after_youtube(
                self.mp4,
                SAMPLE_META,
                cfg={"threadsEnabled": True},
                secrets_path=self.secrets_path,
                env_path=self.env_path,
                history_path=self.history_path,
                notify=self.notify,
                platforms=("threads",),
            )
        opened.assert_not_called()
        self.assertEqual(res["platforms"]["threads"]["status"], "missing_keys")
        self.assertEqual(self.notifications, [])

    def test_dry_run_prints_payload_and_makes_no_network_call(self) -> None:
        with mock.patch.object(social.urllib.request, "urlopen") as opened, mock.patch.object(
            cap, "find_approved_script", return_value=SAMPLE_SCRIPT
        ):
            preview = social.crosspost_after_youtube(
                self.mp4,
                SAMPLE_META,
                youtube_result={"watchUrl": "https://www.youtube.com/watch?v=vid123"},
                cfg={"threadsEnabled": True, "instagramReelsEnabled": True},
                dry_run=True,
                secrets_path=self.secrets_path,
                env_path=self.env_path,
            )
        opened.assert_not_called()
        self.assertTrue(preview["dryRun"])
        self.assertIn("RTX 5090", preview["threads"]["text"])
        self.assertEqual(preview["threads"]["linkAttachment"], "https://www.youtube.com/watch?v=vid123")
        self.assertIn("출처: Tom's Hardware", preview["instagram"]["caption"])

    def test_threads_publish_success_and_records_history(self) -> None:
        calls: list[tuple[str, str, bytes | None]] = []

        def fake_open(req, timeout=30):
            calls.append((req.get_method(), req.full_url, req.data))
            if req.get_method() == "GET" and "/threads?" in req.full_url:
                return FakeHTTPResponse({"data": []})
            if req.get_method() == "POST" and req.full_url.endswith("/threads"):
                return FakeHTTPResponse({"id": "cnt_100"})
            if req.get_method() == "GET" and "/cnt_100?" in req.full_url:
                return FakeHTTPResponse({"id": "cnt_100", "status": "FINISHED"})
            if req.get_method() == "POST" and req.full_url.endswith("/threads_publish"):
                return FakeHTTPResponse({"id": "th_media_999"})
            if req.get_method() == "GET" and "/th_media_999?" in req.full_url:
                return FakeHTTPResponse({"id": "th_media_999", "permalink": "https://www.threads.com/@aispeclab_test/post/abc"})
            raise AssertionError(f"Unexpected call: {req.get_method()} {req.full_url}")

        with mock.patch.object(social.urllib.request, "urlopen", side_effect=fake_open):
            res = social.publish_threads_post(
                self.mp4, self.post, self.creds, youtube_video_id="vid123",
                history_path=self.history_path, secrets_path=self.secrets_path, now=self.now,
            )

        self.assertEqual(res["status"], "published")
        self.assertEqual(res["mediaId"], "th_media_999")
        self.assertEqual(res["permalink"], "https://www.threads.com/@aispeclab_test/post/abc")
        # Second call skips immediately from local history without ANY HTTP call.
        with mock.patch.object(social.urllib.request, "urlopen") as opened_again:
            dup = social.publish_threads_post(
                self.mp4, self.post, self.creds, youtube_video_id="vid123",
                history_path=self.history_path, secrets_path=self.secrets_path, now=self.now,
            )
        opened_again.assert_not_called()
        self.assertEqual(dup["status"], "already_published")
        self.assertEqual(dup["source"], "history")

    def test_threads_slow_processing_and_timeout(self) -> None:
        statuses = iter(["IN_PROGRESS", "IN_PROGRESS", "FINISHED"])

        def fake_open(req, timeout=30):
            if req.get_method() == "GET" and "/threads?" in req.full_url:
                return FakeHTTPResponse({"data": []})
            if req.get_method() == "POST" and req.full_url.endswith("/threads"):
                return FakeHTTPResponse({"id": "cnt_slow"})
            if req.get_method() == "GET" and "/cnt_slow?" in req.full_url:
                return FakeHTTPResponse({"id": "cnt_slow", "status": next(statuses)})
            if req.get_method() == "POST" and req.full_url.endswith("/threads_publish"):
                return FakeHTTPResponse({"id": "th_slow_ok"})
            return FakeHTTPResponse({"id": "th_slow_ok", "permalink": "https://www.threads.com/@a/post/1"})

        with mock.patch.object(social.urllib.request, "urlopen", side_effect=fake_open):
            res = social.publish_threads_post(
                self.mp4, self.post, self.creds, history_path=self.history_path,
                now=self.now, poll_interval_sec=0.01, poll_timeout_sec=5.0,
            )
        self.assertEqual(res["status"], "published")

    def test_threads_container_error_stops_before_publish(self) -> None:
        publish_called = False

        def fake_open(req, timeout=30):
            nonlocal publish_called
            if req.get_method() == "GET" and "/threads?" in req.full_url:
                return FakeHTTPResponse({"data": []})
            if req.get_method() == "POST" and req.full_url.endswith("/threads"):
                return FakeHTTPResponse({"id": "cnt_err"})
            if req.get_method() == "GET" and "/cnt_err?" in req.full_url:
                return FakeHTTPResponse({"id": "cnt_err", "status": "ERROR", "error_message": "UNKNOWN"})
            if req.get_method() == "POST" and req.full_url.endswith("/threads_publish"):
                publish_called = True
            return FakeHTTPResponse({})

        with mock.patch.object(social.urllib.request, "urlopen", side_effect=fake_open):
            with self.assertRaises(social.ContainerError):
                social.publish_threads_post(self.mp4, self.post, self.creds, history_path=self.history_path, now=self.now)
        self.assertFalse(publish_called)

    def test_threads_proactive_token_refresh_and_expired_token_warning(self) -> None:
        # 5 days left (>24h old) -> refreshes proactively and saves new token.
        expiring_creds = dict(self.creds, expiresAt=int(self.now + 5 * 86400), issuedAt=int(self.now - 55 * 86400))
        with mock.patch.object(
            social.urllib.request,
            "urlopen",
            return_value=FakeHTTPResponse({"access_token": FAKE_THREADS_NEW_TOKEN, "expires_in": 5184000}),
        ) as opened:
            updated, note = social.ensure_fresh_token(
                "threads", expiring_creds, now=self.now, notify=self.notify,
                secrets_path=self.secrets_path, stamp_dir=self.dir,
            )
        self.assertEqual(opened.call_count, 1)
        self.assertIn("grant_type=th_refresh_token", opened.call_args.args[0].full_url)
        self.assertEqual(updated["accessToken"], FAKE_THREADS_NEW_TOKEN)
        self.assertEqual(note, "threads token refreshed")
        saved = json.loads(self.secrets_path.read_text(encoding="utf-8"))
        self.assertEqual(saved["threads"]["accessToken"], FAKE_THREADS_NEW_TOKEN)

        # Already expired -> raises TokenExpiredError and notifies owner without leaking token.
        dead_creds = dict(self.creds, expiresAt=int(self.now - 10))
        with self.assertRaises(social.TokenExpiredError) as ctx:
            social.ensure_fresh_token(
                "threads", dead_creds, now=self.now, notify=self.notify,
                secrets_path=self.secrets_path, stamp_dir=self.dir,
            )
        self.assertNotIn(FAKE_THREADS_TOKEN, str(ctx.exception))
        self.assertEqual(len(self.notifications), 1)
        self.assertNotIn(FAKE_THREADS_TOKEN, self.notifications[0][1])

    def test_threads_rate_limit_and_oauth_401_classification(self) -> None:
        rate_err = make_http_error(429, {"error": {"message": "Rate limit exceeded", "code": 4}})
        with mock.patch.object(social.urllib.request, "urlopen", side_effect=rate_err):
            with self.assertRaises(social.RateLimitError):
                social.publish_threads_post(self.mp4, self.post, self.creds, history_path=self.history_path, now=self.now)

        oauth_err = make_http_error(
            401, {"error": {"message": f"Invalid OAuth access token {FAKE_THREADS_TOKEN}", "type": "OAuthException", "code": 190}},
        )
        with mock.patch.object(social.urllib.request, "urlopen", side_effect=oauth_err):
            with self.assertRaises(social.TokenExpiredError) as ctx:
                social.publish_threads_post(self.mp4, self.post, self.creds, history_path=self.history_path, now=self.now)
        self.assertNotIn(FAKE_THREADS_TOKEN, str(ctx.exception))

    def test_threads_network_drop_after_publish_recovers_without_duplicate(self) -> None:
        recent_calls = 0

        def fake_open(req, timeout=30):
            nonlocal recent_calls
            if req.get_method() == "GET" and "/threads?" in req.full_url:
                recent_calls += 1
                if recent_calls == 1:
                    return FakeHTTPResponse({"data": []})
                # On recovery check after network drop, the post IS live on Threads!
                return FakeHTTPResponse({
                    "data": [{
                        "id": "th_recovered_42",
                        "text": self.post["text"],
                        "permalink": "https://www.threads.com/@aispeclab_test/post/rec42",
                        "link_attachment_url": self.post["linkAttachment"],
                    }]
                })
            if req.get_method() == "POST" and req.full_url.endswith("/threads"):
                return FakeHTTPResponse({"id": "cnt_drop"})
            if req.get_method() == "GET" and "/cnt_drop?" in req.full_url:
                return FakeHTTPResponse({"id": "cnt_drop", "status": "FINISHED"})
            if req.get_method() == "POST" and req.full_url.endswith("/threads_publish"):
                raise urllib.error.URLError("connection reset after server received publish")
            raise AssertionError(f"Unexpected call: {req.get_method()} {req.full_url}")

        with mock.patch.object(social.urllib.request, "urlopen", side_effect=fake_open):
            res = social.publish_threads_post(self.mp4, self.post, self.creds, history_path=self.history_path, now=self.now)

        self.assertEqual(res["status"], "published")
        self.assertTrue(res["recovered"])
        self.assertEqual(res["mediaId"], "th_recovered_42")
        self.assertIsNotNone(social.find_in_history(self.mp4.name, "threads", history_path=self.history_path))

    def test_threads_crash_between_publish_and_save_history_prevents_duplicate_on_retry(self) -> None:
        # Simulate prior crash: history file is EMPTY, but the post already exists on Threads.
        post_created = False

        def fake_open(req, timeout=30):
            nonlocal post_created
            if req.get_method() == "GET" and "/threads?" in req.full_url:
                return FakeHTTPResponse({
                    "data": [{
                        "id": "th_existing_77",
                        "text": self.post["text"],
                        "permalink": "https://www.threads.com/@aispeclab_test/post/ex77",
                        "link_attachment_url": self.post["linkAttachment"],
                    }]
                })
            post_created = True
            return FakeHTTPResponse({})

        with mock.patch.object(social.urllib.request, "urlopen", side_effect=fake_open):
            res = social.publish_threads_post(self.mp4, self.post, self.creds, history_path=self.history_path, now=self.now)

        self.assertFalse(post_created)
        self.assertEqual(res["status"], "already_published")
        self.assertEqual(res["source"], "remote")
        self.assertEqual(res["mediaId"], "th_existing_77")
        # Backfilled into local history so future runs don't even hit the network.
        self.assertIsNotNone(social.find_in_history(self.mp4.name, "threads", history_path=self.history_path))


if __name__ == "__main__":
    unittest.main()
