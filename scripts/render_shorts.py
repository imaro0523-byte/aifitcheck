#!/usr/bin/env python3
"""
AIFitCheck — 1-Click 1080x1920 YouTube Shorts MP4 Renderer
Supports:
  1. 100% Free Auto Mode: Live headless Chrome captures of AIFitCheck + Ken Burns
     motion + Pillow kinetic captions + Edge-TTS Neural Voice + FFmpeg MP4.
  2. Google AI Pro Veo Hybrid Mode:
     - Drop any Veo clip from Google Flow (1,000 monthly credits) into
       shorts-assets/broll/<script-id>.mp4 (or default-hook.mp4) and it
       automatically becomes Beat 1 (the 0-3s cinematic hook)!
     - Or pass --veo with GEMINI_API_KEY set (covered by Google AI Pro's
       $10/mo AI Studio credit; Veo 3.1 Lite ~$0.05/s = ~$0.25/hook).

Usage:
  .venv-shorts/Scripts/python.exe scripts/render_shorts.py --limit 3
  .venv-shorts/Scripts/python.exe scripts/render_shorts.py --id guide-rtx-4060-8gb-vs-rtx-3060-12gb-local-ai-ko
  .venv-shorts/Scripts/python.exe scripts/render_shorts.py --id rankings-dec-2026-ko --veo
"""

import argparse
import asyncio
import base64
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap
import time
import urllib.error
import urllib.request
from pathlib import Path

import edge_tts
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent


def load_local_env_files() -> None:
    """Load local gitignored .env files (.env.shorts.local > .env.local > .env) without overwriting set shell vars."""
    for name in (".env.shorts.local", ".env.local", ".env"):
        env_path = ROOT / name
        if not env_path.exists():
            continue
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if not key or not val:
                continue
            existing = os.environ.get(key, "").strip()
            # Prefer valid ASCII env-file value if shell var is unset or still a non-ASCII placeholder
            if not existing or not existing.isascii():
                os.environ[key] = val


load_local_env_files()

PACK_PATH = ROOT / "shorts-scripts" / "shorts-pack.json"
OUT_DIR = ROOT / "shorts-videos"
BROLL_DIR = ROOT / "shorts-assets" / "broll"
FLOW_BROLL_DIR = BROLL_DIR / "flow"
VEO_USAGE_PATH = ROOT / "shorts-assets" / ".veo-usage.json"

SITE_URL_RAW = os.environ.get("NEXT_PUBLIC_SITE_URL", "https://aifitcheck.pages.dev").strip()
SITE_DOMAIN = re.sub(r"^https?://", "", SITE_URL_RAW).rstrip("/")
DEFAULT_MAX_VEO_MONTHLY = int(os.environ.get("MAX_VEO_MONTHLY", "30") or "30")  # 30 x ~$0.28 (4s 720p Gemini Omni 1.2 Flash) = ~$8.40 (~KRW 11,300 < KRW 13,000 alert & $10 Pro credit)

WIDTH = 1080
HEIGHT = 1920
FPS = 30

CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
]

FONT_KO_BOLD = r"C:\Windows\Fonts\malgunbd.ttf"
FONT_KO_REG = r"C:\Windows\Fonts\malgun.ttf"
FONT_EN_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_EN_REG = r"C:\Windows\Fonts\segoeui.ttf"


def find_browser() -> str:
    for p in CHROME_CANDIDATES:
        if os.path.exists(p):
            return p
    raise RuntimeError("No Chrome or Edge executable found for live page capture.")


def get_font(lang: str, size: int, bold: bool = True) -> ImageFont.FreeTypeFont:
    candidates = (
        [FONT_KO_BOLD, FONT_KO_REG, FONT_EN_BOLD]
        if lang == "ko"
        else [FONT_EN_BOLD, FONT_KO_BOLD, FONT_EN_REG]
    )
    if not bold:
        candidates = (
            [FONT_KO_REG, FONT_KO_BOLD, FONT_EN_REG]
            if lang == "ko"
            else [FONT_EN_REG, FONT_KO_REG, FONT_EN_BOLD]
        )
    for fp in candidates:
        if os.path.exists(fp):
            return ImageFont.truetype(fp, size)
    return ImageFont.load_default()


def clean_caption_text(text: str) -> str:
    # Strip emoji glyphs, variation selectors (U+FE0E/U+FE0F), and ZWJ so Windows fonts never draw empty tofu boxes
    cleaned = re.sub(r"[\U00010000-\U0010ffff\u2600-\u27bf\ufe0e\ufe0f\u200d]", "", text)
    return re.sub(r"\s{2,}", " ", cleaned).strip()


def format_viewer_phase_badge(phase: str, beat_idx: int, beat_count: int, lang: str) -> str:
    """Ensure viewers see crisp editorial chapter tags rather than internal scriptwriting notes."""
    p = clean_caption_text(phase)
    internal_markers = ("3중 훅", "Triple-Layer", "유입 CTA", "Funnel CTA", "심리스 루프", "1.5초 컷", "Payoff")
    if any(m in p for m in internal_markers):
        if lang == "ko":
            defaults = ["핵심 이슈", "실사용 팩트", "핵심 비교", "1줄 결론", "3초 무료 진단"]
        else:
            defaults = ["KEY TAKEAWAY", "REAL BENCHMARK", "PROS vs CONS", "FINAL VERDICT", "FREE 3s SCAN"]
        if beat_idx == beat_count - 1:
            return defaults[-1]
        return defaults[min(beat_idx, len(defaults) - 1)]
    return p


def wrap_text_pixels(
    draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_width: int
) -> list[str]:
    text = clean_caption_text(text)
    if not text:
        return []
    words = text.split(" ")
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = f"{current} {word}".strip()
        bbox = draw.textbbox((0, 0), candidate, font=font)
        if bbox[2] - bbox[0] <= max_width or not current:
            current = candidate
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)
    # Fallback hard wrap if any single token is still too wide
    final: list[str] = []
    for line in lines:
        bbox = draw.textbbox((0, 0), line, font=font)
        if bbox[2] - bbox[0] <= max_width:
            final.append(line)
        else:
            final.extend(textwrap.wrap(line, width=max(10, len(line) // 2)))
    return final


def capture_live_tall_screenshot(browser_exe: str, url: str, out_png: Path) -> bool:
    """Capture a crisp 1080x3600 mobile retina tall screenshot of the live AIFitCheck URL."""
    cmd = [
        browser_exe,
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--no-sandbox",
        "--force-device-scale-factor=2",
        "--window-size=540,1800",
        "--virtual-time-budget=7000",
        f"--screenshot={out_png}",
        url,
    ]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=45)
    return res.returncode == 0 and out_png.exists() and out_png.stat().st_size > 10_000


def slice_beat_backgrounds(tall_png: Path, beat_count: int, work_dir: Path) -> list[Path]:
    """Slice distinct vertical crops from the tall live screenshot for visual variety across beats."""
    img = Image.open(tall_png).convert("RGB")
    w, h = img.size
    if w != WIDTH:
        scale = WIDTH / float(w)
        img = img.resize((WIDTH, max(HEIGHT, int(h * scale))), Image.Resampling.LANCZOS)
        w, h = img.size

    if h < HEIGHT:
        canvas = Image.new("RGB", (WIDTH, HEIGHT), (15, 23, 42))
        canvas.paste(img, (0, 0))
        img = canvas
        h = HEIGHT

    max_y = max(0, h - HEIGHT)
    paths: list[Path] = []
    for i in range(beat_count):
        frac = 0.0 if beat_count <= 1 else i / float(beat_count - 1)
        y0 = int(max_y * min(1.0, frac * 0.92))
        crop = img.crop((0, y0, WIDTH, y0 + HEIGHT))
        # Subtle dark gradient vignette so center kinetic captions pop with high contrast
        overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
        d = ImageDraw.Draw(overlay)
        d.rectangle([0, 0, WIDTH, 260], fill=(15, 23, 42, 165))
        d.rectangle([0, HEIGHT - 560, WIDTH, HEIGHT], fill=(15, 23, 42, 195))
        merged = Image.alpha_composite(crop.convert("RGBA"), overlay).convert("RGB")
        p = work_dir / f"bg_{i}.png"
        merged.save(p, "PNG")
        paths.append(p)
    return paths


def create_fallback_background(title: str, lang: str, out_png: Path) -> None:
    img = Image.new("RGB", (WIDTH, HEIGHT), (15, 23, 42))
    draw = ImageDraw.Draw(img)
    for y in range(HEIGHT):
        ratio = y / HEIGHT
        r = int(15 + 18 * ratio)
        g = int(23 + 45 * ratio)
        b = int(42 + 95 * (1 - abs(ratio - 0.5)))
        draw.line([(0, y), (WIDTH, y)], fill=(r, g, b))
    f_brand = get_font(lang, 56, bold=True)
    draw.text((80, 140), "AIFitCheck", font=f_brand, fill=(255, 255, 255))
    img.save(out_png, "PNG")


def build_caption_overlay(
    lang: str,
    beat_idx: int,
    beat_count: int,
    phase: str,
    center_caption: str,
    narration: str,
    out_png: Path,
) -> None:
    """Create a 1080x1920 transparent RGBA overlay with YouTube Shorts safe-zone captions."""
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    # 1. Top progress bar & brand pill (safe area y=90..180)
    bar_x0, bar_x1, bar_y = 64, WIDTH - 64, 92
    draw.rounded_rectangle([bar_x0, bar_y, bar_x1, bar_y + 12], radius=6, fill=(255, 255, 255, 65))
    prog_w = int((bar_x1 - bar_x0) * ((beat_idx + 1) / float(beat_count)))
    draw.rounded_rectangle(
        [bar_x0, bar_y, bar_x0 + max(24, prog_w), bar_y + 12],
        radius=6,
        fill=(250, 204, 21, 255),
    )

    f_top = get_font(lang, 34, bold=True)
    brand_text = "AIFitCheck  |  2026.12 LIVE"
    draw.rounded_rectangle([64, 124, 585, 190], radius=22, fill=(37, 99, 235, 235))
    draw.text((92, 136), brand_text, font=f_top, fill=(255, 255, 255, 255))

    # Step indicator badge on top right
    step_label = f"{beat_idx + 1} / {beat_count}"
    draw.rounded_rectangle([WIDTH - 190, 124, WIDTH - 64, 190], radius=22, fill=(15, 23, 42, 220))
    draw.text((WIDTH - 160, 136), step_label, font=f_top, fill=(250, 204, 21, 255))

    # 2. Center Kinetic Caption Card (safe zone y=780..1280, leaves right 140px clear for YT buttons)
    card_x0 = 56
    card_x1 = WIDTH - 132
    max_text_w = (card_x1 - card_x0) - 68

    f_phase = get_font(lang, 30, bold=True)
    f_headline = get_font(lang, 56 if lang == "ko" else 52, bold=True)
    f_sub = get_font(lang, 38 if lang == "ko" else 36, bold=False)

    phase_clean = format_viewer_phase_badge(phase, beat_idx, beat_count, lang)
    headline_lines = wrap_text_pixels(draw, center_caption, f_headline, max_text_w)[:3]
    # Show concise punchy narration excerpt (first ~90 chars) for mute viewers
    narr_short = clean_caption_text(narration)
    if len(narr_short) > 105:
        narr_short = narr_short[:102].rstrip() + "..."
    sub_lines = wrap_text_pixels(draw, narr_short, f_sub, max_text_w)[:3]

    line_h_head = 72
    line_h_sub = 52
    card_h = 84 + len(headline_lines) * line_h_head + (len(sub_lines) * line_h_sub + 24 if sub_lines else 0)
    card_y0 = max(680, int(1020 - card_h / 2))
    card_y1 = card_y0 + card_h

    # High-contrast card with bright accent border
    border_col = (250, 204, 21, 245) if beat_idx == 0 else (59, 130, 246, 235)
    draw.rounded_rectangle(
        [card_x0, card_y0, card_x1, card_y1],
        radius=30,
        fill=(15, 23, 42, 232),
        outline=border_col,
        width=5,
    )

    cur_y = card_y0 + 26
    draw.text((card_x0 + 34, cur_y), phase_clean, font=f_phase, fill=(147, 197, 253, 255))
    cur_y += 48

    for hl in headline_lines:
        draw.text((card_x0 + 34, cur_y), hl, font=f_headline, fill=(250, 204, 21, 255))
        cur_y += line_h_head

    if sub_lines:
        cur_y += 10
        for sl in sub_lines:
            draw.text((card_x0 + 34, cur_y), sl, font=f_sub, fill=(241, 245, 249, 255))
            cur_y += line_h_sub

    # 3. Persistent Bottom Direct URL & Profile/Related Video CTA Bar (y=1435..1517, safely above YT bottom UI)
    cta_text = (
        f"{SITE_DOMAIN}  |  프로필·관련영상 링크"
        if lang == "ko"
        else f"{SITE_DOMAIN}  |  Link in Profile & Video"
    )
    f_cta = get_font(lang, 31 if lang == "ko" else 30, bold=True)
    cta_y0 = 1435
    draw.rounded_rectangle(
        [56, cta_y0, WIDTH - 132, cta_y0 + 84],
        radius=20,
        fill=(16, 185, 129, 240),
    )
    tb = draw.textbbox((0, 0), cta_text, font=f_cta)
    tw = tb[2] - tb[0]
    cta_x = 56 + max(24, int(((WIDTH - 132 - 56) - tw) / 2))
    draw.text((cta_x, cta_y0 + 23), cta_text, font=f_cta, fill=(255, 255, 255, 255))

    overlay.save(out_png, "PNG")


async def synth_beat_tts(text: str, lang: str, out_mp3: Path) -> None:
    voices = (
        ["ko-KR-InJoonNeural", "ko-KR-SunHiNeural"]
        if lang == "ko"
        else ["en-US-GuyNeural", "en-US-ChristopherNeural", "en-US-AriaNeural"]
    )
    rate = "+16%" if lang == "ko" else "+12%"
    last_err = None
    for attempt in range(4):
        voice = voices[attempt % len(voices)]
        try:
            comm = edge_tts.Communicate(text, voice=voice, rate=rate)
            await comm.save(str(out_mp3))
            if out_mp3.exists() and out_mp3.stat().st_size > 1000:
                return
        except Exception as exc:
            last_err = exc
            print(f"[tts] Retry {attempt + 1}/4 ({voice}) after error: {exc}")
            await asyncio.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"Edge-TTS failed after retries: {last_err}")


def get_audio_duration(ffmpeg_exe: str, media_path: Path) -> float:
    res = subprocess.run(
        [ffmpeg_exe, "-i", str(media_path)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="ignore",
    )
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", res.stderr)
    if not m:
        return 4.0
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


def load_veo_usage() -> dict:
    ym = time.strftime("%Y-%m")
    if VEO_USAGE_PATH.exists():
        try:
            data = json.loads(VEO_USAGE_PATH.read_text(encoding="utf-8"))
            if data.get("month") == ym:
                return data
        except Exception:
            pass
    return {"month": ym, "count": 0, "estimatedUsd": 0.0, "exhausted": False}


def save_veo_usage(data: dict) -> None:
    VEO_USAGE_PATH.parent.mkdir(parents=True, exist_ok=True)
    VEO_USAGE_PATH.write_text(json.dumps(data, indent=2), encoding="utf-8")


def pick_method_b_flow_clip(script_id: str) -> Path | None:
    """Method B fallback: topic-match first (gpu/macbook/rankings), then deterministic rotation across shorts-assets/broll/flow/*.mp4."""
    FLOW_BROLL_DIR.mkdir(parents=True, exist_ok=True)
    pool = sorted(FLOW_BROLL_DIR.glob("*.mp4"))
    if pool:
        sid = script_id.lower()
        keyword_groups = [
            (("rtx", "gpu", "radeon", "vram"), ("gpu", "rtx")),
            (("macbook", "mac-", "laptop", "notebook"), ("macbook", "laptop")),
            (("ranking", "leaderboard", "chatgpt", "claude"), ("ranking", "podium")),
        ]
        for id_keys, file_keys in keyword_groups:
            if any(k in sid for k in id_keys):
                matched = [p for p in pool if any(fk in p.name.lower() for fk in file_keys)]
                if matched:
                    return matched[sum(ord(ch) for ch in sid) % len(matched)]
        idx = sum(ord(ch) for ch in script_id) % len(pool)
        return pool[idx]
    default_broll = BROLL_DIR / "default-hook.mp4"
    if default_broll.exists():
        return default_broll
    return None


def _extract_interaction_video(data: dict) -> tuple[bytes | None, str | None]:
    """Recursively extract inline base64 MP4 bytes or downloadable video URI from any Gemini Interactions response."""

    def walk(node: object, video_hint: bool = False) -> tuple[bytes | None, str | None]:
        if isinstance(node, list):
            for elem in node:
                b, u = walk(elem, video_hint)
                if b is not None or u is not None:
                    return b, u
            return None, None
        if not isinstance(node, dict):
            return None, None

        itype = str(node.get("type", "")).lower()
        mime = str(node.get("mime_type") or node.get("mimeType") or "").lower()
        is_vid = video_hint or itype == "video" or mime.startswith("video/")

        if is_vid:
            for key in ("data", "bytes", "video_bytes", "videoBytes"):
                val = node.get(key)
                if isinstance(val, str) and len(val) > 1000:
                    try:
                        return base64.b64decode(val), None
                    except Exception:
                        pass
            for key in ("uri", "url", "file_uri", "fileUri", "video_uri", "download_uri"):
                val = node.get(key)
                if isinstance(val, str) and (val.startswith("http") or val.startswith("files/")):
                    return None, val

        # Also detect raw base64 MP4 headers anywhere in large string values
        for key, val in node.items():
            if isinstance(val, str) and len(val) > 20_000 and key in ("data", "bytes", "content"):
                try:
                    decoded = base64.b64decode(val[:64])
                    if b"ftyp" in decoded or b"webm" in decoded.lower():
                        return base64.b64decode(val), None
                except Exception:
                    pass

        for key, val in node.items():
            if isinstance(val, (dict, list)):
                b, u = walk(val, is_vid or "video" in key.lower())
                if b is not None or u is not None:
                    return b, u
        return None, None

    return walk(data, False)


def maybe_generate_veo_hook(
    script: dict, out_mp4: Path, max_veo_monthly: int = DEFAULT_MAX_VEO_MONTHLY
) -> Path | None:
    """
    Method A: Google AI Pro Video Hook Generator with automatic safety cap.
    Uses GEMINI_API_KEY on the billing-linked AI Studio project (covered by Google AI Pro's
    $10/mo = KRW 13,436 developer credit).
    Default model (Dec 2026): `gemini-omni-1.2-flash` via `/v1beta/interactions`
      - 4s 720p vertical 9:16 hook ~= $0.28 (~KRW 380) -> 30 clips/mo ~= $8.40 < $10 credit.
    Also supports legacy/GA `veo-*` via `predictLongRunning` if VEO_MODEL starts with `veo-`.
    Automatically marks exhausted & switches to Method B (Google Flow pool) on cap or 403/429/quota.
    """
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        print(
            "[video:A] GEMINI_API_KEY not set (put it in .env.shorts.local) -> switching to Method B (Google Flow pool)."
        )
        return None
    if not api_key.isascii() or api_key.upper().startswith("YOUR_") or len(api_key) < 20:
        print(
            "[video:A] GEMINI_API_KEY looks like a placeholder (not a real AIza... key) -> switching to Method B (Google Flow pool)."
        )
        return None

    usage = load_veo_usage()
    if usage.get("exhausted") or usage.get("count", 0) >= max_veo_monthly:
        print(
            f"[video:A] Monthly safety cap reached ({usage.get('count', 0)}/{max_veo_monthly} clips, "
            f"~${usage.get('estimatedUsd', 0.0):.2f}) -> auto-switching to Method B (Google Flow pool)!"
        )
        return None

    model = os.environ.get("VEO_MODEL", "gemini-omni-1.2-flash").strip()
    prompt = (
        f"Create a crisp 4-second vertical 9:16 720p cinematic tech B-roll clip (no text or watermarks) "
        f"showing glowing modern AI workstation GPU hardware and futuristic dark-blue and emerald neon "
        f"data streams illustrating '{script['title']}'."
    )

    try:
        print(
            f"[video:A] Requesting 4s 9:16 720p hook via {model} "
            f"({usage['count'] + 1}/{max_veo_monthly} this month)..."
        )
        if model.startswith("veo-"):
            # Legacy / GA Veo predictLongRunning path (4s/6s/8s)
            endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:predictLongRunning"
            payload = json.dumps(
                {
                    "instances": [{"prompt": prompt}],
                    "parameters": {"aspectRatio": "9:16", "durationSeconds": 4},
                }
            ).encode("utf-8")
            req = urllib.request.Request(
                endpoint,
                data=payload,
                headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=30) as resp:
                op = json.loads(resp.read().decode("utf-8"))
            op_name = op.get("name")
            if not op_name:
                print("[video:A] Unexpected response without operation name -> switching to Method B.")
                return None

            poll_url = f"https://generativelanguage.googleapis.com/v1beta/{op_name}"
            for _ in range(36):
                time.sleep(5)
                preq = urllib.request.Request(poll_url, headers={"x-goog-api-key": api_key})
                with urllib.request.urlopen(preq, timeout=20) as presp:
                    status = json.loads(presp.read().decode("utf-8"))
                if status.get("done"):
                    samples = (
                        status.get("response", {})
                        .get("generateVideoResponse", {})
                        .get("generatedSamples", [])
                    )
                    uri = samples[0].get("video", {}).get("uri") if samples else None
                    if uri:
                        BROLL_DIR.mkdir(parents=True, exist_ok=True)
                        dreq = urllib.request.Request(uri, headers={"x-goog-api-key": api_key})
                        with urllib.request.urlopen(dreq, timeout=60) as dresp:
                            out_mp4.write_bytes(dresp.read())
                        usage["count"] = int(usage.get("count", 0)) + 1
                        usage["estimatedUsd"] = round(usage["count"] * 0.28, 2)
                        save_veo_usage(usage)
                        print(
                            f"[video:A] Saved hook -> {out_mp4.name} "
                            f"(monthly usage: {usage['count']}/{max_veo_monthly}, ~${usage['estimatedUsd']:.2f})"
                        )
                        return out_mp4
                    break
        else:
            # Official Dec 2026 Gemini Omni Flash Interactions API (/v1beta/interactions)
            endpoint = "https://generativelanguage.googleapis.com/v1beta/interactions"
            payload = json.dumps(
                {
                    "model": model,
                    "input": prompt,
                    "background": True,
                    "response_modalities": ["video"],
                }
            ).encode("utf-8")
            req = urllib.request.Request(
                endpoint,
                data=payload,
                headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=45) as resp:
                inter = json.loads(resp.read().decode("utf-8"))

            inter_id = inter.get("id")
            raw_bytes, vid_uri = _extract_interaction_video(inter)
            if raw_bytes is None and vid_uri is None and inter_id:
                poll_url = f"https://generativelanguage.googleapis.com/v1beta/interactions/{inter_id}"
                for _ in range(48):
                    state = str(inter.get("status", "")).lower()
                    if state in ("completed", "failed", "cancelled", "error"):
                        break
                    time.sleep(5)
                    preq = urllib.request.Request(poll_url, headers={"x-goog-api-key": api_key})
                    with urllib.request.urlopen(preq, timeout=25) as presp:
                        inter = json.loads(presp.read().decode("utf-8"))
                    raw_bytes, vid_uri = _extract_interaction_video(inter)
                    if raw_bytes is not None or vid_uri is not None:
                        break

            if raw_bytes is None and vid_uri:
                dl_url = (
                    vid_uri
                    if vid_uri.startswith("http")
                    else f"https://generativelanguage.googleapis.com/v1beta/{vid_uri.lstrip('/')}?alt=media"
                )
                dreq = urllib.request.Request(dl_url, headers={"x-goog-api-key": api_key})
                with urllib.request.urlopen(dreq, timeout=90) as dresp:
                    raw_bytes = dresp.read()

            if raw_bytes and len(raw_bytes) > 10_000:
                BROLL_DIR.mkdir(parents=True, exist_ok=True)
                out_mp4.write_bytes(raw_bytes)
                usage["count"] = int(usage.get("count", 0)) + 1
                usage["estimatedUsd"] = round(usage["count"] * 0.28, 2)
                save_veo_usage(usage)
                print(
                    f"[video:A] Saved Gemini Omni hook -> {out_mp4.name} "
                    f"(monthly usage: {usage['count']}/{max_veo_monthly}, ~${usage['estimatedUsd']:.2f})"
                )
                return out_mp4

            # Save sanitized schema snapshot (truncate long strings, never log keys) for troubleshooting
            def _scrub(obj: object) -> object:
                if isinstance(obj, dict):
                    return {k: _scrub(v) for k, v in obj.items()}
                if isinstance(obj, list):
                    return [_scrub(v) for v in obj[:5]]
                if isinstance(obj, str) and len(obj) > 180:
                    return f"{obj[:120]}... <len={len(obj)}>"
                return obj

            debug_path = ROOT / "shorts-assets" / ".last-interaction-debug.json"
            debug_path.parent.mkdir(parents=True, exist_ok=True)
            debug_path.write_text(
                json.dumps(_scrub(inter), ensure_ascii=False, indent=2), encoding="utf-8"
            )
            print(
                f"[video:A] Interaction finished without video output "
                f"(status={inter.get('status')}, saved debug schema -> {debug_path.name}) -> falling back to Method B."
            )
    except urllib.error.HTTPError as exc:
        body = ""
        try:
            body = exc.read().decode("utf-8", errors="ignore")
        except Exception:
            pass
        if exc.code in (403, 429) or "RESOURCE_EXHAUSTED" in body or "quota" in body.lower():
            usage["exhausted"] = True
            save_veo_usage(usage)
            print(
                f"[video:A] Quota/Credit exhausted (HTTP {exc.code}) -> auto-switching to Method B (Google Flow pool)!"
            )
        else:
            print(f"[video:A] HTTP {exc.code} ({body[:220]}) -> falling back to Method B.")
    except Exception as exc:
        print(f"[video:A] API call failed ({exc}) -> falling back to Method B.")
    return None


def resolve_hook_broll(
    script: dict, use_veo: bool, max_veo_monthly: int
) -> Path | None:
    """
    3-Tier Automatic Hook Cascade:
      0. Cached per-script clip (shorts-assets/broll/<id>.mp4) -> $0 reuse
      1. Method A: Google Veo 3.1 API (auto-capped at max_veo_monthly, ~$9.50 < $10 credit)
      2. Method B: Google Flow drop-in pool (shorts-assets/broll/flow/*.mp4 or default-hook.mp4)
      3. Method C: None -> live Chrome 1080x1920 Retina capture of AIFitCheck
    """
    sid = script["id"]
    specific_broll = BROLL_DIR / f"{sid}.mp4"
    if specific_broll.exists():
        print(f"[hook:cache] Reusing saved clip: {specific_broll.name}")
        return specific_broll

    if use_veo:
        clip = maybe_generate_veo_hook(script, specific_broll, max_veo_monthly=max_veo_monthly)
        if clip is not None:
            return clip

    flow_clip = pick_method_b_flow_clip(sid)
    if flow_clip is not None:
        print(f"[hook:B-flow] Using Google Flow B-roll clip: {flow_clip.name}")
        return flow_clip

    print("[hook:C-live] Using live headless-Chrome capture of AIFitCheck.")
    return None


def render_script_to_mp4(
    script: dict,
    browser_exe: str,
    ffmpeg_exe: str,
    use_veo: bool = False,
    max_veo_monthly: int = DEFAULT_MAX_VEO_MONTHLY,
) -> Path:
    sid = script["id"]
    lang = script.get("lang", "ko")
    beats = script.get("beats", [])
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    BROLL_DIR.mkdir(parents=True, exist_ok=True)
    FLOW_BROLL_DIR.mkdir(parents=True, exist_ok=True)

    veo_clip = resolve_hook_broll(script, use_veo=use_veo, max_veo_monthly=max_veo_monthly)

    with tempfile.TemporaryDirectory(prefix=f"aifit_{sid}_") as tmp:
        work = Path(tmp)

        # 1. Capture live AIFitCheck mobile retina screenshot
        tall_png = work / "live_tall.png"
        target_url = script.get("targetUrl", f"https://aifitcheck.pages.dev/{lang}/")
        print(f"[render] Capturing live page: {target_url}")
        ok = capture_live_tall_screenshot(browser_exe, target_url, tall_png)
        if ok:
            bg_paths = slice_beat_backgrounds(tall_png, len(beats), work)
        else:
            print("[render] Live capture fallback triggered; generating branded backdrop.")
            fb = work / "fallback.png"
            create_fallback_background(script["title"], lang, fb)
            bg_paths = [fb] * len(beats)

        # 2. Generate TTS audio + transparent RGBA overlays + individual beat MP4 segments
        seg_paths: list[Path] = []
        for idx, beat in enumerate(beats):
            mp3_path = work / f"beat_{idx}.mp3"
            asyncio.run(synth_beat_tts(beat["narration"], lang, mp3_path))
            dur = max(1.8, get_audio_duration(ffmpeg_exe, mp3_path) + 0.12)

            ov_path = work / f"overlay_{idx}.png"
            build_caption_overlay(
                lang=lang,
                beat_idx=idx,
                beat_count=len(beats),
                phase=beat["phase"],
                center_caption=beat["centerCaption"],
                narration=beat["narration"],
                out_png=ov_path,
            )

            seg_mp4 = work / f"seg_{idx}.mp4"
            frames = int(dur * FPS)

            if idx == 0 and veo_clip is not None:
                # Composite kinetic hook caption over user's Veo 3.1 / Google Flow clip
                cmd = [
                    ffmpeg_exe,
                    "-y",
                    "-stream_loop",
                    "-1",
                    "-i",
                    str(veo_clip),
                    "-i",
                    str(ov_path),
                    "-i",
                    str(mp3_path),
                    "-filter_complex",
                    (
                        f"[0:v]scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,"
                        f"crop={WIDTH}:{HEIGHT},fps={FPS},setsar=1[bg];"
                        f"[bg][1:v]overlay=0:0:format=auto[v]"
                    ),
                    "-map",
                    "[v]",
                    "-map",
                    "2:a",
                    "-t",
                    f"{dur:.3f}",
                    "-c:v",
                    "libx264",
                    "-preset",
                    "fast",
                    "-pix_fmt",
                    "yuv420p",
                    "-c:a",
                    "aac",
                    "-b:a",
                    "160k",
                    "-ar",
                    "44100",
                    "-ac",
                    "2",
                    str(seg_mp4),
                ]
            else:
                # Smooth Ken Burns subtle zoom on live AIFitCheck screenshot + kinetic overlay
                zoom_expr = (
                    "min(zoom+0.0007,1.08)" if idx % 2 == 0 else "if(eq(on,1),1.08,max(zoom-0.0007,1.0))"
                )
                cmd = [
                    ffmpeg_exe,
                    "-y",
                    "-loop",
                    "1",
                    "-i",
                    str(bg_paths[idx]),
                    "-i",
                    str(ov_path),
                    "-i",
                    str(mp3_path),
                    "-filter_complex",
                    (
                        f"[0:v]scale={WIDTH}:{HEIGHT},zoompan=z='{zoom_expr}':"
                        f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={WIDTH}x{HEIGHT}:fps={FPS}[bg];"
                        f"[bg][1:v]overlay=0:0:format=auto[v]"
                    ),
                    "-map",
                    "[v]",
                    "-map",
                    "2:a",
                    "-t",
                    f"{dur:.3f}",
                    "-c:v",
                    "libx264",
                    "-preset",
                    "fast",
                    "-pix_fmt",
                    "yuv420p",
                    "-c:a",
                    "aac",
                    "-b:a",
                    "160k",
                    "-ar",
                    "44100",
                    "-ac",
                    "2",
                    str(seg_mp4),
                ]

            proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            if proc.returncode != 0:
                raise RuntimeError(
                    f"FFmpeg beat {idx} failed:\n{proc.stderr.decode('utf-8', errors='ignore')[-800:]}"
                )
            seg_paths.append(seg_mp4)

        # 3. Concatenate all beats seamlessly (jump-cut pacing, zero dead silence)
        concat_txt = work / "concat.txt"
        concat_txt.write_text(
            "\n".join(f"file '{p.as_posix()}'" for p in seg_paths), encoding="utf-8"
        )
        final_mp4 = OUT_DIR / f"{sid}.mp4"
        concat_cmd = [
            ffmpeg_exe,
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_txt),
            "-c",
            "copy",
            "-movflags",
            "+faststart",
            str(final_mp4),
        ]
        cproc = subprocess.run(concat_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        if cproc.returncode != 0:
            raise RuntimeError(
                f"FFmpeg concat failed:\n{cproc.stderr.decode('utf-8', errors='ignore')[-800:]}"
            )

    # 4. Write ready-to-paste YouTube upload metadata card (clean public copy, no internal notes)
    meta_txt = OUT_DIR / f"{sid}-upload.txt"
    hashtags = " ".join(script.get("hashtags", [])) + " #AISpecLab #Shorts"
    cta_line = (
        f"👉 전체 내용 & 내 PC 3초 무료 진단은 채널 프로필 링크 또는 아래 '관련 동영상'에서 바로 확인하세요!\n(공식 사이트: {SITE_DOMAIN})"
        if lang == "ko"
        else f"👉 Check the full guide & test your PC in 3 seconds via our channel profile link or the Related Video below!\n(Official site: {SITE_DOMAIN})"
    )
    meta_txt.write_text(
        "\n".join(
            [
                f"TITLE:\n{script['title']} #Shorts",
                "",
                "DESCRIPTION:",
                f"{script['title']}",
                "",
                cta_line,
                "",
                hashtags,
                "",
                "PINNED COMMENT:",
                script.get("pinnedCommentText", ""),
            ]
        )
        + "\n",
        encoding="utf-8",
    )

    final_dur = get_audio_duration(ffmpeg_exe, final_mp4)
    size_mb = final_mp4.stat().st_size / (1024 * 1024)
    print(f"[OK] Rendered {final_mp4.name} ({final_dur:.1f}s, {size_mb:.2f} MB)")
    return final_mp4


def main() -> None:
    parser = argparse.ArgumentParser(description="Render AIFitCheck 1080x1920 YouTube Shorts MP4s")
    parser.add_argument("--id", help="Specific script ID from shorts-scripts/shorts-pack.json")
    parser.add_argument("--limit", type=int, default=3, help="Number of Shorts to render when --id is omitted")
    parser.add_argument("--lang", choices=["ko", "en", "all"], default="all", help="Filter by language")
    parser.add_argument(
        "--veo",
        action="store_true",
        help="Method A -> B auto-cascade: generate Beat 1 via Veo 3.1 API until monthly cap/quota, then auto-rotate Method B Google Flow clips",
    )
    parser.add_argument(
        "--max-veo-monthly",
        type=int,
        default=DEFAULT_MAX_VEO_MONTHLY,
        help=f"Monthly Veo API clip cap before auto-switching to Method B (default {DEFAULT_MAX_VEO_MONTHLY} ~= $9.50 < $10 credit)",
    )
    args = parser.parse_args()

    if not PACK_PATH.exists():
        print(f"Missing {PACK_PATH}. Run `npm run shorts:generate` first.")
        sys.exit(1)

    pack = json.loads(PACK_PATH.read_text(encoding="utf-8"))
    scripts = pack.get("scripts", [])

    if args.id:
        selected = [s for s in scripts if s["id"] == args.id]
        if not selected:
            print(f"Script id not found: {args.id}")
            print("Available:", ", ".join(s["id"] for s in scripts))
            sys.exit(1)
    else:
        if args.lang != "all":
            scripts = [s for s in scripts if s.get("lang") == args.lang]
        selected = scripts[: args.limit]

    browser_exe = find_browser()
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    print(f"[init] Browser: {browser_exe}")
    print(f"[init] FFmpeg:  {ffmpeg_exe}")
    print(f"[init] Rendering {len(selected)} Short(s)…")

    rendered = []
    for s in selected:
        rendered.append(
            render_script_to_mp4(
                s,
                browser_exe,
                ffmpeg_exe,
                use_veo=args.veo,
                max_veo_monthly=args.max_veo_monthly,
            )
        )

    print("\n=== RENDER COMPLETE ===")
    for p in rendered:
        print(f"  -> {p}")


if __name__ == "__main__":
    main()
