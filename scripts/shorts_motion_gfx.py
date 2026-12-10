#!/usr/bin/env python3
"""
AISpecLab — V5 30fps Procedural Motion Graphics Layer ($0 Extra Cost!)

Pipes 30fps RGBA frames directly into FFmpeg (zero temp PNG disk bloat) to composite
crisp, content-matched motion elements over Nano Banana 3 artwork & AI video loops:
  1. Organic floating bokeh / neon energy particles drifting in the scene's accent palette
     (gives still 3D renders living GIF-like atmosphere at $0 API cost!)
  2. Live 30fps animated Glass HUD Metric Gauge / Counter widget (e.g., `0 -> 0.33Wh`,
     `0 -> 7GB`, `0 -> 11GB`, `80% / 20%`) with cubic ease-out bar fill & glowing lead spark!
  3. Subtle pulsing neon corner telemetry glow synced to beat accent color.
"""

from __future__ import annotations

import math
import random
import re
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

WIDTH = 1080
HEIGHT = 1920
FPS = 30

ACCENT_PALETTES: dict[str, tuple[tuple[int, int, int], tuple[int, int, int]]] = {
    "red": ((239, 68, 68), (251, 146, 60)),
    "emerald": ((16, 185, 129), (52, 211, 153)),
    "blue": ((59, 130, 246), (56, 189, 248)),
    "gold": ((250, 204, 21), (251, 191, 36)),
}


def infer_motion_widget(beat: dict, beat_idx: int) -> dict | None:
    """
    Extract a clean content-matched animated HUD gauge/counter spec from explicit
    `beat.motionWidget` or automatically infer from the beat's headline/sub/metrics!
    """
    explicit = beat.get("motionWidget")
    if isinstance(explicit, dict) and explicit.get("label"):
        return explicit

    card = beat.get("visualCard") or {}
    text = " ".join(
        str(x or "")
        for x in [
            card.get("headline"),
            card.get("sub"),
            card.get("heroNumber"),
            card.get("subtitle"),
            beat.get("centerCaption"),
        ]
    )

    # 1. Wh energy metric (e.g. 0.33Wh)
    m_wh = re.search(r"(\d+\.\d+)\s*Wh", text, re.IGNORECASE)
    if m_wh:
        val = float(m_wh.group(1))
        return {
            "label": "QUERY ENERGY · 실측 전력",
            "target": val,
            "decimals": 2,
            "suffix": " Wh",
            "fill": 0.28,
            "accent": "emerald",
        }

    # 2. GB VRAM / Memory metric (prefer last/usable GB number, e.g. 8GB -> 7GB or 12GB -> 11GB)
    gbs = re.findall(r"(\d+(?:\.\d+)?)\s*GB", text, re.IGNORECASE)
    if gbs:
        val = float(gbs[-1])
        ratio = min(0.95, max(0.22, val / 12.0))
        is_warn = val <= 8.0 and ("함정" in text or "급락" in text or "한계" in text or "7GB" in text)
        return {
            "label": "USABLE AI VRAM · 실가용 메모리",
            "target": val,
            "decimals": 0 if val.is_integer() else 1,
            "suffix": " GB",
            "fill": ratio,
            "accent": "red" if is_warn else "emerald",
        }

    # 3. Split percentage (e.g. 80% / 20%)
    m_pct = re.search(r"(\d+)\s*%", text)
    if m_pct:
        val = float(m_pct.group(1))
        return {
            "label": "LOCAL · FREE SHARE",
            "target": val,
            "decimals": 0,
            "suffix": "%",
            "fill": min(0.96, max(0.15, val / 100.0)),
            "accent": "emerald",
        }

    # 4. 3-second scanner CTA or 0-won combo
    if "3초" in text or "3s" in text.lower():
        return {
            "label": "LOCAL WEBGPU SCAN · 서버 전송 0%",
            "target": 3.0,
            "decimals": 1,
            "suffix": " sec",
            "fill": 1.0,
            "accent": "emerald",
        }

    if "0원" in text or "$0" in text:
        return {
            "label": "MONTHLY AI COST · 월 구독료",
            "target": 0.0,
            "decimals": 0,
            "suffix": " 원",
            "fill": 0.14,
            "accent": "emerald",
        }

    # 5. Subtle animated signal pulse bar for pure narrative/comparison beats (Beat 1..N)
    if beat_idx > 0:
        accent = card.get("accent") or ("emerald" if beat_idx % 2 == 1 else "blue")
        return {
            "label": "LIVE BENCHMARK SIGNAL · AISpecLab",
            "target": 94.0 if accent == "emerald" else 88.0,
            "decimals": 0,
            "suffix": " pts",
            "fill": 0.92 if accent == "emerald" else 0.84,
            "accent": accent,
        }
    return None


def render_motion_gfx_mov(
    ffmpeg_exe: str,
    dur: float,
    beat: dict,
    beat_idx: int,
    font_bold_path: str | None,
    font_black_path: str | None,
    out_mov: Path,
) -> Path:
    """
    Generate a 30fps transparent RGBA `.mov` (PNG codec in MOV container, tiny file,
    fast alpha compositing in FFmpeg) containing drifting energy particles + live animated
    glass HUD gauge/counter matched to this beat's topic!
    """
    n_frames = max(15, int(dur * FPS) + 2)
    card = beat.get("visualCard") or {}
    accent = str(card.get("accent") or ("red" if beat_idx == 0 else ("emerald" if beat_idx % 2 == 1 else "blue")))
    c1, c2 = ACCENT_PALETTES.get(accent, ACCENT_PALETTES["blue"])
    widget = infer_motion_widget(beat, beat_idx)
    if widget and widget.get("accent") in ACCENT_PALETTES:
        wc1, wc2 = ACCENT_PALETTES[widget["accent"]]
    else:
        wc1, wc2 = c1, c2

    # Deterministic organic particle field (22 glowing micro-sparks & bokeh orbs)
    rng = random.Random(202612 + beat_idx * 97)
    particles = []
    for _ in range(22):
        particles.append(
            {
                "x0": rng.uniform(70, WIDTH - 110),
                "y0": rng.uniform(360, 1420),
                "vy": rng.uniform(-78.0, -26.0),  # drifting gently upward
                "vx": rng.uniform(-16.0, 16.0),
                "r": rng.uniform(3.2, 10.5),
                "phase": rng.uniform(0.0, math.tau),
                "freq": rng.uniform(1.8, 4.2),
                "alpha": rng.uniform(75, 175),
                "col": c1 if rng.random() < 0.55 else c2,
            }
        )

    f_lbl = ImageFont.truetype(font_bold_path, 23) if font_bold_path and Path(font_bold_path).exists() else ImageFont.load_default()
    f_val = ImageFont.truetype(font_black_path, 38) if font_black_path and Path(font_black_path).exists() else ImageFont.load_default()

    # Pipe raw RGBA frames into FFmpeg -> lossless fast alpha MOV (`qtrle` is ultra-fast & tiny for sparse UI!)
    cmd = [
        ffmpeg_exe,
        "-y",
        "-f", "rawvideo",
        "-vcodec", "rawvideo",
        "-pix_fmt", "rgba",
        "-s", f"{WIDTH}x{HEIGHT}",
        "-r", str(FPS),
        "-i", "-",
        "-an",
        "-c:v", "qtrle",
        "-pix_fmt", "argb",
        str(out_mov),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    assert proc.stdin is not None

    # HUD card coordinates (safely tucked between center 3D artwork and y=1185+ kinetic subtitles!)
    hx0, hx1 = 110, WIDTH - 170
    hy0, hy1 = 1018, 1112
    bar_x0, bar_x1 = hx0 + 24, hx1 - 24
    bar_y0, bar_y1 = hy0 + 64, hy0 + 80
    bar_max_w = bar_x1 - bar_x0

    try:
        for fi in range(n_frames):
            t = fi / float(FPS)
            img = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
            draw = ImageDraw.Draw(img)

            # 1. Floating neon energy particles / bokeh orbs
            for p in particles:
                px = p["x0"] + p["vx"] * t + math.sin(t * 1.4 + p["phase"]) * 14.0
                py = ((p["y0"] + p["vy"] * t - 360.0) % 1060.0) + 360.0
                twinkle = 0.55 + 0.45 * math.sin(t * p["freq"] + p["phase"])
                a_outer = int(p["alpha"] * 0.28 * twinkle)
                a_core = int(p["alpha"] * 0.92 * twinkle)
                r = p["r"]
                rc = p["col"]
                # Soft outer glow halo
                draw.ellipse([px - r * 2.2, py - r * 2.2, px + r * 2.2, py + r * 2.2], fill=(rc[0], rc[1], rc[2], a_outer))
                # Bright crisp core
                draw.ellipse([px - r * 0.85, py - r * 0.85, px + r * 0.85, py + r * 0.85], fill=(255, 255, 255, a_core))

            # 2. Animated Live 30fps Glass HUD Metric Gauge / Counter (slides in + eases out over 1.35s!)
            if widget is not None:
                slide_u = min(1.0, t / 0.32)
                slide_ease = 1.0 - (1.0 - slide_u) ** 3
                fill_u = min(1.0, max(0.0, (t - 0.12) / 1.35))
                fill_ease = 1.0 - (1.0 - fill_u) ** 3

                y_shift = int((1.0 - slide_ease) * 28)
                card_alpha = int(208 * slide_ease)
                border_alpha = int(225 * slide_ease)

                cy0 = hy0 + y_shift
                cy1 = hy1 + y_shift
                draw.rounded_rectangle(
                    [hx0, cy0, hx1, cy1],
                    radius=18,
                    fill=(8, 14, 28, card_alpha),
                    outline=(wc1[0], wc1[1], wc1[2], border_alpha),
                    width=2,
                )

                # Pulsing live status dot
                pulse = 0.55 + 0.45 * math.sin(t * 7.0)
                dot_a = int(255 * slide_ease * pulse)
                draw.ellipse([hx0 + 24, cy0 + 21, hx0 + 38, cy0 + 35], fill=(wc2[0], wc2[1], wc2[2], dot_a))

                # Label
                lbl_a = int(235 * slide_ease)
                draw.text((hx0 + 48, cy0 + 16), str(widget["label"]), font=f_lbl, fill=(203, 213, 225, lbl_a))

                # Counting-up numeric value (right-aligned)
                cur_val = float(widget["target"]) * fill_ease
                dec = int(widget.get("decimals", 0))
                val_str = (f"{cur_val:.{dec}f}" if dec > 0 else f"{int(round(cur_val))}") + str(widget.get("suffix", ""))
                vb = draw.textbbox((0, 0), val_str, font=f_val)
                vw = vb[2] - vb[0]
                draw.text(
                    (hx1 - 24 - vw, cy0 + 10),
                    val_str,
                    font=f_val,
                    fill=(wc2[0], wc2[1], wc2[2], int(255 * slide_ease)),
                )

                # Gauge track + animated fill bar + glowing lead tip spark
                by0 = bar_y0 + y_shift
                by1 = bar_y1 + y_shift
                draw.rounded_rectangle([bar_x0, by0, bar_x1, by1], radius=8, fill=(255, 255, 255, int(42 * slide_ease)))
                cur_w = max(14, int(bar_max_w * float(widget["fill"]) * fill_ease))
                draw.rounded_rectangle([bar_x0, by0, bar_x0 + cur_w, by1], radius=8, fill=(wc1[0], wc1[1], wc1[2], int(245 * slide_ease)))
                # Glowing leading spark at bar tip
                tip_x = bar_x0 + cur_w
                tip_y = (by0 + by1) // 2
                draw.ellipse([tip_x - 11, tip_y - 11, tip_x + 11, tip_y + 11], fill=(wc2[0], wc2[1], wc2[2], int(125 * slide_ease)))
                draw.ellipse([tip_x - 5, tip_y - 5, tip_x + 5, tip_y + 5], fill=(255, 255, 255, int(245 * slide_ease)))

            proc.stdin.write(img.tobytes())
    finally:
        proc.stdin.close()

    _, stderr = proc.communicate()
    if proc.returncode != 0:
        raise RuntimeError(f"Motion GFX FFmpeg encode failed:\n{stderr.decode('utf-8', errors='ignore')[-700:]}")
    return out_mov
