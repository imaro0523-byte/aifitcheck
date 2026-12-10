#!/usr/bin/env python3
"""
AISpecLab — V4 Procedural Broadcast SFX & Dark-Tech BGM Synthesizer

100% pure Python stdlib (`math`, `random`, `struct`, `wave`) — zero copyright risk,
zero external audio downloads, $0 cost, deterministic studio-grade mixes:
  1. Opening Impact Sub-Drop (0.0s scroll-stopper hook hit)
  2. Frequency-Swept Scene Transition Whooshes (paired with FFmpeg xfade cuts)
  3. Subtle Kinetic Caption Pops (attention anchors every ~2-3s on keyword switches)
  4. Voice-Friendly Dark-Tech Ambient Sub-Pulse BGM (118 BPM, carved around 1.2-3.8 kHz
     so Gemini 3.8 TTS narration stays 100% crystal-clear)
"""

from __future__ import annotations

import math
import random
import struct
import wave
from pathlib import Path

SAMPLE_RATE = 44100


def _clamp(v: float) -> float:
    return -0.98 if v < -0.98 else (0.98 if v > 0.98 else v)


def _add_mono_to_stereo(
    buf_l: list[float],
    buf_r: list[float],
    samples: list[float],
    start_sec: float,
    gain: float = 1.0,
    pan: float = 0.0,
) -> None:
    """Mix mono samples into stereo buffers at `start_sec` with equal-power pan (-1..+1)."""
    idx0 = max(0, int(start_sec * SAMPLE_RATE))
    gl = gain * math.cos((pan + 1.0) * math.pi * 0.25)
    gr = gain * math.sin((pan + 1.0) * math.pi * 0.25)
    n_max = len(buf_l)
    for i, s in enumerate(samples):
        pos = idx0 + i
        if pos >= n_max:
            break
        buf_l[pos] += s * gl
        buf_r[pos] += s * gr


def synth_impact_hit(dur: float = 0.42) -> list[float]:
    """Deep cinematic sub-bass drop (78 Hz -> 34 Hz) + subtle top click for 0.0s hook punch."""
    n = int(dur * SAMPLE_RATE)
    out = [0.0] * n
    phase = 0.0
    rng = random.Random(42)
    lp = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        # Exponential pitch drop for tight chest-thump impact
        freq = 34.0 + 48.0 * math.exp(-t * 11.5)
        phase += 2.0 * math.pi * freq / SAMPLE_RATE
        env = math.sin(min(1.0, t / 0.008) * math.pi * 0.5) * math.exp(-t * 7.2)
        sub = math.sin(phase) * 0.85 + math.sin(phase * 2.0) * 0.12
        # Soft transient click in first 25ms
        noise = rng.uniform(-1.0, 1.0)
        lp = lp * 0.72 + noise * 0.28
        click = lp * math.exp(-t * 65.0) * 0.45
        out[i] = (sub * env) + click
    return out


def synth_whoosh(dur: float = 0.26, variant: int = 0) -> list[float]:
    """Smooth bandpass-swept air whoosh for crisp IT/Tech scene cuts."""
    n = int(dur * SAMPLE_RATE)
    out = [0.0] * n
    rng = random.Random(101 + variant * 17)
    # 2-pole state-variable bandpass filter swept across frequency
    low = 0.0
    band = 0.0
    q = 1.65
    for i in range(n):
        u = i / max(1, n - 1)
        # Bell-shaped smooth envelope peaking slightly after center
        env = math.sin(math.pi * (u ** 0.85)) ** 1.6
        if variant % 2 == 0:
            # Up-down sweep (classic whip whoosh)
            fc = 320.0 + 2100.0 * math.sin(math.pi * u)
        else:
            # Fast downward flash sweep
            fc = 2400.0 * math.exp(-u * 2.3) + 280.0
        f = 2.0 * math.sin(math.pi * min(fc, SAMPLE_RATE * 0.42) / SAMPLE_RATE)
        x = rng.uniform(-1.0, 1.0)
        low += f * band
        high = x - low - band / q
        band += f * high
        out[i] = band * env * 0.75
    return out


def synth_caption_pop(pitch_idx: int = 0) -> list[float]:
    """Ultra-clean subtle soft bubble/wood pop for keyword subtitle emphasis."""
    dur = 0.068
    n = int(dur * SAMPLE_RATE)
    out = [0.0] * n
    base_f = 520.0 if (pitch_idx % 2 == 0) else 620.0
    phase = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        freq = base_f + 340.0 * (t / dur)
        phase += 2.0 * math.pi * freq / SAMPLE_RATE
        env = math.sin(min(1.0, t / 0.005) * math.pi * 0.5) * math.exp(-t * 58.0)
        out[i] = math.sin(phase) * env
    return out


def synth_dark_tech_bgm(dur: float, bpm: float = 118.0) -> tuple[list[float], list[float]]:
    """
    Modern dark-tech ambient pulse bed (D minor pentatonic: D2 sub + warm low-mid plucks).
    Deliberately keeps 1.2–4 kHz clear so spoken Korean/English narration cuts right through!
    """
    n = int(dur * SAMPLE_RATE)
    buf_l = [0.0] * n
    buf_r = [0.0] * n

    beat_sec = 60.0 / bpm
    step_sec = beat_sec / 2.0  # 8th-note pulse
    # Root progression (4 bars): D2 (73.42), Bb1 (58.27), C2 (65.41), A1 (55.00)
    bass_roots = [73.42, 73.42, 58.27, 58.27, 65.41, 65.41, 55.00, 55.00]
    # Soft warm pluck notes (kept below 550 Hz so they NEVER clash with human vocal formants!)
    arp_notes = [293.66, 349.23, 440.00, 392.00, 293.66, 349.23, 329.63, 261.63]

    total_steps = int(dur / step_sec) + 2
    for step in range(total_steps):
        t0 = step * step_sec
        if t0 >= dur:
            break
        bar_idx = (step // 4) % len(bass_roots)
        root_f = bass_roots[bar_idx]

        # 1. Tight warm sub-pulse on every quarter note (steps 0, 2, 4, ...)
        if step % 2 == 0:
            s_dur = min(beat_sec * 0.85, dur - t0)
            sn = int(s_dur * SAMPLE_RATE)
            sub_samps = []
            ph = 0.0
            for i in range(sn):
                t = i / SAMPLE_RATE
                ph += 2.0 * math.pi * root_f / SAMPLE_RATE
                env = math.sin(min(1.0, t / 0.015) * math.pi * 0.5) * math.exp(-t * 3.8)
                sub_samps.append((math.sin(ph) * 0.82 + math.sin(ph * 2.0) * 0.14) * env)
            _add_mono_to_stereo(buf_l, buf_r, sub_samps, t0, gain=0.52, pan=0.0)

        # 2. Soft muted tech pluck on alternating 8th notes (gentle stereo width)
        note_f = arp_notes[step % len(arp_notes)]
        p_dur = min(step_sec * 0.9, dur - t0)
        pn = int(p_dur * SAMPLE_RATE)
        pluck = []
        ph = 0.0
        for i in range(pn):
            t = i / SAMPLE_RATE
            ph += 2.0 * math.pi * note_f / SAMPLE_RATE
            env = math.sin(min(1.0, t / 0.008) * math.pi * 0.5) * math.exp(-t * 9.5)
            # Soft triangle-sine blend (warm, non-harsh)
            wave_v = math.sin(ph) * 0.78 + math.sin(ph * 2.0) * 0.12
            pluck.append(wave_v * env)
        pan_pos = -0.32 if (step % 2 == 0) else 0.32
        _add_mono_to_stereo(buf_l, buf_r, pluck, t0, gain=0.22, pan=pan_pos)

        # 3. Ultra-subtle high-hat tick on off-beats for modern tempo drive
        if step % 2 == 1:
            h_dur = min(0.035, dur - t0)
            hn = int(h_dur * SAMPLE_RATE)
            rng = random.Random(700 + step)
            prev = 0.0
            hat = []
            for i in range(hn):
                t = i / SAMPLE_RATE
                x = rng.uniform(-1.0, 1.0)
                hp = x - prev * 0.85
                prev = x
                hat.append(hp * math.exp(-t * 95.0))
            _add_mono_to_stereo(buf_l, buf_r, hat, t0, gain=0.06, pan=0.18 if (step % 4 == 1) else -0.18)

    # Smooth fade-in (0.4s) & fade-out (0.7s)
    fi = min(n, int(0.4 * SAMPLE_RATE))
    fo = min(n, int(0.7 * SAMPLE_RATE))
    for i in range(fi):
        g = i / max(1, fi)
        buf_l[i] *= g
        buf_r[i] *= g
    for i in range(fo):
        g = i / max(1, fo)
        buf_l[n - 1 - i] *= g
        buf_r[n - 1 - i] *= g

    return buf_l, buf_r


def build_v4_soundbed(
    duration_sec: float,
    transition_times: list[float],
    pop_times: list[float],
    out_wav: Path,
    bgm_gain: float = 0.13,
    sfx_gain: float = 0.34,
) -> Path:
    """
    Generate a single sample-accurate 44.1 kHz stereo WAV containing:
      - Dark-tech subtle BGM bed (~ -22 dB relative to voice)
      - 0.0s opening impact sub-drop
      - Whoosh SFX at every scene transition (`transition_times`)
      - Soft pop SFX on emphasis captions (`pop_times`)
    """
    total_dur = max(2.0, duration_sec + 0.15)
    buf_l, buf_r = synth_dark_tech_bgm(total_dur)

    # Scale BGM bed so it sits cleanly behind voiceover
    for i in range(len(buf_l)):
        buf_l[i] *= bgm_gain
        buf_r[i] *= bgm_gain

    # 1. Opening 0.0s hook impact hit
    impact = synth_impact_hit()
    _add_mono_to_stereo(buf_l, buf_r, impact, 0.01, gain=sfx_gain * 0.92, pan=0.0)

    # 2. Scene cut whooshes (slightly pre-aligned by -0.06s for snappy perception!)
    for idx, t_cut in enumerate(transition_times):
        whoosh = synth_whoosh(dur=0.25, variant=idx)
        pan = -0.25 if (idx % 2 == 0) else 0.25
        _add_mono_to_stereo(buf_l, buf_r, whoosh, max(0.05, t_cut - 0.06), gain=sfx_gain * 0.78, pan=pan)

    # 3. Emphasis caption pops (rate-limited so pops are spaced >= 1.6s apart — never annoying!)
    last_pop = -10.0
    pop_idx = 0
    for t_pop in pop_times:
        if t_pop < 0.8 or (t_pop - last_pop) < 1.65:
            continue
        # Avoid colliding directly with a scene transition whoosh
        if any(abs(t_pop - tc) < 0.35 for tc in transition_times):
            continue
        pop = synth_caption_pop(pop_idx)
        _add_mono_to_stereo(buf_l, buf_r, pop, t_pop, gain=sfx_gain * 0.36, pan=0.0)
        last_pop = t_pop
        pop_idx += 1

    # Write 16-bit PCM stereo WAV
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    raw = bytearray(len(buf_l) * 4)
    pack_into = struct.pack_into
    for i in range(len(buf_l)):
        li = int(_clamp(buf_l[i]) * 32767.0)
        ri = int(_clamp(buf_r[i]) * 32767.0)
        pack_into("<hh", raw, i * 4, li, ri)

    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(bytes(raw))

    return out_wav
