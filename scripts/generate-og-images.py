#!/usr/bin/env python3
"""
AISpecLab — High-CTR 1200x630 PNG OpenGraph Social Card Generator

Generates real PNG social preview cards (`public/og-image.png` for global/EN,
`public/og-image-ko.png` for Korean) so X/Twitter, Reddit, Hacker News, Discord,
LinkedIn, Slack, Facebook, and KakaoTalk render rich link previews instead of
blank boxes (many social platforms ignore SVG og:image tags).
"""

from __future__ import annotations

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT / "public"
FONTS_DIR = ROOT / "shorts-assets" / "fonts"

W, H = 1200, 630


def load_font(name: str, size: int) -> ImageFont.FreeTypeFont:
    path = FONTS_DIR / name
    if path.exists():
        return ImageFont.truetype(str(path), size)
    return ImageFont.load_default()


def draw_gradient_bg(img: Image.Image) -> None:
    draw = ImageDraw.Draw(img)
    # Deep tech gradient: #0B1220 -> #172E6E -> #0B162C
    for y in range(H):
        t = y / (H - 1)
        r = int(11 + (23 - 11) * (1 - abs(t - 0.45) * 1.4))
        g = int(18 + (48 - 18) * (1 - abs(t - 0.45) * 1.4))
        b = int(34 + (116 - 34) * (1 - abs(t - 0.45) * 1.4))
        draw.line([(0, y), (W, y)], fill=(max(8, r), max(14, g), max(28, b)))

    # Subtle grid lines
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    for gx in range(0, W, 120):
        od.line([(gx, 0), (gx, H)], fill=(148, 163, 184, 22), width=1)
    for gy in range(0, H, 105):
        od.line([(0, gy), (W, gy)], fill=(148, 163, 184, 22), width=1)

    # Soft accent glow on top-right
    for radius, alpha in [(290, 20), (210, 28), (130, 35)]:
        od.ellipse(
            [W - 140 - radius, 120 - radius, W - 140 + radius, 120 + radius],
            fill=(37, 99, 235, alpha),
        )
    for radius, alpha in [(220, 18), (140, 26)]:
        od.ellipse(
            [W - 220 - radius, H - 90 - radius, W - 220 + radius, H - 90 + radius],
            fill=(16, 185, 129, alpha),
        )

    img.paste(Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB"))


def draw_shield_icon(draw: ImageDraw.ImageDraw, x: int, y: int, size: int) -> None:
    draw.rounded_rectangle([x, y, x + size, y + size], radius=20, fill=(37, 99, 235))
    cx, cy = x + size // 2, y + size // 2
    shield = [
        (cx, y + 14),
        (x + size - 16, y + 24),
        (x + size - 16, cy + 8),
        (cx, y + size - 13),
        (x + 16, cy + 8),
        (x + 16, y + 24),
    ]
    draw.polygon(shield, fill=(59, 130, 246), outline=(255, 255, 255))
    draw.line([(cx - 12, cy + 1), (cx - 3, cy + 10), (cx + 14, cy - 9)], fill=(16, 185, 129), width=6)


def render_card(
    out_path: Path,
    badge: str,
    title_line1: str,
    title_line2: str,
    subtitle: str,
    chips: list[str],
    footer: str,
) -> None:
    img = Image.new("RGB", (W, H), (11, 18, 32))
    draw_gradient_bg(img)
    draw = ImageDraw.Draw(img)

    f_brand = load_font("Pretendard-ExtraBold.otf", 40)
    f_badge = load_font("Pretendard-Bold.otf", 22)
    f_title = load_font("Pretendard-Black.otf", 54)
    f_sub = load_font("Pretendard-SemiBold.otf", 26)
    f_chip = load_font("Pretendard-Bold.otf", 20)
    f_foot = load_font("Pretendard-SemiBold.otf", 21)

    # Top brand row
    draw_shield_icon(draw, 76, 62, 74)
    draw.text((168, 76), "AISpecLab", font=f_brand, fill=(255, 255, 255))

    # Right top URL pill
    url_text = "aispeclab.com"
    ub = draw.textbbox((0, 0), url_text, font=f_chip)
    uw = ub[2] - ub[0]
    draw.rounded_rectangle(
        [W - 76 - uw - 40, 74, W - 76, 124],
        radius=25,
        fill=(15, 23, 42),
        outline=(59, 130, 246),
        width=2,
    )
    draw.text((W - 76 - uw - 20, 86), url_text, font=f_chip, fill=(147, 197, 253))

    # Privacy/feature badge pill
    bb = draw.textbbox((0, 0), badge, font=f_badge)
    bw = bb[2] - bb[0]
    draw.rounded_rectangle(
        [76, 168, 76 + bw + 44, 214],
        radius=23,
        fill=(6, 78, 59),
        outline=(16, 185, 129),
        width=2,
    )
    draw.text((98, 178), badge, font=f_badge, fill=(110, 231, 183))

    # Main 2-line headline
    draw.text((76, 242), title_line1, font=f_title, fill=(255, 255, 255))
    draw.text((76, 314), title_line2, font=f_title, fill=(147, 197, 253))

    # Subtitle
    draw.text((76, 400), subtitle, font=f_sub, fill=(203, 213, 225))

    # Feature chips
    cx = 76
    cy = 468
    for chip in chips:
        cb = draw.textbbox((0, 0), chip, font=f_chip)
        cw = cb[2] - cb[0]
        draw.rounded_rectangle(
            [cx, cy, cx + cw + 34, cy + 44],
            radius=12,
            fill=(30, 41, 59),
            outline=(71, 85, 105),
            width=1,
        )
        draw.text((cx + 17, cy + 9), chip, font=f_chip, fill=(226, 232, 240))
        cx += cw + 48

    # Footer strip
    draw.line([(76, 548), (W - 76, 548)], fill=(51, 65, 85), width=1)
    draw.text((76, 566), footer, font=f_foot, fill=(148, 163, 184))

    img.save(out_path, format="PNG", optimize=True)
    print(f"[OK] Generated {out_path} ({out_path.stat().st_size:,} bytes)")


def main() -> None:
    render_card(
        out_path=PUBLIC_DIR / "og-image.png",
        badge="100% Local Browser WebGPU Scan · Zero Server Upload",
        title_line1="What Local AI Fits Your",
        title_line2="PC, Mac, DGX Spark or Phone?",
        subtitle="3-Second Compatibility · Mac mini vs Cloud Cost · Live Local & Cloud AI Rankings",
        chips=["82+ GPUs & Macs", "PC vs Cloud Calculator", "Verified Free Links", "10 Languages"],
        footer="EN · KO · JA · ES · HI · AR · FR · DE · PT · IT  |  100% Free & Privacy-First  |  https://aispeclab.com",
    )
    render_card(
        out_path=PUBLIC_DIR / "og-image-ko.png",
        badge="100% 브라우저 로컬 진단 · 서버 전송 0%",
        title_line1="내 PC·맥미니·스마트폰에서",
        title_line2="돌아가는 로컬 AI 3초 진단",
        subtitle="맥미니·DGX 스파크 vs 클라우드 구독 비교 · AI 랭킹 · 검색 트렌드 · 공식 안전 링크",
        chips=["82종 GPU·맥·폰", "장비 vs 구독 비교", "AI 랭킹 · 트렌드", "무료 100% 로컬"],
        footer="AISpecLab — 프라이버시 우선 로컬 & 클라우드 AI 사양 분석 플랫폼  |  aispeclab.com/ko/",
    )


if __name__ == "__main__":
    main()
