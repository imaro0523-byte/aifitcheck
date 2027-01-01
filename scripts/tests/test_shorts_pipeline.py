"""Offline regression tests for the Shorts voice, self-QA and autopilot guards (no API calls, no uploads).

Run: .venv-shorts\\Scripts\\python.exe -m unittest discover -s scripts/tests
"""

from __future__ import annotations

import base64
import io
import json
import math
import os
import struct
import sys
import tempfile
import unittest
import urllib.error
import wave
from pathlib import Path
from unittest import mock

SCRIPTS_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(SCRIPTS_DIR))

import imageio_ffmpeg  # noqa: E402

import auto_shorts_scheduler as sched  # noqa: E402
import render_bridge_video as bridge  # noqa: E402
import render_shorts as rs  # noqa: E402
import render_story_short as story  # noqa: E402
import shorts_self_qa as qa  # noqa: E402

KO_TEXT = "반면 딥시크 알원 십사비부터는 메모리가 벅찹니다. 보안 문서는 내 기기 로컬 에이아이가 정답입니다!"
EN_TEXT = "Both pack 128 gigabytes of unified memory, so why does Mac Studio crush DGX Spark?"
FAKE_KEY = "k" * 32


def wav_bytes(tone_sec: float, lead: float = 0.0, tail: float = 0.0, rate: int = 24000) -> bytes:
    frames = bytearray()
    for sec, amp in ((lead, 0), (tone_sec, 9000), (tail, 0)):
        for i in range(int(sec * rate)):
            frames += struct.pack("<h", int(amp * math.sin(2 * math.pi * 440 * i / rate)))
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(bytes(frames))
    return buf.getvalue()


def tts_response(audio: bytes) -> io.BytesIO:
    part = {"inlineData": {"mimeType": "audio/wav", "data": base64.b64encode(audio).decode()}}
    return io.BytesIO(json.dumps({"candidates": [{"content": {"parts": [part]}}]}).encode())


def http_error(code: int, body: bytes = b"{}") -> urllib.error.HTTPError:
    return urllib.error.HTTPError("https://example.invalid", code, "error", {}, io.BytesIO(body))


class GeminiVoiceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.out = Path(self.tmp.name) / "o.wav"
        for p in (
            mock.patch.dict("os.environ", {"GEMINI_API_KEY": FAKE_KEY, "ELEVENLABS_API_KEY": ""}),
            mock.patch.object(rs.time, "sleep"),
        ):
            p.start()
            self.addCleanup(p.stop)

    def _run(self, responses: list, text: str = KO_TEXT, lang: str = "ko"):
        with mock.patch.object(rs.urllib.request, "urlopen", side_effect=responses) as opened:
            ok = rs.synth_tts_gemini(text, lang, self.out)
        return ok, opened

    def test_text_field_holds_only_the_narration(self) -> None:
        for lang, text in (("ko", KO_TEXT), ("en", EN_TEXT)):
            ok, opened = self._run([tts_response(wav_bytes(7.0))], text, lang)
            self.assertTrue(ok)
            part = json.loads(opened.call_args.args[0].data)["contents"][0]["parts"][0]
            self.assertEqual(part["text"], text)
            self.assertTrue(part["speech_metadata"]["style"])

    def test_overlong_audio_is_rejected_and_retried(self) -> None:
        good = wav_bytes(8.0)
        ok, opened = self._run([tts_response(wav_bytes(20.0)), tts_response(good)])
        self.assertTrue(ok)
        self.assertEqual(opened.call_count, 2)
        self.assertEqual(self.out.read_bytes(), good)

    def test_never_accepts_audio_that_stays_overlong(self) -> None:
        ok, _ = self._run([tts_response(wav_bytes(20.0)) for _ in range(3)])
        self.assertFalse(ok)
        self.assertFalse(self.out.exists())

    def test_rate_limit_waits_long_enough_for_the_minute_window(self) -> None:
        ok, _ = self._run([http_error(429), http_error(429), tts_response(wav_bytes(8.0))])
        self.assertTrue(ok)
        self.assertGreaterEqual(sum(c.args[0] for c in rs.time.sleep.call_args_list), 60)

    def test_billing_error_is_not_retried(self) -> None:
        ok, opened = self._run([http_error(402)] * 3)
        self.assertFalse(ok)
        self.assertEqual(opened.call_count, 1)

    def test_monthly_spending_cap_is_not_mistaken_for_a_short_rate_limit(self) -> None:
        body = b'{"error": {"message": "Your project has exceeded its monthly spending cap."}}'
        ok, opened = self._run([http_error(429, body) for _ in range(3)])
        self.assertFalse(ok)
        self.assertEqual(opened.call_count, 1)

    def test_daily_quota_is_not_mistaken_for_a_short_rate_limit(self) -> None:
        body = b'{"error": {"message": "Quota exceeded for metric: generate_requests_per_model_per_day, limit: 100"}}'
        ok, opened = self._run([http_error(429, body) for _ in range(3)])
        self.assertFalse(ok)
        self.assertEqual(opened.call_count, 1)

    def test_bridge_video_sends_only_the_narration_too(self) -> None:
        ff = imageio_ffmpeg.get_ffmpeg_exe()
        with mock.patch("urllib.request.urlopen", side_effect=[tts_response(wav_bytes(8.0))]) as opened:
            engine = bridge.synth_bridge_voice(KO_TEXT, "ko", "gemini", ff, self.out, Path(self.tmp.name), "t")
        self.assertEqual(engine, "gemini-3.8-flash-tts")
        sent = json.loads(opened.call_args.args[0].data)["contents"][0]["parts"][0]["text"]
        self.assertEqual(sent, bridge.prepare_tts_text(KO_TEXT, "ko"))


class KoreanNumberTests(unittest.TestCase):
    def test_model_sizes_and_watts_are_spelled_in_sino_korean(self):
        say = lambda t: rs.prepare_tts_text(t, "ko")
        self.assertIn("십사비까지", say("14B까지"))
        self.assertIn("사백비", say("400B 초대형"))
        self.assertIn("이십팔 와트", say("28와트 무소음"))
        self.assertIn("구십오 와트", say("95W 저전력"))

    def test_abbreviations_on_screen_have_a_korean_reading(self):
        say = lambda t: rs.prepare_tts_text(t, "ko")
        self.assertEqual(say("USB 툴로 GTX 1650을 깨움"), "유에스비 툴로 지티엑스 1650을 깨움")
        self.assertEqual(say("DLSS 켜면 RGB도 번쩍"), "디엘에스에스 켜면 알지비도 번쩍")
        self.assertEqual(say("RX 7900 XTX"), "알엑스 7900 엑스티엑스")
        self.assertEqual(say("GPU-Z로 확인"), "지피유 제트로 확인")
        self.assertEqual(say("512MB, 2TB, 3.5GHz"), "512메가, 2테라, 3.5기가헤르츠")
        for term in "GTX RTX DLSS USB GPU CPU NPU SSD HDD VRAM HBM HDMI PCIe NVMe AMD TSMC LLM GPT AI".split():
            script = {"beats": [{"narration": f"{term}를 켰음"}]}
            self.assertEqual(qa.audit_pronunciation_text(script, "ko")["unconvertedTokens"], [], term)
        # May be read as a word, so nothing is guessed and the writer is told.
        self.assertEqual(say("NASA"), "NASA")

    def test_bandwidth_uses_natural_word_order(self):
        self.assertIn("초당 614기가바이트 대역폭", rs.prepare_tts_text("614 GB/s 대역폭", "ko"))
        self.assertIn("초당 1792기가바이트", rs.prepare_tts_text("1,792 GB/s", "ko"))

    def test_qwen_is_spelled_so_the_version_stays_audible(self):
        # "큐웬 포" slurs into "큐엠포"; "큐원 포" was heard correctly in every trial.
        self.assertIn("큐원 포 삼십오비", rs.prepare_tts_text("Qwen4 35B", "ko"))
        self.assertNotIn("큐웬", rs.prepare_tts_text("Qwen 3.8, Qwen 2.5, Qwen 4, Qwen", "ko"))

    def test_english_version_and_size_do_not_merge_into_a_decimal(self):
        say = lambda t: rs.prepare_tts_text(t, "en")
        self.assertEqual(say("On 16GB, Gemma 4 26B MoE flies."), "On 16GB, Gemma four, twenty-six B MoE flies.")
        self.assertEqual(say("Qwen4 35B wins"), "Qwen four, thirty-five B wins")
        self.assertEqual(say("Llama 4 400B"), "Llama four, four hundred B")
        self.assertEqual(say("Qwen 3.5 9B or 14B"), "Qwen 3.5 9B or 14B")

    def test_english_text_is_untouched(self):
        self.assertIn("14B", rs.prepare_tts_text("Runs 14B at 28W", "en"))


class TrimTests(unittest.TestCase):
    def test_trim_keeps_all_speech_and_drops_dead_air(self) -> None:
        ff = imageio_ffmpeg.get_ffmpeg_exe()
        for fn in (rs.trim_silence_and_convert, bridge.trim_and_normalize):
            with tempfile.TemporaryDirectory() as d:
                src, dst = Path(d) / "i.wav", Path(d) / "o.wav"
                src.write_bytes(wav_bytes(1.0, lead=0.4, tail=0.4))
                fn(ff, src, dst)
                dur = rs.get_audio_duration(ff, dst)
            self.assertGreaterEqual(dur, 1.0, fn.__name__)
            self.assertLessEqual(dur, 1.3, fn.__name__)


class SelfQaTests(unittest.TestCase):
    def _qa(self, gate2: dict, name: str = "x-ko.mp4"):
        ok = {"pass": True, "note": ""}
        with tempfile.TemporaryDirectory() as d:
            mp4 = Path(d) / name
            mp4.write_bytes(b"0")
            script = {"beats": [{"narration": "RTX 4060 VRAM 8GB"}]}
            with mock.patch.object(qa, "QA_REPORTS_PATH", Path(d) / "qa.json"), mock.patch.object(
                qa, "find_script_for_stem", return_value=script
            ), mock.patch.object(qa, "audit_media_stream", return_value=ok), mock.patch.object(
                qa, "audit_metadata", return_value=ok
            ), mock.patch.object(qa, "audit_audio_with_gemini", return_value=gate2) as heard:
                qa.run_self_qa(mp4)
                return qa.load_qa_reports(), heard

    def test_api_outage_is_not_remembered_as_a_bad_video(self) -> None:
        reports, _ = self._qa({"pass": False, "ran": False})
        self.assertEqual(reports, {})

    def test_real_verdict_is_remembered(self) -> None:
        reports, _ = self._qa({"pass": False, "ran": True})
        self.assertIn("x-ko.mp4", reports)

    def test_reviewer_gets_the_text_the_voice_was_told_to_read(self) -> None:
        _, heard = self._qa({"pass": True, "ran": True})
        self.assertIn(rs.prepare_tts_text("RTX 4060 VRAM 8GB", "ko"), heard.call_args.args[2])


class SecondListenTests(unittest.TestCase):
    """The reviewer sometimes mishears one word, so a minor complaint has to survive a second listen."""

    MINOR = {"pass": False, "ran": True, "defects": [{"type": "mispronounced_term", "severity": "minor"}]}
    SEVERE = {"pass": False, "ran": True, "defects": [{"type": "repeated", "severity": "blocking"}]}
    CLEAN = {"pass": True, "ran": True, "defects": []}

    def _listen(self, *verdicts):
        with mock.patch.object(qa, "audit_audio_with_gemini", side_effect=verdicts) as heard:
            return qa.listen_with_confirmation(Path("x.mp4"), "ko", "script"), heard.call_count

    def test_minor_complaint_not_confirmed_passes(self) -> None:
        self.assertEqual(self._listen(self.MINOR, self.CLEAN), (self.CLEAN, 2))

    def test_minor_complaint_heard_twice_holds(self) -> None:
        result, _ = self._listen(self.MINOR, self.MINOR)
        self.assertFalse(result["pass"])

    def test_severe_defect_and_clean_result_need_no_second_listen(self) -> None:
        self.assertEqual(self._listen(self.SEVERE), (self.SEVERE, 1))
        self.assertEqual(self._listen(self.CLEAN), (self.CLEAN, 1))

    def test_outage_on_the_second_listen_keeps_the_first_verdict(self) -> None:
        self.assertEqual(self._listen(self.MINOR, {"pass": False, "ran": False}), (self.MINOR, 2))


class VerdictTests(unittest.TestCase):
    SCRIPT = "[Beat 1] Both pack 128GB of memory.\n[Beat 2] Which one would you buy?"
    HEARD = "Both pack 128 gigabytes of memory. Which one would you buy?"

    def _judge(self, *defects: tuple[str, str], heard: str = HEARD) -> dict:
        found = [{"type": t, "severity": sev, "expected": "a", "heard": "b"} for t, sev in defects]
        return qa.judge_verdict({"transcript": heard, "defects": found, "summaryKo": ""}, self.SCRIPT)

    def test_clean_audio_passes_with_full_scores(self) -> None:
        v = self._judge()
        self.assertTrue(v["pass"])
        self.assertEqual((v["pronunciationScore"], v["fluencyScore"], v["factAlignmentScore"]), (100, 100, 100))

    def test_any_blocking_defect_holds_the_video(self) -> None:
        for kind in ("extra_speech", "repeated", "missing", "wrong_word", "clipped", "garbled"):
            self.assertFalse(self._judge((kind, "blocking"))["pass"], kind)

    def test_misread_tech_term_holds_even_when_minor(self) -> None:
        v = self._judge(("mispronounced_term", "minor"))
        self.assertFalse(v["pass"])
        self.assertEqual(v["mispronouncedTerms"], ["a -> b"])

    def test_one_small_blemish_is_tolerated_but_not_several(self) -> None:
        self.assertTrue(self._judge(("wrong_word", "minor"))["pass"])
        self.assertFalse(self._judge(*[("clipped", "minor")] * 3)["pass"])

    def test_extra_or_missing_speech_is_caught_even_if_the_reviewer_lists_nothing(self) -> None:
        self.assertFalse(self._judge(heard=self.HEARD * 2)["pass"])
        self.assertFalse(self._judge(heard="Both pack")["pass"])

    def test_unknown_severity_or_missing_transcript_is_not_a_pass(self) -> None:
        self.assertFalse(self._judge(("garbled", ""))["pass"])
        self.assertFalse(self._judge(heard="")["pass"])


class QueueOrderTests(unittest.TestCase):
    def test_news_goes_out_first_newest_day_first_then_oldest_render(self) -> None:
        # Listed in render order, oldest first.
        rendered = ["roi-b-ko", "news-2026-12-20-x-ko", "capacity-a-en", "news-2026-12-22-y-ko", "news-2026-12-22-y-en", "device-c-ko", "story-2026-12-22-z-en"]
        with tempfile.TemporaryDirectory() as d:
            for i, stem in enumerate(rendered):
                f = Path(d) / f"{stem}.mp4"
                f.write_bytes(b"x")
                os.utime(f, (1_800_000_000 + i, 1_800_000_000 + i))
            with mock.patch.object(sched, "VIDEOS_DIR", Path(d)):
                got, english = ([p["stem"] for p in sched.find_pending_rendered_shorts(x, [], set())] for x in ("ko", "en"))
        self.assertEqual(got, ["news-2026-12-22-y-ko", "news-2026-12-20-x-ko", "roi-b-ko", "device-c-ko"])
        self.assertEqual(english, ["story-2026-12-22-z-en"])

    def test_a_story_goes_before_other_news_of_the_same_day(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            files = [Path(d) / n for n in ("news-2026-12-24-a-ko.mp4", "story-2026-12-24-b-ko.mp4")]
            for i, f in enumerate(files):
                f.write_bytes(b"x")
                os.utime(f, (1_800_000_000 + i, 1_800_000_000 + i))
            self.assertEqual(sorted(files, key=sched.publish_order)[0].name, "story-2026-12-24-b-ko.mp4")


class StoryAutopilotTests(unittest.TestCase):
    """The autopilot makes a fresh story for an open slot and falls back to the older queue."""

    def _run(self, hour_open: bool = True, story_waiting: bool = False, made: bool = True, uploads: int = 0):
        def item(stem: str) -> dict:
            return {"path": Path(f"{stem}.mp4"), "filename": f"{stem}.mp4", "stem": stem, "ageHours": 1.0,
                    "meta": {"title": "t", "description": "d", "comment": "c"}}

        old, new = item("device-a-ko"), item("story-2026-12-24-b-ko")
        found = [[new, old]] if story_waiting else [[old], [new, old]]
        live = {"activeTitles": set(), "bookedDatesKst": set(), "futureScheduled": [], "liveById": {}}
        with tempfile.TemporaryDirectory() as d:
            v = Path(d)
            (v / "c.json").write_text(json.dumps({"telegramReview": False}), encoding="utf-8")
            with mock.patch.object(sched.tg_mod, "say"), mock.patch.multiple(
                sched, VIDEOS_DIR=v, HISTORY_PATH=v / "h.json", CONFIG_PATH=v / "c.json", LOG_PATH=v / "l.json",
                LOCK_PATH=v / ".lock", fetch_live_channel_schedule=mock.Mock(return_value=live),
                find_pending_rendered_shorts=mock.Mock(side_effect=found),
                in_publish_window=mock.Mock(return_value=hour_open), count_uploads_today_kst=mock.Mock(return_value=uploads),
                hours_since_last_upload=mock.Mock(return_value=9.0), notify_windows_toast=mock.DEFAULT,
            ), mock.patch.object(sched, "make_story", return_value=(made, "note")) as make, mock.patch.object(
                sched.yt_mod, "get_youtube_service"
            ), mock.patch.object(sched.yt_mod, "upload_video", return_value={"videoId": "x"}) as upload, mock.patch.object(
                sched.qa_mod, "run_self_qa", return_value={"passed": True, "score": 100, "blockingReasons": []}
            ), mock.patch.object(sched.qa_mod, "load_qa_reports", return_value={}):
                sched.run_autopilot()
            return make.call_count, [c.kwargs["mp4_path"].stem for c in upload.call_args_list]

    def test_open_slot_gets_a_fresh_story(self) -> None:
        self.assertEqual(self._run(), (1, ["story-2026-12-24-b-ko"]))

    def test_waiting_story_is_used_before_writing_another(self) -> None:
        self.assertEqual(self._run(story_waiting=True), (0, ["story-2026-12-24-b-ko"]))

    def test_older_queue_is_the_fallback(self) -> None:
        self.assertEqual(self._run(made=False), (1, ["device-a-ko"]))

    def test_nothing_is_made_or_published_at_night_or_after_the_daily_limit(self) -> None:
        self.assertEqual(self._run(hour_open=False), (0, []))
        self.assertEqual(self._run(uploads=2), (0, []))

    def test_publish_window_is_korean_daytime(self) -> None:
        at = lambda h: sched.dt.datetime(2026, 12, 24, h, 30, tzinfo=sched.KST)  # noqa: E731
        self.assertEqual([h for h in range(24) if sched.in_publish_window({}, at(h))], list(range(12, 22)))


class MakeStoryTests(unittest.TestCase):
    SID = "story-2026-12-23-phones-ko"

    def _run(self, output: str, code: int = 1, waiting: bool = True, history: list | None = None):
        with tempfile.TemporaryDirectory() as d:
            v = Path(d)
            if waiting:
                (v / f"{self.SID}.json").write_text("{}", encoding="utf-8")

            def fake(args, **_):
                if "render_shorts.py" in args[1] and code == 0:
                    (v / f"{args[3]}.mp4").write_bytes(b"x")
                return mock.Mock(returncode=code if "render_shorts.py" in args[1] else 0, stdout=output)

            with mock.patch.multiple(sched, STORIES_DIR=v, VIDEOS_DIR=v), mock.patch.object(sched.subprocess, "run", side_effect=fake) as proc:
                made, _ = sched.make_story(history or [])
            steps = [Path(c.args[0][1]).name for c in proc.call_args_list]
            return made, steps, sorted(p.suffix for p in v.glob("story-*"))

    def test_waiting_script_is_rendered_without_writing_another(self) -> None:
        self.assertEqual(self._run("ok", code=0), (True, ["generate-shorts-scripts.mjs", "render_shorts.py"], [".json", ".mp4"]))

    def test_script_survives_a_voice_shortage_but_not_a_broken_render(self) -> None:
        self.assertEqual(self._run("RuntimeError: Gemini voice unavailable (quota)")[2], [".json"])
        self.assertEqual(self._run("RuntimeError: No photo for 'wafer'")[2], [".failed"])

    def test_a_korean_script_is_never_used_for_the_english_channel(self) -> None:
        with tempfile.TemporaryDirectory() as d, mock.patch.multiple(sched, STORIES_DIR=Path(d), VIDEOS_DIR=Path(d)):
            for lang in ("ko", "en"):
                (Path(d) / f"story-2027-01-01-a-{lang}.json").write_text("{}", encoding="utf-8")
            self.assertEqual([sched.unrendered_story([], x).stem[-2:] for x in ("ko", "en")], ["ko", "en"])
            with mock.patch.object(sched.subprocess, "run", return_value=mock.Mock(returncode=1, stdout="")) as proc:
                (Path(d) / "story-2027-01-01-a-en.json").unlink()
                sched.make_story([], "en")
            self.assertEqual(proc.call_args_list[0].args[0][2:], ["--lang", "en"])

    def test_a_hashtag_added_in_youtube_studio_does_not_hide_a_duplicate(self) -> None:
        self.assertEqual(sched.norm_title("96GB RTX 5090 for $3,888 — Can This GPU Be Real? #Shorts"), sched.norm_title("96GB RTX 5090 for $3,888 —  Can This GPU Be Real?"))

    def test_published_story_is_not_made_again(self) -> None:
        made, steps, _ = self._run("", history=[{"file": f"C:/x/{self.SID}.mp4"}])
        self.assertEqual((made, steps), (False, ["write-story-short.mjs"]))


class StoryRenderTests(unittest.TestCase):
    PHOTOS = {
        "ram": [{"file": "r1.jpg", "licence": "CC0", "author": "a", "page": "p"}, {"file": "bad.jpg", "skip": True, "licence": "CC0"}],
        "gpu-memory": [{"file": "g1.jpg", "licence": "CC BY 4.0", "author": "Kim", "page": "https://x/1"}],
    }

    def test_photos_do_not_repeat_while_related_ones_remain(self) -> None:
        got = [p["file"] for p in story.choose_photos("id", [{"photo": "ram"}] * 3, self.PHOTOS)]
        self.assertEqual(got[:2], ["r1.jpg", "g1.jpg"])
        self.assertNotIn("bad.jpg", got)

    def test_missing_topic_stops_before_any_paid_voice(self) -> None:
        with mock.patch.object(rs, "synthesize_voice") as voice, self.assertRaises(RuntimeError):
            story.render_story({"id": "x", "beats": [{"narration": "a", "shots": [{"say": "a", "photo": "wafer"}]}]}, "gemini", {})
        voice.assert_not_called()

    def test_cuts_land_on_pauses_and_never_run_backwards(self) -> None:
        self.assertEqual(story.shot_cuts(["가나다라마", "바사아자차"], 4.0, [2.3, 3.9]), [0.0, 2.3])
        cuts = story.shot_cuts(["가"] * 6, 3.0, [])
        self.assertTrue(all(b - a >= 0.449 for a, b in zip(cuts, cuts[1:])))

    def test_only_photos_that_need_it_are_credited(self) -> None:
        self.assertEqual(story.credit_lines([self.PHOTOS["ram"][0], *self.PHOTOS["gpu-memory"] * 2]), ["- Kim (CC BY 4.0) https://x/1"])

    def test_upload_text_passes_the_metadata_review_with_a_clean_title(self) -> None:
        script = {"id": "story-2026-12-24-x-ko", "title": "단종된 그래픽카드 근황", "description": "설명입니다.", "pinnedCommentText": "댓글",
                  "hashtags": ["#AI"], "source": {"name": "Wccftech", "url": "https://wccftech.com/x/"}}
        with tempfile.TemporaryDirectory() as d, mock.patch.object(rs, "OUT_DIR", Path(d)):
            story.write_sidecar(script, self.PHOTOS["gpu-memory"])
            mp4 = Path(d) / "story-2026-12-24-x-ko.mp4"
            result, title = qa.audit_metadata(mp4), sched.yt_mod.parse_upload_sidecar(mp4)["title"]
        self.assertTrue(result["pass"], result)
        self.assertEqual(title, "단종된 그래픽카드 근황")

    def test_generated_photos_are_disclosed_to_youtube(self) -> None:
        for note, expected in ((sched.yt_mod.AI_IMAGE_NOTE, True), (sched.yt_mod.AI_IMAGE_NOTE_EN, True), ("", None)):
            yt = mock.MagicMock()
            yt.videos().insert().next_chunk.return_value = (None, {"id": "x"})
            with tempfile.TemporaryDirectory() as d, mock.patch.object(sched.yt_mod, "record_history"):
                mp4 = Path(d) / "a-ko.mp4"
                mp4.write_bytes(b"x")
                sched.yt_mod.upload_video(
                    youtube=yt, mp4_path=mp4, title="t", description=f"d {note}", tags=[], lang="ko",
                    privacy="public", publish_at_utc=None, comment_text="", post_comment=False)
                status = yt.videos().insert.call_args.kwargs["body"]["status"]
                yt.videos().insert.call_args.kwargs["media_body"].stream().close()
            self.assertEqual(status.get("containsSyntheticMedia"), expected)

    def test_the_voice_never_falls_back_to_another_engine(self) -> None:
        with mock.patch.object(rs, "synthesize_voice", return_value="edge-tts"), self.assertRaises(RuntimeError):
            story.record_voice({"beats": [{"narration": "가"}]}, "gemini", "ffmpeg", Path("."))


class AutopilotGuardTests(unittest.TestCase):
    def _run(self, held: int, cached: bool):
        with tempfile.TemporaryDirectory() as d:
            v = Path(d)
            (v / "c.json").write_text(json.dumps({"storyShorts": False, "telegramReview": False, "publishHoursKst": [0, 24]}), encoding="utf-8")
            pending = [
                {"path": v / f"s{i}-ko.mp4", "filename": f"s{i}-ko.mp4", "stem": f"s{i}-ko", "ageHours": 9.0,
                 "meta": {"title": "t", "description": "d", "comment": "c"}}
                for i in range(held)
            ]
            fail = {"passed": False, "blockingReasons": ["bad"], "fromCache": cached}
            live = {"activeTitles": set(), "bookedDatesKst": set(), "futureScheduled": [], "liveById": {}}
            with mock.patch.object(sched.tg_mod, "say"), mock.patch.multiple(
                sched, VIDEOS_DIR=v, HISTORY_PATH=v / "h.json", CONFIG_PATH=v / "c.json", LOG_PATH=v / "l.json",
                LOCK_PATH=v / ".lock", get_monthly_estimated_usd=mock.Mock(return_value=0.0),
                fetch_live_channel_schedule=mock.Mock(return_value=live),
                find_pending_rendered_shorts=mock.Mock(return_value=pending),
                find_next_unrendered_script=mock.Mock(return_value={"id": "next-ko"}),
                notify_windows_toast=mock.DEFAULT,
            ) as patched, mock.patch.object(sched.yt_mod, "get_youtube_service"), mock.patch.object(
                sched.yt_mod, "upload_video"
            ) as upload, mock.patch.object(sched.qa_mod, "run_self_qa", return_value=fail), mock.patch.object(
                sched.subprocess, "run", return_value=mock.Mock(returncode=1, stdout="")
            ) as proc:
                report = sched.run_autopilot()
            rendered = any("render_shorts.py" in str(a) for c in proc.call_args_list for a in c.args[0])
            upload.assert_not_called()
            return rendered, patched["notify_windows_toast"].call_count, report

    def test_stops_making_new_videos_once_two_are_held(self) -> None:
        rendered, _, report = self._run(held=2, cached=True)
        self.assertFalse(rendered)
        self.assertTrue(any("자동 생성 중지" in w for w in report["waiting"]))

    def test_keeps_making_videos_when_only_one_is_held(self) -> None:
        self.assertTrue(self._run(held=1, cached=True)[0])

    def test_same_failure_is_not_announced_every_hour(self) -> None:
        self.assertEqual(self._run(held=2, cached=True)[1], 0)
        self.assertEqual(self._run(held=2, cached=False)[1], 2)


class YoutubeConnectionTests(unittest.TestCase):
    OFFLINE = "HTTPSConnectionPool(host='oauth2.googleapis.com', port=443): Max retries exceeded with url: /token"

    def _alerts(self, error: str, runs: int) -> list[str]:
        with tempfile.TemporaryDirectory() as d:
            v = Path(d)
            with mock.patch.multiple(
                sched, VIDEOS_DIR=v, HISTORY_PATH=v / "h.json", CONFIG_PATH=v / "c.json", LOG_PATH=v / "l.json",
                LOCK_PATH=v / ".lock", AUTH_ALERT_STAMP_PATH=v / "a", CONNECTION_ALERT_STAMP_PATH=v / "b", notify_owner=mock.DEFAULT,
            ) as patched, mock.patch.object(sched.yt_mod, "get_youtube_service", side_effect=RuntimeError(error)):
                for _ in range(runs):
                    self.assertTrue(sched.run_autopilot()["authError"])
                return [c.args[0] for c in patched["notify_owner"].call_args_list]

    def test_a_lost_connection_is_not_reported_as_an_expired_login(self) -> None:
        self.assertEqual(self._alerts(self.OFFLINE, runs=1), [])
        self.assertIn("만료", self._alerts("invalid_grant: Token has been expired or revoked.", runs=1)[0])

    def test_a_fault_that_stays_is_reported_once(self) -> None:
        alerts = self._alerts("Expecting value: line 1 column 1 (char 0)", runs=3)
        self.assertEqual(len(alerts), 1)
        self.assertNotIn("만료", alerts[0])

    def test_an_unattended_run_never_opens_a_login_page(self) -> None:
        from google_auth_oauthlib.flow import InstalledAppFlow

        with tempfile.TemporaryDirectory() as d, mock.patch.multiple(
            sched.yt_mod, SECRETS_DIR=Path(d), TOKEN_PATH=Path(d) / "none.json"
        ), mock.patch.object(InstalledAppFlow, "from_client_secrets_file") as login:
            (Path(d) / "client_secret_x.json").write_text("{}", encoding="utf-8")
            with self.assertRaisesRegex(RuntimeError, "--auth-only"):
                sched.yt_mod.get_youtube_service()
            login.assert_not_called()


class NoticeTests(unittest.TestCase):
    def test_text_from_the_web_never_becomes_part_of_a_command(self) -> None:
        import launch_scheduler

        text = "AI\u2019; Start-Process calc; \u2019 <b> & 'x'"
        for notify in (sched.notify_windows_toast, launch_scheduler.send_windows_toast):
            with self.subTest(notify.__module__), mock.patch("subprocess.run") as run:
                notify(text, text)
            self.assertNotIn("Start-Process", " ".join(run.call_args.args[0]))
            self.assertIn(text, run.call_args.kwargs["env"].values())


class LockTests(unittest.TestCase):
    def test_a_long_run_keeps_its_lock_and_a_killed_one_leaves_none(self) -> None:
        with tempfile.TemporaryDirectory() as d, mock.patch.object(sched, "LOCK_PATH", Path(d) / ".lock"):
            sched.LOCK_PATH.write_text("4711", encoding="utf-8")  # file of a run that was killed a moment ago
            self.assertFalse(sched.is_locked())
            self.assertTrue(sched.acquire_lock())
            try:
                os.utime(sched.LOCK_PATH, (1, 1))
                self.assertTrue(sched.is_locked())
                self.assertFalse(sched.acquire_lock())
            finally:
                sched.release_lock()
            self.assertFalse(sched.is_locked())


class SafeWriteTests(unittest.TestCase):
    def test_a_write_that_is_cut_off_leaves_the_old_history_and_a_busy_file_is_waited_for(self) -> None:
        with tempfile.TemporaryDirectory() as d, mock.patch.object(sched.yt_mod, "HISTORY_PATH", Path(d) / "h.json"):
            sched.yt_mod.record_history({"file": "a.mp4"})
            with mock.patch("os.replace", side_effect=OSError("power cut")), self.assertRaises(OSError):
                sched.yt_mod.record_history({"file": "b.mp4"})
            real = os.replace
            busy = mock.Mock(side_effect=lambda *a: real(*a) if busy.call_count > 2 else (_ for _ in ()).throw(PermissionError()))
            with mock.patch("os.replace", busy), mock.patch("time.sleep"):
                sched.yt_mod.record_history({"file": "c.mp4"})
            kept = json.loads((Path(d) / "h.json").read_text(encoding="utf-8"))
            self.assertEqual([h["file"] for h in kept], ["c.mp4", "a.mp4"])


class StudioAccessTests(unittest.TestCase):
    def test_other_websites_cannot_use_the_local_studio(self) -> None:
        import http.client
        import threading

        import studio_dashboard as studio

        server = studio.ThreadingHTTPServer(("127.0.0.1", 0), studio.StudioHandler)
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        own = f"127.0.0.1:{server.server_address[1]}"

        def status(method: str, **headers: str) -> int:
            conn = http.client.HTTPConnection(own, timeout=5)
            conn.request(method, "/api/none", headers=headers)
            code = conn.getresponse().status
            conn.close()
            return code

        self.assertEqual(status("POST", Origin=f"http://{own}"), 404)
        self.assertEqual(status("POST", Origin="https://evil.example"), 403)
        self.assertEqual(status("GET", Host="evil.example"), 403)


if __name__ == "__main__":
    unittest.main()
