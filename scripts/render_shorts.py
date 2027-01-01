#!/usr/bin/env python3
"""
AISpecLab — V3 Broadcast-Grade 1080x1920 YouTube Shorts Renderer

Major V2 Upgrades (based on real high-retention AI/Tech Shorts format):
  1. Studio Natural Voice (`--tts auto|elevenlabs|gemini|edge`):
     - Priority 1: ElevenLabs (`ELEVENLABS_API_KEY` in .env.shorts.local — 10k free chars/mo)
     - Priority 2: Google Gemini 3.8 Flash TTS (`gemini-3.8-flash-tts`, uses existing GEMINI_API_KEY!)
     - Priority 3: Edge-TTS neural voice fallback
  2. Korean Tech Pronunciation Dictionary:
     - Separates clean on-screen captions (`RTX 4060`, `VRAM`, `Qwen4`) from natural Korean
       phonetic reading (`알티엑스 사공육공`, `브이램`, `큐원 포`)!
  3. Zero Static Webpage Walls & Zero `...` Truncated Text Boxes:
     - ALL scenes run over live moving 9:16 B-roll (Method A Gemini Omni / Method B Google Flow pool)
       combined with crisp broadcast infographic overlays (`vs`, `podium`, `metrics`, `checklist`, `verdict`)!
  4. Real-Time Phrase-by-Phrase Kinetic Subtitles (CapCut/Vrew style):
     - Splits each beat's narration into crisp 5-12 char phrases timed dynamically across the exact
       spoken audio duration with thick black stroke outlines — zero cutoffs, 1.1-1.5s visual rhythm!

Usage:
  .venv-shorts/Scripts/python.exe scripts/render_shorts.py --id guide-rtx-4060-8gb-vs-rtx-3060-12gb-local-ai-ko
  .venv-shorts/Scripts/python.exe scripts/render_shorts.py --id rankings-dec-2026-ko --tts gemini
  .venv-shorts/Scripts/python.exe scripts/render_shorts.py --limit 3 --veo --tts auto
"""

import argparse
import asyncio
import base64
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import textwrap
import time
import urllib.error
import urllib.request
import wave
from pathlib import Path

import edge_tts
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import shorts_audio_fx  # noqa: E402
import shorts_motion_gfx  # noqa: E402


def load_local_env_files() -> None:
    """Load local gitignored .env files (.env.shorts.local > .env.local > .env)."""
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
            if not existing or not existing.isascii():
                os.environ[key] = val


load_local_env_files()

PACK_PATH = ROOT / "shorts-scripts" / "shorts-pack.json"
OUT_DIR = ROOT / "shorts-videos"
BROLL_DIR = ROOT / "shorts-assets" / "broll"
FLOW_BROLL_DIR = BROLL_DIR / "flow"
NB3_DIR = ROOT / "shorts-assets" / "nb3"
OMNI_DIR = ROOT / "shorts-assets" / "omni"
VEO_USAGE_PATH = ROOT / "shorts-assets" / ".veo-usage.json"

SITE_URL_RAW = os.environ.get("NEXT_PUBLIC_SITE_URL", "https://aispeclab.com").strip()
SITE_DOMAIN = re.sub(r"^https?://", "", SITE_URL_RAW).rstrip("/")
DEFAULT_MAX_VEO_MONTHLY = int(os.environ.get("MAX_VEO_MONTHLY", "30") or "30")

WIDTH = 1080
HEIGHT = 1920
FPS = 30

FONTS_DIR = ROOT / "shorts-assets" / "fonts"
FONT_PRETENDARD_BLACK = str(FONTS_DIR / "Pretendard-Black.otf")
FONT_PRETENDARD_EXTRABOLD = str(FONTS_DIR / "Pretendard-ExtraBold.otf")
FONT_PRETENDARD_BOLD = str(FONTS_DIR / "Pretendard-Bold.otf")
FONT_PRETENDARD_SEMIBOLD = str(FONTS_DIR / "Pretendard-SemiBold.otf")

FONT_KO_BOLD = r"C:\Windows\Fonts\malgunbd.ttf"
FONT_KO_REG = r"C:\Windows\Fonts\malgun.ttf"
FONT_EN_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_EN_REG = r"C:\Windows\Fonts\segoeui.ttf"


def get_font(lang: str, size: int, bold: bool = True, black: bool = False) -> ImageFont.FreeTypeFont:
    if black:
        candidates = [
            FONT_PRETENDARD_BLACK,
            FONT_PRETENDARD_EXTRABOLD,
            FONT_PRETENDARD_BOLD,
            FONT_KO_BOLD if lang == "ko" else FONT_EN_BOLD,
        ]
    elif bold:
        candidates = [
            FONT_PRETENDARD_EXTRABOLD,
            FONT_PRETENDARD_BOLD,
            FONT_KO_BOLD if lang == "ko" else FONT_EN_BOLD,
        ]
    else:
        candidates = [
            FONT_PRETENDARD_SEMIBOLD,
            FONT_PRETENDARD_BOLD,
            FONT_KO_REG if lang == "ko" else FONT_EN_REG,
        ]
    for fp in candidates:
        if os.path.exists(fp):
            return ImageFont.truetype(fp, size)
    return ImageFont.load_default()


def clean_caption_text(text: str) -> str:
    """Strip emoji/variation selectors so Windows fonts never draw empty tofu boxes."""
    cleaned = re.sub(r"[\U00010000-\U0010ffff\u2600-\u27bf\ufe0e\ufe0f\u200d]", "", str(text or ""))
    return re.sub(r"\s{2,}", " ", cleaned).strip()


# ============================================================================
# 1. Korean Tech Pronunciation Normalizer (Display stays clean, TTS reads right)
#    CRITICAL: Never use `\b` against Korean particles (`VRAM이`, `16GB에서`),
#    because Python Unicode `\w` includes Hangul (`가-힣`)! Use ASCII boundaries:
#    `(?<![A-Za-z0-9])` ... `(?![A-Za-z0-9])`.
# ============================================================================
_L = r"(?<![A-Za-z0-9])"
_R = r"(?![A-Za-z0-9])"

KO_PRONUNCIATION_RULES: list[tuple[str, str]] = [
    # Domains & compound brand/product names first (longest-match priority)
    (rf"{_L}aispeclab\.com{_R}", "에이아이 스펙랩 닷컴"),
    (rf"{_L}claude\.ai{_R}", "클로드 닷 에이아이"),
    (rf"{_L}lmstudio\.ai{_R}", "엘엠 스튜디오 닷 에이아이"),
    (rf"{_L}ollama\.com{_R}", "올라마 닷컴"),
    (rf"{_L}AISpecLab{_R}", "에이아이 스펙랩"),
    (rf"{_L}AIFitCheck{_R}", "에이아이 핏체크"),
    (rf"{_L}Google\s*AI\s*Ultra{_R}", "구글 에이아이 울트라"),
    (rf"{_L}Google\s*AI\s*Pro{_R}", "구글 에이아이 프로"),
    (rf"{_L}Google\s*Flow{_R}", "구글 플로우"),
    (rf"{_L}Google\s*DeepMind{_R}", "구글 딥마인드"),
    (rf"{_L}Apple\s*Silicon{_R}", "애플 실리콘"),
    (rf"{_L}Hugging\s*Face{_R}", "허깅페이스"),
    (rf"{_L}Solar\s*Mini\s*4\.5{_R}", "솔라 미니 사점오"),
    (rf"{_L}Upstage{_R}", "업스테이지"),
    (rf"{_L}Ergo\s*1\.0{_R}", "에르고 일점영"),
    (rf"{_L}Ergo{_R}", "에르고"),
    (rf"{_L}OpenRouter{_R}", "오픈라우터"),
    (rf"{_L}ModelScope{_R}", "모델스코프"),
    (rf"{_L}Amazon{_R}", "아마존"),
    (rf"{_L}Alibaba{_R}", "알리바바"),
    (rf"{_L}Anthropic{_R}", "앤트로픽"),
    (rf"{_L}Microsoft{_R}", "마이크로소프트"),
    (rf"{_L}Meta\s*AI{_R}", "메타 에이아이"),
    (rf"{_L}Meta{_R}", "메타"),
    (rf"{_L}Google{_R}", "구글"),
    (rf"{_L}Apple{_R}", "애플"),
    (rf"{_L}LG{_R}", "엘지"),
    (rf"{_L}1\.1T{_R}", "일점일 조"),
    (rf"{_L}80[:/ ]20{_R}", "팔십 대 이십"),
    # GPUs & Hardware
    (rf"{_L}RTX\s*5090{_R}", "알티엑스 오공구공"),
    (rf"{_L}RTX\s*5080{_R}", "알티엑스 오공팔공"),
    (rf"{_L}RTX\s*5070\s*Ti{_R}", "알티엑스 오공칠공 티아이"),
    (rf"{_L}RTX\s*5070{_R}", "알티엑스 오공칠공"),
    (rf"{_L}RTX\s*4090{_R}", "알티엑스 사공구공"),
    (rf"{_L}RTX\s*4080{_R}", "알티엑스 사공팔공"),
    (rf"{_L}RTX\s*4070{_R}", "알티엑스 사공칠공"),
    (rf"{_L}RTX\s*4060{_R}", "알티엑스 사공육공"),
    (rf"{_L}RTX\s*3090{_R}", "알티엑스 삼공구공"),
    (rf"{_L}RTX\s*3060{_R}", "알티엑스 삼공육공"),
    (rf"{_L}5090{_R}", "오공구공"),
    (rf"{_L}5080{_R}", "오공팔공"),
    (rf"{_L}5070{_R}", "오공칠공"),
    (rf"{_L}4090{_R}", "사공구공"),
    (rf"{_L}4060{_R}", "사공육공"),
    (rf"{_L}3090{_R}", "삼공구공"),
    (rf"{_L}3060{_R}", "삼공육공"),
    (rf"{_L}RTX{_R}", "알티엑스"),
    (rf"{_L}NVIDIA{_R}", "엔비디아"),
    (rf"{_L}DGX\s*Spark{_R}", "디지엑스 스파크"),
    (rf"{_L}DGX{_R}", "디지엑스"),
    (rf"{_L}Mac\s*Studio{_R}", "맥 스튜디오"),
    (rf"{_L}Mac\s*mini{_R}", "맥 미니"),
    (rf"{_L}MacBook\s*Air\s*M4{_R}", "맥북 에어 엠포"),
    (rf"{_L}MacBook\s*Air{_R}", "맥북 에어"),
    (rf"{_L}MacBook\s*Pro{_R}", "맥북 프로"),
    (rf"{_L}MacBook{_R}", "맥북"),
    (rf"{_L}M5\s*Max{_R}", "엠파이브 맥스"),
    (rf"{_L}M4\s*Max{_R}", "엠포 맥스"),
    (rf"{_L}M4\s*Pro{_R}", "엠포 프로"),
    (rf"{_L}M3\s*Ultra{_R}", "엠쓰리 울트라"),
    (rf"{_L}M5{_R}", "엠파이브"),
    (rf"{_L}M4{_R}", "엠포"),
    (rf"{_L}M3{_R}", "엠쓰리"),
    (rf"{_L}M2{_R}", "엠투"),
    (rf"{_L}M1{_R}", "엠원"),
    (rf"{_L}Galaxy\s*S25\s*Ultra{_R}", "갤럭시 에스 이십오 울트라"),
    (rf"{_L}Galaxy{_R}", "갤럭시"),
    (rf"{_L}S25{_R}", "에스 이십오"),
    (rf"{_L}iPhone\s*16\s*Pro{_R}", "아이폰 십육 프로"),
    (rf"{_L}iPhone{_R}", "아이폰"),
    # Cloud & Open AI Models
    (rf"{_L}GPT[-\s]?6\.3{_R}", "지피티 육점삼"),
    (rf"{_L}GPT[-\s]?6\.2{_R}", "지피티 육점이"),
    (rf"{_L}GPT[-\s]?5{_R}", "지피티 파이브"),
    (rf"{_L}Astra{_R}", "아스트라"),
    (rf"{_L}ChatGPT\s*Search{_R}", "챗지피티 서치"),
    (rf"{_L}ChatGPT{_R}", "챗지피티"),
    (rf"{_L}GPT{_R}", "지피티"),
    (rf"{_L}Gemini\s*Notebook{_R}", "제미나이 노트북"),
    (rf"{_L}NotebookLM{_R}", "노트북 엘엠"),
    (rf"{_L}Gemini\s*4\s*Carbon{_R}", "제미나이 포 카본"),
    (rf"{_L}Gemini\s*4\s*Neon{_R}", "제미나이 포 네온"),
    (rf"{_L}Gemini\s*Carbon{_R}", "제미나이 카본"),
    (rf"{_L}Gemini\s*Helium{_R}", "제미나이 헬륨"),
    (rf"{_L}Gemini\s*Hydrogen{_R}", "제미나이 하이드로젠"),
    (rf"{_L}Gemini\s*4{_R}", "제미나이 포"),
    (rf"{_L}Gemini\s*3{_R}", "제미나이 쓰리"),
    (rf"{_L}Gemini{_R}", "제미나이"),
    (rf"{_L}OpenAI{_R}", "오픈 에이아이"),
    (rf"{_L}Claude\s*Opus\s*5\.6{_R}", "클로드 오푸스 오점육"),
    (rf"{_L}Claude\s*Opus\s*5\.5{_R}", "클로드 오푸스 오점오"),
    (rf"{_L}Opus\s*5\.6{_R}", "오푸스 오점육"),
    (rf"{_L}Opus\s*5\.5{_R}", "오푸스 오점오"),
    (rf"{_L}Claude\s*Sonnet\s*5\.6{_R}", "클로드 소넷 오점육"),
    (rf"{_L}Sonnet\s*5\.6{_R}", "소넷 오점육"),
    (rf"{_L}Claude\s*3D\s*Builds{_R}", "클로드 쓰리디 빌드"),
    (rf"{_L}Claude\s*Fable\s*5\.2{_R}", "클로드 페이블 오점이"),
    (rf"{_L}Claude\s*Mythos\s*5\.2{_R}", "클로드 미소스 오점이"),
    (rf"{_L}Claude\s*Mythos\s*5{_R}", "클로드 미소스 파이브"),
    (rf"{_L}Claude{_R}", "클로드"),
    (rf"{_L}Fable\s*5\.2{_R}", "페이블 오점이"),
    (rf"{_L}Fable{_R}", "페이블"),
    (rf"{_L}Mythos{_R}", "미소스"),
    (rf"{_L}Opus{_R}", "오푸스"),
    (rf"{_L}Sonnet{_R}", "소넷"),
    (rf"{_L}Haiku{_R}", "하이쿠"),
    (rf"{_L}FrontierCode\s*2\.0{_R}", "프론티어 코드 이점영"),
    (rf"{_L}FrontierCode{_R}", "프론티어 코드"),
    (rf"{_L}Terminal[-\s]?Bench\s*4\.1{_R}", "터미널 벤치 사점일"),
    (rf"{_L}Terminal[-\s]?Bench{_R}", "터미널 벤치"),
    (rf"{_L}BenchCAD{_R}", "벤치 캐드"),
    (rf"{_L}Perplexity{_R}", "퍼플렉시티"),
    (rf"{_L}Qwen\s*4{_R}", "큐원 포"),
    (rf"{_L}Qwen4{_R}", "큐원 포"),
    (rf"{_L}Qwen\s*3\.8{_R}", "큐원 삼점팔"),
    (rf"{_L}Qwen\s*3\.5{_R}", "큐원 삼점오"),
    (rf"{_L}Qwen\s*2\.5{_R}", "큐원 이점오"),
    (rf"{_L}Qwen{_R}", "큐원"),
    (rf"{_L}EXAONE\s*4\.5{_R}", "엑사원 사점오"),
    (rf"{_L}EXAONE\s*3\.5{_R}", "엑사원 삼점오"),
    (rf"{_L}EXAONE{_R}", "엑사원"),
    (rf"{_L}Muse\s*Glimmer\s*1\.5{_R}", "뮤즈 글리머 일점오"),
    (rf"{_L}Muse\s*Glimmer{_R}", "뮤즈 글리머"),
    (rf"{_L}DeepSWE{_R}", "딥에스더블유이"),
    (rf"{_L}OSWorld{_R}", "오에스월드"),
    (rf"{_L}ExecuTorch{_R}", "엑시큐토치"),
    (rf"{_L}NVFP4{_R}", "엔브이에프피사"),
    (rf"{_L}DeepSeek[-\s]?V4\.1{_R}", "딥시크 브이사점일"),
    (rf"{_L}DeepSeek[-\s]?V4{_R}", "딥시크 브이포"),
    (rf"{_L}DeepSeek[-\s]?R1{_R}", "딥시크 알원"),
    (rf"{_L}DeepSeek{_R}", "딥시크"),
    (rf"{_L}Kimi\s*K3\.1\s*Pro{_R}", "키미 케이 삼점일 프로"),
    (rf"{_L}Kimi\s*K3\.1{_R}", "키미 케이 삼점일"),
    (rf"{_L}Kimi\s*K3{_R}", "키미 케이 쓰리"),
    (rf"{_L}Kimi{_R}", "키미"),
    (rf"{_L}K3\.1{_R}", "케이 삼점일"),
    (rf"{_L}K3{_R}", "케이 쓰리"),
    (rf"{_L}Gemma\s*4{_R}", "젬마 포"),
    (rf"{_L}Gemma\s*2{_R}", "젬마 투"),
    (rf"{_L}Gemma{_R}", "젬마"),
    (rf"{_L}Llama{_R}", "라마"),
    (rf"{_L}Mistral{_R}", "미스트랄"),
    (rf"{_L}NeMo{_R}", "네모"),
    (rf"{_L}FLUX\s*3\.1{_R}", "플럭스 삼점일"),
    (rf"{_L}FLUX{_R}", "플럭스"),
    (rf"{_L}SDXL{_R}", "에스디엑스엘"),
    (rf"{_L}Wan\s*3\.0{_R}", "완 삼점영"),
    (rf"{_L}Wan\s*2\.2{_R}", "완 이점이"),
    (rf"{_L}Wan{_R}", "완"),
    (rf"{_L}LTX[-\s]?2\.5{_R}", "엘티엑스 이점오"),
    (rf"{_L}LTX[-\s]?2{_R}", "엘티엑스 투"),
    (rf"{_L}Kling{_R}", "클링"),
    (rf"{_L}Seedance{_R}", "시댄스"),
    (rf"{_L}Veo{_R}", "비오"),
    (rf"{_L}Sora{_R}", "소라"),
    (rf"{_L}Lyria{_R}", "리리아"),
    (rf"{_L}Whisper{_R}", "위스퍼"),
    (rf"{_L}Ollama{_R}", "올라마"),
    (rf"{_L}LM\s*Studio{_R}", "엘엠 스튜디오"),
    (rf"{_L}ComfyUI{_R}", "컴피유아이"),
    (rf"{_L}WebGPU{_R}", "웹지피유"),
    (rf"{_L}WebGL2?{_R}", "웹지엘"),
    (rf"{_L}Antigravity{_R}", "안티그래비티"),
    (rf"{_L}ClickFix{_R}", "클릭픽스"),
    (rf"{_L}GitHub{_R}", "깃허브"),
    # Single tech modifiers & words
    (rf"{_L}Carbon{_R}", "카본"),
    (rf"{_L}Helium{_R}", "헬륨"),
    (rf"{_L}Hydrogen{_R}", "하이드로젠"),
    (rf"{_L}Neon{_R}", "네온"),
    (rf"{_L}Distill{_R}", "디스틸"),
    (rf"{_L}Instruct{_R}", "인스트럭트"),
    (rf"{_L}Adaptive{_R}", "어댑티브"),
    (rf"{_L}Studio{_R}", "스튜디오"),
    (rf"{_L}Ultra{_R}", "울트라"),
    (rf"{_L}Spark{_R}", "스파크"),
    (rf"{_L}Flash{_R}", "플래시"),
    (rf"{_L}Turbo{_R}", "터보"),
    (rf"{_L}Nano{_R}", "나노"),
    (rf"{_L}Mac{_R}", "맥"),
    (rf"{_L}Max{_R}", "맥스"),
    (rf"{_L}Pro{_R}", "프로"),
    (rf"{_L}Air{_R}", "에어"),
    (rf"{_L}Plus{_R}", "플러스"),
    (rf"{_L}Free{_R}", "프리"),
    (rf"{_L}News{_R}", "뉴스"),
    (rf"{_L}Korea{_R}", "코리아"),
    # Acronyms & quantization / architecture tokens
    (rf"{_L}Q4_K_M{_R}", "큐포 양자화"),
    (rf"{_L}Q4{_R}", "큐포"),
    (rf"{_L}Q8{_R}", "큐팔"),
    (rf"{_L}GGUF{_R}", "지지유에프"),
    (rf"{_L}GDDR7{_R}", "지디디알 세븐"),
    (rf"{_L}GDDR6X?{_R}", "지디디알 식스"),
    (rf"{_L}CUDA{_R}", "쿠다"),
    (rf"{_L}MLX{_R}", "엠엘엑스"),
    (rf"{_L}INT4{_R}", "인트사"),
    (rf"{_L}INT8{_R}", "인트팔"),
    (rf"{_L}FP16{_R}", "에프피십육"),
    (rf"{_L}BF16{_R}", "비에프십육"),
    (rf"{_L}FP8{_R}", "에프피팔"),
    (rf"{_L}FP4{_R}", "에프피사"),
    (rf"{_L}VRAM{_R}", "브이램"),
    (rf"{_L}GPU-Z{_R}", "지피유 제트"),
    (rf"{_L}CPU-Z{_R}", "씨피유 제트"),
    (rf"{_L}RAM{_R}", "램"),
    (rf"{_L}GPU{_R}", "지피유"),
    (rf"{_L}CPU{_R}", "씨피유"),
    (rf"{_L}NPU{_R}", "엔피유"),
    (rf"{_L}LLM{_R}", "엘엘엠"),
    (rf"{_L}OOM{_R}", "메모리 부족 튕김"),
    (rf"{_L}PCIe{_R}", "피씨아이이"),
    (rf"{_L}MoE{_R}", "엠오이"),
    (rf"{_L}HBM{_R}", "에이치비엠"),
    (rf"{_L}SSD{_R}", "에스에스디"),
    (rf"{_L}PDF{_R}", "피디에프"),
    (rf"{_L}API{_R}", "에이피아이"),
    (rf"{_L}CLI{_R}", "씨엘아이"),
    (rf"{_L}GUI{_R}", "지유아이"),
    (rf"{_L}IDE{_R}", "아이디이"),
    (rf"{_L}MCP{_R}", "엠씨피"),
    (rf"{_L}RAG{_R}", "래그"),
    (rf"{_L}ROI{_R}", "알오아이"),
    (rf"{_L}TTS{_R}", "티티에스"),
    (rf"{_L}ASR{_R}", "에이에스알"),
    (rf"{_L}UI{_R}", "유아이"),
    (rf"{_L}UX{_R}", "유엑스"),
    (rf"{_L}KV{_R}", "케이브이"),
    (rf"{_L}AA{_R}", "더블에이"),
    (rf"{_L}OS{_R}", "오에스"),
    (rf"{_L}PC{_R}", "피씨"),
    # Shown in Latin letters on screen; without a reading here the writer had to put Hangul in the title.
    (rf"{_L}GTX{_R}", "지티엑스"),
    (rf"{_L}DLSS{_R}", "디엘에스에스"),
    (rf"{_L}USB{_R}", "유에스비"),
    (rf"{_L}HDMI{_R}", "에이치디엠아이"),
    (rf"{_L}NVMe{_R}", "엔브이엠이"),
    (rf"{_L}SATA{_R}", "사타"),
    (rf"{_L}BIOS{_R}", "바이오스"),
    (rf"{_L}LED{_R}", "엘이디"),
    (rf"{_L}OLED{_R}", "올레드"),
    (rf"{_L}DRAM{_R}", "디램"),
    (rf"{_L}AMD{_R}", "에이엠디"),
    (rf"{_L}ASUS{_R}", "에이수스"),
    (rf"{_L}MSI{_R}", "엠에스아이"),
    (rf"{_L}EVGA{_R}", "이브이지에이"),
    (rf"{_L}Intel{_R}", "인텔"),
    (rf"{_L}Ryzen{_R}", "라이젠"),
    (rf"{_L}Radeon{_R}", "라데온"),
    (rf"{_L}GeForce{_R}", "지포스"),
    (rf"{_L}Ti{_R}", "티아이"),
    (rf"{_L}LPDDR5X{_R}", "엘피디디알 파이브 엑스"),
    (rf"{_L}LPDDR5{_R}", "엘피디디알 파이브"),
    (rf"{_L}DDR5{_R}", "디디알 파이브"),
    (rf"{_L}DDR4{_R}", "디디알 포"),
    (rf"{_L}PS5{_R}", "피에스 파이브"),
    (rf"{_L}Xbox{_R}", "엑스박스"),
    (rf"{_L}Steam{_R}", "스팀"),
    (rf"{_L}Windows{_R}", "윈도우"),
    (rf"{_L}Linux{_R}", "리눅스"),
    (rf"{_L}Android{_R}", "안드로이드"),
    (rf"{_L}Reddit{_R}", "레딧"),
    (rf"{_L}eBay{_R}", "이베이"),
    (rf"{_L}Wi-?Fi{_R}", "와이파이"),
    (rf"{_L}AI{_R}", "에이아이"),
    (rf"{_L}V4\.1{_R}", "브이사점일"),
    (rf"{_L}V4{_R}", "브이포"),
    (rf"{_L}V3{_R}", "브이쓰리"),
    (rf"{_L}3D{_R}", "쓰리디"),
    (rf"{_L}2D{_R}", "투디"),
    (rf"{_L}4K{_R}", "포케이"),
    (rf"{_L}8K{_R}", "팔케이"),
    # Units, active MoE tags, grades & currency
    (rf"{_L}GB/s{_R}", "기가바이트 퍼 세컨드"),
    (rf"{_L}tok/s{_R}", "초당 토큰"),
    (rf"{_L}A(\d+)B{_R}", r"에이 \1비"),
    (r"(?<![A-Za-z0-9])(\d+(?:\.\d+)?)\s*GB(?![A-Za-z0-9])", r"\1기가"),
    (r"(?<![A-Za-z0-9])(\d+(?:\.\d+)?)\s*TB(?![A-Za-z0-9])", r"\1테라"),
    (r"(?<![A-Za-z0-9])(\d+(?:\.\d+)?)\s*MB(?![A-Za-z0-9])", r"\1메가"),
    (r"(?<![A-Za-z0-9])(\d+(?:\.\d+)?)\s*GHz(?![A-Za-z0-9])", r"\1기가헤르츠"),
    (r"(?<![A-Za-z0-9])(\d+(?:\.\d+)?)\s*MHz(?![A-Za-z0-9])", r"\1메가헤르츠"),
    (r"(?<![A-Za-z0-9])(\d+(?:\.\d+)?)\s*B(?![A-Za-z0-9])", r"\1비"),
    (r"(?<![A-Za-z0-9])(\d+)K(?![A-Za-z0-9])", r"\1케이"),
    (r"(?<![A-Za-z0-9])S\s*등급", "에스 등급"),
    (r"(?<![A-Za-z0-9])A\s*등급", "에이 등급"),
    (r"(?<![A-Za-z0-9])B\s*등급", "비 등급"),
    (r"(?<![A-Za-z0-9])C\s*등급", "씨 등급"),
    (r"(?<![A-Za-z0-9])D\s*등급", "디 등급"),
    (r"(?<![A-Za-z0-9])F\s*등급", "에프 등급"),
    (r"\$0(?![0-9])", "0원"),
    (r"\$(\d+(?:\.\d+)?)/\$(\d+(?:\.\d+)?)", r"\1달러 \2달러"),
    (r"\$(\d+(?:\.\d+)?)", r"\1달러"),
]


def sino_korean(n: int) -> str:
    """14 -> 십사. Spelled out because the voice reads "14비" with native numerals ("열네 비")."""
    digits = "일이삼사오육칠팔구"
    out = ""
    for unit, name in ((1000, "천"), (100, "백"), (10, "십"), (1, "")):
        d, n = divmod(n, unit)
        if d:
            out += ("" if d == 1 and name else digits[d - 1]) + name
    return out or "영"


def english_number(n: int) -> str:
    """26 -> twenty-six, for 1-999."""
    ones = ("one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen "
            "seventeen eighteen nineteen").split()
    tens = "twenty thirty forty fifty sixty seventy eighty ninety".split()
    if n >= 100:
        return f"{ones[n // 100 - 1]} hundred" + (f" {english_number(n % 100)}" if n % 100 else "")
    if n >= 20:
        return tens[n // 10 - 2] + (f"-{ones[n % 10 - 1]}" if n % 10 else "")
    return ones[n - 1]


LETTER_NAMES = dict(zip("BCDFGHJKLMNPQRSTVWXYZ", "비 씨 디 에프 지 에이치 제이 케이 엘 엠 엔 피 큐 알 에스 티 브이 더블유 엑스 와이 제트".split()))


def spell_abbreviations(text: str) -> str:
    """RGB -> 알지비. Only without vowels: NASA or SLI may be read as a word, so those still need a rule."""
    return re.sub(r"(?<![A-Za-z0-9])[B-DF-HJ-NP-TV-Z]{2,5}(?![A-Za-z0-9])", lambda m: "".join(LETTER_NAMES[c] for c in m[0]), text)


def prepare_tts_text(text: str, lang: str) -> str:
    clean = clean_caption_text(text)
    if lang != "ko":
        # "Gemma 4 26B" was read as "Gemma 4 2.6B": a version followed by a size runs together as a decimal.
        return re.sub(
            r"(?<=[A-Za-z]) ?([1-9]) ([1-9]\d{0,2})B(?![A-Za-z0-9])",
            lambda m: f" {english_number(int(m[1]))}, {english_number(int(m[2]))} B",
            clean,
        )
    out = clean
    out = re.sub(r"(\d[\d,.]*)\s*GB/s(?![A-Za-z0-9])", lambda m: f"초당 {m[1].replace(',', '')}기가바이트", out, flags=re.IGNORECASE)
    out = re.sub(r"(?<![A-Za-z0-9.])(\d{1,4})\s*B(?![A-Za-z0-9])", lambda m: f"{sino_korean(int(m[1]))}비", out)
    out = re.sub(r"(?<![A-Za-z0-9.])(\d{1,4})\s*(?:와트|W(?![A-Za-z0-9]))", lambda m: f"{sino_korean(int(m[1]))} 와트", out)
    for pattern, repl in KO_PRONUNCIATION_RULES:
        out = re.sub(pattern, repl, out, flags=re.IGNORECASE)
    return spell_abbreviations(out)


# ============================================================================
# 2. Phrase-by-Phrase Kinetic Subtitle Slicer (Zero `...` Truncation!)
# ============================================================================
def split_into_kinetic_phrases(text: str, lang: str) -> list[str]:
    """Split a beat's full narration into crisp 1.1-1.6s readable CapCut-style subtitle chunks."""
    clean = clean_caption_text(text)
    if not clean:
        return []

    # First split on strong punctuation while keeping natural meaning intact
    raw_clauses = [c.strip() for c in re.split(r"(?<=[.!?·,:;—])\s+", clean) if c.strip()]
    max_chars = 14 if lang == "ko" else 24

    phrases: list[str] = []
    for clause in raw_clauses:
        words = clause.split(" ")
        cur = ""
        for w in words:
            cand = f"{cur} {w}".strip()
            if len(cand) <= max_chars or not cur:
                cur = cand
            else:
                phrases.append(cur)
                cur = w
        if cur:
            phrases.append(cur)

    # Merge tiny trailing orphans (e.g., 1 short word) into previous phrase if room allows
    merged: list[str] = []
    for ph in phrases:
        if merged and len(ph) <= (4 if lang == "ko" else 7) and len(merged[-1]) + 1 + len(ph) <= max_chars + 4:
            merged[-1] = f"{merged[-1]} {ph}"
        else:
            merged.append(ph)
    return merged or [clean]


# ============================================================================
# 3. Multi-Engine Studio TTS (ElevenLabs > Gemini 3.8 Flash TTS > Edge-TTS)
# ============================================================================
def trim_silence_and_convert(ffmpeg_exe: str, raw_in: Path, out_wav: Path) -> None:
    """Trim dead leading/trailing silence & normalize volume for crisp jump-cut YouTube Shorts pacing."""
    cmd = [
        ffmpeg_exe,
        "-y",
        "-i",
        str(raw_in),
        "-af",
        # start_duration must stay 0: any larger value also deletes that much real speech at both ends.
        "silenceremove=start_periods=1:start_duration=0:start_silence=0.05:start_threshold=-45dB,"
        "areverse,silenceremove=start_periods=1:start_duration=0:start_silence=0.05:start_threshold=-45dB,areverse,"
        "loudnorm=I=-15:TP=-1.5:LRA=9",
        "-ar",
        "44100",
        "-ac",
        "2",
        str(out_wav),
    ]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if res.returncode != 0 or not out_wav.exists() or out_wav.stat().st_size < 1000:
        # Fallback plain conversion without silenceremove
        subprocess.run(
            [ffmpeg_exe, "-y", "-i", str(raw_in), "-ar", "44100", "-ac", "2", str(out_wav)],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            check=True,
        )


def synth_tts_elevenlabs(text: str, lang: str, out_raw: Path) -> bool:
    api_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if not api_key or not api_key.isascii() or len(api_key) < 16:
        return False

    # Default energetic multilingual voice (Adam/Brian or user override via ELEVENLABS_VOICE_ID)
    voice_id = os.environ.get("ELEVENLABS_VOICE_ID", "nPczCjzI2devNBz1zQrb").strip()
    model_id = os.environ.get("ELEVENLABS_MODEL", "eleven_multilingual_v2").strip()
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}?output_format=mp3_44100_128"
    payload = json.dumps(
        {
            "text": text,
            "model_id": model_id,
            "voice_settings": {
                "stability": 0.45,
                "similarity_boost": 0.78,
                "style": 0.35,
                "use_speaker_boost": True,
            },
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={
            "Content-Type": "application/json",
            "xi-api-key": api_key,
            "Accept": "audio/mpeg",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw = resp.read()
        if len(raw) > 1500:
            out_raw.write_bytes(raw)
            return True
    except Exception as exc:
        print(f"[tts:elevenlabs] Fallback after error: {exc}")
    return False


TTS_STYLES = {
    "ko": "lively, crisp, natural Korean YouTube tech creator with clear, energetic broadcast delivery",
    "en": "lively, crisp, natural YouTube tech creator with clear, energetic delivery",
}


def max_plausible_speech_sec(text: str, lang: str) -> float:
    """Longest believable reading time; beyond it the voice repeated itself or read extra words."""
    digits = sum(ch.isdigit() for ch in text)
    letters = sum(ch.isalpha() for ch in text)
    if lang == "ko":
        expected = letters * 0.165 + digits * 0.33
    else:
        expected = letters * 0.085 + digits * 0.34
    return expected * 1.45 + 1.0


def wav_duration_sec(raw: bytes) -> float:
    with wave.open(io.BytesIO(raw), "rb") as w:
        return w.getnframes() / float(w.getframerate())


def request_gemini_speech(text: str, lang: str, style: str, voice_name: str, api_key: str) -> bytes | None:
    """Return WAV bytes that read `text` once, or None.

    Gemini 3.8 TTS reads everything in `text` aloud, so delivery directions must only ever go in
    `speech_metadata.style`. Overlong results (repeats, extra words) are discarded and retried.
    """
    model = os.environ.get("GEMINI_TTS_MODEL", "gemini-3.8-flash-tts").strip()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    payload = json.dumps(
        {
            "contents": [{"role": "user", "parts": [{"text": text, "speech_metadata": {"style": style}}]}],
            "generationConfig": {
                "responseModalities": ["AUDIO"],
                "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice_name}}},
            },
        }
    ).encode("utf-8")
    limit = max_plausible_speech_sec(text, lang)
    attempts = 3

    for attempt in range(attempts):
        wait = 1.5 * (attempt + 1)
        req = urllib.request.Request(
            url,
            data=payload,
            headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            for part in data.get("candidates", [{}])[0].get("content", {}).get("parts", []):
                inline = part.get("inlineData") or part.get("inline_data")
                raw_audio = base64.b64decode((inline or {}).get("data") or "")
                if len(raw_audio) <= 2000:
                    continue
                dur = wav_duration_sec(raw_audio)
                if dur <= limit:
                    return raw_audio
                print(f"[tts:gemini] Try {attempt + 1}/{attempts} rejected: {dur:.1f}s of audio, expected under {limit:.1f}s")
        except urllib.error.HTTPError as exc:
            print(f"[tts:gemini] Try {attempt + 1}/{attempts} failed: {exc}")
            body = exc.read() if exc.code == 429 else b""
            capped = b"spending cap" in body or b"per_day" in body
            if capped or exc.code in (400, 401, 402, 403, 404):
                return None  # Billing, daily quota, key or request problems do not fix themselves within seconds.
            if exc.code == 429:
                # The quota is per minute: wait it out instead of switching to a different voice mid-video.
                wait = 25.0 + 15.0 * attempt
        except Exception as exc:
            print(f"[tts:gemini] Try {attempt + 1}/{attempts} failed: {exc}")
        if attempt < attempts - 1:
            time.sleep(wait)
    return None


def synth_tts_gemini(text: str, lang: str, out_raw: Path, style: str | None = None) -> bool:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key or not api_key.isascii() or len(api_key) < 20:
        return False

    voice_name = os.environ.get("GEMINI_TTS_VOICE", "Puck" if lang == "ko" else "Fenrir").strip()
    raw_audio = request_gemini_speech(text, lang, style or TTS_STYLES.get(lang, TTS_STYLES["en"]), voice_name, api_key)
    if raw_audio is None:
        return False
    out_raw.write_bytes(raw_audio)
    return True


async def synth_tts_edge(text: str, lang: str, out_raw: Path) -> None:
    voices = (
        ["ko-KR-HyunsuMultilingualNeural", "ko-KR-InJoonNeural", "ko-KR-SunHiNeural"]
        if lang == "ko"
        else ["en-US-AndrewMultilingualNeural", "en-US-GuyNeural", "en-US-AriaNeural"]
    )
    rate = "+14%" if lang == "ko" else "+10%"
    last_err = None
    for attempt in range(4):
        voice = voices[attempt % len(voices)]
        try:
            comm = edge_tts.Communicate(text, voice=voice, rate=rate)
            await comm.save(str(out_raw))
            if out_raw.exists() and out_raw.stat().st_size > 1000:
                return
        except Exception as exc:
            last_err = exc
            await asyncio.sleep(1.2 * (attempt + 1))
    raise RuntimeError(f"Edge-TTS failed: {last_err}")


def synthesize_voice(
    raw_narration: str, lang: str, tts_mode: str, ffmpeg_exe: str, out_wav: Path, work_dir: Path, tag: str,
    style: str | None = None,
) -> str:
    """Synthesize beat audio with pronunciation rules and silence trimming; returns engine used."""
    spoken = prepare_tts_text(raw_narration, lang)
    tmp_mp3 = work_dir / f"{tag}_raw.mp3"
    tmp_wav = work_dir / f"{tag}_raw.wav"

    if tts_mode in ("auto", "elevenlabs"):
        if synth_tts_elevenlabs(spoken, lang, tmp_mp3):
            trim_silence_and_convert(ffmpeg_exe, tmp_mp3, out_wav)
            return "elevenlabs"
        if tts_mode == "elevenlabs":
            print("[tts] ELEVENLABS_API_KEY not valid -> falling back to Gemini / Edge.")

    if tts_mode in ("auto", "gemini"):
        if synth_tts_gemini(spoken, lang, tmp_wav, style):
            trim_silence_and_convert(ffmpeg_exe, tmp_wav, out_wav)
            return "gemini-3.8-flash-tts"
        if tts_mode == "gemini":
            print("[tts] Gemini TTS unavailable -> falling back to Edge-TTS.")

    asyncio.run(synth_tts_edge(spoken, lang, tmp_mp3))
    trim_silence_and_convert(ffmpeg_exe, tmp_mp3, out_wav)
    return "edge-tts"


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
        return 3.5
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


# ============================================================================
# 4. Broadcast Infographic & Phrase-Synced Kinetic Subtitle Compositor
# ============================================================================
def wrap_text_pixels(
    draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_width: int
) -> list[str]:
    text = clean_caption_text(text)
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
    final: list[str] = []
    for line in lines:
        box = draw.textbbox((0, 0), line, font=font)
        if box[2] - box[0] <= max_width:
            final.append(line)
        else:
            final.extend(textwrap.wrap(line, width=max(8, len(line) // 2)))
    return final


def draw_centered_stroked_text(
    draw: ImageDraw.ImageDraw,
    y: int,
    text: str,
    font: ImageFont.FreeTypeFont,
    fill: tuple[int, int, int, int],
    stroke_fill: tuple[int, int, int, int] = (5, 10, 20, 255),
    stroke_width: int = 8,
    center_x: int = WIDTH // 2,
) -> int:
    box = draw.textbbox((0, 0), text, font=font, stroke_width=stroke_width)
    tw = box[2] - box[0]
    th = box[3] - box[1]
    x = int(center_x - tw / 2)
    draw.text(
        (x, y),
        text,
        font=font,
        fill=fill,
        stroke_width=stroke_width,
        stroke_fill=stroke_fill,
    )
    return th


def render_visual_card(
    draw: ImageDraw.ImageDraw,
    lang: str,
    beat: dict,
    beat_idx: int,
    prefer_nb3_float: bool = False,
) -> None:
    """
    Draw a broadcast-grade infographic card in the upper-center safe zone (y=210..1080).
    When `prefer_nb3_float=True` (bespoke Nano Banana 3 3D scene active), converts any card
    into our sleek unobstructed top-floating header + stat pill so the 3D artwork stays 100% clear!
    """
    card = beat.get("visualCard") or {}
    raw_ctype = card.get("type", "hook" if beat_idx == 0 else "headline")
    ctype = "nb3-float" if prefer_nb3_float else raw_ctype
    x0, x1 = 56, WIDTH - 116  # keeps YouTube right action column 100% clear
    cx = (x0 + x1) // 2
    card_w = x1 - x0

    f_tag = get_font(lang, 29, bold=True)
    f_big = get_font(lang, 68 if lang == "ko" else 62, black=True)
    f_med = get_font(lang, 44 if lang == "ko" else 40, bold=True)
    f_sm = get_font(lang, 33 if lang == "ko" else 31, bold=False)
    f_num = get_font(lang, 96, black=True)

    tag = clean_caption_text(card.get("tag") or beat.get("phase") or "")

    if ctype == "nb3-float":
        # Unobstructed V4 Style A layout: compact floating tag + bold punchy header + stat pill at top (y=210..455),
        # leaving the entire center showcase window (y=465..1125) wide open for animated Nano Banana 3 3D artwork!
        if raw_ctype == "vs":
            left = card.get("left") or {}
            right = card.get("right") or {}
            headline = clean_caption_text(beat.get("centerCaption") or f"{left.get('label', '')} vs {right.get('label', '')}")
            stat_pill = clean_caption_text(f"{left.get('stat', '')}  vs  {right.get('stat', '')}")
            default_accent = "blue"
        elif raw_ctype == "metrics":
            headline = clean_caption_text(card.get("heroNumber") or beat.get("centerCaption") or "")
            stat_pill = clean_caption_text(card.get("subtitle") or "")
            default_accent = "emerald"
        elif raw_ctype in ("podium", "checklist"):
            headline = clean_caption_text(card.get("title") or beat.get("centerCaption") or "")
            stat_pill = clean_caption_text(beat.get("centerCaption") or "")
            if stat_pill == headline:
                stat_pill = ""
            default_accent = "blue"
        else:
            headline = clean_caption_text(card.get("headline") or beat.get("centerCaption") or "")
            stat_pill = clean_caption_text(card.get("sub") or "")
            default_accent = "red" if beat_idx == 0 else ("emerald" if raw_ctype == "verdict" else "blue")

        accent = card.get("accent", default_accent)
        pill_bg = (
            (239, 68, 68, 240)
            if accent == "red"
            else (16, 185, 129, 240)
            if accent == "emerald"
            else (37, 99, 235, 240)
        )
        if tag:
            tb = draw.textbbox((0, 0), tag, font=f_tag)
            tw = min(card_w, (tb[2] - tb[0]) + 52)
            draw.rounded_rectangle([cx - tw // 2, 212, cx + tw // 2, 270], radius=22, fill=pill_bg)
            draw_centered_stroked_text(draw, 222, tag, f_tag, (255, 255, 255, 255), stroke_width=0, center_x=cx)

        lines = wrap_text_pixels(draw, headline, f_big, card_w - 16)[:2]
        cur_y = 290
        for idx, line in enumerate(lines):
            col = (250, 204, 21, 255) if idx == 0 else (255, 255, 255, 255)
            draw_centered_stroked_text(draw, cur_y, line, f_big, col, stroke_width=10, center_x=cx)
            cur_y += 86

        if stat_pill:
            sb = draw.textbbox((0, 0), stat_pill, font=f_sm)
            sw = min(card_w, (sb[2] - sb[0]) + 54)
            draw.rounded_rectangle(
                [cx - sw // 2, cur_y + 10, cx + sw // 2, cur_y + 70],
                radius=18,
                fill=(10, 15, 30, 220),
                outline=(250, 204, 21, 235),
                width=3,
            )
            draw_centered_stroked_text(draw, cur_y + 21, stat_pill, f_sm, (241, 245, 249, 255), stroke_width=0, center_x=cx)
        return

    if ctype == "hook":
        # Ultra-clean high-impact hook headline floating over crisp cinematic B-roll!
        headline = clean_caption_text(card.get("headline") or beat.get("centerCaption") or "")
        sub = clean_caption_text(card.get("sub") or "")
        if tag:
            tb = draw.textbbox((0, 0), tag, font=f_tag)
            tw = (tb[2] - tb[0]) + 48
            draw.rounded_rectangle([cx - tw // 2, 310, cx + tw // 2, 372], radius=24, fill=(239, 68, 68, 240))
            draw_centered_stroked_text(draw, 320, tag, f_tag, (255, 255, 255, 255), stroke_width=0, center_x=cx)

        lines = wrap_text_pixels(draw, headline, f_big, card_w - 20)[:3]
        cur_y = 410
        for idx, line in enumerate(lines):
            col = (250, 204, 21, 255) if idx == 0 else (255, 255, 255, 255)
            draw_centered_stroked_text(draw, cur_y, line, f_big, col, stroke_width=10, center_x=cx)
            cur_y += 92
        if sub:
            sb = draw.textbbox((0, 0), sub, font=f_sm)
            sw = min(card_w, (sb[2] - sb[0]) + 56)
            draw.rounded_rectangle(
                [cx - sw // 2, cur_y + 20, cx + sw // 2, cur_y + 84],
                radius=20,
                fill=(15, 23, 42, 220),
                outline=(250, 204, 21, 240),
                width=3,
            )
            draw_centered_stroked_text(draw, cur_y + 32, sub, f_sm, (241, 245, 249, 255), stroke_width=0, center_x=cx)
        return

    if ctype == "vs":
        # Broadcast VS Battle Card (Red Loser/Trap vs Emerald Winner)
        left = card.get("left") or {}
        right = card.get("right") or {}
        draw.rounded_rectangle([x0, 270, x1, 1020], radius=32, fill=(10, 15, 30, 222), outline=(59, 130, 246, 220), width=4)
        if tag:
            draw_centered_stroked_text(draw, 298, tag, f_tag, (147, 197, 253, 255), stroke_width=0, center_x=cx)

        # Top Red card
        draw.rounded_rectangle([x0 + 28, 360, x1 - 28, 635], radius=24, fill=(127, 29, 29, 215), outline=(239, 68, 68, 255), width=4)
        draw.text((x0 + 58, 385), clean_caption_text(left.get("label", "")), font=f_med, fill=(254, 202, 202, 255))
        draw.text((x0 + 58, 452), clean_caption_text(left.get("stat", "")), font=f_big, fill=(255, 255, 255, 255))
        draw.text((x0 + 58, 550), clean_caption_text(left.get("note", "")), font=f_sm, fill=(254, 226, 226, 255))

        # Center VS badge
        draw.ellipse([cx - 52, 612, cx + 52, 716], fill=(250, 204, 21, 255), outline=(15, 23, 42, 255), width=6)
        draw_centered_stroked_text(draw, 638, "VS", f_med, (15, 23, 42, 255), stroke_width=0, center_x=cx)

        # Bottom Emerald winner card
        draw.rounded_rectangle([x0 + 28, 690, x1 - 28, 980], radius=24, fill=(6, 78, 59, 220), outline=(16, 185, 129, 255), width=4)
        draw.text((x0 + 58, 722), clean_caption_text(right.get("label", "")), font=f_med, fill=(167, 243, 208, 255))
        draw.text((x0 + 58, 790), clean_caption_text(right.get("stat", "")), font=f_big, fill=(250, 204, 21, 255))
        draw.text((x0 + 58, 892), clean_caption_text(right.get("note", "")), font=f_sm, fill=(236, 253, 245, 255))
        return

    if ctype == "podium":
        # Broadcast Top 3 Leaderboard Bars
        rows = card.get("rows") or []
        draw.rounded_rectangle([x0, 270, x1, 1020], radius=32, fill=(10, 15, 30, 228), outline=(59, 130, 246, 230), width=4)
        if tag:
            draw_centered_stroked_text(draw, 300, tag, f_tag, (250, 204, 21, 255), stroke_width=0, center_x=cx)
        title = clean_caption_text(card.get("title") or beat.get("centerCaption") or "")
        draw_centered_stroked_text(draw, 350, title, f_med, (255, 255, 255, 255), stroke_width=0, center_x=cx)

        medal_colors = [
            ((250, 204, 21, 255), (15, 23, 42, 255), (37, 99, 235, 235)),
            ((203, 213, 225, 255), (15, 23, 42, 255), (16, 185, 129, 220)),
            ((251, 146, 60, 255), (15, 23, 42, 255), (99, 102, 241, 220)),
        ]
        cur_y = 445
        for i, row in enumerate(rows[:3]):
            m_bg, m_fg, bar_col = medal_colors[i % 3]
            draw.rounded_rectangle([x0 + 28, cur_y, x1 - 28, cur_y + 162], radius=22, fill=(30, 41, 59, 225), outline=bar_col, width=3)
            draw.rounded_rectangle([x0 + 48, cur_y + 26, x0 + 132, cur_y + 110], radius=18, fill=m_bg)
            draw.text((x0 + 68, cur_y + 42), f"#{i + 1}", font=f_med, fill=m_fg)
            draw.text((x0 + 156, cur_y + 24), clean_caption_text(row.get("name", "")), font=f_med, fill=(255, 255, 255, 255))
            draw.text((x0 + 156, cur_y + 84), clean_caption_text(row.get("desc", "")), font=f_sm, fill=(203, 213, 225, 255))
            # Accent score bar
            bar_w = int((card_w - 220) * (1.0 - i * 0.14))
            draw.rounded_rectangle([x0 + 156, cur_y + 134, x0 + 156 + bar_w, cur_y + 146], radius=6, fill=bar_col)
            cur_y += 184
        return

    if ctype == "metrics":
        # Big Shock Number + 2-3 Crisp Proof Lines
        draw.rounded_rectangle([x0, 290, x1, 990], radius=32, fill=(10, 15, 30, 226), outline=(250, 204, 21, 235), width=4)
        if tag:
            draw_centered_stroked_text(draw, 322, tag, f_tag, (147, 197, 253, 255), stroke_width=0, center_x=cx)
        big_num = clean_caption_text(card.get("heroNumber") or beat.get("centerCaption") or "")
        draw_centered_stroked_text(draw, 385, big_num, f_num, (250, 204, 21, 255), stroke_width=6, center_x=cx)
        subtitle = clean_caption_text(card.get("subtitle") or "")
        if subtitle:
            draw_centered_stroked_text(draw, 520, subtitle, f_med, (255, 255, 255, 255), stroke_width=0, center_x=cx)
        items = card.get("items") or []
        cur_y = 615
        for item in items[:3]:
            draw.rounded_rectangle([x0 + 36, cur_y, x1 - 36, cur_y + 98], radius=20, fill=(30, 41, 59, 230), outline=(59, 130, 246, 180), width=2)
            draw.text((x0 + 68, cur_y + 26), clean_caption_text(item), font=f_sm, fill=(241, 245, 249, 255))
            cur_y += 116
        return

    if ctype == "checklist":
        # 3-Step Workflow / Security Guard Card
        steps = card.get("steps") or []
        draw.rounded_rectangle([x0, 275, x1, 1015], radius=32, fill=(10, 15, 30, 228), outline=(16, 185, 129, 235), width=4)
        if tag:
            draw_centered_stroked_text(draw, 305, tag, f_tag, (167, 243, 208, 255), stroke_width=0, center_x=cx)
        title = clean_caption_text(card.get("title") or beat.get("centerCaption") or "")
        draw_centered_stroked_text(draw, 355, title, f_med, (255, 255, 255, 255), stroke_width=0, center_x=cx)
        cur_y = 450
        for i, st in enumerate(steps[:3]):
            draw.rounded_rectangle([x0 + 32, cur_y, x1 - 32, cur_y + 150], radius=22, fill=(15, 23, 42, 235), outline=(16, 185, 129, 210), width=3)
            draw.ellipse([x0 + 54, cur_y + 38, x0 + 126, cur_y + 110], fill=(16, 185, 129, 255))
            draw_centered_stroked_text(draw, cur_y + 48, str(i + 1), f_med, (255, 255, 255, 255), stroke_width=0, center_x=x0 + 90)
            draw.text((x0 + 150, cur_y + 26), clean_caption_text(st.get("tool", "")), font=f_med, fill=(250, 204, 21, 255))
            draw.text((x0 + 150, cur_y + 84), clean_caption_text(st.get("role", "")), font=f_sm, fill=(241, 245, 249, 255))
            cur_y += 178
        return

    # Default / Verdict Card
    headline = clean_caption_text(card.get("headline") or beat.get("centerCaption") or "")
    sub = clean_caption_text(card.get("sub") or "")
    draw.rounded_rectangle([x0, 340, x1, 900], radius=32, fill=(10, 15, 30, 228), outline=(16, 185, 129, 245), width=5)
    if tag:
        draw_centered_stroked_text(draw, 380, tag, f_tag, (167, 243, 208, 255), stroke_width=0, center_x=cx)
    lines = wrap_text_pixels(draw, headline, f_big, card_w - 64)[:3]
    cur_y = 455
    for line in lines:
        draw_centered_stroked_text(draw, cur_y, line, f_big, (250, 204, 21, 255), stroke_width=6, center_x=cx)
        cur_y += 88
    if sub:
        sub_lines = wrap_text_pixels(draw, sub, f_sm, card_w - 80)[:2]
        cur_y += 16
        for sl in sub_lines:
            draw_centered_stroked_text(draw, cur_y, sl, f_sm, (241, 245, 249, 255), stroke_width=0, center_x=cx)
            cur_y += 50


def draw_smooth_vertical_vignette(overlay: Image.Image) -> None:
    """Draw seamless alpha fade top & bottom so there is zero hard straight edge over 3D artwork."""
    grad = Image.new("RGBA", (1, HEIGHT), (0, 0, 0, 0))
    px = grad.load()
    # Top smooth fade (y=0..460: alpha 215 -> 0)
    for y in range(460):
        t = 1.0 - (y / 460.0)
        a = int(215 * (t ** 1.65))
        px[0, y] = (7, 11, 22, a)
    # Bottom smooth fade (y=1020..1920: alpha 0 -> 235)
    for y in range(1020, HEIGHT):
        t = (y - 1020) / float(HEIGHT - 1020)
        a = int(235 * (t ** 1.35))
        px[0, y] = (7, 11, 22, a)
    stretched = grad.resize((WIDTH, HEIGHT), Image.Resampling.NEAREST)
    overlay.alpha_composite(stretched)


EMPHASIS_TOKEN_RE = re.compile(
    r"(\d|RTX|VRAM|GPU|FLUX|Qwen|Claude|Gemini|DeepSeek|Kimi|Solar|Ergo|OpenAI|GPT|M4|무료|0원|압승|발립니다|충격|폭탄|반전|핵심|1위|3초|절대|함정|튕|털립니다|금지|필독)",
    re.IGNORECASE,
)


def is_emphasis_token(token: str, extra_words: list[str]) -> bool:
    clean = re.sub(r"[,.!?\"'·()]+", "", token).strip()
    if not clean:
        return False
    if EMPHASIS_TOKEN_RE.search(clean):
        return True
    low = clean.lower()
    return any(w.lower() in low for w in extra_words if w)


def draw_highlighted_kinetic_line(
    draw: ImageDraw.ImageDraw,
    y: int,
    line: str,
    font_base: ImageFont.FreeTypeFont,
    font_hi: ImageFont.FreeTypeFont,
    hi_color: tuple[int, int, int, int],
    extra_words: list[str],
    center_x: int,
    stroke_width: int = 10,
) -> bool:
    """
    Draw a single centered kinetic subtitle line where numbers & key tech words pop
    in vibrant highlight color (`hi_color`) and slightly larger Pretendard Black!
    Returns True if any token in this line was emphasized.
    """
    tokens = line.split(" ")
    if not tokens:
        return False
    space_w = int(draw.textbbox((0, 0), " ", font=font_base)[2] * 0.92)
    parts: list[tuple[str, ImageFont.FreeTypeFont, tuple[int, int, int, int], int, int]] = []
    any_hi = False
    total_w = 0

    for i, tok in enumerate(tokens):
        hi = is_emphasis_token(tok, extra_words)
        if hi:
            any_hi = True
        f = font_hi if hi else font_base
        col = hi_color if hi else (255, 255, 255, 255)
        box = draw.textbbox((0, 0), tok, font=f, stroke_width=stroke_width)
        tw = box[2] - box[0]
        th = box[3] - box[1]
        parts.append((tok, f, col, tw, th))
        total_w += tw + (space_w if i < len(tokens) - 1 else 0)

    # Align baselines cleanly even when highlighted tokens are ~10% larger
    base_h = draw.textbbox((0, 0), "가A", font=font_base, stroke_width=stroke_width)[3]
    cur_x = int(center_x - total_w / 2)
    for idx, (tok, f, col, tw, th) in enumerate(parts):
        y_off = -int((th - base_h) * 0.55) if th > base_h else 0
        draw.text(
            (cur_x, y + y_off),
            tok,
            font=f,
            fill=col,
            stroke_width=stroke_width,
            stroke_fill=(5, 10, 20, 255),
        )
        cur_x += tw + (space_w if idx < len(parts) - 1 else 0)
    return any_hi


def build_frame_overlay(
    lang: str,
    beat_idx: int,
    beat_count: int,
    beat: dict,
    phrase_text: str,
    phrase_idx: int,
    phrase_count: int,
    out_png: Path,
    prefer_nb3_float: bool = False,
    pop_scale: float = 1.0,
) -> bool:
    """
    Create a 1080x1920 RGBA overlay: smooth gradient + Pretendard Black headline
    + V4 word-highlighted pop-in kinetic subtitle. Returns True if line had highlighted keywords.
    """
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw_smooth_vertical_vignette(overlay)
    draw = ImageDraw.Draw(overlay)

    # 1. Top smooth progress bar (advances per phrase!)
    bar_x0, bar_x1, bar_y = 56, WIDTH - 56, 86
    draw.rounded_rectangle([bar_x0, bar_y, bar_x1, bar_y + 12], radius=6, fill=(255, 255, 255, 65))
    sub_frac = (phrase_idx + 1) / float(max(1, phrase_count))
    total_frac = (beat_idx + sub_frac) / float(max(1, beat_count))
    prog_w = int((bar_x1 - bar_x0) * min(1.0, total_frac))
    draw.rounded_rectangle([bar_x0, bar_y, bar_x0 + max(24, prog_w), bar_y + 12], radius=6, fill=(250, 204, 21, 255))

    # Top Brand Pill (AISpecLab — dynamically sized!)
    f_top = get_font(lang, 31, bold=True)
    brand_txt = "AISpecLab  |  2026.12"
    btb = draw.textbbox((0, 0), brand_txt, font=f_top)
    brand_w = (btb[2] - btb[0]) + 56
    draw.rounded_rectangle([56, 118, 56 + brand_w, 182], radius=20, fill=(37, 99, 235, 235))
    draw.text((84, 131), brand_txt, font=f_top, fill=(255, 255, 255, 255))

    # Step counter pill
    draw.rounded_rectangle([WIDTH - 178, 118, WIDTH - 56, 182], radius=20, fill=(15, 23, 42, 225))
    draw.text((WIDTH - 148, 131), f"{beat_idx + 1} / {beat_count}", font=f_top, fill=(250, 204, 21, 255))

    # 2. Broadcast Visual Proof Card (upper-center)
    render_visual_card(draw, lang, beat, beat_idx, prefer_nb3_float=prefer_nb3_float)

    # 3. V4 Pretendard Black Word-Highlighted Kinetic Subtitle with Pop-Up Spring Scale!
    cx = (56 + (WIDTH - 116)) // 2
    base_sz = int((64 if lang == "ko" else 56) * pop_scale)
    hi_sz = int(base_sz * 1.10)
    f_sub = get_font(lang, max(44, base_sz), black=True)
    f_hi = get_font(lang, max(48, hi_sz), black=True)
    f_wrap = get_font(lang, 64 if lang == "ko" else 56, black=True)
    sub_lines = wrap_text_pixels(draw, phrase_text, f_wrap, (WIDTH - 180))[:2]
    extra_words = beat.get("highlightWords") or []
    hi_color = (52, 211, 153, 255) if (phrase_idx % 3 == 2) else (250, 204, 21, 255)

    has_highlight = False
    if sub_lines:
        line_step = int(82 * pop_scale)
        pill_h = 34 + len(sub_lines) * line_step
        py0 = 1245 - pill_h // 2
        cur_y = py0 + 18
        for sl in sub_lines:
            if draw_highlighted_kinetic_line(
                draw=draw,
                y=cur_y,
                line=sl,
                font_base=f_sub,
                font_hi=f_hi,
                hi_color=hi_color,
                extra_words=extra_words,
                center_x=cx,
                stroke_width=max(8, int(10 * pop_scale)),
            ):
                has_highlight = True
            cur_y += line_step

    # 4. Persistent Bottom CTA Bar (y=1445..1525, safely above YouTube bottom captions/title UI)
    cta_text = (
        f"{SITE_DOMAIN}  |  프로필 · 관련영상 링크"
        if lang == "ko"
        else f"{SITE_DOMAIN}  |  Link in Profile & Video"
    )
    f_cta = get_font(lang, 30, bold=True)
    cta_y0 = 1445
    draw.rounded_rectangle([56, cta_y0, WIDTH - 116, cta_y0 + 80], radius=20, fill=(16, 185, 129, 240))
    draw_centered_stroked_text(draw, cta_y0 + 21, cta_text, f_cta, (255, 255, 255, 255), stroke_width=0, center_x=cx)

    overlay.save(out_png, "PNG")
    return has_highlight


# ============================================================================
# 5. Method A (Gemini Omni API) -> Method B (Google Flow Pool) B-Roll Resolver
# ============================================================================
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


def list_flow_pool() -> list[Path]:
    FLOW_BROLL_DIR.mkdir(parents=True, exist_ok=True)
    return sorted(FLOW_BROLL_DIR.glob("*.mp4"))


def pick_scene_broll(script_id: str, beat_idx: int, primary_hook: Path | None) -> Path | None:
    """Give EVERY beat a real moving 9:16 B-roll clip (rotating cleanly across Flow clips so visuals never freeze!)."""
    if beat_idx == 0 and primary_hook is not None and primary_hook.exists():
        return primary_hook

    pool = list_flow_pool()
    if not pool:
        return primary_hook

    sid = script_id.lower()
    # Topic-matched ordering so GPU topics start with GPU fans, MacBook with laptop, Rankings with podium
    ordered = list(pool)
    keyword_groups = [
        (("rtx", "gpu", "radeon", "vram"), ("gpu", "rtx")),
        (("macbook", "mac-", "laptop", "notebook"), ("macbook", "laptop")),
        (("ranking", "leaderboard", "chatgpt", "claude"), ("ranking", "podium")),
    ]
    for id_keys, file_keys in keyword_groups:
        if any(k in sid for k in id_keys):
            preferred = [p for p in pool if any(fk in p.name.lower() for fk in file_keys)]
            others = [p for p in pool if p not in preferred]
            if preferred:
                ordered = preferred + others
                break

    if primary_hook is not None and primary_hook not in ordered:
        ordered = [primary_hook] + ordered

    return ordered[beat_idx % len(ordered)]


def _extract_interaction_video(data: dict) -> tuple[bytes | None, str | None]:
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
        for key, val in node.items():
            if isinstance(val, (dict, list)):
                b, u = walk(val, is_vid or "video" in key.lower())
                if b is not None or u is not None:
                    return b, u
        return None, None

    return walk(data, False)


def maybe_generate_veo_hook(script: dict, out_mp4: Path, max_veo_monthly: int) -> Path | None:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key or not api_key.isascii() or len(api_key) < 20:
        return None
    usage = load_veo_usage()
    if usage.get("exhausted") or usage.get("count", 0) >= max_veo_monthly:
        print(f"[video:A] Monthly cap reached ({usage.get('count')}/{max_veo_monthly}) -> Method B Flow pool.")
        return None

    model = os.environ.get("VEO_MODEL", "gemini-omni-1.2-flash").strip()
    prompt = (
        f"Create a crisp 4-second vertical 9:16 720p cinematic tech B-roll clip (no text or watermarks) "
        f"showing sleek glowing AI hardware and futuristic dark-blue and emerald lighting illustrating '{script['title']}'."
    )
    try:
        print(f"[video:A] Requesting 4s 9:16 hook via {model} ({usage['count'] + 1}/{max_veo_monthly})...")
        endpoint = "https://generativelanguage.googleapis.com/v1beta/interactions"
        payload = json.dumps(
            {"model": model, "input": prompt, "background": True, "response_modalities": ["video"]}
        ).encode("utf-8")
        req = urllib.request.Request(
            endpoint, data=payload, headers={"Content-Type": "application/json", "x-goog-api-key": api_key}, method="POST"
        )
        with urllib.request.urlopen(req, timeout=45) as resp:
            inter = json.loads(resp.read().decode("utf-8"))
        inter_id = inter.get("id")
        raw_bytes, vid_uri = _extract_interaction_video(inter)
        if raw_bytes is None and vid_uri is None and inter_id:
            poll_url = f"https://generativelanguage.googleapis.com/v1beta/interactions/{inter_id}"
            for _ in range(48):
                if str(inter.get("status", "")).lower() in ("completed", "failed", "cancelled", "error"):
                    break
                time.sleep(5)
                preq = urllib.request.Request(poll_url, headers={"x-goog-api-key": api_key})
                with urllib.request.urlopen(preq, timeout=25) as presp:
                    inter = json.loads(presp.read().decode("utf-8"))
                raw_bytes, vid_uri = _extract_interaction_video(inter)
                if raw_bytes is not None or vid_uri is not None:
                    break
        if raw_bytes is None and vid_uri:
            dl_url = vid_uri if vid_uri.startswith("http") else f"https://generativelanguage.googleapis.com/v1beta/{vid_uri.lstrip('/')}?alt=media"
            with urllib.request.urlopen(urllib.request.Request(dl_url, headers={"x-goog-api-key": api_key}), timeout=90) as dresp:
                raw_bytes = dresp.read()
        if raw_bytes and len(raw_bytes) > 10_000:
            BROLL_DIR.mkdir(parents=True, exist_ok=True)
            out_mp4.write_bytes(raw_bytes)
            usage["count"] = int(usage.get("count", 0)) + 1
            usage["estimatedUsd"] = round(usage["count"] * 0.28, 2)
            save_veo_usage(usage)
            print(f"[video:A] Saved Gemini Omni hook -> {out_mp4.name} ({usage['count']}/{max_veo_monthly})")
            return out_mp4
    except urllib.error.HTTPError as exc:
        if exc.code in (403, 429):
            usage["exhausted"] = True
            save_veo_usage(usage)
        print(f"[video:A] HTTP {exc.code} -> switching to Method B Flow pool.")
    except Exception as exc:
        print(f"[video:A] Failed ({exc}) -> switching to Method B Flow pool.")
    return None


def generate_omni_motion_clip(
    script_id: str,
    beat_idx: int,
    base_prompt: str,
    max_veo_monthly: int = DEFAULT_MAX_VEO_MONTHLY,
) -> Path | None:
    """
    Generate (or reuse cached) 4-second 9:16 720p living 3D GIF-like motion clip via
    Google `gemini-omni-1.2-flash` (~$0.28 / ~KRW 390 per clip; cached = 0 won on re-render!).
    """
    out_dir = OMNI_DIR / script_id
    out_dir.mkdir(parents=True, exist_ok=True)
    out_mp4 = out_dir / f"beat_{beat_idx}.mp4"
    if out_mp4.exists() and out_mp4.stat().st_size > 40_000:
        print(f"[omni:cache] Reusing cached Gemini Omni 3D motion clip -> {out_mp4.name}")
        return out_mp4

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key or not api_key.isascii() or len(api_key) < 20:
        print("[omni] GEMINI_API_KEY missing -> falling back to NB3 + 30fps motion graphics.")
        return None

    usage = load_veo_usage()
    cur_count = int(usage.get("count", 0))
    if usage.get("exhausted") or cur_count >= max_veo_monthly:
        print(f"[omni] Monthly AI video cap reached ({cur_count}/{max_veo_monthly}) -> falling back to NB3 + 30fps motion graphics.")
        return None

    model = os.environ.get("VEO_MODEL", "gemini-omni-1.2-flash").strip()
    motion_prompt = (
        f"Create a crisp 4-second vertical 9:16 720p seamless cinemagraph-style 3D product animation: "
        f"{base_prompt} "
        f"Animate the subject naturally inside the frame—fans spinning smoothly, glowing energy streams pulsing, "
        f"light reflections gliding across glass and metal surfaces, floating glowing micro-particles—on a deep dark studio backdrop "
        f"with clean negative space at top and bottom. Strictly NO text, NO letters, NO numbers, NO watermarks."
    )

    try:
        print(f"[omni] Generating 4s 9:16 720p living 3D clip beat_{beat_idx} via {model} ({cur_count + 1}/{max_veo_monthly})...")
        endpoint = "https://generativelanguage.googleapis.com/v1beta/interactions"
        payload = json.dumps(
            {"model": model, "input": motion_prompt, "background": True, "response_modalities": ["video"]}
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
            for _ in range(54):
                if str(inter.get("status", "")).lower() in ("completed", "failed", "cancelled", "error"):
                    break
                time.sleep(5)
                preq = urllib.request.Request(poll_url, headers={"x-goog-api-key": api_key})
                with urllib.request.urlopen(preq, timeout=25) as presp:
                    inter = json.loads(presp.read().decode("utf-8"))
                raw_bytes, vid_uri = _extract_interaction_video(inter)
                if raw_bytes is not None or vid_uri is not None:
                    break
        if raw_bytes is None and vid_uri:
            dl_url = vid_uri if vid_uri.startswith("http") else f"https://generativelanguage.googleapis.com/v1beta/{vid_uri.lstrip('/')}?alt=media"
            with urllib.request.urlopen(urllib.request.Request(dl_url, headers={"x-goog-api-key": api_key}), timeout=90) as dresp:
                raw_bytes = dresp.read()
        if raw_bytes and len(raw_bytes) > 20_000:
            out_mp4.write_bytes(raw_bytes)
            usage["count"] = cur_count + 1
            nb3_c = int(usage.get("nb3Count", 0))
            usage["estimatedUsd"] = round(usage["count"] * 0.278 + nb3_c * 0.0336, 2)
            save_veo_usage(usage)
            print(f"[omni] Saved living 3D clip -> {out_mp4.name} ({len(raw_bytes)//1024} KB | {usage['count']}/{max_veo_monthly} mo)")
            return out_mp4
        print(f"[omni] No video bytes returned (status={inter.get('status')}) -> falling back to NB3.")
    except urllib.error.HTTPError as exc:
        if exc.code in (403, 429):
            usage["exhausted"] = True
            save_veo_usage(usage)
        print(f"[omni] HTTP {exc.code} -> falling back to NB3 + 30fps motion graphics.")
    except Exception as exc:
        print(f"[omni] Failed ({exc}) -> falling back to NB3 + 30fps motion graphics.")
    return None


def generate_nb3_scene_image(script_id: str, beat_idx: int, prompt: str) -> Path | None:
    """
    Generate (or reuse cached) 9:16 1K 3D cinematic artwork via Google Nano Banana 3
    (`models/gemini-nano-banana-3`, ~$0.0336 / ~KRW 45 per image; cached = 0 won on re-render!).
    """
    out_dir = NB3_DIR / script_id
    out_dir.mkdir(parents=True, exist_ok=True)
    out_png = out_dir / f"beat_{beat_idx}.png"
    if out_png.exists() and out_png.stat().st_size > 20_000:
        print(f"[nb3:cache] Reusing cached Nano Banana 3 scene -> {out_png.name}")
        return out_png

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key or not api_key.isascii() or len(api_key) < 20:
        print("[nb3] GEMINI_API_KEY missing -> falling back to Flow B-roll.")
        return None

    model = os.environ.get("NB3_MODEL", "gemini-nano-banana-3").strip()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    payload = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "responseModalities": ["IMAGE"],
                "imageConfig": {
                    "aspectRatio": "9:16",
                    "imageSize": "1K",
                },
            },
        }
    ).encode("utf-8")

    for attempt in range(3):
        req = urllib.request.Request(
            url,
            data=payload,
            headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
            method="POST",
        )
        try:
            print(f"[nb3] Generating 9:16 1K 3D scene beat_{beat_idx} via {model}...")
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
            for part in parts:
                inline = part.get("inlineData") or part.get("inline_data")
                if inline and inline.get("data"):
                    raw_img = base64.b64decode(inline["data"])
                    if len(raw_img) > 15_000:
                        out_png.write_bytes(raw_img)
                        usage = load_veo_usage()
                        usage["nb3Count"] = int(usage.get("nb3Count", 0)) + 1
                        usage["estimatedUsd"] = round(int(usage.get("count", 0)) * 0.278 + usage["nb3Count"] * 0.0336, 2)
                        save_veo_usage(usage)
                        print(f"[nb3] Saved Nano Banana 3 scene -> {out_png.name} ({len(raw_img)//1024} KB)")
                        return out_png
        except urllib.error.HTTPError as exc:
            err_body = ""
            try:
                err_body = exc.read().decode("utf-8", errors="ignore")[:220]
            except Exception:
                pass
            print(f"[nb3] HTTP {exc.code} (attempt {attempt + 1}/3): {err_body}")
            time.sleep(2.0 * (attempt + 1))
        except Exception as exc:
            print(f"[nb3] Error (attempt {attempt + 1}/3): {exc}")
            time.sleep(2.0 * (attempt + 1))
    return None


def resolve_primary_hook(script: dict, use_veo: bool, max_veo_monthly: int) -> Path | None:
    sid = script["id"]
    cached = BROLL_DIR / f"{sid}.mp4"
    if cached.exists():
        print(f"[hook:cache] Reusing cached Method A clip: {cached.name}")
        return cached
    if use_veo:
        clip = maybe_generate_veo_hook(script, cached, max_veo_monthly)
        if clip is not None:
            return clip
    return None


def create_fallback_backdrop(out_png: Path) -> None:
    img = Image.new("RGB", (WIDTH, HEIGHT), (10, 15, 30))
    draw = ImageDraw.Draw(img)
    for y in range(HEIGHT):
        r = int(10 + 18 * (y / HEIGHT))
        g = int(16 + 38 * (y / HEIGHT))
        b = int(34 + 80 * (1 - abs(y / HEIGHT - 0.5)))
        draw.line([(0, y), (WIDTH, y)], fill=(r, g, b))
    img.save(out_png, "PNG")


# ============================================================================
# 6. V4 Broadcast Motion, xfade Transitions & Procedural SFX/BGM Compositor
# ============================================================================
V4_MOTION_CYCLE = [
    "hook-punch",       # Beat 0: rapid 0.45s opening punch-in + mid-beat jump-cut pop
    "pan-right-dolly",  # Beat 1: zoomed cinematic left-to-right dolly pan + mid-beat punch
    "dramatic-pullout", # Beat 2: tight 1.28x close-up pulling dramatically out to full 3D reveal
    "tilt-up-glide",    # Beat 3: smooth pedestal tilt upward with subtle sway
    "pan-left-dolly",   # Beat 4: zoomed right-to-left dolly pan + mid-beat punch
    "zoom-breathe-cta", # Beat 5+: confident slow push-in for CTA
]

V4_XFADE_CYCLE = [
    "smoothleft",  # Crisp directional slide wipe
    "fadewhite",   # Classic IT/Tech bright flash cut!
    "smoothup",    # Upward glide wipe
    "wipeleft",    # Snappy clean horizontal wipe
]


def build_v4_zoompan(motion: str, frames: int) -> str:
    """
    Generate FFmpeg `zoompan` filter string with 6 distinct viral Shorts camera motions
    + subtle mid-beat jump-cut scale interrupts so still 3D images feel alive every ~2s!
    Runs on 1620x2880 oversampled input for silky sub-pixel motion (zero jitter).
    """
    fmax = max(20, frames)
    mid = max(25, int(fmax * 0.52))
    # Progress expression u = min(1, on / fmax)
    u = f"min(1,on/{fmax})"

    if motion == "hook-punch":
        # Fast 0.45s ease-out punch-in (1.00 -> 1.16) + gentle push + mid-beat +5.5% jump-cut accent
        z = f"min(1.26,if(lt(on,14),1.00+0.16*(1-(1-on/14)*(1-on/14)),1.16+0.03*{u})+if(gt(on,{mid}),0.055,0))"
        x = f"(iw-iw/zoom)*(0.50+0.03*sin(on*0.09))"
        y = f"(ih-ih/zoom)*(0.50+0.02*cos(on*0.07))"
    elif motion == "pan-right-dolly":
        # Smooth horizontal dolly pan (left -> right) with crisp mid-beat jump-cut punch
        z = f"1.19+if(gt(on,{mid}),0.06,0)"
        x = f"(iw-iw/zoom)*(0.08+0.84*{u})"
        y = f"(ih-ih/zoom)*(0.48+0.04*sin(on*0.06))"
    elif motion == "dramatic-pullout":
        # Dramatic reveal: starts tight close-up (1.28x) and pulls cleanly back to 1.02x!
        z = f"max(1.02,1.28-0.26*{u})"
        x = f"(iw-iw/zoom)*(0.50+0.04*(1-{u}))"
        y = f"(ih-ih/zoom)*(0.45+0.06*{u})"
    elif motion == "tilt-up-glide":
        # Vertical pedestal tilt upward with gentle lateral sway + mid-beat scale pop
        z = f"1.18+0.04*{u}+if(gt(on,{mid}),0.045,0)"
        x = f"(iw-iw/zoom)*(0.50+0.08*sin(on*0.045))"
        y = f"(ih-ih/zoom)*(0.86-0.72*{u})"
    elif motion == "pan-left-dolly":
        # Smooth horizontal dolly pan (right -> left) with mid-beat jump-cut punch
        z = f"1.19+if(gt(on,{mid}),0.06,0)"
        x = f"(iw-iw/zoom)*(0.92-0.84*{u})"
        y = f"(ih-ih/zoom)*(0.52-0.04*sin(on*0.06))"
    else:
        # zoom-breathe-cta: confident smooth push-in with subtle upward lift
        z = f"min(1.18,1.03+0.13*{u})"
        x = f"iw/2-(iw/zoom/2)"
        y = f"(ih-ih/zoom)*(0.54-0.08*{u})"

    return f"zoompan=z='{z}':x='{x}':y='{y}':d={fmax}:s={WIDTH}x{HEIGHT}:fps={FPS}"


def render_script_to_mp4(
    script: dict,
    ffmpeg_exe: str,
    use_veo: bool = False,
    max_veo_monthly: int = DEFAULT_MAX_VEO_MONTHLY,
    tts_mode: str = "auto",
    use_nb3: bool = False,
    enable_sfx: bool = True,
    motion_tier: str = "budget",
    enable_motion_gfx: bool = True,
) -> Path:
    sid = script["id"]
    lang = script.get("lang", "ko")
    beats = script.get("beats", [])
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    BROLL_DIR.mkdir(parents=True, exist_ok=True)
    FLOW_BROLL_DIR.mkdir(parents=True, exist_ok=True)
    OMNI_DIR.mkdir(parents=True, exist_ok=True)

    # Tier `hybrid` and `full` automatically enable NB3 artwork for non-Omni scenes!
    eff_nb3 = use_nb3 or motion_tier in ("budget", "hybrid", "full")
    primary_hook = None if eff_nb3 else resolve_primary_hook(script, use_veo=use_veo, max_veo_monthly=max_veo_monthly)
    used_engines: set[str] = set()
    used_motions: list[str] = []
    xfade_dur = 0.18

    font_bold_path = FONT_PRETENDARD_BOLD if os.path.exists(FONT_PRETENDARD_BOLD) else FONT_KO_BOLD
    font_black_path = FONT_PRETENDARD_BLACK if os.path.exists(FONT_PRETENDARD_BLACK) else FONT_KO_BOLD

    with tempfile.TemporaryDirectory(prefix=f"aispeclab_v5_{sid}_") as tmp:
        work = Path(tmp)
        fallback_bg = work / "fallback_bg.png"
        create_fallback_backdrop(fallback_bg)

        seg_paths: list[Path] = []
        seg_durs: list[float] = []
        voice_wavs: list[Path] = []
        voice_starts: list[float] = []
        transition_times: list[float] = []
        pop_times: list[float] = []

        running_offset = 0.0

        for idx, beat in enumerate(beats):
            wav_path = work / f"beat_{idx}.wav"
            engine = synthesize_voice(
                beat["narration"], lang, tts_mode, ffmpeg_exe, wav_path, work, f"b{idx}"
            )
            used_engines.add(engine)
            voice_dur = max(1.4, get_audio_duration(ffmpeg_exe, wav_path))
            # Pad each non-final segment by 0.24s so voice finishes cleanly before the 0.18s xfade cut!
            # The last beat gets a longer tail so the closing word is not cut off by the end of the video.
            pad_tail = 0.24 if idx < len(beats) - 1 else 0.40
            seg_dur = voice_dur + pad_tail

            beat_start_t = running_offset
            # Slight 0.05s J-cut offset on beats 1..N so voice lands crisply right as scene snaps in
            voice_starts.append(beat_start_t + (0.05 if idx > 0 else 0.0))
            voice_wavs.append(wav_path)

            # V5 3-Tier Visual Source Resolver:
            #   - `full`: every beat tries Gemini Omni 4s living 3D clip -> fallback NB3
            #   - `hybrid`: beat 0 tries Gemini Omni 4s living 3D hook -> beats 1..N use NB3
            #   - `budget`: every beat uses NB3 + V4 6-preset camera motions + V5 30fps motion graphics
            scene_prompt = beat.get("omniPrompt") or beat.get("nb3Prompt") or (
                f"Sleek futuristic 3D dark studio tech render illustrating '{beat.get('centerCaption') or script['title']}', "
                f"electric blue and emerald rim lighting, obsidian background, zero text"
            )
            want_omni = (motion_tier == "full") or (motion_tier == "hybrid" and idx == 0)
            omni_clip: Path | None = None
            if want_omni:
                omni_clip = generate_omni_motion_clip(sid, idx, scene_prompt, max_veo_monthly=max_veo_monthly)

            nb3_img: Path | None = None
            if omni_clip is None and eff_nb3:
                nb3_prompt = beat.get("nb3Prompt") or (
                    f"Vertical 9:16 ultra-sharp 3D studio product render, Apple keynote style: {scene_prompt}. "
                    f"Clean dark negative space at top and bottom for captions, strictly zero text, zero letters, no watermark."
                )
                nb3_img = generate_nb3_scene_image(sid, idx, nb3_prompt)

            prefer_nb3_float = bool((omni_clip is not None and omni_clip.exists()) or (nb3_img is not None and nb3_img.exists()))

            # Build real-time phrase-synced V4 kinetic subtitle sequence with 3-frame pop-up spring bounce!
            phrases = beat.get("subtitles") or split_into_kinetic_phrases(beat["narration"], lang)
            weights = [max(3, len(clean_caption_text(p))) for p in phrases]
            total_w = float(sum(weights))

            ov_concat_lines: list[str] = []
            last_ov: Path | None = None
            phrase_cursor = 0.0
            for p_idx, phrase in enumerate(phrases):
                p_dur = max(0.42, voice_dur * (weights[p_idx] / total_w))
                eff_dur = p_dur + (pad_tail if p_idx == len(phrases) - 1 else 0.0)

                ov_main = work / f"ov_{idx}_{p_idx}_main.png"
                has_hi = build_frame_overlay(
                    lang=lang,
                    beat_idx=idx,
                    beat_count=len(beats),
                    beat=beat,
                    phrase_text=phrase,
                    phrase_idx=p_idx,
                    phrase_count=len(phrases),
                    out_png=ov_main,
                    prefer_nb3_float=prefer_nb3_float,
                    pop_scale=1.0,
                )
                if has_hi:
                    pop_times.append(beat_start_t + (0.05 if idx > 0 else 0.0) + phrase_cursor)

                if eff_dur >= 0.32:
                    ov_p1 = work / f"ov_{idx}_{p_idx}_p1.png"
                    ov_p2 = work / f"ov_{idx}_{p_idx}_p2.png"
                    build_frame_overlay(
                        lang=lang, beat_idx=idx, beat_count=len(beats), beat=beat,
                        phrase_text=phrase, phrase_idx=p_idx, phrase_count=len(phrases),
                        out_png=ov_p1, prefer_nb3_float=prefer_nb3_float, pop_scale=0.88,
                    )
                    build_frame_overlay(
                        lang=lang, beat_idx=idx, beat_count=len(beats), beat=beat,
                        phrase_text=phrase, phrase_idx=p_idx, phrase_count=len(phrases),
                        out_png=ov_p2, prefer_nb3_float=prefer_nb3_float, pop_scale=1.06,
                    )
                    ov_concat_lines.extend([
                        f"file '{ov_p1.as_posix()}'", "duration 0.040",
                        f"file '{ov_p2.as_posix()}'", "duration 0.050",
                        f"file '{ov_main.as_posix()}'", f"duration {max(0.15, eff_dur - 0.090):.3f}",
                    ])
                else:
                    ov_concat_lines.extend([
                        f"file '{ov_main.as_posix()}'", f"duration {eff_dur:.3f}",
                    ])
                last_ov = ov_main
                phrase_cursor += p_dur
            if last_ov is not None:
                ov_concat_lines.append(f"file '{last_ov.as_posix()}'")

            ov_list = work / f"ov_list_{idx}.txt"
            ov_list.write_text("\n".join(ov_concat_lines) + "\n", encoding="utf-8")

            # V5 $0 30fps Procedural Motion Graphics Layer (particles + live animated HUD gauge/counter)
            mgfx_mov: Path | None = None
            if enable_motion_gfx and prefer_nb3_float:
                mgfx_mov = work / f"mgfx_{idx}.mov"
                shorts_motion_gfx.render_motion_gfx_mov(
                    ffmpeg_exe=ffmpeg_exe,
                    dur=seg_dur,
                    beat=beat,
                    beat_idx=idx,
                    font_bold_path=font_bold_path,
                    font_black_path=font_black_path,
                    out_mov=mgfx_mov,
                )

            broll_clip = None if prefer_nb3_float else pick_scene_broll(sid, idx, primary_hook)
            seg_mp4 = work / f"seg_{idx}.mp4"
            frames = int(seg_dur * FPS) + 3

            if omni_clip is not None and omni_clip.exists():
                # Seamless Boomerang Cinemagraph GIF Loop (forward 0->4s + reverse 4->0s = 8s zero-seam living motion!)
                used_motions.append("omni-gif-loop")
                in_args = ["-i", str(omni_clip), "-f", "concat", "-safe", "0", "-i", str(ov_list)]
                if mgfx_mov is not None and mgfx_mov.exists():
                    in_args.extend(["-i", str(mgfx_mov)])
                    fc = (
                        f"[0:v]scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,crop={WIDTH}:{HEIGHT},fps={FPS},"
                        f"eq=contrast=1.05:saturation=1.06,split[fwd][revin];"
                        f"[revin]reverse[rev];"
                        f"[fwd][rev]concat=n=2:v=1:a=0,loop=-1:size=300:start=0,format=rgba[bg];"
                        f"[2:v]fps={FPS},format=rgba[mg];"
                        f"[1:v]fps={FPS},format=rgba[ov];"
                        f"[bg][mg]overlay=0:0:shortest=0[bgmg];"
                        f"[bgmg][ov]overlay=0:0:shortest=0,format=yuv420p[v]"
                    )
                else:
                    fc = (
                        f"[0:v]scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,crop={WIDTH}:{HEIGHT},fps={FPS},"
                        f"eq=contrast=1.05:saturation=1.06,split[fwd][revin];"
                        f"[revin]reverse[rev];"
                        f"[fwd][rev]concat=n=2:v=1:a=0,loop=-1:size=300:start=0,format=rgba[bg];"
                        f"[1:v]fps={FPS},format=rgba[ov];"
                        f"[bg][ov]overlay=0:0:shortest=0,format=yuv420p[v]"
                    )
                cmd = [
                    ffmpeg_exe, "-y", *in_args,
                    "-filter_complex", fc,
                    "-map", "[v]", "-t", f"{seg_dur:.3f}", "-an",
                    "-c:v", "libx264", "-preset", "fast", "-crf", "17",
                    str(seg_mp4),
                ]
            elif nb3_img is not None and nb3_img.exists():
                if beat.get("cameraMotion"):
                    motion = str(beat["cameraMotion"])
                elif idx == len(beats) - 1 and len(beats) >= 4:
                    motion = "zoom-breathe-cta"
                else:
                    motion = V4_MOTION_CYCLE[idx % len(V4_MOTION_CYCLE)]
                used_motions.append(f"{motion}+mgfx" if mgfx_mov else motion)
                zp = build_v4_zoompan(motion, frames)
                in_args = ["-loop", "1", "-i", str(nb3_img), "-f", "concat", "-safe", "0", "-i", str(ov_list)]
                if mgfx_mov is not None and mgfx_mov.exists():
                    in_args.extend(["-i", str(mgfx_mov)])
                    fc = (
                        f"[0:v]scale=1620:2880:force_original_aspect_ratio=increase,crop=1620:2880,{zp},format=rgba[bg];"
                        f"[2:v]fps={FPS},format=rgba[mg];"
                        f"[1:v]fps={FPS},format=rgba[ov];"
                        f"[bg][mg]overlay=0:0:shortest=0[bgmg];"
                        f"[bgmg][ov]overlay=0:0:shortest=0,format=yuv420p[v]"
                    )
                else:
                    fc = (
                        f"[0:v]scale=1620:2880:force_original_aspect_ratio=increase,crop=1620:2880,{zp},format=rgba[bg];"
                        f"[1:v]fps={FPS},format=rgba[ov];"
                        f"[bg][ov]overlay=0:0:shortest=0,format=yuv420p[v]"
                    )
                cmd = [
                    ffmpeg_exe, "-y", *in_args,
                    "-filter_complex", fc,
                    "-map", "[v]", "-t", f"{seg_dur:.3f}", "-an",
                    "-c:v", "libx264", "-preset", "fast", "-crf", "17",
                    str(seg_mp4),
                ]
            elif broll_clip is not None and broll_clip.exists():
                used_motions.append("video-broll")
                eq_filter = "eq=brightness=-0.04:contrast=1.06" if idx == 0 else "eq=brightness=-0.22:contrast=1.05:saturation=0.9"
                cmd = [
                    ffmpeg_exe, "-y", "-stream_loop", "-1", "-i", str(broll_clip),
                    "-f", "concat", "-safe", "0", "-i", str(ov_list),
                    "-filter_complex",
                    f"[0:v]scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,"
                    f"crop={WIDTH}:{HEIGHT},fps={FPS},{eq_filter},format=rgba[bg];"
                    f"[1:v]fps={FPS},format=rgba[ov];"
                    f"[bg][ov]overlay=0:0:shortest=0,format=yuv420p[v]",
                    "-map", "[v]", "-t", f"{seg_dur:.3f}", "-an",
                    "-c:v", "libx264", "-preset", "fast", "-crf", "18",
                    str(seg_mp4),
                ]
            else:
                used_motions.append("fallback")
                cmd = [
                    ffmpeg_exe, "-y", "-loop", "1", "-i", str(fallback_bg),
                    "-f", "concat", "-safe", "0", "-i", str(ov_list),
                    "-filter_complex",
                    f"[0:v]fps={FPS},format=rgba[bg];"
                    f"[1:v]fps={FPS},format=rgba[ov];"
                    f"[bg][ov]overlay=0:0:shortest=0,format=yuv420p[v]",
                    "-map", "[v]", "-t", f"{seg_dur:.3f}", "-an",
                    "-c:v", "libx264", "-preset", "fast", "-crf", "18",
                    str(seg_mp4),
                ]

            proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            if proc.returncode != 0:
                raise RuntimeError(
                    f"FFmpeg segment {idx} failed:\n{proc.stderr.decode('utf-8', errors='ignore')[-900:]}"
                )
            seg_paths.append(seg_mp4)
            seg_durs.append(seg_dur)

            if idx < len(beats) - 1:
                next_offset = running_offset + seg_dur - xfade_dur
                transition_times.append(next_offset)
                running_offset = next_offset
            else:
                running_offset += seg_dur

        total_video_dur = running_offset

        # Build V4 master SFX + Dark-Tech BGM bed (0.0s impact + scene whooshes + keyword pops + subtle BGM)
        soundbed_wav: Path | None = None
        if enable_sfx:
            soundbed_wav = work / "v4_soundbed.wav"
            shorts_audio_fx.build_v4_soundbed(
                duration_sec=total_video_dur,
                transition_times=transition_times,
                pop_times=pop_times,
                out_wav=soundbed_wav,
            )

        # Final Master Composite: FFmpeg xfade visual transitions + exact J-cut voice sync + SFX/BGM mix!
        final_mp4 = OUT_DIR / f"{sid}.mp4"
        n_segs = len(seg_paths)
        master_inputs: list[str] = []
        for sp in seg_paths:
            master_inputs.extend(["-i", str(sp)])
        for vw in voice_wavs:
            master_inputs.extend(["-i", str(vw)])
        if soundbed_wav is not None:
            master_inputs.extend(["-i", str(soundbed_wav)])

        fc_parts: list[str] = []
        # 1) Visual xfade chain
        if n_segs == 1:
            fc_parts.append("[0:v]setpts=PTS-STARTPTS,format=yuv420p[vout]")
        else:
            prev_v = "[0:v]"
            for i in range(1, n_segs):
                trans = str(beats[i - 1].get("transition") or V4_XFADE_CYCLE[(i - 1) % len(V4_XFADE_CYCLE)])
                off = transition_times[i - 1]
                out_lbl = "[vout]" if i == n_segs - 1 else f"[vx{i}]"
                fc_parts.append(
                    f"{prev_v}[{i}:v]xfade=transition={trans}:duration={xfade_dur:.3f}:offset={off:.3f}{out_lbl}"
                )
                prev_v = out_lbl

        # 2) Audio timeline alignment (all beat voices at exact J-cut offsets + optional V4 SFX/BGM bed)
        voice_labels: list[str] = []
        for i in range(n_segs):
            a_idx = n_segs + i
            delay_ms = max(0, int(round(voice_starts[i] * 1000.0)))
            lbl = f"[va{i}]"
            fc_parts.append(
                f"[{a_idx}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay={delay_ms}|{delay_ms}{lbl}"
            )
            voice_labels.append(lbl)

        fc_parts.append(
            f"{''.join(voice_labels)}amix=inputs={n_segs}:duration=longest:dropout_transition=0:normalize=0,volume=1.08,"
            f"apad=whole_dur={total_video_dur:.3f}[voicetrack]"
        )
        if soundbed_wav is not None:
            bed_idx = 2 * n_segs
            fc_parts.append(
                f"[{bed_idx}:a]aformat=sample_rates=44100:channel_layouts=stereo[bed];"
                f"[voicetrack][bed]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,"
                f"alimiter=limit=0.95:attack=4:release=50[aout]"
            )
        else:
            fc_parts.append("[voicetrack]alimiter=limit=0.95[aout]")

        master_cmd = [
            ffmpeg_exe,
            "-y",
            *master_inputs,
            "-filter_complex",
            ";".join(fc_parts),
            "-map", "[vout]",
            "-map", "[aout]",
            "-t", f"{total_video_dur:.3f}",
            "-c:v", "libx264",
            "-preset", "medium",
            "-crf", "19",
            "-pix_fmt", "yuv420p",
            "-c:a", "aac",
            "-b:a", "192k",
            "-ar", "44100",
            "-ac", "2",
            "-movflags", "+faststart",
            str(final_mp4),
        ]
        cproc = subprocess.run(master_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        if cproc.returncode != 0:
            raise RuntimeError(f"FFmpeg V4 master composite failed:\n{cproc.stderr.decode('utf-8', errors='ignore')[-1200:]}")

    # Write clean public upload metadata card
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
    print(
        f"[OK] Rendered V4 {final_mp4.name} ({final_dur:.1f}s, {size_mb:.2f} MB, "
        f"TTS={','.join(sorted(used_engines))}, Motions={' -> '.join(used_motions)}, SFX={'ON' if enable_sfx else 'OFF'})"
    )
    return final_mp4


def main() -> None:
    parser = argparse.ArgumentParser(description="Render AISpecLab V5 1080x1920 Living-Motion Viral YouTube Shorts MP4s")
    parser.add_argument("--id", help="Specific script ID from shorts-scripts/shorts-pack.json")
    parser.add_argument("--limit", type=int, default=3, help="Number of Shorts to render when --id is omitted")
    parser.add_argument("--lang", choices=["ko", "en", "all"], default="all")
    parser.add_argument("--veo", action="store_true", help="Enable Method A (Gemini Omni API) -> Method B (Flow) cascade")
    parser.add_argument("--nb3", action="store_true", help="Style A: generate bespoke 9:16 1K 3D scene visuals via Nano Banana 3 (cached after 1st run)")
    parser.add_argument(
        "--motion-tier",
        choices=["budget", "hybrid", "full"],
        default="budget",
        help="V5 motion tier: budget (~195w: NB3+30fps gfx), hybrid (~540w: Beat0 Omni 4s GIF + NB3+gfx), full (~1550w: all beats Omni 4s GIF)",
    )
    parser.add_argument("--max-veo-monthly", type=int, default=DEFAULT_MAX_VEO_MONTHLY)
    parser.add_argument("--tts", choices=["auto", "elevenlabs", "gemini", "edge"], default="auto")
    parser.add_argument("--no-sfx", action="store_true", help="Disable V4 procedural SFX (impact/whoosh/pop) & subtle dark-tech BGM")
    parser.add_argument("--no-motion-gfx", action="store_true", help="Disable V5 30fps procedural particles & animated HUD gauge layer")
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
            sys.exit(1)
    else:
        if args.lang != "all":
            scripts = [s for s in scripts if s.get("lang") == args.lang]
        selected = scripts[: args.limit]

    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    print(
        f"[init] V5 Living-Motion Renderer | Tier={args.motion_tier} | FFmpeg={Path(ffmpeg_exe).name} | "
        f"TTS={args.tts} | NB3={args.nb3 or args.motion_tier in ('budget','hybrid','full')} | "
        f"MotionGFX={'OFF' if args.no_motion_gfx else 'ON'} | SFX={'OFF' if args.no_sfx else 'ON'}"
    )
    import render_story_short  # imported here because it uses this module

    rendered = [
        render_story_short.render_story(s, args.tts)
        if s.get("format") == "story"
        else render_script_to_mp4(
            s,
            ffmpeg_exe,
            use_veo=args.veo,
            max_veo_monthly=args.max_veo_monthly,
            tts_mode=args.tts,
            use_nb3=args.nb3,
            enable_sfx=not args.no_sfx,
            motion_tier=args.motion_tier,
            enable_motion_gfx=not args.no_motion_gfx,
        )
        for s in selected
    ]
    print("\n=== V5 RENDER COMPLETE ===")
    for p in rendered:
        print(f"  -> {p}")


if __name__ == "__main__":
    main()
