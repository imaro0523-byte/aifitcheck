#!/usr/bin/env python3
"""
AISpecLab — 5-Gate Automated Shorts Self-QA Engine (Tech Pronunciation + Real Audio Listening)

Verifies a rendered YouTube Short BEFORE automatic immediate public publishing:
  Gate 1: Pre-TTS Pronunciation Audit (catches unconverted ASCII/tech tokens in Korean TTS)
  Gate 2: Real Audio-Listening AI Audit (sends actual rendered MP4 audio to Gemini Multimodal
          to listen for mispronounced tech terms, garbled syllables, clipped endings, or factual drift)
  Gate 3: Media Stream Integrity (1080x1920 vertical, duration 18s-95s, audible RMS volume > -35dB)
  Gate 4: Metadata & Anti-Scam Safety (valid Title <= 100 chars, #Shorts, aispeclab.com, no placeholders)
  Gate 5: Persistent Verdict Store (`shorts-videos/qa-reports.json`, keyed by filename + mtime)

Usage:
  .venv-shorts\\Scripts\\python.exe scripts\\shorts_self_qa.py --file shorts-videos\\news-2026-12-22-claude-opus-5-6-ko.mp4
  .venv-shorts\\Scripts\\python.exe scripts\\shorts_self_qa.py --file shorts-videos\\...mp4 --force
"""

from __future__ import annotations

import argparse
import base64
import datetime as dt
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

import imageio_ffmpeg

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = ROOT / "scripts"
VIDEOS_DIR = ROOT / "shorts-videos"
PACK_PATH = ROOT / "shorts-scripts" / "shorts-pack.json"
QA_REPORTS_PATH = VIDEOS_DIR / "qa-reports.json"
KST = dt.timezone(dt.timedelta(hours=9))

if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import render_shorts as rs  # noqa: E402
import upload_youtube as yt_mod  # noqa: E402

# Only a reviewer checked against known good and bad Shorts may decide what goes public.
GEMINI_AUDIO_MODEL = "gemini-helium"
MAX_MINOR_DEFECTS = 2
DEFECT_LABELS_KO = {
    "extra_speech": "대본에 없는 말",
    "repeated": "반복 낭독",
    "missing": "누락",
    "wrong_word": "다르게 읽음",
    "mispronounced_term": "용어 발음",
    "clipped": "말 잘림",
    "garbled": "음성 깨짐",
}
BANNED_PLACEHOLDERS = ("TODO", "undefined", "NaN", "{{", "}}", "[여기에")
BANNED_SCAM_PATTERNS = ("curl ", "iwr ", "Invoke-Expression", "Invoke-WebRequest", "iex ")


def load_qa_reports() -> dict[str, Any]:
    if not QA_REPORTS_PATH.exists():
        return {}
    try:
        data = json.loads(QA_REPORTS_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def save_qa_reports(reports: dict[str, Any]) -> None:
    QA_REPORTS_PATH.parent.mkdir(parents=True, exist_ok=True)
    QA_REPORTS_PATH.write_text(json.dumps(reports, ensure_ascii=False, indent=2), encoding="utf-8")


def find_script_for_stem(stem: str) -> dict[str, Any] | None:
    if not PACK_PATH.exists():
        return None
    try:
        pack = json.loads(PACK_PATH.read_text(encoding="utf-8"))
        for s in pack.get("scripts") or []:
            if str(s.get("id", "")).strip() == stem:
                return s
    except Exception:
        return None
    return None


def audit_pronunciation_text(script: dict[str, Any] | None, lang: str) -> dict[str, Any]:
    """Gate 1: Verify Korean TTS normalization leaves zero raw/unconverted tech tokens."""
    if not script:
        return {
            "pass": True,
            "note": "스크립트 원본 없음(직접 렌더 파일) — 오디오 청취 검수로 진행",
            "unconvertedTokens": [],
            "normalizedBeats": [],
        }

    beats = script.get("beats") or []
    normalized_beats: list[str] = []
    unconverted: set[str] = set()

    for b in beats:
        raw = str(b.get("narration") or "").strip()
        if not raw:
            continue
        norm = rs.prepare_tts_text(raw, lang)
        normalized_beats.append(norm)
        if lang == "ko":
            # Detect any leftover Latin letters, digit+Latin unit (e.g. 24GB, 30B), or raw $ prices
            for tok in re.findall(r"[A-Za-z][A-Za-z0-9._/+%-]*|\d+[A-Za-z]+|\$\d[\d.,/]*", norm):
                unconverted.add(tok)

    passed = len(unconverted) == 0
    return {
        "pass": passed,
        "unconvertedTokens": sorted(unconverted),
        "normalizedBeats": normalized_beats,
        "note": (
            "한국어 전문 용어 100% 한글 발음 정규화 완료"
            if (passed and lang == "ko")
            else ("영문 스크립트 텍스트 정상" if passed else f"미변환 영문/기호 토큰 감지: {', '.join(sorted(unconverted)[:8])}")
        ),
    }


def audit_media_stream(mp4_path: Path) -> dict[str, Any]:
    """Gate 3: Verify resolution (1080x1920), duration (18s-95s), file size, and non-silent audio."""
    if not mp4_path.exists():
        return {"pass": False, "note": "MP4 파일이 존재하지 않습니다."}

    size_mb = round(mp4_path.stat().st_size / (1024 * 1024), 2)
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    proc = subprocess.run(
        [ffmpeg_exe, "-i", str(mp4_path), "-af", "volumedetect", "-f", "null", "-"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=45,
    )
    stderr = proc.stderr or ""

    dur_sec = 0.0
    m_dur = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", stderr)
    if m_dur:
        dur_sec = int(m_dur.group(1)) * 3600 + int(m_dur.group(2)) * 60 + float(m_dur.group(3))

    width, height = 0, 0
    m_res = re.search(r"Video:.*?,\s*(\d{3,4})x(\d{3,4})\b", stderr)
    if m_res:
        width, height = int(m_res.group(1)), int(m_res.group(2))

    has_audio = bool(re.search(r"Stream #\d+:\d+.*Audio:", stderr))
    mean_db = -99.0
    m_vol = re.search(r"mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB", stderr)
    if m_vol:
        mean_db = float(m_vol.group(1))

    issues: list[str] = []
    if size_mb < 1.2:
        issues.append(f"파일 용량이 너무 작음({size_mb} MB)")
    if width != 1080 or height != 1920:
        issues.append(f"세로 쇼츠 해상도 불일치({width}x{height})")
    if dur_sec < 18.0 or dur_sec > 95.0:
        issues.append(f"쇼츠 길이 기준 이탈({dur_sec:.1f}초, 허용 18~95초)")
    if not has_audio:
        issues.append("오디오 트랙 누락")
    elif mean_db < -35.0:
        issues.append(f"음성 볼륨이 너무 낮거나 무음({mean_db:.1f} dB)")

    return {
        "pass": len(issues) == 0,
        "sizeMB": size_mb,
        "durationSec": round(dur_sec, 1),
        "resolution": f"{width}x{height}",
        "meanVolumeDb": round(mean_db, 1),
        "issues": issues,
        "note": (
            f"정상 ({width}x{height}, {dur_sec:.1f}초, {size_mb}MB, 음량 {mean_db:.1f}dB)"
            if not issues
            else "; ".join(issues)
        ),
    }


def audit_metadata(mp4_path: Path) -> dict[str, Any]:
    """Gate 4: Verify upload sidecar Title, Description, Pinned Comment, and zero placeholder/scam strings."""
    meta = yt_mod.parse_upload_sidecar(mp4_path)
    title = meta.get("title", "").strip()
    desc = meta.get("description", "").strip()
    comment = meta.get("comment", "").strip()
    blob = f"{title}\n{desc}\n{comment}"

    issues: list[str] = []
    if not title or len(title) < 10:
        issues.append("제목이 비어있거나 너무 짧음")
    if len(title) > 100:
        issues.append(f"제목 길이 100자 초과({len(title)}자)")
    if "#shorts" not in f"{title}\n{desc}".lower():
        issues.append("제목·설명에 #Shorts 태그 누락")
    if "aispeclab.com" not in desc.lower():
        issues.append("설명에 aispeclab.com 공식 도메인 누락")
    if not comment:
        issues.append("고정용 첫 댓글 누락")
    for ph in BANNED_PLACEHOLDERS:
        if ph in blob:
            issues.append(f"미완성 플레이스홀더 감지: {ph}")
    for sc in BANNED_SCAM_PATTERNS:
        if sc.lower() in blob.lower():
            issues.append(f"보안 정책 금지 문자열 감지: {sc}")

    return {
        "pass": len(issues) == 0,
        "titleLength": len(title),
        "issues": issues,
        "note": f"메타데이터 정상 (제목 {len(title)}자)" if not issues else "; ".join(issues),
    }


def audit_audio_with_gemini(
    mp4_path: Path,
    lang: str,
    expected_script: str,
) -> dict[str, Any]:
    """Gate 2: Extract real rendered audio track & have Gemini multimodal listen for pronunciation mistakes."""
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key or not api_key.isascii():
        return {
            "pass": False,
            "ran": False,
            "pronunciationScore": 0,
            "fluencyScore": 0,
            "factAlignmentScore": 0,
            "mispronouncedTerms": ["GEMINI_API_KEY_MISSING"],
            "summaryKo": "GEMINI_API_KEY가 없어 오디오 발음 직접 청취 검수를 실행할 수 없습니다.",
            "modelUsed": "",
        }

    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    with tempfile.TemporaryDirectory(prefix="aispeclab_qa_") as tmpdir:
        mp3_path = Path(tmpdir) / "audio.mp3"
        proc = subprocess.run(
            [
                ffmpeg_exe,
                "-y",
                "-i",
                str(mp4_path),
                "-vn",
                "-ac",
                "1",
                "-ar",
                "16000",
                "-b:a",
                "48k",
                str(mp3_path),
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
            timeout=45,
        )
        if proc.returncode != 0 or not mp3_path.exists():
            return {
                "pass": False,
                "ran": False,
                "pronunciationScore": 0,
                "fluencyScore": 0,
                "factAlignmentScore": 0,
                "mispronouncedTerms": ["AUDIO_EXTRACT_FAILED"],
                "summaryKo": "MP4에서 오디오 추출에 실패했습니다.",
                "modelUsed": "",
            }
        audio_b64 = base64.b64encode(mp3_path.read_bytes()).decode("ascii")

    lang_desc = "Korean (한국어)" if lang == "ko" else "English"
    prompt = f"""You are the audio reviewer for AISpecLab YouTube Shorts ({lang_desc}). Listen to the whole track, then compare it with the intended script.
Background music and sound effects are intentional. Fast pacing is intentional.

1. "transcript": write every word that is spoken, verbatim and in order, including anything that is not in the script and anything said twice.
2. "defects": list each real problem a native listener would notice. Use one entry per problem:
   - "type": "extra_speech" (voice directions or other words not in the script), "repeated" (a phrase or sentence said twice), "missing" (script words not spoken), "wrong_word" (a different word, number, unit or price), "mispronounced_term" (a tech term, model name or hardware name said wrongly), "clipped" (a word cut off, especially the last one), "garbled" (unintelligible or robotic audio).
   - "severity": "blocking" if a viewer would be misled, confused or would notice broken audio; otherwise "minor".
   - "expected" and "heard": short quotes.
   A "(read as: ...)" line gives the exact pronunciation the voice was told to use; speech that matches it or sounds the same is correct. Spelling differences in your own transcription and units spoken in full (14B as "14 billion") are not defects.
   If there are no problems, return an empty list.
3. "summaryKo": one or two Korean sentences.

INTENDED SCRIPT:
{expected_script or "(No script available: judge clarity and tech-term pronunciation only)"}

Return ONLY JSON: {{"transcript": "...", "defects": [], "summaryKo": "..."}}"""

    payload = json.dumps(
        {
            "contents": [
                {
                    "role": "user",
                    "parts": [{"inlineData": {"mimeType": "audio/mpeg", "data": audio_b64}}, {"text": prompt}],
                }
            ],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0.1},
        }
    ).encode("utf-8")
    last_err = ""
    for _ in range(2):
        req = urllib.request.Request(
            f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_AUDIO_MODEL}:generateContent",
            data=payload,
            headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=75) as resp:
                raw = json.loads(resp.read().decode("utf-8"))
            txt = raw["candidates"][0]["content"]["parts"][0]["text"]
            verdict = json.loads(re.sub(r"^```json\s*|\s*```$", "", txt.strip()))
            return {**judge_verdict(verdict, expected_script), "ran": True, "modelUsed": GEMINI_AUDIO_MODEL}
        except Exception as exc:
            last_err = f"{GEMINI_AUDIO_MODEL}: {exc}"

    return {
        "pass": False,
        "ran": False,
        "pronunciationScore": 0,
        "fluencyScore": 0,
        "factAlignmentScore": 0,
        "mispronouncedTerms": [],
        "issues": [f"Gemini 오디오 검수 호출 실패 ({last_err[:160]})"],
        "summaryKo": "AI 오디오 청취 검수 API 호출에 실패해 안전을 위해 자동 공개를 보류했습니다.",
        "modelUsed": "",
    }


def judge_verdict(verdict: dict[str, Any], expected_script: str) -> dict[str, Any]:
    """Turn the reviewer's transcript and defect list into pass/hold plus scores that follow from the defects."""

    def letters(text: str) -> int:
        return len(re.sub(r"[\W_]+", "", text))

    defects = [
        {k: str(d.get(k) or "").strip() for k in ("type", "severity", "expected", "heard")}
        for d in (verdict.get("defects") or [])
        if isinstance(d, dict)
    ]
    script = " ".join(re.findall(r"^\[Beat \d+\] (.*)$", expected_script, flags=re.MULTILINE))
    if script:
        # Independent of the reviewer's opinion: far more or less speech than written is never fine.
        ratio = letters(str(verdict.get("transcript") or "")) / max(1, letters(script))
        if ratio > 1.4:
            defects.append({"type": "extra_speech", "severity": "blocking", "expected": "대본 분량", "heard": f"{ratio:.0%}"})
        elif ratio < 0.7:
            defects.append({"type": "missing", "severity": "blocking", "expected": "대본 분량", "heard": f"{ratio:.0%}"})

    def score(*types: str) -> int:
        lost = sum(5 if d["severity"] == "minor" else 20 for d in defects if d["type"] in types)
        return max(0, 100 - lost)

    terms = [d for d in defects if d["type"] == "mispronounced_term"]
    blocking = [d for d in defects if d["severity"] != "minor"]
    return {
        "pass": not blocking and not terms and len(defects) <= MAX_MINOR_DEFECTS,
        "pronunciationScore": score("mispronounced_term", "wrong_word"),
        "fluencyScore": score("extra_speech", "repeated", "clipped", "garbled"),
        "factAlignmentScore": score("extra_speech", "repeated", "missing", "wrong_word"),
        "mispronouncedTerms": [f"{d['expected']} -> {d['heard']}" for d in terms],
        "issues": [
            f"{DEFECT_LABELS_KO.get(d['type'], d['type'])}{'(경미)' if d['severity'] == 'minor' else ''}: "
            f"{d['expected'][:60]} -> {d['heard'][:60]}"
            for d in defects
        ],
        "summaryKo": str(verdict.get("summaryKo") or ""),
        "transcript": str(verdict.get("transcript") or ""),
        "defects": defects,
    }


def listen_with_confirmation(mp4_path: Path, lang: str, expected_script: str) -> dict[str, Any]:
    """Hold a video over minor defects only when a second, independent listen does not pass it either."""
    first = audit_audio_with_gemini(mp4_path, lang, expected_script)
    defects = first.get("defects") or []
    if first["pass"] or not defects or any(d["severity"] != "minor" for d in defects):
        return first
    second = audit_audio_with_gemini(mp4_path, lang, expected_script)
    return second if second.get("ran") else first


def run_self_qa(mp4_path: Path, force: bool = False) -> dict[str, Any]:
    """Run all 5 Self-QA gates and cache verdict by filename + file mtime."""
    mp4_path = mp4_path.resolve()
    reports = load_qa_reports()
    mtime = round(mp4_path.stat().st_mtime, 2) if mp4_path.exists() else 0.0
    cached = reports.get(mp4_path.name)
    if not force and cached and cached.get("mtime") == mtime:
        return {**cached, "fromCache": True}

    stem = mp4_path.stem
    lang = "en" if stem.endswith("-en") else "ko"
    script = find_script_for_stem(stem)

    gate1 = audit_pronunciation_text(script, lang)
    gate3 = audit_media_stream(mp4_path)
    gate4 = audit_metadata(mp4_path)

    expected_lines: list[str] = []
    for i, b in enumerate((script or {}).get("beats") or []):
        narration = str(b.get("narration") or "").strip()
        expected_lines.append(f"[Beat {i + 1}] {narration}")
        spoken = rs.prepare_tts_text(narration, lang)
        if spoken != narration:
            expected_lines.append(f"  (read as: {spoken})")
    expected_script = "\n".join(expected_lines)
    if not expected_script:
        meta = yt_mod.parse_upload_sidecar(mp4_path)
        expected_script = f"Title: {meta.get('title', '')}\n{meta.get('description', '')}"

    gate2 = listen_with_confirmation(mp4_path, lang, expected_script)

    # Gate 1 checks current rules on script text; if an older MP4 was rendered before rules update,
    # Gate 2 (real audio listening!) is the ground truth of what the audio actually sounds like.
    overall_pass = bool(gate1["pass"] and gate2["pass"] and gate3["pass"] and gate4["pass"])

    blocking_reasons: list[str] = []
    if not gate1["pass"]:
        blocking_reasons.append(f"[발음 사전] {gate1['note']}")
    if not gate2["pass"]:
        blocking_reasons.append(f"[오디오 검수] {'; '.join(gate2.get('issues') or []) or gate2.get('summaryKo', '')}")
    if not gate3["pass"]:
        blocking_reasons.append(f"[영상/음향 규격] {gate3['note']}")
    if not gate4["pass"]:
        blocking_reasons.append(f"[메타데이터] {gate4['note']}")

    report = {
        "filename": mp4_path.name,
        "stem": stem,
        "lang": lang,
        "mtime": mtime,
        "checkedAt": dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M:%S KST"),
        "passed": overall_pass,
        "pronunciationScore": gate2.get("pronunciationScore", 0),
        "fluencyScore": gate2.get("fluencyScore", 0),
        "factAlignmentScore": gate2.get("factAlignmentScore", 0),
        "mispronouncedTerms": gate2.get("mispronouncedTerms") or [],
        "unconvertedTokens": gate1.get("unconvertedTokens") or [],
        "summaryKo": gate2.get("summaryKo") or gate1.get("note", ""),
        "blockingReasons": blocking_reasons,
        "gates": {
            "preTtsPronunciation": {k: v for k, v in gate1.items() if k != "normalizedBeats"},
            "audioListeningAi": gate2,
            "mediaStream": gate3,
            "metadata": gate4,
        },
    }

    # A reviewer outage says nothing about the video, so leave it unrecorded and ask again next time.
    if gate2.get("ran"):
        reports[mp4_path.name] = report
        save_qa_reports(reports)
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description="AISpecLab 5-Gate Shorts Self-QA (Pronunciation + Audio AI)")
    parser.add_argument("--file", required=True, help="Path to rendered MP4 file")
    parser.add_argument("--force", action="store_true", help="Bypass cached QA result and re-verify audio")
    args = parser.parse_args()

    mp4 = Path(args.file)
    if not mp4.is_absolute():
        mp4 = (ROOT / mp4).resolve()

    res = run_self_qa(mp4, force=args.force)
    print(json.dumps(res, ensure_ascii=False, indent=2))
    sys.exit(0 if res["passed"] else 2)


if __name__ == "__main__":
    main()
