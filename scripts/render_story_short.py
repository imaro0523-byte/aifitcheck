"""Renderer for story Shorts (`"format": "story"`).

Layout and pacing follow the evidence in SHORTS_VIRAL_FORMULA.md: black canvas, a two-line headline that never
leaves, real photos that change with every spoken line, one line of subtitles, and no channel branding.
Called through render_shorts.py, so every existing caller (autopilot, Studio) works unchanged.
"""
from __future__ import annotations

import array
import hashlib
import json
import math
import random
import re
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

import render_shorts as rs
import shorts_audio_fx
import upload_youtube as yt_mod

LIBRARY = rs.ROOT / "shorts-assets" / "photos"
W, H, FPS = rs.WIDTH, rs.HEIGHT, rs.FPS
MEDIA_TOP, MEDIA_H = 450, 960
SUBTITLE_Y = 1290
YELLOW, RED = (255, 229, 0), (239, 38, 38)
VOICE_STYLE = "quick, relaxed, deadpan Korean storyteller telling a friend an odd tech story, natural and conversational"
VOICE_STYLE_EN = "quick, relaxed, deadpan American tech storyteller telling a friend an odd hardware story, natural and conversational"
LETTERS_PER_SEC = 6.4  # pace of the Korean Shorts that worked
LETTERS_PER_SEC_EN = 15.0  # brisk ~3 words/sec English Shorts cadence
MAX_SPEEDUP = 1.18
BEAT_GAP = 0.10
PEOPLE = ("jensen-huang", "sam-altman", "dario-amodei")
TAIL = 0.45

# Used when a topic has no photo yet; every entry shows something closely related.
RELATED = {
    "rtx-5090": ["rtx-card", "gpu-board"], "rtx-card": ["gpu-board", "desktop-pc"], "gpu-board": ["rtx-card", "wafer"],
    "gpu-memory": ["ram", "gpu-board"], "ram": ["gpu-memory", "desktop-pc"], "ssd": ["ram", "desktop-pc"], "mac-mini": ["mac-studio", "macbook"],
    "mac-studio": ["mac-mini", "macbook"], "macbook": ["laptop-code", "mac-mini"], "broken-phone": ["phone"],
    "phone": ["galaxy", "iphone", "broken-phone"], "phone-inside": ["gpu-board", "phone"], "iphone": ["phone"], "galaxy": ["phone"],
    "raspberry-pi": ["gpu-board"], "data-center": ["desktop-pc"], "computer-shop": ["desktop-pc"], "desktop-pc": ["rtx-card"],
    "laptop-code": ["terminal", "macbook"], "terminal": ["laptop-code"], "usb-cable": ["data-center"], "nvidia-hq": ["data-center"],
    "jensen-huang": ["nvidia-hq"], "sam-altman": ["laptop-code"], "dario-amodei": ["laptop-code"], "apple-store": ["macbook"],
    "google-office": ["data-center"], "power-meter": ["power-socket", "data-center"],
    "wafer": ["chip-die", "chip-factory"], "chip-factory": ["wafer", "data-center"],
    "old-pc": ["desktop-pc", "ram"], "gaming-laptop": ["macbook", "laptop-code", "desktop-pc"],
    "server-gpu": ["data-center", "gpu-board", "rtx-card"], "hard-drive": ["ssd", "desktop-pc"],
    "power-socket": ["power-meter", "usb-cable"], "robot": ["chip-factory", "data-center"],
    "smart-glasses": ["iphone", "phone"], "game-console": ["desktop-pc", "rtx-card"],
    "cooling-fan": ["desktop-pc", "rtx-card"], "soldering": ["gpu-board", "phone-inside"],
    "warehouse": ["computer-shop", "data-center"], "chip-die": ["wafer", "gpu-board"], "headset": ["gaming-laptop", "desktop-pc"],
}


# ------------------------------------------------------------------ photos
def choose_photos(script_id: str, shots: list[dict], index: dict) -> list[dict]:
    """One photo per shot; repeats only when a topic runs out."""
    rng = random.Random(hashlib.sha256(script_id.encode()).hexdigest())
    pools: dict[str, list[dict]] = {}
    used: dict[str, int] = {}
    picked = []
    for shot in shots:
        topics = [shot["photo"], *RELATED.get(shot["photo"], [])]
        options = []
        for topic in topics:
            if topic not in pools:
                pools[topic] = [p for p in index.get(topic, []) if not p.get("skip")]
                rng.shuffle(pools[topic])
            options.extend(pools[topic])
            if any(not used.get(p["file"]) for p in options):
                break
        if not options:
            raise RuntimeError(f"No photo for '{shot['photo']}'. Run scripts/collect_story_photos.py {shot['photo']}")
        photo = min(options, key=lambda p: used.get(p["file"], 0))
        used[photo["file"]] = used.get(photo["file"], 0) + 1
        picked.append(photo)
    return picked


def credit_lines(photos: list[dict]) -> list[str]:
    seen = {}
    for p in photos:
        if not p["licence"].lower().startswith(("cc0", "public", "pd", "generated")):
            seen.setdefault(f"{p['author'] or 'Wikimedia Commons'} ({p['licence']})", p["page"])
    return [f"- {who} {page}" for who, page in seen.items()]


# ------------------------------------------------------------------ timing
def silences(wav: Path, min_len: float = 0.07) -> list[float]:
    """Centres of the pauses in a 16-bit wav."""
    with wave.open(str(wav), "rb") as w:
        rate, ch = w.getframerate(), w.getnchannels()
        pcm = array.array("h", w.readframes(w.getnframes()))[::ch]
    step = rate // 100
    level = [math.sqrt(sum(x * x for x in pcm[i:i + step:4]) / max(1, len(pcm[i:i + step:4]))) for i in range(0, len(pcm), step)]
    if not level:
        return []
    quiet = max(120.0, sorted(level)[int(len(level) * 0.9)] * 0.09)
    out, start = [], None
    for i, v in enumerate([*level, 1e9]):
        if v < quiet and start is None:
            start = i
        elif v >= quiet and start is not None:
            if (i - start) / 100 >= min_len:
                out.append((start + i) / 200)
            start = None
    return out


def shot_cuts(says: list[str], duration: float, pauses: list[float], lang: str = "ko") -> list[float]:
    """Start time of each line: proportional to its spoken length, moved onto a nearby pause."""
    weights = [max(2, len(re.findall(r"[^\W_]", rs.prepare_tts_text(s, lang)))) for s in says]
    total, acc, cuts = sum(weights), 0, [0.0]
    for w in weights[:-1]:
        acc += w
        guess = duration * acc / total
        near = [p for p in pauses if abs(p - guess) <= 0.45 and p > cuts[-1] + 0.45 and p < duration - 0.3]
        cuts.append(min(near, key=lambda p: abs(p - guess)) if near else max(guess, cuts[-1] + 0.45))
    return cuts


# ------------------------------------------------------------------ drawing
def font(size: int, lang: str = "ko") -> ImageFont.FreeTypeFont:
    return rs.get_font(lang, size, bold=True, black=True)


def fitted(text: str, size: int, max_width: int, lang: str = "ko") -> ImageFont.FreeTypeFont:
    while size > 30 and font(size, lang).getlength(text) > max_width:
        size -= 3
    return font(size, lang)


def base_canvas(headline: list[str], lang: str = "ko") -> Image.Image:
    im = Image.new("RGB", (W, H), "black")
    d = ImageDraw.Draw(im)
    size = min(fitted(line, 104, 1000, lang).size for line in headline)
    for line, y, colour in ((headline[0], 262, "white"), (headline[1], 262 + int(size * 1.2), YELLOW)):
        d.text((W // 2, y), line, font=font(size, lang), fill=colour, anchor="mm")
    return im


def subtitle_layer(text: str, strong: bool, lang: str = "ko") -> Image.Image:
    f = fitted(text, 72, 1000, lang)
    im = Image.new("RGBA", (W, 150), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((W // 2, 75), text, font=f, fill=YELLOW if strong else "white", anchor="mm", stroke_width=9, stroke_fill="black")
    return im


def big_text(text: str, lang: str = "ko") -> Image.Image:
    im = Image.new("RGBA", (W, 400), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((W // 2, 200), text, font=fitted(text, 230, 960, lang), fill="white", anchor="mm", stroke_width=20, stroke_fill="black")
    return im.rotate(3, resample=Image.BICUBIC)


def stamp(text: str, lang: str = "ko") -> Image.Image:
    f = fitted(text, 170, 760, lang)
    w = int(f.getlength(text)) + 110
    im = Image.new("RGBA", (w + 40, 300), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((20, 20, w + 20, 280), 26, outline=(*RED, 255), width=16, fill=(255, 255, 255, 215))
    d.text((w // 2 + 20, 150), text, font=f, fill=(*RED, 255), anchor="mm")
    return im.rotate(10, expand=True, resample=Image.BICUBIC)


def wrap(text: str, f: ImageFont.FreeTypeFont, width: int) -> list[str]:
    lines, cur = [], ""
    for word in text.split():
        cand = f"{cur} {word}".strip()
        if f.getlength(cand) <= width or not cur:
            cur = cand
        else:
            lines.append(cur)
            cur = word
    return [*lines, cur]


def quote_card(text: str, source: str, lang: str = "ko") -> Image.Image:
    f, small = font(62, lang), rs.get_font(lang, 36)
    lines = wrap(text, f, 780)
    h = 150 + 86 * len(lines)
    im = Image.new("RGBA", (900, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, 899, h - 1), 28, fill="white")
    d.rectangle((0, 40, 12, h - 40), fill=RED)
    header = f"{source} report" if lang == "en" else f"{source} 보도 내용"
    d.text((56, 62), header, font=small, fill=(110, 110, 110), anchor="lm")
    for i, line in enumerate(lines):
        y = 140 + 86 * i
        if i == len(lines) - 1:
            d.rectangle((52, y + 6, 60 + f.getlength(line), y + 40), fill=(255, 236, 90))
        d.text((56, y), line, font=f, fill="black", anchor="lm")
    return im


def number_label(value: float, unit: str) -> str:
    return f"{value:,.0f}{unit}" if float(value).is_integer() else f"{value:,}{unit}"


def draw_bars(im: Image.Image, bars: list[dict], grow: float) -> None:
    d = ImageDraw.Draw(im)
    top = max(b["value"] for b in bars)
    for i, b in enumerate(bars):
        y = 190 + i * 250
        colour = YELLOW if b["value"] == top else (150, 160, 175)
        length = 60 + 600 * (b["value"] / top) * grow
        d.text((90, y), b["label"], font=font(66), fill="white", anchor="lm", stroke_width=6, stroke_fill="black")
        d.rounded_rectangle((90, y + 54, 90 + length, y + 144), 14, fill=colour)
        if grow > 0.6:
            d.text((110 + length, y + 99), number_label(b["value"], b["unit"]), font=font(84), fill=colour, anchor="lm", stroke_width=7, stroke_fill="black")


def draw_mark(im: Image.Image, kind: str, t: float) -> None:
    d = ImageDraw.Draw(im)
    if kind == "circle":
        d.arc((250, 130, 830, 710), -90, -90 + 360 * min(1, t / 0.25), fill=RED, width=30)
        return
    for k, (x0, x1) in enumerate(((330, 750), (750, 330))):
        p = max(0.0, min(1.0, (t - 0.1 * k) / 0.12))
        if p > 0:
            d.line((x0, 190, x0 + (x1 - x0) * p, 190 + 440 * p), fill=RED, width=44)


def load_media(path: Path, busy: bool) -> Image.Image:
    """Photo cropped to the media area with spare pixels for movement."""
    im = Image.open(path).convert("RGB")
    ow, oh = int(W * 1.25), int(MEDIA_H * 1.25)
    k = max(ow / im.width, oh / im.height)
    im = im.resize((math.ceil(im.width * k), math.ceil(im.height * k)), Image.LANCZOS)
    left, top = (im.width - ow) // 2, int((im.height - oh) * (0.08 if path.name.startswith(PEOPLE) else 0.42))
    im = im.crop((left, top, left + ow, top + oh))
    if busy:
        return ImageEnhance.Brightness(im.filter(ImageFilter.GaussianBlur(14))).enhance(0.42)
    return ImageEnhance.Contrast(im).enhance(1.05)


def camera(style: int, p: float, opening: float | None) -> tuple[float, float, float]:
    """Zoom and centre offset (-1..1) at progress p. The very first shot lands with a fast push."""
    if opening is not None:
        return 1.0 + 0.25 * (1 - min(1.0, opening / 0.35)) ** 3 + 0.05 * p, 0.0, 0.0
    zoom_in, zoom_out = 1.0 + 0.13 * p, 1.13 - 0.13 * p
    return [(zoom_in, 0, 0), (1.12, 0.8 - 1.6 * p, 0), (zoom_out, 0, 0), (1.12, -0.8 + 1.6 * p, 0)][style % 4]


def media_frame(photo: Image.Image, zoom: float, dx: float, dy: float) -> Image.Image:
    vw, vh = photo.width / zoom / 1.0, photo.height / zoom / 1.0
    cx = photo.width / 2 + dx * (photo.width - vw) / 2
    cy = photo.height / 2 + dy * (photo.height - vh) / 2
    return photo.resize((W, MEDIA_H), Image.BILINEAR, box=(cx - vw / 2, cy - vh / 2, cx + vw / 2, cy + vh / 2))


def paste_pop(im: Image.Image, layer: Image.Image, centre: tuple[int, int], t: float) -> None:
    k = 1.0 if t > 0.14 else 0.7 + 0.45 * (t / 0.14) if t < 0.1 else 1.15 - 0.15 * ((t - 0.1) / 0.04)
    if k != 1.0:
        layer = layer.resize((int(layer.width * k), int(layer.height * k)), Image.BILINEAR)
    im.paste(layer, (centre[0] - layer.width // 2, centre[1] - layer.height // 2), layer)


def staged_label(lang: str = "ko") -> Image.Image:
    im = Image.new("RGBA", (190, 46), (0, 0, 0, 120))
    txt = "Illustrative" if lang == "en" else "연출 이미지"
    ImageDraw.Draw(im).text((95, 23), txt, font=rs.get_font(lang, 28), fill=(255, 255, 255, 220), anchor="mm")
    return im


def compose(base: Image.Image, shot: dict, t: float, length: float, abs_t: float) -> Image.Image:
    """One finished frame. `shot` carries its prepared layers."""
    zoom = camera(shot["style"], min(1.0, t / max(0.1, length)), abs_t if shot["first"] else None)
    media = media_frame(shot["media"], *zoom)
    if shot.get("bars"):
        draw_bars(media, shot["bars"], min(1.0, t / 0.45))
    if shot.get("mark") in ("x", "circle"):
        draw_mark(media, shot["mark"], t)
    if shot.get("card_layer"):
        paste_pop(media, shot["card_layer"], (W // 2, 380), t)
    if shot.get("big_layer"):
        paste_pop(media, shot["big_layer"], (W // 2, 400), t)
    if shot.get("stamp_layer"):
        paste_pop(media, shot["stamp_layer"], (W // 2, 390), max(0.0, t - 0.12))
    if shot.get("staged"):
        media.paste(shot["staged"], (W - 206, 16), shot["staged"])
    frame = base.copy()
    frame.paste(media, (0, MEDIA_TOP))
    frame.paste(shot["sub_layer"], (0, SUBTITLE_Y - 75), shot["sub_layer"])
    return frame


# ------------------------------------------------------------------ voice
def speed_up(ffmpeg: str, wav: Path, factor: float) -> None:
    out = wav.with_suffix(".fast.wav")
    subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(wav), "-af", f"atempo={factor:.3f}", "-ar", "44100", "-ac", "2", str(out)], check=True)
    out.replace(wav)


def record_voice(script: dict, tts_mode: str, ffmpeg: str, work: Path) -> tuple[list[Path], str]:
    lang = "en" if script.get("lang") == "en" else "ko"
    style = VOICE_STYLE_EN if lang == "en" else VOICE_STYLE
    target_lps = LETTERS_PER_SEC_EN if lang == "en" else LETTERS_PER_SEC
    wavs, engines = [], set()
    for i, beat in enumerate(script["beats"]):
        wav = work / f"voice_{i}.wav"
        engine = rs.synthesize_voice(beat["narration"], lang, tts_mode, ffmpeg, wav, work, f"b{i}", style=style)
        if tts_mode == "gemini" and not engine.startswith("gemini"):
            raise RuntimeError("Gemini voice unavailable (daily quota or key); not mixing in another voice.")
        engines.add(engine)
        wavs.append(wav)
    letters = sum(len(re.findall(r"[^\W_]", rs.prepare_tts_text(b["narration"], lang))) for b in script["beats"])
    pace = letters / sum(rs.get_audio_duration(ffmpeg, w) for w in wavs)
    factor = min(MAX_SPEEDUP, target_lps / pace)
    if factor > 1.02:
        for w in wavs:
            speed_up(ffmpeg, w, factor)
    print(f"[story:{lang}] pace {pace:.1f} letters/s, speed x{max(1.0, factor):.2f}")
    return wavs, ",".join(sorted(engines))


# ------------------------------------------------------------------ main
def write_sidecar(script: dict, photos: list[dict]) -> None:
    lang = "en" if script.get("lang") == "en" else "ko"
    credits = credit_lines(photos)
    site_link = script.get("siteLink") or f"https://{rs.SITE_DOMAIN}/{lang}/"
    if lang == "en":
        source_line = f"Source: {script['source']['name']} {script['source']['url']}"
        cta_line = f"Check which local AI runs on your PC, Mac, or phone (100% in-browser): {site_link}"
        credit_header = "Photos (Wikimedia Commons, cropped/colour-adjusted):"
        ai_note = "Some scenes use AI-generated illustrative imagery."
    else:
        source_line = f"출처: {script['source']['name']} {script['source']['url']}"
        cta_line = f"내 PC·맥·폰에서 돌아가는 로컬 AI 무료 확인: {site_link}"
        credit_header = "사진 (Wikimedia Commons, 크기·색 편집):"
        ai_note = yt_mod.AI_IMAGE_NOTE
    parts = [
        f"TITLE:\n{script['title']}", "",
        "DESCRIPTION:", cta_line, "", script["description"], "",
        source_line, "",
        *([credit_header, *credits, ""] if credits else []),
        *([ai_note, ""] if any(p["licence"] == "generated" for p in photos) else []),
        " ".join(script["hashtags"]) + " #Shorts", "",
        "PINNED COMMENT:", script.get("pinnedCommentText", ""),
    ]
    (rs.OUT_DIR / f"{script['id']}-upload.txt").write_text("\n".join(parts) + "\n", encoding="utf-8")


def unreadable_words(script: dict) -> list[str]:
    """Words the voice would have to guess at because no Korean reading is defined."""
    if script.get("lang") == "en":
        return []
    import shorts_self_qa

    return shorts_self_qa.audit_pronunciation_text(script, "ko")["unconvertedTokens"]


def render_story(script: dict, tts_mode: str = "gemini", photo_index: dict | None = None) -> Path:
    import imageio_ffmpeg

    lang = "en" if script.get("lang") == "en" else "ko"
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    index = photo_index if photo_index is not None else json.loads((LIBRARY / "index.json").read_text(encoding="utf-8"))
    shots = [dict(s) for b in script["beats"] for s in b["shots"]]
    photos = choose_photos(script["id"], shots, index)  # both checks fail before any paid voice request
    if words := unreadable_words(script):
        raise RuntimeError(f"No Korean reading for: {', '.join(words)}")
    rs.OUT_DIR.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="story_") as tmp:
        work = Path(tmp)
        wavs, engine = record_voice(script, tts_mode, ffmpeg, work)

        starts, voice_at, t = [], [], 0.0
        for beat, wav in zip(script["beats"], wavs):
            dur = rs.get_audio_duration(ffmpeg, wav)
            voice_at.append(t)
            starts += [t + c for c in shot_cuts([s["say"] for s in beat["shots"]], dur, silences(wav), lang)]
            t += dur + BEAT_GAP
        total = t - BEAT_GAP + TAIL
        ends = [*starts[1:], total]

        for i, (shot, photo) in enumerate(zip(shots, photos)):
            shot.update(
                first=i == 0, style=i, media=load_media(LIBRARY / photo["file"], bool(shot.get("card") or shot.get("bars"))),
                staged=staged_label(lang) if photo["licence"] == "generated" and not (shot.get("card") or shot.get("bars")) else None,
                sub_layer=subtitle_layer(shot["say"], bool(shot.get("big") or shot.get("stamp")), lang),
                big_layer=big_text(shot["big"], lang) if shot.get("big") else None,
                stamp_layer=stamp(shot["stamp"], lang) if shot.get("stamp") else None,
                card_layer=quote_card(shot["card"], script["source"]["name"], lang) if shot.get("card") else None,
            )

        bed = shorts_audio_fx.build_v4_soundbed(
            duration_sec=total, transition_times=voice_at[1:], out_wav=work / "bed.wav", bgm_gain=0.10, sfx_gain=0.24,
            pop_times=[s for s, shot in zip(starts, shots) if shot.get("big") or shot.get("stamp") or shot.get("mark")],
        )
        inputs = [a for w in [*wavs, bed] for a in ("-i", str(w))]
        mix = "".join(f"[{i + 1}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay={int(s * 1000)}|{int(s * 1000)}[v{i}];" for i, s in enumerate(voice_at))
        mix += "".join(f"[v{i}]" for i in range(len(wavs))) + f"amix=inputs={len(wavs)}:duration=longest:normalize=0,apad=whole_dur={total:.3f}[voice];"
        mix += f"[{len(wavs) + 1}:a]aformat=sample_rates=44100:channel_layouts=stereo[bed];[voice][bed]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]"
        out = rs.OUT_DIR / f"{script['id']}.mp4"
        part = work / "out.mp4"
        enc = subprocess.Popen(
            [ffmpeg, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
             *inputs, "-filter_complex", mix, "-map", "0:v", "-map", "[a]", "-t", f"{total:.3f}", "-c:v", "libx264", "-preset", "fast",
             "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(part)],
            stdin=subprocess.PIPE,
        )
        base, k = base_canvas(script["headline"], lang), 0
        for n in range(int(total * FPS)):
            now = n / FPS
            while now >= ends[k] and k < len(shots) - 1:
                k += 1
            enc.stdin.write(compose(base, shots[k], now - starts[k], ends[k] - starts[k], now).tobytes())
        enc.stdin.close()
        if enc.wait() != 0:
            raise RuntimeError("FFmpeg failed while encoding the story Short")
        write_sidecar(script, photos)
        out.write_bytes(part.read_bytes())

    print(f"[OK] Rendered story {out.name} ({total:.1f}s, {len(shots)} shots, lang={lang}, TTS={engine}, SFX=ON)")
    return out


if __name__ == "__main__":  # script on stdin -> unreadable words as JSON, used by write-story-short.mjs
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(unreadable_words(json.loads(sys.stdin.buffer.read().decode("utf-8"))), ensure_ascii=False))
