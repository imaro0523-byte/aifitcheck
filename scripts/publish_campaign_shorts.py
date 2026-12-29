#!/usr/bin/env python3
"""
AISpecLab — Campaign Shorts YouTube Publisher & Daily Auto-Queue

Publishes the curated device-search & global comparison Shorts to @AISpecLab via official
YouTube Data API v3, avoiding slot collisions with `auto_shorts_scheduler.py` and respecting
the free 10,000-unit daily YouTube API quota.

Workflow:
  1. `--init-queue` syncs the prepared MP4/SRT files into `<data_root>/promo-kits/campaign-queue/`
     and initializes `<data_root>/promo-kits/youtube-campaign-queue.json`.
  2. `--publish-wave1` publishes the top 4 priority search Shorts (mini KO/EN, 4060 KO/EN):
     #1 immediately `public` + first comment, #2~#4 cleanly scheduled across spaced KST/US slots.
  3. `--next --max 2` (daily Windows Scheduled Task `AISpecLab-CampaignShorts`) uploads up to
     2 remaining queued Shorts per day into open future slots and sends a Telegram notice.

Usage:
  .venv-shorts\\Scripts\\python.exe scripts\\publish_campaign_shorts.py --init-queue
  .venv-shorts\\Scripts\\python.exe scripts\\publish_campaign_shorts.py --publish-wave1 --dry-run
  .venv-shorts\\Scripts\\python.exe scripts\\publish_campaign_shorts.py --publish-wave1
  .venv-shorts\\Scripts\\python.exe scripts\\publish_campaign_shorts.py --next --max 2 --notify
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import shutil
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import traffic_report as tr_mod  # noqa: E402
import upload_youtube as yt_mod  # noqa: E402

KST = dt.timezone(dt.timedelta(hours=9))

CAMPAIGN_CATALOG: list[dict[str, Any]] = [
    # --- Wave 1: Top search demand (Mac mini M4 16GB & RTX 4060 8GB, KO + EN) ---
    {
        "id": "search-mini-ko",
        "wave": 1,
        "lang": "ko",
        "sourceRel": "promo-kits/search-media/mini-ko.mp4",
        "clip": "mini",
        "campaign": "device_fit_ko",
        "title": "맥 미니 M4 16GB로 로컬 AI 코딩이 가능할까? #Shorts",
        "description": (
            "Qwen2.5 Coder 14B로 함수 하나를 검토할 때는 약 9.8GB가 필요합니다.\n"
            "32K 분량의 코드를 한 번에 넣으면 약 13.3GB로 늘어납니다.\n"
            "파일을 나누거나 7B 모델을 선택해 보세요. 프로필 링크에서 두 기기의 결과를 비교해 보세요.\n\n"
            "메모리·속도는 사양 기반 추정치입니다.\n"
            "#MacMini #LocalLLM #로컬AI #AISpecLab #Shorts"
        ),
        "comment": "내 맥 미니·맥북 16GB vs 24GB 코딩 메모리 비교는 채널 프로필 링크(aispeclab.com/ko/shorts/)에서 바로 확인해 보세요!",
    },
    {
        "id": "search-mini-en",
        "wave": 1,
        "lang": "en",
        "sourceRel": "promo-kits/search-media/mini-en.mp4",
        "clip": "mini",
        "campaign": "device_fit_en",
        "title": "Which local coding LLM fits a 16GB Mac mini M4? #Shorts",
        "description": (
            "Reviewing one function with Qwen2.5 Coder 14B takes an estimated 9.8 GB.\n"
            "At 32K context the estimate rises to 13.3 GB.\n"
            "Split the input by file or use the 7B version. Compare both setups via our channel profile link.\n\n"
            "Memory figures are spec-based estimates.\n"
            "#MacMini #LocalLLM #LocalAI #AISpecLab #Shorts"
        ),
        "comment": "Compare 16GB vs 24GB Mac mini coding memory estimates via the link in our channel profile (aispeclab.com/en/shorts/).",
    },
    {
        "id": "search-4060-ko",
        "wave": 1,
        "lang": "ko",
        "sourceRel": "promo-kits/search-media/4060-ko.mp4",
        "clip": "4060",
        "campaign": "device_fit_ko",
        "title": "RTX 4060 8GB에서 Gemma 4 12B를 돌릴 수 있을까? #Shorts",
        "description": (
            "화면 출력용 1GB를 남기면 7GB를 쓸 수 있습니다.\n"
            "Gemma 4 12B는 약 1.2GB가 초과돼 시스템 RAM을 함께 써야 합니다.\n"
            "짧은 대화라면 Qwen3.5 9B가 VRAM에 들어갑니다. 프로필 링크에서 두 기기의 결과를 비교해 보세요.\n\n"
            "메모리·속도는 사양 기반 추정치입니다.\n"
            "#RTX4060 #LocalAI #Gemma4 #AISpecLab #Shorts"
        ),
        "comment": "RTX 4060 8GB vs RTX 3060 12GB 메모리 비교는 채널 프로필 링크(aispeclab.com/ko/shorts/)에서 바로 확인해 보세요!",
    },
    {
        "id": "search-4060-en",
        "wave": 1,
        "lang": "en",
        "sourceRel": "promo-kits/search-media/4060-en.mp4",
        "clip": "4060",
        "campaign": "device_fit_en",
        "title": "Can an RTX 4060 8GB run Gemma 4 12B locally? #Shorts",
        "description": (
            "After a 1 GB display reserve, Gemma 4 12B exceeds the 7 GB budget by about 1.2 GB.\n"
            "Use a runtime that can offload to system RAM, or try Qwen3.5 9B for short chats.\n"
            "Compare both setups via the link in our channel profile.\n\n"
            "Memory figures are spec-based estimates.\n"
            "#RTX4060 #LocalAI #Gemma4 #AISpecLab #Shorts"
        ),
        "comment": "Compare RTX 4060 8GB vs RTX 3060 12GB VRAM estimates via our channel profile link (aispeclab.com/en/shorts/).",
    },
    # --- Wave 2+: Remaining Search Shorts + Global Mac & Device Shorts ---
    {
        "id": "search-5090-ko",
        "wave": 2,
        "lang": "ko",
        "sourceRel": "promo-kits/search-media/5090-ko.mp4",
        "clip": "5090",
        "campaign": "device_fit_ko",
        "title": "RTX 5090 32GB에 Qwen4 35B가 다 들어갈까? #Shorts",
        "description": (
            "UD-Q4_K_M 본체와 조회 테이블을 모두 올리면 약 36.5GB가 필요합니다.\n"
            "일부를 RAM으로 옮기거나, 지원하는 앱에서 테이블을 SSD로 읽어 보세요.\n"
            "Gemma 4 31B는 짧은 대화 기준 약 19.5GB입니다. 프로필 링크에서 두 기기의 결과를 비교해 보세요.\n"
            "#RTX5090 #Qwen4 #로컬AI #AISpecLab #Shorts"
        ),
        "comment": "RTX 5090 32GB 모델별 메모리 계산은 채널 프로필 링크(aispeclab.com/ko/shorts/)에서 확인해 보세요!",
    },
    {
        "id": "search-5090-en",
        "wave": 2,
        "lang": "en",
        "sourceRel": "promo-kits/search-media/5090-en.mp4",
        "clip": "5090",
        "campaign": "device_fit_en",
        "title": "Will Qwen4 35B fit entirely on an RTX 5090 32GB? #Shorts",
        "description": (
            "Loading both the UD-Q4_K_M weights and the lookup table takes about 36.5 GB.\n"
            "Try partial offload or a runtime that can stream the table from SSD.\n"
            "Gemma 4 31B needs about 19.5 GB for short chats. Compare both setups via our channel profile.\n"
            "#RTX5090 #Qwen4 #LocalAI #AISpecLab #Shorts"
        ),
        "comment": "Check RTX 5090 32GB memory estimates via our channel profile link (aispeclab.com/en/shorts/).",
    },
    {
        "id": "search-oneplus-ko",
        "wave": 2,
        "lang": "ko",
        "sourceRel": "promo-kits/search-media/oneplus-ko.mp4",
        "clip": "oneplus",
        "campaign": "device_fit_ko",
        "title": "원플러스 15 vs 샤오미 18 Pro, 오프라인 AI 램 4GB 차이 #Shorts",
        "description": (
            "짧은 대화라면 Gemma 4 E4B는 두 기기에 모두 들어갑니다.\n"
            "32K 대화는 약 7.3GB로 추정돼 샤오미 12GB 구성에서는 여유가 거의 없습니다.\n"
            "긴 문서를 넣기 전 앱의 문맥 길이 설정을 확인하세요. 프로필 링크에서 두 기기의 결과를 비교해 보세요.\n"
            "#OnePlus15 #Xiaomi18Pro #오프라인AI #AISpecLab #Shorts"
        ),
        "comment": "안드로이드 폰별 오프라인 AI 메모리 비교는 채널 프로필 링크(aispeclab.com/ko/android/)에서 확인해 보세요!",
    },
    {
        "id": "search-oneplus-en",
        "wave": 2,
        "lang": "en",
        "sourceRel": "promo-kits/search-media/oneplus-en.mp4",
        "clip": "oneplus",
        "campaign": "device_fit_en",
        "title": "OnePlus 15 vs Xiaomi 18 Pro for offline AI: 16GB vs 12GB #Shorts",
        "description": (
            "Gemma 4 E4B fits both estimates for short chats.\n"
            "At 32K, its estimated 7.3 GB is just above the Xiaomi's 7.2 GB budget.\n"
            "Check the context setting in your app before loading a long document. Compare via our channel profile.\n"
            "#OnePlus15 #Xiaomi18Pro #OfflineAI #AISpecLab #Shorts"
        ),
        "comment": "Compare Android phones for offline AI via our channel profile link (aispeclab.com/en/android/).",
    },
    {
        "id": "mac-air-en",
        "wave": 2,
        "lang": "en",
        "sourceRel": "promo-kits/mac-global/air.mp4",
        "clip": "air",
        "campaign": "mac_fit_en",
        "title": "16GB or 24GB MacBook Air for local AI coding? #Shorts",
        "description": (
            "Qwen2.5 Coder 14B at Q4_K_M needs an estimated 9.8 GB for short prompts and 13.3 GB for long ones.\n"
            "Our M4 Air budgets are 11.2 GB and 16.8 GB.\n"
            "Estimates reserve 30% for macOS and other apps. Compare your Mac via our channel profile.\n"
            "#MacBookAir #LocalAI #AppleSilicon #AISpecLab #Shorts"
        ),
        "comment": "Compare 16GB vs 24GB MacBook Air coding models via our channel profile link (aispeclab.com/en/mac/).",
    },
    {
        "id": "mac-studio-en",
        "wave": 2,
        "lang": "en",
        "sourceRel": "promo-kits/mac-global/studio.mp4",
        "clip": "studio",
        "campaign": "mac_fit_en",
        "title": "Does a 128GB Mac Studio replace Claude? #Shorts",
        "description": (
            "We estimate 43 GB for Llama 3.3 70B at Q4_K_M on short chats.\n"
            "Test it against Claude on the same files. Count the errors and time your fixes.\n"
            "Estimates reserve 30% for macOS and other apps. Compare your Mac via our channel profile.\n"
            "#MacStudio #LocalAI #AppleSilicon #AISpecLab #Shorts"
        ),
        "comment": "Compare Mac Studio local models vs Cloud AI via our channel profile link (aispeclab.com/en/mac/).",
    },
    {
        "id": "search-redmi-ko",
        "wave": 3,
        "lang": "ko",
        "sourceRel": "promo-kits/search-media/redmi-ko.mp4",
        "clip": "redmi",
        "campaign": "device_fit_ko",
        "title": "레드미 8GB vs 포코 12GB, 어떤 Gemma가 돌아갈까? #Shorts",
        "description": (
            "가상 RAM을 제외하고 계산하면 레드미는 4.8GB, 포코는 7.2GB가 기준입니다.\n"
            "5.7GB가 필요한 E4B는 포코에서, 더 가벼운 E2B는 두 기기 모두에서 시도할 수 있습니다.\n"
            "프로필 링크에서 두 기기의 결과를 비교해 보세요.\n"
            "#Redmi #POCO #오프라인AI #AISpecLab #Shorts"
        ),
        "comment": "보급형 8GB·12GB 안드로이드 로컬 AI 비교는 채널 프로필 링크(aispeclab.com/ko/android/)에서 확인해 보세요!",
    },
    {
        "id": "search-redmi-en",
        "wave": 3,
        "lang": "en",
        "sourceRel": "promo-kits/search-media/redmi-en.mp4",
        "clip": "redmi",
        "campaign": "device_fit_en",
        "title": "Which Gemma fits REDMI 8GB vs POCO 12GB? #Shorts",
        "description": (
            "Excluding virtual RAM gives budgets of 4.8 GB on the REDMI and 7.2 GB on the POCO.\n"
            "E4B needs about 5.7 GB. Start with E2B if you want the same model on both phones.\n"
            "Compare both setups via our channel profile.\n"
            "#Redmi #POCO #OfflineAI #AISpecLab #Shorts"
        ),
        "comment": "Compare Android phones for offline Gemma via our channel profile link (aispeclab.com/en/android/).",
    },
    {
        "id": "dev-rtx-en",
        "wave": 3,
        "lang": "en",
        "sourceRel": "promo-kits/device-global/rtx.mp4",
        "clip": "rtx",
        "campaign": "local_ai_devices",
        "title": "Can an RTX 3060 fit a bigger local AI model than a 5060? #Shorts",
        "description": (
            "After a 1 GB reserve, the 12 GB 3060 has 11 GB for AI. The 8 GB 5060 has 7 GB.\n"
            "Gemma 4 12B at an estimated 8.2 GB can spill into system RAM on the newer card.\n"
            "Compare your GPU via our channel profile.\n"
            "#RTX3060 #RTX5060 #LocalAI #AISpecLab #Shorts"
        ),
        "comment": "Compare RTX 3060 12GB vs RTX 5060 8GB via our channel profile link (aispeclab.com/en/rtx/).",
    },
    {
        "id": "dev-laptop-en",
        "wave": 3,
        "lang": "en",
        "sourceRel": "promo-kits/device-global/laptop.mp4",
        "clip": "laptop",
        "campaign": "local_ai_devices",
        "title": "No dedicated GPU? Try local AI on a 16GB laptop #Shorts",
        "description": (
            "With integrated graphics, we budget about 8 GB for AI on a 16 GB laptop.\n"
            "Qwen3.5 9B needs an estimated 6.2 GB for short chats. Long documents can push that to 8.7 GB.\n"
            "Compare your laptop via our channel profile.\n"
            "#Laptop #Qwen #LocalAI #AISpecLab #Shorts"
        ),
        "comment": "Adjust RAM and compare integrated-graphics laptops via our channel profile link (aispeclab.com/en/laptop/).",
    },
    {
        "id": "dev-iphone-en",
        "wave": 3,
        "lang": "en",
        "sourceRel": "promo-kits/device-global/iphone.mp4",
        "clip": "iphone",
        "campaign": "local_ai_devices",
        "title": "Can the base iPhone 17 run AI offline? #Shorts",
        "description": (
            "We budget 4.8 GB of its 8 GB for AI. Try Qwen3.5 2B at an estimated 1.9 GB for short questions.\n"
            "Download the model in a compatible app and test it in airplane mode before your trip.\n"
            "Compare your iPhone via our channel profile.\n"
            "#iPhone17 #OfflineAI #LocalAI #AISpecLab #Shorts"
        ),
        "comment": "Compare iPhone models and offline apps via our channel profile link (aispeclab.com/en/iphone/).",
    },
    {
        "id": "dev-galaxy-en",
        "wave": 3,
        "lang": "en",
        "sourceRel": "promo-kits/device-global/galaxy.mp4",
        "clip": "galaxy",
        "campaign": "local_ai_devices",
        "title": "Galaxy S26 Ultra: 12GB or 16GB for local AI? #Shorts",
        "description": (
            "Check your RAM first. Our 60% estimate leaves 7.2 GB or 9.6 GB for AI.\n"
            "Gemma 4 E4B needs about 5.7 GB for short chats. App support and free memory matter.\n"
            "Compare your Galaxy via our channel profile.\n"
            "#GalaxyS26Ultra #Android #LocalAI #AISpecLab #Shorts"
        ),
        "comment": "Compare Galaxy S26 Ultra 12GB vs 16GB via our channel profile link (aispeclab.com/en/galaxy/).",
    },
    {
        "id": "mac-mini-en",
        "wave": 3,
        "lang": "en",
        "sourceRel": "promo-kits/mac-global/mini.mp4",
        "clip": "mini",
        "campaign": "mac_fit_en",
        "title": "Which local AI fits a 16GB M4 Mac mini? #Shorts",
        "description": (
            "With an 11.2 GB AI budget, Qwen3.5 9B uses about 6.2 GB at Q4_K_M.\n"
            "Gemma 4 12B with long context can use the whole budget.\n"
            "Estimates reserve 30% for macOS and other apps. Compare your Mac via our channel profile.\n"
            "#MacMini #LocalAI #AppleSilicon #AISpecLab #Shorts"
        ),
        "comment": "Compare Mac mini M4 models via our channel profile link (aispeclab.com/en/mac/).",
    },
]


def load_queue(queue_path: Path) -> list[dict[str, Any]]:
    if not queue_path.exists():
        return []
    try:
        data = json.loads(queue_path.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except (OSError, ValueError):
        return []


def save_queue(queue_path: Path, items: list[dict[str, Any]]) -> None:
    tr_mod.write_safely(queue_path, json.dumps(items, ensure_ascii=False, indent=2))


def append_publish_log(log_path: Path, entry: dict[str, Any]) -> None:
    items = tr_mod.load_publish_log(log_path)
    items.insert(0, entry)
    tr_mod.write_safely(log_path, json.dumps(items[:200], ensure_ascii=False, indent=2))


def sync_queue(source_root: Path, data_root: Path) -> list[dict[str, Any]]:
    """Copy prepared campaign MP4s into `<data_root>/promo-kits/campaign-queue/` and preserve upload statuses."""
    paths = tr_mod.get_paths(data_root)
    queue_dir = paths["promo"] / "campaign-queue"
    queue_dir.mkdir(parents=True, exist_ok=True)
    existing = {item["id"]: item for item in load_queue(paths["youtube_queue"]) if isinstance(item, dict) and item.get("id")}

    merged: list[dict[str, Any]] = []
    for spec in CAMPAIGN_CATALOG:
        cid = spec["id"]
        src_mp4 = source_root / spec["sourceRel"]
        dest_mp4 = queue_dir / f"{cid}.mp4"
        if src_mp4.exists() and (not dest_mp4.exists() or dest_mp4.stat().st_size != src_mp4.stat().st_size):
            shutil.copy2(src_mp4, dest_mp4)
        src_srt = src_mp4.with_suffix(".srt")
        if src_srt.exists():
            dest_srt = dest_mp4.with_suffix(".srt")
            if not dest_srt.exists() or dest_srt.stat().st_size != src_srt.stat().st_size:
                shutil.copy2(src_srt, dest_srt)

        prev = existing.get(cid, {})
        item = {
            **spec,
            "file": str(dest_mp4 if dest_mp4.exists() else src_mp4),
            "status": prev.get("status", "pending"),
            "videoId": prev.get("videoId", ""),
            "watchUrl": prev.get("watchUrl", ""),
            "studioEditUrl": prev.get("studioEditUrl", ""),
            "privacyStatus": prev.get("privacyStatus", ""),
            "publishAt": prev.get("publishAt", ""),
            "uploadedAt": prev.get("uploadedAt", ""),
        }
        merged.append(item)

    save_queue(paths["youtube_queue"], merged)
    return merged


def next_free_slot_kst(taken_slots_iso: set[str], *, lang: str, min_dt_kst: dt.datetime) -> dt.datetime:
    """Pick the next open KST schedule slot avoiding collisions with existing scheduled videos.
    KO targets 18:00 KST (prime Korean evening), EN targets 23:00 KST (US East morning / EU afternoon)."""
    target_hour = 18 if lang == "ko" else 23
    day = min_dt_kst.date()
    for offset in range(30):
        cand = dt.datetime(day.year, day.month, day.day, target_hour, 0, tzinfo=KST) + dt.timedelta(days=offset)
        if cand <= min_dt_kst + dt.timedelta(minutes=30):
            continue
        key = cand.strftime("%Y-%m-%d %H")
        if key not in taken_slots_iso:
            taken_slots_iso.add(key)
            return cand
    raise RuntimeError("No open schedule slot found in next 30 days")


def get_configured_youtube(data_root: Path):
    yt_mod.SECRETS_DIR = data_root / "shorts-secrets"
    yt_mod.TOKEN_PATH = yt_mod.SECRETS_DIR / "youtube_token.json"
    yt_mod.HISTORY_PATH = data_root / "shorts-videos" / "upload-history.json"
    return yt_mod.get_youtube_service(interactive=False)


def upload_one_item(
    youtube,
    item: dict[str, Any],
    *,
    privacy: str,
    schedule_kst: dt.datetime | None,
    dry_run: bool,
) -> dict[str, Any]:
    mp4 = Path(item["file"])
    if not mp4.exists():
        raise FileNotFoundError(f"Campaign MP4 missing: {mp4}")

    tags = yt_mod.extract_tags(item["title"], item["description"])
    publish_at_utc = schedule_kst.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ") if schedule_kst else None

    if dry_run:
        return {
            "id": item["id"],
            "file": str(mp4),
            "title": item["title"],
            "lang": item["lang"],
            "privacy": "private" if publish_at_utc else privacy,
            "publishAtKst": schedule_kst.isoformat() if schedule_kst else "IMMEDIATE",
            "publishAtUtc": publish_at_utc or "",
            "tags": tags,
        }

    entry = yt_mod.upload_video(
        youtube=youtube,
        mp4_path=mp4,
        title=item["title"],
        description=item["description"],
        tags=tags,
        lang=item["lang"],
        privacy=privacy,
        publish_at_utc=publish_at_utc,
        comment_text=item.get("comment", ""),
        post_comment=(privacy == "public" and publish_at_utc is None),
    )
    item["status"] = "scheduled" if publish_at_utc else "published"
    item["videoId"] = entry["videoId"]
    item["watchUrl"] = entry["watchUrl"]
    item["studioEditUrl"] = entry["studioEditUrl"]
    item["privacyStatus"] = entry["privacyStatus"]
    item["publishAt"] = entry["publishAt"]
    item["uploadedAt"] = entry["uploadedAt"]
    return entry


def main() -> None:
    parser = argparse.ArgumentParser(description="Publish AISpecLab campaign Shorts to YouTube")
    parser.add_argument("--init-queue", action="store_true", help="Sync MP4s into data_root and update queue JSON")
    parser.add_argument("--publish-wave1", action="store_true", help="Publish top 4 priority search Shorts (1 immediate public + 3 scheduled)")
    parser.add_argument("--next", action="store_true", help="Publish next pending items from the queue")
    parser.add_argument("--max", type=int, default=2, help="Max items to upload when using --next")
    parser.add_argument("--dry-run", action="store_true", help="Preview without uploading")
    parser.add_argument("--notify", action="store_true", help="Send Telegram notification after uploads")
    args = parser.parse_args()

    data_root = tr_mod.resolve_data_root()
    paths = tr_mod.get_paths(data_root)
    queue = sync_queue(ROOT, data_root)

    if args.init_queue and not (args.publish_wave1 or args.next):
        pending = sum(1 for q in queue if q["status"] == "pending")
        print(f"[queue] Synced {len(queue)} campaign Shorts ({pending} pending) -> {paths['youtube_queue']}")
        return

    now_kst = dt.datetime.now(KST)
    taken_slots: set[str] = set()
    for q in queue:
        if q.get("publishAt"):
            try:
                pdt = dt.datetime.fromisoformat(q["publishAt"].replace("Z", "+00:00")).astimezone(KST)
                taken_slots.add(pdt.strftime("%Y-%m-%d %H"))
            except ValueError:
                pass

    targets: list[tuple[dict[str, Any], str, dt.datetime | None]] = []

    if args.publish_wave1:
        wave1 = [q for q in queue if q["wave"] == 1 and q["status"] == "pending"]
        for idx, item in enumerate(wave1):
            if idx == 0:
                targets.append((item, "public", None))
            else:
                slot = next_free_slot_kst(taken_slots, lang=item["lang"], min_dt_kst=now_kst)
                targets.append((item, "private", slot))
    elif args.next:
        pending = [q for q in queue if q["status"] == "pending"]
        for item in pending[: max(1, args.max)]:
            slot = next_free_slot_kst(taken_slots, lang=item["lang"], min_dt_kst=now_kst)
            targets.append((item, "private", slot))
    else:
        parser.error("Choose --init-queue, --publish-wave1, or --next")

    if not targets:
        print("[queue] No pending items to publish.")
        return

    youtube = None
    if not args.dry_run:
        youtube = get_configured_youtube(data_root)
        yt_mod.verify_connected_channel(youtube)

    results = []
    for item, privacy, slot in targets:
        res = upload_one_item(youtube, item, privacy=privacy, schedule_kst=slot, dry_run=args.dry_run)
        results.append(res)
        if not args.dry_run:
            save_queue(paths["youtube_queue"], queue)
            append_publish_log(
                paths["publish_log"],
                {
                    "postedAt": dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M KST"),
                    "platform": "YouTube Shorts",
                    "id": item["id"],
                    "title": item["title"],
                    "url": item["watchUrl"],
                    "status": f"예약 ({slot.strftime('%m/%d %H:%M KST')})" if slot else "즉시 공개",
                },
            )

    if args.dry_run:
        print(json.dumps(results, ensure_ascii=False, indent=2))
        return

    summary_lines = ["🎬 YouTube 캠페인 쇼츠 발행 완료 (@AISpecLab)"]
    for item, _, slot in targets:
        when = f"예약 {slot.strftime('%m/%d %H:%M KST')}" if slot else "즉시 공개"
        summary_lines.append(f"• [{when}] {item['title']}\n  {item['watchUrl']}")
    remaining = sum(1 for q in queue if q["status"] == "pending")
    summary_lines.append(f"\n남은 자동 발행 대기열: {remaining}편")
    summary_text = "\n".join(summary_lines)
    print(summary_text)

    if args.notify:
        import telegram_review as tg_mod  # noqa: E402

        tg_mod.say(summary_text)


if __name__ == "__main__":
    main()
