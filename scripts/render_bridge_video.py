#!/usr/bin/env python3
"""
AISpecLab — V2 Premium 16:9 (1920x1080) YouTube "Related Video" Bridge Renderer

V2 Broadcast Upgrades:
  1. Modern Pretendard typography (`Black` / `ExtraBold` / `Bold` / `SemiBold`) — zero dated Malgun Gothic.
  2. Studio Natural Voice via Google `gemini-3.8-flash-tts` (with ElevenLabs optional Priority 1 + Edge fallback)
     AND full Korean tech pronunciation dictionary (`VRAM -> 브이램`, `RTX 4060 -> 알티엑스 사공육공`, etc.).
  3. Bespoke 16:9 Nano Banana 3 (`models/gemini-nano-banana-3`) 3D tech hero opening scene (cached = 0 won on re-render!).
  4. Premium Dark Studio Canvas + Rounded macOS Glass Browser Frame showcasing live desktop pages:
     - 3s Local AI Scanner (`?device=rtx-4060-8gb&ram=16`)
     - Dec 2026 Combined AI Rankings (`/rankings/`)
     - Daily AI Briefing Newsletter (`/news/`)
     - 2026.12 $0 Golden Combo w/ Gemini Notebook (`/cloud-ai/`)

Usage:
  .venv-shorts/Scripts/python.exe scripts/render_bridge_video.py --lang ko
  .venv-shorts/Scripts/python.exe scripts/render_bridge_video.py --lang all
"""

import argparse
import asyncio
import base64
import json
import os
import re
import subprocess
import tempfile
import textwrap
import time
import urllib.request
from pathlib import Path

import edge_tts
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent


def load_local_env_files() -> None:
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
            if key and val and (not os.environ.get(key, "").strip() or not os.environ.get(key, "").isascii()):
                os.environ[key] = val


load_local_env_files()

OUT_DIR = ROOT / "shorts-videos"
FONTS_DIR = ROOT / "shorts-assets" / "fonts"
NB3_BRIDGE_DIR = ROOT / "shorts-assets" / "nb3" / "bridge"
SITE_URL_RAW = os.environ.get("NEXT_PUBLIC_SITE_URL", "https://aispeclab.com").strip().rstrip("/")
SITE_DOMAIN = re.sub(r"^https?://", "", SITE_URL_RAW).rstrip("/")

WIDTH = 1920
HEIGHT = 1080
FPS = 30

CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]


def find_browser() -> str:
    for p in CHROME_CANDIDATES:
        if os.path.exists(p):
            return p
    raise RuntimeError("No Chrome or Edge executable found.")


def get_font(lang: str, size: int, bold: bool = True, black: bool = False) -> ImageFont.FreeTypeFont:
    if black:
        cands = [
            str(FONTS_DIR / "Pretendard-Black.otf"),
            str(FONTS_DIR / "Pretendard-ExtraBold.otf"),
            r"C:\Windows\Fonts\malgunbd.ttf" if lang == "ko" else r"C:\Windows\Fonts\segoeuib.ttf",
        ]
    elif bold:
        cands = [
            str(FONTS_DIR / "Pretendard-ExtraBold.otf"),
            str(FONTS_DIR / "Pretendard-Bold.otf"),
            r"C:\Windows\Fonts\malgunbd.ttf" if lang == "ko" else r"C:\Windows\Fonts\segoeuib.ttf",
        ]
    else:
        cands = [
            str(FONTS_DIR / "Pretendard-SemiBold.otf"),
            str(FONTS_DIR / "Pretendard-Bold.otf"),
            r"C:\Windows\Fonts\malgun.ttf" if lang == "ko" else r"C:\Windows\Fonts\segoeui.ttf",
        ]
    for fp in cands:
        if os.path.exists(fp):
            return ImageFont.truetype(fp, size)
    return ImageFont.load_default()


def clean_text(text: str) -> str:
    cleaned = re.sub(r"[\U00010000-\U0010ffff\u2600-\u27bf\ufe0e\ufe0f\u200d]", "", str(text or ""))
    return re.sub(r"\s{2,}", " ", cleaned).strip()


KO_PRONUNCIATION_RULES: list[tuple[str, str]] = [
    (r"\bRTX\s*4060\b", "알티엑스 사공육공"),
    (r"\bRTX\s*3060\b", "알티엑스 삼공육공"),
    (r"\bGPT[-\s]?6\.2\b", "지피티 육점이"),
    (r"\bChatGPT\s*Search\b", "챗지피티 서치"),
    (r"\bChatGPT\b", "챗지피티"),
    (r"\bGemini\s*Notebook\b", "제미나이 노트북"),
    (r"\bNotebookLM\b", "노트북 엘엠"),
    (r"\bGemini\b", "제미나이"),
    (r"\bClaude\b", "클로드"),
    (r"\bAISpecLab\b", "에이아이 스펙랩"),
    (r"\bAIFitCheck\b", "에이아이 핏체크"),
    (r"\bWebGPU\b", "웹 지피유"),
    (r"\bVRAM\b", "브이램"),
    (r"\bGPU\b", "지피유"),
    (r"\bOS\b", "오에스"),
    (r"\bPC\b", "피씨"),
    (r"\bPDF\b", "피디에프"),
    (r"\bAI\b", "에이아이"),
]


def prepare_tts_text(text: str, lang: str) -> str:
    clean = clean_text(text)
    if lang != "ko":
        return clean
    out = clean
    for pat, rep in KO_PRONUNCIATION_RULES:
        out = re.sub(pat, rep, out, flags=re.IGNORECASE)
    return out


def wrap_pixels(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_width: int) -> list[str]:
    text = clean_text(text)
    if not text:
        return []
    words = text.split(" ")
    lines: list[str] = []
    cur = ""
    for w in words:
        cand = f"{cur} {w}".strip()
        box = draw.textbbox((0, 0), cand, font=font)
        if box[2] - box[0] <= max_width or not cur:
            cur = cand
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    out: list[str] = []
    for line in lines:
        box = draw.textbbox((0, 0), line, font=font)
        if box[2] - box[0] <= max_width:
            out.append(line)
        else:
            out.extend(textwrap.wrap(line, width=max(12, len(line) // 2)))
    return out


def capture_desktop_page(browser_exe: str, url: str, out_png: Path) -> bool:
    cmd = [
        browser_exe,
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--no-sandbox",
        "--force-device-scale-factor=1.5",
        "--window-size=1280,720",
        "--virtual-time-budget=7000",
        f"--screenshot={out_png}",
        url,
    ]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=45)
    return res.returncode == 0 and out_png.exists() and out_png.stat().st_size > 10_000


def generate_nb3_16x9_hero(lang: str) -> Path | None:
    NB3_BRIDGE_DIR.mkdir(parents=True, exist_ok=True)
    out_png = NB3_BRIDGE_DIR / f"bridge_hero_{lang}_16x9.png"
    if out_png.exists() and out_png.stat().st_size > 20_000:
        print(f"[bridge:nb3] Reusing cached 16:9 hero artwork -> {out_png.name}")
        return out_png

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key or not api_key.isascii() or len(api_key) < 20:
        return None

    prompt = (
        "Widescreen 16:9 ultra-sharp 3D studio product render, Apple keynote dark tech aesthetic: "
        "a sleek floating obsidian glass workstation hub connecting a glowing emerald RTX GPU chip, "
        "a minimalist silver laptop, and a titanium smartphone with luminous royal-blue and emerald "
        "light beams over a deep midnight slate studio floor, generous clean dark space on the left "
        "and bottom for typography, zero text, zero letters, no watermark."
    )
    url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-nano-banana-3:generateContent"
    payload = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "responseModalities": ["IMAGE"],
                "imageConfig": {"aspectRatio": "16:9", "imageSize": "1K"},
            },
        }
    ).encode("utf-8")

    for attempt in range(3):
        try:
            print("[bridge:nb3] Generating 16:9 1K 3D intro hero via gemini-nano-banana-3...")
            req = urllib.request.Request(
                url,
                data=payload,
                headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            for part in data.get("candidates", [{}])[0].get("content", {}).get("parts", []):
                inline = part.get("inlineData") or part.get("inline_data")
                if inline and inline.get("data"):
                    raw = base64.b64decode(inline["data"])
                    if len(raw) > 20_000:
                        out_png.write_bytes(raw)
                        print(f"[bridge:nb3] Saved 16:9 hero -> {out_png.name} ({len(raw)//1024} KB)")
                        return out_png
        except Exception as exc:
            print(f"[bridge:nb3] Retry {attempt + 1}/3: {exc}")
            time.sleep(2.0 * (attempt + 1))
    return None


def trim_and_normalize(ffmpeg_exe: str, raw_in: Path, out_wav: Path) -> None:
    cmd = [
        ffmpeg_exe,
        "-y",
        "-i",
        str(raw_in),
        "-af",
        "silenceremove=start_periods=1:start_duration=0.04:start_threshold=-45dB,"
        "areverse,silenceremove=start_periods=1:start_duration=0.04:start_threshold=-45dB,areverse,"
        "loudnorm=I=-15:TP=-1.5:LRA=9",
        "-ar",
        "44100",
        "-ac",
        "2",
        str(out_wav),
    ]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if res.returncode != 0 or not out_wav.exists() or out_wav.stat().st_size < 1000:
        subprocess.run(
            [ffmpeg_exe, "-y", "-i", str(raw_in), "-ar", "44100", "-ac", "2", str(out_wav)],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            check=True,
        )


def synth_bridge_voice(text: str, lang: str, tts_mode: str, ffmpeg_exe: str, out_wav: Path, work: Path, tag: str) -> str:
    spoken = prepare_tts_text(text, lang)
    raw_wav = work / f"{tag}_raw.wav"
    raw_mp3 = work / f"{tag}_raw.mp3"

    # Priority 1: Optional ElevenLabs
    el_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if tts_mode in ("auto", "elevenlabs") and el_key and el_key.isascii() and len(el_key) >= 16:
        voice_id = os.environ.get("ELEVENLABS_VOICE_ID", "nPczCjzI2devNBz1zQrb").strip()
        req = urllib.request.Request(
            f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}?output_format=mp3_44100_128",
            data=json.dumps({"text": spoken, "model_id": "eleven_multilingual_v2"}).encode("utf-8"),
            headers={"Content-Type": "application/json", "xi-api-key": el_key, "Accept": "audio/mpeg"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                b = resp.read()
            if len(b) > 2000:
                raw_mp3.write_bytes(b)
                trim_and_normalize(ffmpeg_exe, raw_mp3, out_wav)
                return "elevenlabs"
        except Exception:
            pass

    # Priority 2: Google Gemini 3.8 Flash TTS
    g_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if tts_mode in ("auto", "gemini") and g_key and g_key.isascii() and len(g_key) >= 20:
        voice_name = os.environ.get("GEMINI_TTS_VOICE", "Puck" if lang == "ko" else "Fenrir").strip()
        director = (
            f"Speak ONLY the exact Korean text below in a warm, trustworthy, crisp Korean YouTube tech channel host voice "
            f"(natural intonation, clear broadcast articulation, zero extra words):\n{spoken}"
            if lang == "ko"
            else f"Speak ONLY the exact English text below in a warm, crisp YouTube tech channel host voice (natural pacing, zero extra words):\n{spoken}"
        )
        for attempt in range(3):
            try:
                req = urllib.request.Request(
                    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent",
                    data=json.dumps(
                        {
                            "contents": [{"role": "user", "parts": [{"text": director}]}],
                            "generationConfig": {
                                "responseModalities": ["AUDIO"],
                                "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice_name}}},
                            },
                        }
                    ).encode("utf-8"),
                    headers={"Content-Type": "application/json", "x-goog-api-key": g_key},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=45) as resp:
                    d = json.loads(resp.read().decode("utf-8"))
                for part in d.get("candidates", [{}])[0].get("content", {}).get("parts", []):
                    inline = part.get("inlineData") or part.get("inline_data")
                    if inline and inline.get("data"):
                        b = base64.b64decode(inline["data"])
                        if len(b) > 2000:
                            raw_wav.write_bytes(b)
                            trim_and_normalize(ffmpeg_exe, raw_wav, out_wav)
                            return "gemini-3.8-flash-tts"
            except Exception as exc:
                print(f"[bridge:tts] Retry {attempt + 1}/3: {exc}")
                time.sleep(1.5 * (attempt + 1))

    # Fallback: Edge-TTS
    async def _edge() -> None:
        v = "ko-KR-HyunsuMultilingualNeural" if lang == "ko" else "en-US-AndrewMultilingualNeural"
        await edge_tts.Communicate(spoken, voice=v, rate="+8%").save(str(raw_mp3))

    asyncio.run(_edge())
    trim_and_normalize(ffmpeg_exe, raw_mp3, out_wav)
    return "edge-tts"


def get_duration(ffmpeg_exe: str, media_path: Path) -> float:
    res = subprocess.run(
        [ffmpeg_exe, "-i", str(media_path)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="ignore",
    )
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", res.stderr)
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3)) if m else 6.0


def create_dark_studio_canvas() -> Image.Image:
    """Create a sleek 1920x1080 dark navy-slate studio gradient with subtle top-right emerald/blue glow."""
    bg = Image.new("RGB", (WIDTH, HEIGHT), (8, 13, 26))
    draw = ImageDraw.Draw(bg)
    for y in range(HEIGHT):
        ratio = y / float(HEIGHT)
        r = int(8 + 8 * ratio)
        g = int(14 + 16 * ratio)
        b = int(30 + 26 * (1.0 - abs(ratio - 0.35)))
        draw.line([(0, y), (WIDTH, y)], fill=(r, g, b))
    glow = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([1100, -240, 2100, 620], fill=(37, 99, 235, 55))
    gd.ellipse([-260, 480, 720, 1300], fill=(16, 185, 129, 42))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=95))
    return Image.alpha_composite(bg.convert("RGBA"), glow).convert("RGB")


def compose_hero_slide(
    hero_png: Path | None,
    lang: str,
    badge: str,
    headline: str,
    subtext: str,
    url_pill: str,
    out_png: Path,
) -> None:
    """Compose Slide 0: Full-bleed 16:9 Nano Banana 3 3D studio render + sleek left/bottom editorial typography."""
    if hero_png and hero_png.exists():
        base = Image.open(hero_png).convert("RGB").resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)
    else:
        base = create_dark_studio_canvas()

    # Smooth left-to-right and bottom-to-top scrim so text reads with razor sharpness over 3D art
    scrim = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    px = scrim.load()
    for x in range(1180):
        t = 1.0 - (x / 1180.0)
        a = int(215 * (t ** 1.4))
        for y in range(HEIGHT):
            px[x, y] = (7, 11, 22, a)
    img = Image.alpha_composite(base.convert("RGBA"), scrim)
    draw = ImageDraw.Draw(img)

    # Top progress bar & brand pill
    draw.rectangle([0, 0, WIDTH, 8], fill=(255, 255, 255, 45))
    draw.rectangle([0, 0, int(WIDTH * 0.2), 8], fill=(250, 204, 21, 255))

    f_top = get_font(lang, 28, bold=True)
    top_brand = f"AISpecLab  |  {SITE_DOMAIN}"
    tb = draw.textbbox((0, 0), top_brand, font=f_top)
    draw.rounded_rectangle([72, 46, 72 + (tb[2] - tb[0]) + 52, 102], radius=16, fill=(37, 99, 235, 240))
    draw.text((98, 56), top_brand, font=f_top, fill=(255, 255, 255, 255))

    # Left hero editorial stack
    f_badge = get_font(lang, 28, bold=True)
    f_hero = get_font(lang, 72 if lang == "ko" else 64, black=True)
    f_sub = get_font(lang, 34 if lang == "ko" else 31, bold=False)

    draw.rounded_rectangle([72, 240, 495, 294], radius=22, fill=(16, 185, 129, 235))
    draw.text((98, 250), clean_text(badge), font=f_badge, fill=(255, 255, 255, 255))

    h_lines = wrap_pixels(draw, headline, f_hero, 1020)[:3]
    cur_y = 330
    for idx, line in enumerate(h_lines):
        col = (250, 204, 21, 255) if idx == 0 else (255, 255, 255, 255)
        draw.text((72, cur_y), line, font=f_hero, fill=col, stroke_width=4, stroke_fill=(6, 10, 20, 255))
        cur_y += 92

    cur_y += 20
    for sl in wrap_pixels(draw, subtext, f_sub, 920)[:2]:
        draw.text((72, cur_y), sl, font=f_sub, fill=(226, 232, 240, 255))
        cur_y += 48

    # Clickable description CTA pill
    f_cta = get_font(lang, 30, bold=True)
    cta_clean = clean_text(url_pill)
    cb = draw.textbbox((0, 0), cta_clean, font=f_cta)
    cw = (cb[2] - cb[0]) + 64
    draw.rounded_rectangle([72, HEIGHT - 150, 72 + cw, HEIGHT - 82], radius=20, fill=(16, 185, 129, 245))
    draw.text((104, HEIGHT - 135), cta_clean, font=f_cta, fill=(255, 255, 255, 255))

    img.convert("RGB").save(out_png, "PNG")


def compose_mockup_slide(
    screenshot_png: Path | None,
    lang: str,
    step_idx: int,
    total_steps: int,
    badge: str,
    headline: str,
    subtext: str,
    display_url: str,
    url_pill: str,
    highlights: list[str],
    out_png: Path,
) -> None:
    """
    Premium Split-Studio 16:9 Layout:
      - Left column (x=64..740): Crisp Pretendard Black headline, 3 bullet callouts, green CTA pill
      - Right column (x=780..1860): Floating macOS Glass Browser Frame displaying our live desktop web app!
    """
    canvas = create_dark_studio_canvas().convert("RGBA")
    draw = ImageDraw.Draw(canvas)

    # Top progress bar
    draw.rectangle([0, 0, WIDTH, 8], fill=(255, 255, 255, 45))
    draw.rectangle([0, 0, int(WIDTH * ((step_idx + 1) / float(total_steps))), 8], fill=(250, 204, 21, 255))

    # Top-left brand badge
    f_top = get_font(lang, 26, bold=True)
    top_brand = f"AISpecLab  |  {SITE_DOMAIN}"
    tb = draw.textbbox((0, 0), top_brand, font=f_top)
    draw.rounded_rectangle([64, 42, 64 + (tb[2] - tb[0]) + 48, 92], radius=14, fill=(37, 99, 235, 235))
    draw.text((88, 52), top_brand, font=f_top, fill=(255, 255, 255, 255))

    # Left editorial panel
    f_step = get_font(lang, 26, bold=True)
    f_head = get_font(lang, 54 if lang == "ko" else 48, black=True)
    f_sub = get_font(lang, 29 if lang == "ko" else 27, bold=False)
    f_item = get_font(lang, 27 if lang == "ko" else 25, bold=True)

    draw.text((64, 150), f"STEP {step_idx}/{total_steps - 1}  ·  {clean_text(badge)}", font=f_step, fill=(147, 197, 253, 255))

    cur_y = 200
    for idx, line in enumerate(wrap_pixels(draw, headline, f_head, 680)[:3]):
        col = (250, 204, 21, 255) if idx == 0 else (255, 255, 255, 255)
        draw.text((64, cur_y), line, font=f_head, fill=col)
        cur_y += 70

    cur_y += 16
    for sl in wrap_pixels(draw, subtext, f_sub, 670)[:3]:
        draw.text((64, cur_y), sl, font=f_sub, fill=(203, 213, 225, 255))
        cur_y += 42

    # 3 crisp highlight cards on left
    cur_y = max(cur_y + 28, 535)
    for h_txt in highlights[:3]:
        draw.rounded_rectangle(
            [64, cur_y, 735, cur_y + 74],
            radius=16,
            fill=(15, 23, 42, 220),
            outline=(59, 130, 246, 175),
            width=2,
        )
        draw.ellipse([86, cur_y + 26, 108, cur_y + 48], fill=(16, 185, 129, 255))
        draw.text((126, cur_y + 20), clean_text(h_txt), font=f_item, fill=(241, 245, 249, 255))
        cur_y += 92

    # Bottom left clickable description pill
    f_cta = get_font(lang, 26, bold=True)
    draw.rounded_rectangle([64, HEIGHT - 122, 735, HEIGHT - 56], radius=16, fill=(16, 185, 129, 245))
    draw.text((92, HEIGHT - 106), clean_text(url_pill), font=f_cta, fill=(255, 255, 255, 255))

    # Right column: Floating Glass macOS Browser Frame showcasing the live website!
    fx0, fy0, fx1, fy1 = 785, 96, 1860, 990
    fw, fh = fx1 - fx0, fy1 - fy0
    header_h = 56

    # Soft drop shadow behind browser window
    shadow = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle([fx0 + 10, fy0 + 18, fx1 + 10, fy1 + 18], radius=24, fill=(0, 0, 0, 165))
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=22))
    canvas = Image.alpha_composite(canvas, shadow)
    draw = ImageDraw.Draw(canvas)

    # Browser chrome frame
    draw.rounded_rectangle([fx0, fy0, fx1, fy1], radius=22, fill=(18, 26, 46, 255), outline=(71, 85, 105, 220), width=3)
    # macOS traffic lights
    draw.ellipse([fx0 + 22, fy0 + 20, fx0 + 38, fy0 + 36], fill=(239, 68, 68, 255))
    draw.ellipse([fx0 + 48, fy0 + 20, fx0 + 64, fy0 + 36], fill=(250, 204, 21, 255))
    draw.ellipse([fx0 + 74, fy0 + 20, fx0 + 90, fy0 + 36], fill=(16, 185, 129, 255))
    # Address pill
    f_url = get_font(lang, 22, bold=False)
    draw.rounded_rectangle([fx0 + 125, fy0 + 12, fx1 - 36, fy0 + 44], radius=10, fill=(30, 41, 59, 255))
    draw.text((fx0 + 146, fy0 + 15), display_url, font=f_url, fill=(148, 163, 184, 255))

    # Embed crisp live desktop screenshot inside browser viewport
    if screenshot_png and screenshot_png.exists():
        shot = Image.open(screenshot_png).convert("RGB")
        vw, vh = fw - 12, fh - header_h - 8
        # Fit width cleanly & crop top portion so hero & metrics look razor-sharp (never stretched)
        scale = vw / float(shot.width)
        new_h = int(shot.height * scale)
        resized = shot.resize((vw, max(vh, new_h)), Image.Resampling.LANCZOS).crop((0, 0, vw, vh))
        # Apply rounded bottom corners mask
        mask = Image.new("L", (vw, vh), 255)
        canvas.paste(resized.convert("RGBA"), (fx0 + 6, fy0 + header_h + 2), mask)

    canvas.convert("RGB").save(out_png, "PNG")


def get_bridge_config(lang: str) -> dict:
    if lang == "ko":
        return {
            "id": "bridge-aispeclab-intro-ko",
            "title": "내 PC·맥북·폰에서 돌아가는 로컬 AI 3초 무료 확인법 (서버 전송 0% · AISpecLab)",
            "urlPill": f"설명란 · 고정댓글 링크 클릭! | {SITE_DOMAIN}",
            "hashtags": "#로컬AI #AI사양진단 #AISpecLab #무료AI #AI순위 #AI뉴스",
            "description": "\n".join(
                [
                    "쇼츠 보고 오신 분들을 위한 1분 빠른 안내 영상입니다!",
                    "",
                    f"▶ 내 PC·맥북·스마트폰 로컬 AI 3초 무료 진단: {SITE_URL_RAW}/ko/",
                    f"▶ 2026년 12월 로컬·클라우드 AI 통합 랭킹: {SITE_URL_RAW}/ko/rankings/",
                    f"▶ 매일 업데이트 AI 데일리 뉴스레터: {SITE_URL_RAW}/ko/news/",
                    f"▶ 2026 최신 0원 무료 클라우드 AI 황금 조합 (Gemini Notebook 포함): {SITE_URL_RAW}/ko/cloud-ai/",
                    f"▶ RTX 4060 vs 3060·맥북 M4 등 실사용 심층 가이드: {SITE_URL_RAW}/ko/guides/",
                    "",
                    "- 설치 없음 · 로그인 없음 · 서버 전송 0% (100% 브라우저 로컬 계산)",
                    "- 가짜 AI 광고 악성코드 예방 — 검증된 공식 다운로드 링크만 제공",
                ]
            ),
            "pinnedComment": (
                f"👇 바로 클릭해서 내 기기 3초 무료 진단 & 오늘의 AI 뉴스 확인하기!\n"
                f"1) 내 PC·맥북·폰 로컬 AI 3초 무료 진단: {SITE_URL_RAW}/ko/\n"
                f"2) 2026.12 로컬+클라우드 AI 통합 랭킹: {SITE_URL_RAW}/ko/rankings/\n"
                f"3) 매일 업데이트 AI 데일리 뉴스레터: {SITE_URL_RAW}/ko/news/\n"
                f"4) 월 0원 무료 AI 황금 조합 (Gemini + Gemini Notebook): {SITE_URL_RAW}/ko/cloud-ai/\n"
                f"검증해보고 싶은 그래픽카드나 노트북 모델명을 댓글로 남겨주시면 다음 쇼츠로 바로 만들어 드립니다!"
            ),
            "slides": [
                {
                    "mode": "hero",
                    "badge": "AISpecLab · 1분 핵심 안내",
                    "headline": "내 PC에서 돌아가는 무료 로컬 AI, 3초 만에 확인하세요!",
                    "subtext": "설치 없음 · 로그인 없음 · 서버 전송 0% — 아래 설명란과 고정 댓글 링크로 바로 접속할 수 있습니다.",
                    "narration": "쇼츠에서 오신 분들 환영합니다! AISpecLab에서는 설치나 로그인 없이 딱 3초 만에 내 PC와 맥북, 스마트폰에서 돌아가는 로컬 AI를 확인할 수 있습니다.",
                },
                {
                    "mode": "mockup",
                    "url": f"{SITE_URL_RAW}/ko/?device=rtx-4060-8gb&ram=16",
                    "displayUrl": f"https://{SITE_DOMAIN}/ko/",
                    "badge": "3초 브라우저 로컬 진단",
                    "headline": "실가용 VRAM 계산 & 예상 속도 자동 진단",
                    "subtext": "윈도우 1GB·맥OS 30% 여유분까지 정확히 반영해 튕기지 않는 모델만 추천합니다.",
                    "highlights": [
                        "100% 브라우저 로컬 계산 (서버 전송 0%)",
                        "가짜 스폰서 광고 차단 · 공식 설치 링크만 제공",
                        "내 기기 AI 등급 PNG 전투력 카드 즉시 저장",
                    ],
                    "narration": "접속 즉시 WebGPU로 내 기기 VRAM과 OS 여유분을 자동 계산해 튕기지 않는 모델과 예상 속도, 그리고 사칭 광고 없는 안전한 공식 설치 링크까지 한 번에 알려드립니다.",
                },
                {
                    "mode": "mockup",
                    "url": f"{SITE_URL_RAW}/ko/rankings/",
                    "displayUrl": f"https://{SITE_DOMAIN}/ko/rankings/",
                    "badge": "글로벌 AI 통합 랭킹",
                    "headline": "클라우드 3강 + 무료 오픈 AI 통합 TOP 5",
                    "subtext": "채팅·추론·코딩·이미지·음성·영상 6개 분야 글로벌 순위를 매주 자동 갱신합니다.",
                    "highlights": [
                        "클로드 페이블 5.2 · 제미나이 4 · GPT-6.2 비교",
                        "Kimi K3.1 · DeepSeek V4 · Qwen4 오픈 AI 랭킹",
                        "LMArena · Artificial Analysis 기반 매주 자동 동기화",
                    ],
                    "narration": "상단 AI 랭킹에서는 클로드 페이블 5.2, 제미나이 4, GPT-6.2와 무료 오픈 AI 통합 순위를 6개 분야별로 매주 자동 업데이트해 보여드립니다.",
                },
                {
                    "mode": "mockup",
                    "url": f"{SITE_URL_RAW}/ko/news/",
                    "displayUrl": f"https://{SITE_DOMAIN}/ko/news/",
                    "badge": "매일 업데이트 AI 뉴스레터",
                    "headline": "레딧 · 개발자 실사용 평 데일리 브리핑",
                    "subtext": "매일 쏟아지는 AI 뉴스와 실사용자 여론을 내 PC 관점으로 3줄 요약해 쌓아갑니다.",
                    "highlights": [
                        "매일 아침 최신 AI 소식 & 3줄 핵심 요약",
                        "레딧 · 긱뉴스 · 해커뉴스 실사용자 장단점 여론",
                        "내 PC · 무료 클라우드 실전 체크포인트 정리",
                    ],
                    "narration": "새로 열린 AI 뉴스 탭에서는 매일 레딧과 개발자 커뮤니티의 최신 AI 소식과 실사용 평을 뉴스레터처럼 깔끔하게 정리해 드립니다.",
                },
                {
                    "mode": "mockup",
                    "url": f"{SITE_URL_RAW}/ko/cloud-ai/",
                    "displayUrl": f"https://{SITE_DOMAIN}/ko/cloud-ai/",
                    "badge": "2026 최신 월 0원 황금 조합",
                    "headline": "사양이 낮다면? 0원 조합 & 10초 학습 끄기",
                    "subtext": "Gemini 무료 · Gemini Notebook · Claude 조합과 서비스별 AI 학습 거부 설정을 제공합니다.",
                    "highlights": [
                        "Gemini 무료(구글 검색) + Gemini Notebook(PDF 50개)",
                        "Claude + ChatGPT 무료 한도 교차 활용 레시피",
                        "회사 문서 유출 막는 10초 AI 학습 끄기 가이드",
                    ],
                    "narration": "사양이 낮더라도 Gemini 무료와 Gemini Notebook, 클로드 0원 황금 조합과 10초 학습 끄기 가이드가 준비되어 있으니, 지금 아래 설명란이나 고정 댓글 링크를 바로 눌러 확인해 보세요!",
                },
            ],
        }

    return {
        "id": "bridge-aispeclab-intro-en",
        "title": "Check Which Local AI Runs on Your PC, Mac or Phone in 3 Seconds (100% Free · AISpecLab)",
        "urlPill": f"Click Link in Description & Pinned Comment | {SITE_DOMAIN}",
        "hashtags": "#LocalAI #LocalLLM #AISpecLab #AIRankings #FreeAI",
        "description": "\n".join(
            [
                "Welcome from our Shorts! Click the direct links below (100% browser-local, zero uploads):",
                "",
                f"▶ 3-Second PC / Mac / Phone Local AI Scanner: {SITE_URL_RAW}/en/",
                f"▶ Dec 2026 Global Local + Cloud AI Combined Rankings: {SITE_URL_RAW}/en/rankings/",
                f"▶ Daily AI News & Real-User Community Briefing: {SITE_URL_RAW}/en/news/",
                f"▶ 2026 $0 Free Cloud AI Combo (Gemini Free + Gemini Notebook): {SITE_URL_RAW}/en/cloud-ai/",
            ]
        ),
        "pinnedComment": (
            f"👇 Click directly to test your hardware in 3 seconds:\n"
            f"1) Local AI Scanner: {SITE_URL_RAW}/en/\n"
            f"2) Dec 2026 AI Rankings: {SITE_URL_RAW}/en/rankings/\n"
            f"3) Daily AI Newsletter: {SITE_URL_RAW}/en/news/\n"
            f"4) $0 Free Cloud AI Combo: {SITE_URL_RAW}/en/cloud-ai/\n"
            f"Drop your GPU or Mac model below for our next Short!"
        ),
        "slides": [
            {
                "mode": "hero",
                "badge": "AISpecLab · 1-Minute Tour",
                "headline": "Check Which Local AI Runs on Your PC in 3 Seconds!",
                "subtext": "Zero downloads · Zero login · Zero server uploads — tap the clickable link right below.",
                "narration": "Welcome from our Shorts! Click the link right below in the description or pinned comment to test your GPU, Mac, or phone locally in 3 seconds with zero uploads.",
            },
            {
                "mode": "mockup",
                "url": f"{SITE_URL_RAW}/en/?device=rtx-4060-8gb&ram=16",
                "displayUrl": f"https://{SITE_DOMAIN}/en/",
                "badge": "3-SECOND LOCAL SCANNER",
                "headline": "Real OS VRAM Margins & Instant Speed Check",
                "subtext": "Subtracts real OS overhead so you only install models that actually run smoothly.",
                "highlights": [
                    "100% browser-local WebGPU check",
                    "Anti-scam verified official download links only",
                    "Shareable PNG AI Power Card",
                ],
                "narration": "AISpecLab calculates your real usable VRAM after OS overhead, estimates tokens per second, and gives verified official install links free from fake search ads.",
            },
            {
                "mode": "mockup",
                "url": f"{SITE_URL_RAW}/en/rankings/",
                "displayUrl": f"https://{SITE_DOMAIN}/en/rankings/",
                "badge": "GLOBAL AI RANKINGS",
                "headline": "Cloud Frontier + Open-Weight Combined Top 5",
                "subtext": "Auto-synced weekly across Chat, Reasoning, Coding, Image, Audio, and Video.",
                "highlights": [
                    "Claude Fable 5.2 · Gemini 4 · GPT-6.2 Astra",
                    "Kimi K3.1 · DeepSeek V4 · Qwen4 Open Weights",
                    "Updated automatically every week",
                ],
                "narration": "Compare closed Cloud AI and open-weight Local AI side-by-side across six categories on our weekly auto-synced rankings page.",
            },
            {
                "mode": "mockup",
                "url": f"{SITE_URL_RAW}/en/news/",
                "displayUrl": f"https://{SITE_DOMAIN}/en/news/",
                "badge": "DAILY AI BRIEFING",
                "headline": "Daily AI News & Real-User Community Pulse",
                "subtext": "Fresh daily digests synthesizing Reddit, Hacker News, and real hardware impact.",
                "highlights": [
                    "3-line daily TL;DR + hardware takeaways",
                    "Real developer pros & skepticism pulse",
                    "Plus $0 Gemini Free + Gemini Notebook combo",
                ],
                "narration": "Read our daily AI newsletter and grab the updated zero-dollar Gemini Free plus Gemini Notebook workflow via the clickable link right below!",
            },
        ],
    }


def render_bridge(lang: str, browser_exe: str, ffmpeg_exe: str, tts_mode: str = "auto") -> Path:
    cfg = get_bridge_config(lang)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    slides = cfg["slides"]
    hero_png = generate_nb3_16x9_hero(lang)
    engines: set[str] = set()

    with tempfile.TemporaryDirectory(prefix=f"aifit_bridge_v2_{lang}_") as tmp:
        work = Path(tmp)
        seg_paths: list[Path] = []

        for idx, sl in enumerate(slides):
            slide_png = work / f"slide_{idx}.png"
            if sl["mode"] == "hero":
                compose_hero_slide(
                    hero_png=hero_png,
                    lang=lang,
                    badge=sl["badge"],
                    headline=sl["headline"],
                    subtext=sl["subtext"],
                    url_pill=cfg["urlPill"],
                    out_png=slide_png,
                )
            else:
                raw_shot = work / f"shot_{idx}.png"
                print(f"[bridge:{lang}] Capturing desktop page ({idx}/{len(slides) - 1}): {sl['url']}")
                ok = capture_desktop_page(browser_exe, sl["url"], raw_shot)
                compose_mockup_slide(
                    screenshot_png=raw_shot if ok else None,
                    lang=lang,
                    step_idx=idx,
                    total_steps=len(slides),
                    badge=sl["badge"],
                    headline=sl["headline"],
                    subtext=sl["subtext"],
                    display_url=sl["displayUrl"],
                    url_pill=cfg["urlPill"],
                    highlights=sl["highlights"],
                    out_png=slide_png,
                )

            wav_path = work / f"voice_{idx}.wav"
            eng = synth_bridge_voice(sl["narration"], lang, tts_mode, ffmpeg_exe, wav_path, work, f"s{idx}")
            engines.add(eng)
            dur = max(3.5, get_duration(ffmpeg_exe, wav_path) + 0.25)
            frames = int(dur * FPS) + 2

            seg_mp4 = work / f"seg_{idx}.mp4"
            vf = (
                f"scale=2048:1152,"
                f"zoompan=z='min(1.045,1+0.00028*on)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':"
                f"d={frames}:s={WIDTH}x{HEIGHT}:fps={FPS},format=yuv420p"
            )
            cmd = [
                ffmpeg_exe,
                "-y",
                "-loop",
                "1",
                "-i",
                str(slide_png),
                "-i",
                str(wav_path),
                "-vf",
                vf,
                "-c:v",
                "libx264",
                "-preset",
                "medium",
                "-crf",
                "19",
                "-c:a",
                "aac",
                "-b:a",
                "160k",
                "-ar",
                "44100",
                "-ac",
                "2",
                "-t",
                f"{dur:.2f}",
                "-shortest",
                str(seg_mp4),
            ]
            proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            if proc.returncode != 0:
                raise RuntimeError(proc.stderr.decode("utf-8", errors="ignore")[-800:])
            seg_paths.append(seg_mp4)

        concat_txt = work / "concat.txt"
        concat_txt.write_text("\n".join(f"file '{p.as_posix()}'" for p in seg_paths), encoding="utf-8")
        final_mp4 = OUT_DIR / f"{cfg['id']}.mp4"
        cproc = subprocess.run(
            [ffmpeg_exe, "-y", "-f", "concat", "-safe", "0", "-i", str(concat_txt), "-c", "copy", "-movflags", "+faststart", str(final_mp4)],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        if cproc.returncode != 0:
            raise RuntimeError(cproc.stderr.decode("utf-8", errors="ignore")[-800:])

    meta_txt = OUT_DIR / f"{cfg['id']}-upload.txt"
    meta_txt.write_text(
        "\n".join(
            [
                f"TITLE:\n{cfg['title']}",
                "",
                "DESCRIPTION (100% CLICKABLE ON MOBILE & PC):",
                cfg["description"],
                "",
                cfg["hashtags"],
                "",
                "PINNED COMMENT (100% CLICKABLE):",
                cfg["pinnedComment"],
            ]
        )
        + "\n",
        encoding="utf-8",
    )

    total_dur = get_duration(ffmpeg_exe, final_mp4)
    size_mb = final_mp4.stat().st_size / (1024 * 1024)
    print(f"[OK] Rendered V2 16:9 Bridge -> {final_mp4.name} ({total_dur:.1f}s, {size_mb:.2f} MB, TTS={','.join(sorted(engines))})")
    return final_mp4


def main() -> None:
    parser = argparse.ArgumentParser(description="Render V2 1920x1080 YouTube Related-Video Bridge MP4s")
    parser.add_argument("--lang", choices=["ko", "en", "all"], default="ko")
    parser.add_argument("--tts", choices=["auto", "elevenlabs", "gemini", "edge"], default="auto")
    args = parser.parse_args()

    browser_exe = find_browser()
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    langs = ["ko", "en"] if args.lang == "all" else [args.lang]
    outs = [render_bridge(l, browser_exe, ffmpeg_exe, tts_mode=args.tts) for l in langs]
    print("\n=== V2 BRIDGE VIDEO RENDER COMPLETE ===")
    for p in outs:
        print(f"  -> {p}")


if __name__ == "__main__":
    main()
