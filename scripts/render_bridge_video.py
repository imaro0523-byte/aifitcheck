#!/usr/bin/env python3
"""
AIFitCheck — 16:9 (1920x1080) YouTube "Related Video" Bridge Renderer
Creates a crisp ~45-55s horizontal intro video in KO and/or EN designed specifically
to be attached as the "Related Video" on EVERY YouTube Short!

Why this matters:
- YouTube disables clickable URLs in Shorts descriptions and comments on mobile.
- Long-form 16:9 videos have 100% CLICKABLE links in both Description & Pinned Comment.
- Linking every Short -> this 1-minute Bridge Video multiplies actual site clicks!

Usage:
  .venv-shorts/Scripts/python.exe scripts/render_bridge_video.py --lang all
  .venv-shorts/Scripts/python.exe scripts/render_bridge_video.py --lang ko
"""

import argparse
import asyncio
import os
import re
import subprocess
import tempfile
import textwrap
from pathlib import Path

import edge_tts
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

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
            if key and val and not os.environ.get(key, "").strip():
                os.environ[key] = val


load_local_env_files()

OUT_DIR = ROOT / "shorts-videos"
SITE_URL_RAW = os.environ.get("NEXT_PUBLIC_SITE_URL", "https://aifitcheck.pages.dev").strip().rstrip("/")
SITE_DOMAIN = re.sub(r"^https?://", "", SITE_URL_RAW).rstrip("/")

WIDTH = 1920
HEIGHT = 1080
FPS = 30

CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]

FONT_KO_BOLD = r"C:\Windows\Fonts\malgunbd.ttf"
FONT_KO_REG = r"C:\Windows\Fonts\malgun.ttf"
FONT_EN_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_EN_REG = r"C:\Windows\Fonts\segoeui.ttf"


def find_browser() -> str:
    for p in CHROME_CANDIDATES:
        if os.path.exists(p):
            return p
    raise RuntimeError("No Chrome or Edge executable found.")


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


def clean_text(text: str) -> str:
    cleaned = re.sub(r"[\U00010000-\U0010ffff\u2600-\u27bf\ufe0e\ufe0f\u200d]", "", text)
    return re.sub(r"\s{2,}", " ", cleaned).strip()


def wrap_pixels(
    draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_width: int
) -> list[str]:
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
    """Capture crisp 1920x1080 desktop screenshot of live AIFitCheck."""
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


async def synth_tts(text: str, lang: str, out_mp3: Path) -> None:
    voices = (
        ["ko-KR-InJoonNeural", "ko-KR-SunHiNeural"]
        if lang == "ko"
        else ["en-US-GuyNeural", "en-US-ChristopherNeural", "en-US-AriaNeural"]
    )
    rate = "+10%" if lang == "ko" else "+8%"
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
            await asyncio.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"Edge-TTS failed: {last_err}")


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
    if not m:
        return 6.0
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


def compose_slide_frame(
    bg_png: Path | None,
    lang: str,
    step_idx: int,
    total_steps: int,
    badge: str,
    headline: str,
    subtext: str,
    url_pill: str,
    out_png: Path,
) -> None:
    """Create a 1920x1080 broadcast-style slide showing the real web app + clean lower-third callout."""
    if bg_png and bg_png.exists():
        base = Image.open(bg_png).convert("RGB")
        if base.size != (WIDTH, HEIGHT):
            base = base.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)
    else:
        base = Image.new("RGB", (WIDTH, HEIGHT), (15, 23, 42))

    # Subtle dark top & bottom broadcast scrim for 100% legible typography
    scrim = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    sd = ImageDraw.Draw(scrim)
    sd.rectangle([0, 0, WIDTH, 118], fill=(15, 23, 42, 248))
    sd.rectangle([0, HEIGHT - 320, WIDTH, HEIGHT], fill=(15, 23, 42, 245))
    # Emerald accent divider line above lower third
    sd.rectangle([0, HEIGHT - 324, WIDTH, HEIGHT - 318], fill=(16, 185, 129, 255))

    img = Image.alpha_composite(base.convert("RGBA"), scrim)
    draw = ImageDraw.Draw(img)

    # Top bar: brand badge + progress steps + direct URL pill
    f_top = get_font(lang, 30, bold=True)
    draw.rounded_rectangle([48, 28, 460, 88], radius=16, fill=(37, 99, 235, 255))
    draw.text((74, 39), "AIFitCheck  |  100% FREE", font=f_top, fill=(255, 255, 255, 255))

    # Progress bar along very top
    prog_w = int(WIDTH * ((step_idx + 1) / float(total_steps)))
    draw.rectangle([0, 0, WIDTH, 8], fill=(255, 255, 255, 50))
    draw.rectangle([0, 0, prog_w, 8], fill=(250, 204, 21, 255))

    # Right top pill: clickable description hint
    f_pill = get_font(lang, 26, bold=True)
    pill_clean = clean_text(url_pill)
    pb = draw.textbbox((0, 0), pill_clean, font=f_pill)
    pw = (pb[2] - pb[0]) + 56
    draw.rounded_rectangle([WIDTH - 48 - pw, 30, WIDTH - 48, 86], radius=16, fill=(16, 185, 129, 240))
    draw.text((WIDTH - 48 - pw + 28, 41), pill_clean, font=f_pill, fill=(255, 255, 255, 255))

    # Lower-third editorial card
    f_badge = get_font(lang, 26, bold=True)
    f_head = get_font(lang, 50 if lang == "ko" else 48, bold=True)
    f_sub = get_font(lang, 32 if lang == "ko" else 30, bold=False)

    badge_text = f"STEP {step_idx + 1}/{total_steps}  ·  {clean_text(badge)}"
    draw.text((64, HEIGHT - 294), badge_text, font=f_badge, fill=(147, 197, 253, 255))

    head_lines = wrap_pixels(draw, headline, f_head, WIDTH - 140)[:2]
    cur_y = HEIGHT - 246
    for hl in head_lines:
        draw.text((64, cur_y), hl, font=f_head, fill=(250, 204, 21, 255))
        cur_y += 62

    sub_lines = wrap_pixels(draw, subtext, f_sub, WIDTH - 140)[:2]
    cur_y += 8
    for sl in sub_lines:
        draw.text((64, cur_y), sl, font=f_sub, fill=(241, 245, 249, 255))
        cur_y += 44

    img.convert("RGB").save(out_png, "PNG")


def get_bridge_slides(lang: str) -> dict:
    if lang == "ko":
        return {
            "id": "bridge-aifitcheck-intro-ko",
            "title": "내 PC·맥북·폰에서 돌아가는 로컬 AI 3초 무료 확인법 (서버 전송 0% · AIFitCheck)",
            "targetUrl": f"{SITE_URL_RAW}/ko/",
            "urlPill": f"설명란·고정댓글 바로가기 | {SITE_DOMAIN}",
            "hashtags": "#로컬AI #AI사양진단 #AIFitCheck #무료AI #AI순위",
            "description": "\n".join(
                [
                    "쇼츠 보고 오신 분들을 위한 1분 빠른 안내 영상입니다!",
                    "",
                    f"▶ 내 PC·맥북·스마트폰 로컬 AI 3초 무료 진단: {SITE_URL_RAW}/ko/",
                    f"▶ 2026년 12월 로컬·클라우드 AI 통합 랭킹: {SITE_URL_RAW}/ko/rankings/",
                    f"▶ 결제 카드 없이 쓰는 0원 무료 클라우드 AI 황금 조합: {SITE_URL_RAW}/ko/cloud-ai/",
                    f"▶ RTX 4060 vs 3060·맥북 M4 등 실사용 심층 가이드: {SITE_URL_RAW}/ko/guides/",
                    "",
                    "- 설치 없음 · 로그인 없음 · 서버 전송 0% (100% 브라우저 로컬 계산)",
                    "- 가짜 AI 광고 악성코드 예방 — 검증된 공식 다운로드 링크만 제공",
                ]
            ),
            "pinnedComment": (
                f"👇 바로 클릭해서 내 기기 3초 무료 진단하기!\n"
                f"1) 내 PC·맥북·폰 로컬 AI 진단: {SITE_URL_RAW}/ko/\n"
                f"2) 2026.12 로컬+클라우드 AI 통합 랭킹: {SITE_URL_RAW}/ko/rankings/\n"
                f"3) 월 0원 무료 클라우드 AI 황금 조합: {SITE_URL_RAW}/ko/cloud-ai/\n"
                f"궁금한 그래픽카드나 노트북 모델명을 댓글로 남겨주시면 다음 쇼츠로 바로 검증해 드립니다!"
            ),
            "slides": [
                {
                    "url": f"{SITE_URL_RAW}/ko/?device=rtx-4060-8gb&ram=16",
                    "badge": "3초 브라우저 로컬 진단",
                    "headline": "서버 전송 0% — 내 PC에서 돌아가는 로컬 AI 3초 확인",
                    "subtext": "설치·로그인 없이 접속 즉시 WebGPU로 내 기기 VRAM과 OS 여유분을 자동 계산합니다.",
                    "narration": "쇼츠에서 오신 분들 환영합니다! 아래 설명란과 고정 댓글 링크로 AIFitCheck에 들어가면, 설치나 로그인 없이 3초 만에 내 PC와 맥북, 스마트폰에서 진짜 돌아가는 무료 로컬 AI를 바로 확인할 수 있습니다.",
                },
                {
                    "url": f"{SITE_URL_RAW}/ko/rankings/",
                    "badge": "매주 자동 업데이트 통합 랭킹",
                    "headline": "클로드 페이블 · 제미나이 4 · GPT-6.2 · 오픈 AI 통합 순위",
                    "subtext": "채팅·추론·코딩·이미지·음성·영상 6개 분야 글로벌 1위 모델을 한눈에 비교하세요.",
                    "narration": "상단 AI 랭킹 메뉴에서는 2026년 12월 기준 클로드 페이블 5.2, 제미나이 4, GPT-6.2와 무료 오픈 AI 통합 TOP 5를 6개 분야별로 매주 자동 업데이트해 보여드립니다.",
                },
                {
                    "url": f"{SITE_URL_RAW}/ko/cloud-ai/",
                    "badge": "저사양 PC · 월 0원 대안",
                    "headline": "사양이 낮다면? 결제 카드 없는 100% 무료 클라우드 황금 조합",
                    "subtext": "ChatGPT 무료 · NotebookLM · Perplexity · Claude 조합과 10초 학습 끄기 가이드 제공.",
                    "narration": "내 PC 사양이 부족하더라도 걱정 마세요. 클라우드 AI 가이드에서 월 0원 무료 황금 조합과 회사 문서 유출을 막는 10초 AI 학습 끄기 방법까지 정리해 두었습니다.",
                },
                {
                    "url": f"{SITE_URL_RAW}/ko/guides/",
                    "badge": "바로 시작하기",
                    "headline": "지금 아래 설명란 · 고정댓글 링크에서 무료로 확인하세요!",
                    "subtext": f"공식 주소: {SITE_URL_RAW}/ko/  (가짜 광고 주의 · 검증된 공식 다운로드 링크만 제공)",
                    "narration": "지금 바로 아래 설명란이나 고정 댓글 링크를 눌러 내 기기 AI 점수를 확인해 보세요! 검증하고 싶은 그래픽카드나 노트북 모델명도 댓글로 남겨주시면 다음 쇼츠로 만들어 드리겠습니다.",
                },
            ],
        }

    return {
        "id": "bridge-aifitcheck-intro-en",
        "title": "Check Which Local AI Runs on Your PC, Mac or Phone in 3 Seconds (100% Free · AIFitCheck)",
        "targetUrl": f"{SITE_URL_RAW}/en/",
        "urlPill": f"Clickable Link in Description | {SITE_DOMAIN}",
        "hashtags": "#LocalAI #LocalLLM #AIFitCheck #AIRankings #FreeAI",
        "description": "\n".join(
            [
                "Welcome from our YouTube Shorts! Click the direct links below (100% browser-local, zero uploads):",
                "",
                f"▶ 3-Second PC / Mac / Phone Local AI Scanner: {SITE_URL_RAW}/en/",
                f"▶ Dec 2026 Global Local + Cloud AI Combined Rankings: {SITE_URL_RAW}/en/rankings/",
                f"▶ $0 Free Cloud AI Golden Combo & 10s Opt-Out Guide: {SITE_URL_RAW}/en/cloud-ai/",
                f"▶ RTX 4060 vs 3060, MacBook M4 & Real User Guides: {SITE_URL_RAW}/en/guides/",
                "",
                "- Zero downloads, zero login, zero server telemetry.",
                "- Anti-scam verified official links only.",
            ]
        ),
        "pinnedComment": (
            f"👇 Click directly to test your hardware in 3 seconds (100% free & private):\n"
            f"1) Local AI Spec Scanner: {SITE_URL_RAW}/en/\n"
            f"2) Dec 2026 Combined AI Rankings: {SITE_URL_RAW}/en/rankings/\n"
            f"3) $0 Free Cloud AI Combo: {SITE_URL_RAW}/en/cloud-ai/\n"
            f"Drop your GPU or Mac model in the comments for our next Short!"
        ),
        "slides": [
            {
                "url": f"{SITE_URL_RAW}/en/?device=rtx-4060-8gb&ram=16",
                "badge": "3-SECOND BROWSER LOCAL SCAN",
                "headline": "Check Which Local AI Runs on Your PC or Mac — Zero Uploads",
                "subtext": "Instant WebGPU scan factoring real OS VRAM margins, tok/s speed estimates, and safe official links.",
                "narration": "Welcome from our Shorts! Click the link right below in the description or pinned comment to open AIFitCheck—it scans your GPU, Mac, or phone locally in 3 seconds with zero downloads and zero data sent to any server.",
            },
            {
                "url": f"{SITE_URL_RAW}/en/rankings/",
                "badge": "AUTO-SYNCED GLOBAL RANKINGS",
                "headline": "Claude Fable 5.2 · Gemini 4 · GPT-6.2 · Open-Weight Top 5",
                "subtext": "Compare Cloud AI, Local Open-Weight AI, and Combined Top 5 across Chat, Coding, Image, Audio & Video.",
                "narration": "On the AI Rankings tab, you can compare the strongest closed Cloud models and open-weight Local models head-to-head across six categories, synced automatically every week.",
            },
            {
                "url": f"{SITE_URL_RAW}/en/cloud-ai/",
                "badge": "$0 FREE CLOUD AI ALTERNATIVE",
                "headline": "Low Specs? Grab the $0 Free Cloud AI Combo + 10s Opt-Out",
                "subtext": "Ready-to-use free workflow recipes plus direct steps to turn off AI training on your data.",
                "narration": "Running an older laptop? Jump to our Cloud AI guide for a zero-dollar free AI workflow combo and ten-second privacy steps to opt out of model training.",
            },
            {
                "url": f"{SITE_URL_RAW}/en/guides/",
                "badge": "CLICK LINK BELOW",
                "headline": "Tap the Clickable Link in Description or Pinned Comment!",
                "subtext": f"Direct URL: {SITE_URL_RAW}/en/  (100% Free · Anti-Scam Verified Official Links)",
                "narration": "Tap the clickable link in the description or pinned comment right now to see your AI score, and comment your GPU or MacBook model for our next test!",
            },
        ],
    }


def render_bridge(lang: str, browser_exe: str, ffmpeg_exe: str) -> Path:
    cfg = get_bridge_slides(lang)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    slides = cfg["slides"]

    with tempfile.TemporaryDirectory(prefix=f"aifit_bridge_{lang}_") as tmp:
        work = Path(tmp)
        seg_paths: list[Path] = []

        for idx, sl in enumerate(slides):
            raw_png = work / f"raw_{idx}.png"
            print(f"[bridge:{lang}] Capturing desktop page ({idx + 1}/{len(slides)}): {sl['url']}")
            ok = capture_desktop_page(browser_exe, sl["url"], raw_png)

            slide_png = work / f"slide_{idx}.png"
            compose_slide_frame(
                bg_png=raw_png if ok else None,
                lang=lang,
                step_idx=idx,
                total_steps=len(slides),
                badge=sl["badge"],
                headline=sl["headline"],
                subtext=sl["subtext"],
                url_pill=cfg["urlPill"],
                out_png=slide_png,
            )

            mp3_path = work / f"voice_{idx}.mp3"
            asyncio.run(synth_tts(sl["narration"], lang, mp3_path))
            dur = max(4.0, get_duration(ffmpeg_exe, mp3_path) + 0.35)
            frames = int(dur * FPS)

            seg_mp4 = work / f"seg_{idx}.mp4"
            # Gentle broadcast slow zoom (1.00 -> 1.04) across 1920x1080
            vf = (
                f"scale=2048:1152,"
                f"zoompan=z='min(1.04,1+0.00025*on)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':"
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
                str(mp3_path),
                "-vf",
                vf,
                "-c:v",
                "libx264",
                "-preset",
                "medium",
                "-crf",
                "20",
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
                raise RuntimeError(
                    f"FFmpeg failed on bridge slide {idx}:\n{proc.stderr.decode('utf-8', errors='ignore')[-800:]}"
                )
            seg_paths.append(seg_mp4)

        concat_txt = work / "concat.txt"
        concat_txt.write_text(
            "\n".join(f"file '{p.as_posix()}'" for p in seg_paths), encoding="utf-8"
        )
        final_mp4 = OUT_DIR / f"{cfg['id']}.mp4"
        cproc = subprocess.run(
            [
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
            ],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        if cproc.returncode != 0:
            raise RuntimeError(cproc.stderr.decode("utf-8", errors="ignore")[-800:])

    # Write ready-to-paste YouTube upload metadata card (with 100% clickable long-form links!)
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
    print(f"[OK] Rendered 16:9 Bridge Video -> {final_mp4.name} ({total_dur:.1f}s, {size_mb:.2f} MB)")
    return final_mp4


def main() -> None:
    parser = argparse.ArgumentParser(description="Render 1920x1080 YouTube Related-Video Bridge MP4s")
    parser.add_argument("--lang", choices=["ko", "en", "all"], default="all")
    args = parser.parse_args()

    browser_exe = find_browser()
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    langs = ["ko", "en"] if args.lang == "all" else [args.lang]

    outs = [render_bridge(l, browser_exe, ffmpeg_exe) for l in langs]
    print("\n=== BRIDGE VIDEO RENDER COMPLETE ===")
    for p in outs:
        print(f"  -> {p}")


if __name__ == "__main__":
    main()
