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
        rendered = ["roi-b-ko", "news-2026-12-20-x-ko", "capacity-a-en", "news-2026-12-22-y-ko", "news-2026-12-22-y-en", "device-c-ko"]
        with tempfile.TemporaryDirectory() as d:
            for i, stem in enumerate(rendered):
                f = Path(d) / f"{stem}.mp4"
                f.write_bytes(b"x")
                os.utime(f, (1_800_000_000 + i, 1_800_000_000 + i))
            with mock.patch.object(sched, "VIDEOS_DIR", Path(d)):
                got = [p["stem"] for p in sched.find_pending_rendered_shorts("both", [], set())]
        self.assertEqual(got, [
            "news-2026-12-22-y-ko", "news-2026-12-22-y-en", "news-2026-12-20-x-ko",
            "roi-b-ko", "capacity-a-en", "device-c-ko",
        ])


class AutopilotGuardTests(unittest.TestCase):
    def _run(self, held: int, cached: bool):
        with tempfile.TemporaryDirectory() as d:
            v = Path(d)
            pending = [
                {"path": v / f"s{i}-ko.mp4", "filename": f"s{i}-ko.mp4", "stem": f"s{i}-ko", "ageHours": 9.0,
                 "meta": {"title": "t", "description": "d", "comment": "c"}}
                for i in range(held)
            ]
            fail = {"passed": False, "blockingReasons": ["bad"], "fromCache": cached}
            live = {"activeTitles": set(), "bookedDatesKst": set(), "futureScheduled": [], "liveById": {}}
            with mock.patch.multiple(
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


if __name__ == "__main__":
    unittest.main()
