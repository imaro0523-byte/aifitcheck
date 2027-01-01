#!/usr/bin/env python3
"""
AISpecLab — Auto-Pilot Shorts Scheduler

With `telegramReview` on (the default) every video that passes the automatic review is sent to the owner on
Telegram (`telegram_review.py`), and only approved videos are uploaded. The steps below describe the older
unattended modes, which apply when it is off.

Workflow:
  1. Checks live `@AISpecLab` YouTube channel to see currently scheduled future dates
     (zero duplicate uploads, zero same-day slot collisions!).
  2. Finds rendered Korean Shorts in `shorts-videos/` that have NOT been uploaded yet
     (sorted oldest-first = FIFO order).
  3. If a video has waited unreviewed for >= `graceHours` (default 6h), automatically
     schedules it via YouTube Data API v3 into the next free `18:00 KST` daily slot
     (up to `maxScheduledAhead` days ahead, default 3 days).
  4. If no unreviewed videos remain AND scheduled queue < `maxScheduledAhead`, optionally
     renders the next 1 unrendered Korean script (with strict monthly $10 free-credit guard:
     downgrades hybrid -> budget at $8.50, pauses auto-render at $9.60) and waits `graceHours`
     so you can review/edit it in Local Creator Studio (`http://127.0.0.1:43123`) first!

Usage:
  .venv-shorts\\Scripts\\python.exe scripts\\auto_shorts_scheduler.py --dry-run
  .venv-shorts\\Scripts\\python.exe scripts\\auto_shorts_scheduler.py
  .venv-shorts\\Scripts\\python.exe scripts\\auto_shorts_scheduler.py --schedule-only
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import msvcrt
import os
import re
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = ROOT / "scripts"
VIDEOS_DIR = ROOT / "shorts-videos"
PACK_PATH = ROOT / "shorts-scripts" / "shorts-pack.json"
HISTORY_PATH = VIDEOS_DIR / "upload-history.json"
CONFIG_PATH = VIDEOS_DIR / "autopilot-config.json"
LOG_PATH = VIDEOS_DIR / "autopilot-log.json"
STORIES_DIR = ROOT / "shorts-scripts" / "stories"
LOCK_PATH = VIDEOS_DIR / ".autopilot.lock"
AUTH_ALERT_STAMP_PATH = VIDEOS_DIR / ".auth-alert-last.txt"
CRASH_ALERT_STAMP_PATH = VIDEOS_DIR / ".crash-alert-last.txt"
CONNECTION_ALERT_STAMP_PATH = VIDEOS_DIR / ".connection-alert-last.txt"
USAGE_PATH = ROOT / "shorts-assets" / ".veo-usage.json"

PYTHON_EXE = ROOT / ".venv-shorts" / "Scripts" / "python.exe"
if not PYTHON_EXE.exists():
    PYTHON_EXE = Path(sys.executable)

if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import shorts_self_qa as qa_mod  # noqa: E402
import telegram_review as tg_mod  # noqa: E402
import upload_youtube as yt_mod  # noqa: E402
import x_drafts  # noqa: E402

KST = dt.timezone(dt.timedelta(hours=9))
# Two unpublished failures in a row point to a pipeline fault, so making more only burns API budget.
MAX_HELD_BEFORE_PAUSE = 2
# Voice quota is 100 requests a day and a story needs about 5.
MAX_STORIES_PER_DAY = 3
# Turning down a video brings the next one, so keep a picky day from filling the chat.
MAX_REVIEWS_PER_DAY = {"ko": 5, "en": 2}
SAFE_MP4_RE = re.compile(r"^[A-Za-z0-9._-]+\.mp4$")

DEFAULT_CONFIG: dict = {
    "enabled": True,
    "publishMode": "self_qa_immediate_public",
    "autoQaEnabled": True,
    "graceHours": 0.0,
    "dailySlotKst": "18:00",
    "maxScheduledAhead": 4,
    "autoRenderWhenLow": True,
    "storyShorts": True,
    "telegramReview": True,
    "publishHoursKst": [12, 22],
    "motionTier": "hybrid",
    "monthlyBudgetCapUsd": 8.5,
    "hardStopUsd": 9.6,
    "maxAutoUploadsPerDay": 2,
    "minHoursBetweenPublishes": 5.0,
    # A second pass publishes English stories on @AISpecLabEN. 8-14 KST is the evening before in the United States.
    "englishShorts": True,
    "englishMaxPerDay": 1,
    "englishPublishHoursKst": [8, 14],
    "instagramReelsEnabled": False,
    "threadsEnabled": False,
    "socialKoreanOnly": True,
    "threadsIncludeYoutubeLink": True,
    "instagramShareToFeed": True,
    "instagramAiDisclosure": "auto",
    "threadsAiDisclosure": "auto",
    "lastRunAt": "",
    "lastSummary": "",
}


def load_config() -> dict:
    VIDEOS_DIR.mkdir(parents=True, exist_ok=True)
    cfg = dict(DEFAULT_CONFIG)
    if CONFIG_PATH.exists():
        try:
            loaded = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                cfg.update(loaded)
        except Exception:
            pass
    else:
        save_config(cfg)
    return cfg


def save_config(cfg: dict) -> None:
    VIDEOS_DIR.mkdir(parents=True, exist_ok=True)
    yt_mod.write_safely(CONFIG_PATH, json.dumps(cfg, ensure_ascii=False, indent=2))


def remember_run(ran_at: str, summary: str, auth_error: bool, lang: str = "ko") -> None:
    """Note the result on the settings as they are now: the owner may have changed one during a long run."""
    suffix = "" if lang == "ko" else lang.title()
    save_config({
        **load_config(), f"lastRunAt{suffix}": ran_at, f"lastSummary{suffix}": summary, f"authError{suffix}": auth_error,
    })


def history_path(lang: str) -> Path:
    return HISTORY_PATH if lang == "ko" else HISTORY_PATH.with_name(yt_mod.CHANNELS[lang]["history"])


def is_lang(stem: str, lang: str) -> bool:
    return stem.endswith("-en") == (lang == "en")


def norm_title(title: str) -> str:
    """Same video, same text: a title typed in YouTube Studio often carries an extra #Shorts."""
    return re.sub(r"\s+", " ", re.sub(r"#shorts\b", "", title, flags=re.I)).strip().lower()


def load_history(lang: str = "ko") -> list[dict]:
    path = history_path(lang)
    if not path.exists():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def append_autopilot_log(entry: dict) -> None:
    logs: list[dict] = []
    if LOG_PATH.exists():
        try:
            logs = json.loads(LOG_PATH.read_text(encoding="utf-8"))
            if not isinstance(logs, list):
                logs = []
        except Exception:
            logs = []
    logs.insert(0, entry)
    yt_mod.write_safely(LOG_PATH, json.dumps(logs[:80], ensure_ascii=False, indent=2))


def get_monthly_estimated_usd() -> float:
    ym = time.strftime("%Y-%m")
    if not USAGE_PATH.exists():
        return 0.0
    try:
        d = json.loads(USAGE_PATH.read_text(encoding="utf-8"))
        if d.get("month") != ym:
            return 0.0
        omni = int(d.get("count", 0))
        nb3 = int(d.get("nb3Count", 0))
        return round(max(float(d.get("estimatedUsd", 0.0)), omni * 0.278 + nb3 * 0.0336), 2)
    except Exception:
        return 0.0


def count_uploads_today_kst(history: list[dict]) -> int:
    today_str = dt.datetime.now(KST).strftime("%Y-%m-%d")
    cnt = 0
    for h in history:
        ts = h.get("uploadedAt", "")
        if not ts:
            continue
        try:
            t_kst = dt.datetime.fromisoformat(ts.replace("Z", "+00:00")).astimezone(KST)
            if t_kst.strftime("%Y-%m-%d") == today_str:
                cnt += 1
        except Exception:
            pass
    return cnt


def hours_since_last_upload(history: list[dict]) -> float:
    now_utc = dt.datetime.now(dt.timezone.utc)
    min_h = 9999.0
    for h in history:
        ts = h.get("uploadedAt", "")
        if not ts:
            continue
        try:
            t_utc = dt.datetime.fromisoformat(ts.replace("Z", "+00:00"))
            diff_h = max(0.0, (now_utc - t_utc).total_seconds() / 3600.0)
            if diff_h < min_h:
                min_h = diff_h
        except Exception:
            pass
    return min_h


def sync_history_with_live_channel(live_by_id: dict[str, dict], lang: str = "ko") -> list[dict]:
    """Keep local upload-history.json accurate when videos are manually published in YouTube Studio."""
    history = load_history(lang)
    changed = False
    for h in history:
        vid = h.get("videoId")
        if vid and vid in live_by_id:
            st = live_by_id[vid]
            new_priv = st.get("privacyStatus", h.get("privacyStatus", ""))
            new_pub = st.get("publishAt", "")
            if h.get("privacyStatus") != new_priv or h.get("publishAt", "") != new_pub:
                h["privacyStatus"] = new_priv
                h["publishAt"] = new_pub
                changed = True
    if changed:
        yt_mod.write_safely(history_path(lang), json.dumps(history, ensure_ascii=False, indent=2))
    return history


def fetch_live_channel_schedule(youtube) -> dict:
    """Query @AISpecLab channel for active titles, live statuses, and booked future KST dates."""
    ch_resp = youtube.channels().list(part="snippet,contentDetails", mine=True).execute()
    items = ch_resp.get("items") or []
    if not items:
        raise RuntimeError("No YouTube channel found on authenticated account.")
    ch = items[0]
    uploads_pl = ch["contentDetails"]["relatedPlaylists"]["uploads"]

    now_utc = dt.datetime.now(dt.timezone.utc)
    active_titles: set[str] = set()
    booked_dates_kst: set[str] = set()
    future_scheduled: list[dict] = []
    live_by_id: dict[str, dict] = {}

    page_token = None
    while True:
        pl = youtube.playlistItems().list(
            part="contentDetails",
            playlistId=uploads_pl,
            maxResults=50,
            pageToken=page_token,
        ).execute()
        ids = [it["contentDetails"]["videoId"] for it in pl.get("items", [])]
        if ids:
            vr = youtube.videos().list(part="snippet,status", id=",".join(ids)).execute()
            for v in vr.get("items", []):
                st = v.get("status", {})
                sn = v.get("snippet", {})
                live_by_id[v["id"]] = st
                priv = st.get("privacyStatus", "")
                pub_at = st.get("publishAt", "")
                # Ignore taken-down unscheduled private videos so improved V4/V5 remakes are NOT blocked!
                if priv in ("public", "unlisted") or pub_at:
                    active_titles.add(norm_title(sn.get("title", "")))
                if pub_at:
                    try:
                        pub_dt = dt.datetime.fromisoformat(pub_at.replace("Z", "+00:00"))
                        if pub_dt > now_utc:
                            kst_dt = pub_dt.astimezone(KST)
                            dstr = kst_dt.strftime("%Y-%m-%d")
                            booked_dates_kst.add(dstr)
                            future_scheduled.append(
                                {
                                    "videoId": v["id"],
                                    "title": sn.get("title", ""),
                                    "publishAtKst": kst_dt.strftime("%Y-%m-%d %H:%M KST"),
                                }
                            )
                    except Exception:
                        pass
        page_token = pl.get("nextPageToken")
        if not page_token:
            break

    return {
        "channelId": ch["id"],
        "channelTitle": ch["snippet"]["title"],
        "activeTitles": active_titles,
        "bookedDatesKst": booked_dates_kst,
        "futureScheduled": sorted(future_scheduled, key=lambda x: x["publishAtKst"]),
        "liveById": live_by_id,
    }


def pick_next_free_slot_kst(booked_dates_kst: set[str], slot_hhmm: str = "18:00") -> tuple[str, str]:
    """Return `(date_key_YYYY_MM_DD, iso_kst_string)` for the earliest unbooked future slot."""
    m = re.match(r"^(\d{1,2}):(\d{2})$", slot_hhmm.strip())
    hh, mm = (int(m.group(1)), int(m.group(2))) if m else (18, 0)
    now_kst = dt.datetime.now(KST)
    cand_day = now_kst.date()

    for _ in range(60):
        cand_dt = dt.datetime(cand_day.year, cand_day.month, cand_day.day, hh, mm, 0, tzinfo=KST)
        dkey = cand_day.strftime("%Y-%m-%d")
        # Must be at least 35 minutes in the future & not already booked
        if cand_dt > now_kst + dt.timedelta(minutes=35) and dkey not in booked_dates_kst:
            return dkey, cand_dt.isoformat()
        cand_day += dt.timedelta(days=1)
    raise RuntimeError("Could not find an available future scheduling date within 60 days.")


def publish_order(mp4: Path) -> tuple[int, int, bool, float]:
    """Stories and news first because they go stale, newest day first; everything else oldest render first."""
    news = re.match(r"(?:news|story)-(\d{4})-(\d{2})-(\d{2})-", mp4.name)
    day = -int("".join(news.groups())) if news else 0
    return (0 if news else 1, day, not mp4.name.startswith("story-"), mp4.stat().st_mtime)


def in_publish_window(cfg: dict, now: dt.datetime | None = None) -> bool:
    """Korean viewers are awake; without this the daily limit resets at midnight and both videos go out by dawn."""
    start, end = cfg.get("publishHoursKst", DEFAULT_CONFIG["publishHoursKst"])
    return start <= (now or dt.datetime.now(KST)).hour < end


def find_pending_rendered_shorts(
    lang: str,
    history: list[dict],
    active_titles: set[str],
) -> list[dict]:
    """Return un-uploaded rendered Shorts in the order they should be published."""
    uploaded_files = {Path(h.get("file", "")).name for h in history if h.get("file")}
    now_ts = time.time()
    pending: list[dict] = []

    for mp4 in sorted(VIDEOS_DIR.glob("*.mp4"), key=publish_order):
        if not SAFE_MP4_RE.match(mp4.name):
            continue
        if mp4.stem.startswith("bridge-"):
            continue
        if not is_lang(mp4.stem, lang):
            continue
        if lang == "en" and not mp4.stem.startswith("story-"):  # the English channel never gets the old card videos
            continue
        if mp4.name in uploaded_files:
            continue

        meta = yt_mod.parse_upload_sidecar(mp4)
        if norm_title(meta["title"]) in active_titles:
            continue

        age_hours = max(0.0, (now_ts - mp4.stat().st_mtime) / 3600.0)
        pending.append(
            {
                "path": mp4,
                "filename": mp4.name,
                "stem": mp4.stem,
                "ageHours": round(age_hours, 2),
                "meta": meta,
            }
        )
    return pending


def story_ready(pending: list[dict]) -> bool:
    """A rendered story is waiting and has not already failed its review."""
    reports = qa_mod.load_qa_reports()
    return any(
        p["stem"].startswith("story-") and reports.get(p["filename"], {}).get("passed") is not False for p in pending
    )


def unrendered_story(history: list[dict], lang: str = "ko") -> Path | None:
    """A recent script whose video was never made, for example because the voice quota had run out."""
    done = {Path(str(h.get("file", ""))).stem for h in history}
    fresh = [
        p for p in STORIES_DIR.glob("story-*.json")
        if is_lang(p.stem, lang) and time.time() - p.stat().st_mtime < 2 * 86400 and p.stem not in done and not (VIDEOS_DIR / f"{p.stem}.mp4").exists()
    ]
    return max(fresh, key=lambda p: p.stat().st_mtime, default=None)


def make_story(history: list[dict], lang: str = "ko") -> tuple[bool, str]:
    """Render a waiting story script, or write one about today's news first (text comes from the subscription)."""

    def run(*args: str, timeout: int = 900) -> tuple[bool, str]:
        done = subprocess.run(
            list(args), cwd=str(ROOT), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
            encoding="utf-8", errors="replace", check=False, timeout=timeout, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        return done.returncode == 0, (done.stdout or "").strip()

    try:
        script = unrendered_story(history, lang)
        if script is None:
            today = dt.datetime.now(KST).strftime("%Y-%m-%d")
            if sum(is_lang(p.stem, lang) for p in STORIES_DIR.glob(f"story-{today}-*")) >= MAX_STORIES_PER_DAY:
                return False, f"사건형 쇼츠: 오늘 제작 한도({MAX_STORIES_PER_DAY}편)를 썼습니다."
            ok, out = run("node", str(SCRIPTS_DIR / "write-story-short.mjs"), "--lang", lang, timeout=2400)  # up to 3 stories, 3 drafts each
            script = unrendered_story(history, lang)
            if not ok or script is None:
                return False, f"사건형 쇼츠 대본 실패: {out[-200:]}"
        ok, out = run("node", str(SCRIPTS_DIR / "generate-shorts-scripts.mjs"))
        if not ok:
            return False, f"사건형 쇼츠 대본 목록 실패: {out[-200:]}"
        ok, out = run(str(PYTHON_EXE), str(SCRIPTS_DIR / "render_shorts.py"), "--id", script.stem, "--tts", "gemini")
        if ok and (VIDEOS_DIR / f"{script.stem}.mp4").exists():
            return True, f"사건형 쇼츠 제작: {script.stem}"
        if "Gemini voice unavailable" not in out:  # only a voice shortage is worth another try with the same script
            script.rename(script.with_suffix(".failed"))
        return False, f"사건형 쇼츠 영상 실패({script.stem}): {out[-200:]}"
    except (subprocess.TimeoutExpired, OSError) as exc:
        return False, f"사건형 쇼츠 제작 오류: {str(exc)[:200]}"


def find_next_unrendered_script(lang: str, history: list[dict]) -> dict | None:
    if not PACK_PATH.exists():
        return None
    try:
        pack = json.loads(PACK_PATH.read_text(encoding="utf-8"))
        scripts = pack.get("scripts") or []
    except Exception:
        return None

    existing_stems = {p.stem for p in VIDEOS_DIR.glob("*.mp4")}
    uploaded_stems = {Path(h.get("file", "")).stem for h in history if h.get("file")}
    done = existing_stems | uploaded_stems

    if lang == "both":
        # Bilingual rotation: alternate KO and Global EN based on the most recently created Short!
        recent_mp4s = [
            p for p in sorted(VIDEOS_DIR.glob("*.mp4"), key=lambda p: p.stat().st_mtime, reverse=True)
            if not p.stem.startswith("bridge-")
        ]
        last_was_en = bool(recent_mp4s and recent_mp4s[0].stem.endswith("-en"))
        pref_order = ("ko", "en") if last_was_en else ("en", "ko")
        for pref_lang in pref_order:
            for s in scripts:
                sid = str(s.get("id", "")).strip()
                if sid and s.get("lang") == pref_lang and sid not in done:
                    return s
        return None

    for s in scripts:
        sid = str(s.get("id", "")).strip()
        if not sid or s.get("lang") != lang:
            continue
        if sid in done:
            continue
        return s
    return None


_lock_file = None


def _grab_lock():
    """The open lock file, or None while another run holds it. Windows frees it even if that run is killed."""
    LOCK_PATH.parent.mkdir(parents=True, exist_ok=True)
    handle = LOCK_PATH.open("a+")
    try:
        handle.seek(0)
        msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
        return handle
    except OSError:
        handle.close()
        return None


def is_locked() -> bool:
    handle = _grab_lock()
    if handle:
        handle.close()
    return handle is None


def acquire_lock() -> bool:
    global _lock_file
    handle = _grab_lock()
    if handle:
        _lock_file = handle
    return handle is not None


def release_lock() -> None:
    global _lock_file
    if _lock_file:
        _lock_file.close()
        _lock_file = None


def notify_windows_toast(title: str, message: str) -> None:
    try:
        ps = (
            "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null; "
            "[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null; "
            # The text comes from news sites, so it travels as data and is never part of the command.
            "$t = [Security.SecurityElement]::Escape($env:NOTICE_TITLE); $m = [Security.SecurityElement]::Escape($env:NOTICE_TEXT); "
            "$xml = '<toast><visual><binding template=''ToastText02''><text id=''1''>' + $t + '</text><text id=''2''>' + $m + '</text></binding></visual></toast>'; "
            "$doc = New-Object Windows.Data.Xml.Dom.XmlDocument; $doc.LoadXml($xml); "
            "$toast = [Windows.UI.Notifications.ToastNotification]::new($doc); "
            "[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('AISpecLab').Show($toast)"
        )
        subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps],
            env={**os.environ, "NOTICE_TITLE": title[:80], "NOTICE_TEXT": message[:220]},
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=10,
            check=False,
        )
    except Exception:
        pass


def notify_owner(title: str, message: str) -> None:
    """Tell the owner on this PC and on Telegram."""
    notify_windows_toast(title, message)
    tg_mod.say(f"{title}\n{message}")


def alert_owner(stamp: Path, title: str, message: str) -> None:
    """Report a fault at most once per 12 hours, because the same one comes back every hour."""
    try:
        if stamp.exists() and time.time() - stamp.stat().st_mtime < 12 * 3600:
            return
        stamp.write_text(dt.datetime.now(KST).isoformat(), encoding="utf-8")
        notify_owner(title, message)
    except Exception:
        pass


def _crosspost_after_youtube(
    cfg: dict,
    mp4_path: Path,
    meta: dict,
    yt_res: dict,
    video_lang: str,
) -> str:
    """Trigger optional Instagram Reels & Threads posting after YouTube is public. Never raises."""
    if not cfg.get("instagramReelsEnabled", False) and not cfg.get("threadsEnabled", False):
        return ""
    try:
        import post_social_video as social_mod

        social_res = social_mod.crosspost_after_youtube(
            mp4_path,
            meta,
            youtube_result=yt_res,
            video_lang=video_lang,
            cfg=cfg,
            notify=notify_owner,
        )
        parts = [
            f"{name}={info.get('status', 'unknown')}"
            for name, info in (social_res.get("platforms") or {}).items()
            if info.get("status") not in ("disabled", None)
        ]
        return f" [SNS: {', '.join(parts)}]" if parts else ""
    except Exception as exc:  # noqa: BLE001 - never block, repeat, or undo YouTube
        print(f"[autopilot] SNS crosspost error (YouTube already public): {type(exc).__name__}")
        notify_owner(
            "⚠️ AISpecLab SNS 자동 게시 오류",
            f"유튜브 공개는 완료되었습니다.\n파일: {mp4_path.name}\n오류: {type(exc).__name__}",
        )
        return " [SNS: error]"


def run_autopilot(only: str | None = None, lang: str = "ko", **options) -> dict:
    """One pass over one channel. A video named by `only` decides the channel itself."""
    if only:
        lang = "en" if is_lang(Path(only).stem, "en") else "ko"
    yt_mod.use_channel(lang)
    try:
        return _run_channel(lang=lang, only=only, **options)
    finally:
        yt_mod.use_channel("ko")


def _run_channel(
    lang: str,
    dry_run: bool = False,
    force_now: bool = False,
    schedule_only: bool = False,
    ignore_enabled: bool = False,
    only: str | None = None,
) -> dict:
    """`only` names a video the owner has just approved: nothing else is made, asked about or published."""
    cfg = load_config()
    english = lang == "en"
    label = " (영어 채널)" if english else ""
    auth_key = "authErrorEn" if english else "authError"
    if english:
        cfg.update(maxAutoUploadsPerDay=cfg["englishMaxPerDay"], publishHoursKst=cfg["englishPublishHoursKst"])
    now_kst_str = dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M:%S KST")
    report: dict = {
        "ranAt": now_kst_str,
        "channel": lang,
        "dryRun": dry_run,
        "enabled": bool(cfg.get("enabled", True)),
        "actions": [],
        "waiting": [],
        "futureScheduled": [],
        "summary": "",
        "authError": False,
    }

    if not cfg.get("enabled", True) and not ignore_enabled:
        report["summary"] = "Auto-Pilot이 꺼져 있어 건너뛰었습니다."
        return report

    if english and not only and not cfg.get("englishShorts", True):
        report["summary"] = "영어 쇼츠가 꺼져 있어 건너뛰었습니다."
        return report

    if not acquire_lock():
        report["summary"] = "다른 Auto-Pilot 작업이 이미 실행 중입니다."
        return report

    try:
        history = load_history(lang)
        try:
            yt = yt_mod.get_youtube_service()
            ch_state = fetch_live_channel_schedule(yt)
            if ch_state.get("channelId", yt_mod.EXPECTED_CHANNEL_ID) != yt_mod.EXPECTED_CHANNEL_ID:
                raise RuntimeError(f"다른 채널({ch_state.get('channelTitle')})에 로그인되어 있습니다. {yt_mod.channel_name()} 이어야 합니다.")
        except Exception as auth_exc:
            err_txt = str(auth_exc)
            # Not simply "token": a lost connection names the address .../token as well.
            is_expired = any(k in err_txt.lower() for k in ("invalid_grant", "expired", "revoked", "--auth-only"))
            summary = (
                "⚠️ YouTube OAuth 토큰 만료(Google Cloud 테스트 모드 7일 제한) — OAuth 앱 게시(프로덕션) 전환 후 --auth-only 재인증 필요"
                if is_expired
                else f"⚠️ YouTube API 연결 오류: {err_txt[:160]}"
            )
            report["authError"] = True
            report["summary"] = summary
            report["waiting"].append(summary)
            if not dry_run:
                remember_run(now_kst_str, summary, auth_error=True, lang=lang)
                append_autopilot_log(report)
                if is_expired:
                    alert_owner(
                        AUTH_ALERT_STAMP_PATH.with_name(AUTH_ALERT_STAMP_PATH.name + ("-en" if english else "")),
                        f"⚠️ AISpecLab 유튜브 인증 만료{label}",
                        "YouTube 토큰이 만료되어 쇼츠 자동 예약이 중단되었습니다. Google Cloud에서 앱 게시 후 재인증하세요."
                    )
                elif cfg.get(auth_key):  # the previous run failed as well, so it is more than a short outage
                    alert_owner(
                        CONNECTION_ALERT_STAMP_PATH.with_name(CONNECTION_ALERT_STAMP_PATH.name + ("-en" if english else "")),
                        f"⚠️ AISpecLab 유튜브 연결 실패{label}",
                        f"두 번 연속 연결하지 못해 쇼츠가 멈춰 있습니다. 연결되면 저절로 이어집니다.\n{err_txt[:160]}",
                    )
            return report
        booked_dates: set[str] = set(ch_state["bookedDatesKst"])
        report["futureScheduled"] = list(ch_state["futureScheduled"])
        history = sync_history_with_live_channel(ch_state.get("liveById") or {}, lang)

        publish_mode = str(cfg.get("publishMode", "self_qa_immediate_public"))
        immediate_mode = publish_mode == "self_qa_immediate_public"
        auto_qa = bool(cfg.get("autoQaEnabled", True))
        max_ahead = int(cfg.get("maxScheduledAhead", 4))
        grace_hours = float(cfg.get("graceHours", 0.0 if immediate_mode else 6.0))
        daily_slot = str(cfg.get("dailySlotKst", "18:00"))
        review = bool(cfg.get("telegramReview", True))
        max_per_day = int(cfg.get("maxAutoUploadsPerDay", 2))
        min_spacing_h = float(cfg.get("minHoursBetweenPublishes", 5.0))

        uploads_today = count_uploads_today_kst(history)
        hours_since_last = hours_since_last_upload(history)
        scheduled_ahead = len(booked_dates)

        def _load_pending() -> list[dict]:
            found = find_pending_rendered_shorts(lang, history, ch_state["activeTitles"])
            if only:
                found = [p for p in found if p["filename"] == only]
            if review:
                for p in found:
                    p["review"] = tg_mod.review_of(p["path"])
                found = [p for p in found if p["review"] is None or p["review"]["status"] in tg_mod.OPEN]
            return found

        def _is_approved(item: dict) -> bool:
            return bool(item.get("review")) and item["review"]["status"] == "approved"

        pending = _load_pending()
        scheduled_this_run = 0
        still_waiting_count = 0
        held_by_qa = 0

        def _was_heard(qa_res: dict) -> bool:
            """False when the listening service was down, which says nothing about the video."""
            return qa_res.get("gates", {}).get("audioListeningAi", {}).get("ran", True)

        def _self_qa(mp4_path: Path, filename: str) -> tuple[dict, str]:
            """Run the automatic review. The second value says why the video is held, empty when it passed."""
            nonlocal held_by_qa
            qa_res = qa_mod.run_self_qa(mp4_path, force=False)
            if qa_res.get("passed"):
                return qa_res, ""
            held_by_qa += 1
            reasons = "; ".join(qa_res.get("blockingReasons") or ["품질/발음 기준 미달"])
            if not dry_run and not qa_res.get("fromCache") and _was_heard(qa_res):
                notify_owner("⚠️ AISpecLab 쇼츠 자동 검수 보류", f"{filename}: {reasons[:170]}")
            return qa_res, f"자체검수 보류({filename}): {reasons}"

        def _publish_candidate(mp4_path: Path, filename: str, stem: str, meta: dict) -> tuple[bool, str]:
            nonlocal scheduled_ahead, scheduled_this_run, uploads_today, hours_since_last, history
            # Making a story takes minutes, and the owner may have taken the approval back since the list was read.
            if review and (tg_mod.review_of(mp4_path) or {}).get("status") != "approved":
                return False, f"{filename}: 승인이 취소되어 올리지 않았습니다."
            qa_note = ""
            if auto_qa:
                qa_res, held = _self_qa(mp4_path, filename)
                if held:
                    return False, held
                qa_note = f" [자체검수 통과: 발음 {qa_res.get('pronunciationScore', 0)}점 · 유창성 {qa_res.get('fluencyScore', 0)}점]"

            tags = yt_mod.extract_tags(meta["title"], meta["description"], lang)

            if immediate_mode:
                if dry_run:
                    scheduled_this_run += 1
                    return True, f"[DRY-RUN] 즉시 공개 예정: {filename}{qa_note}"
                res = yt_mod.upload_video(
                    youtube=yt,
                    mp4_path=mp4_path,
                    title=meta["title"],
                    description=meta["description"],
                    tags=tags,
                    lang=lang,
                    privacy="public",
                    publish_at_utc=None,
                    comment_text=meta["comment"],
                    post_comment=True,
                )
                scheduled_this_run += 1
                uploads_today += 1
                hours_since_last = 0.0
                history = load_history(lang)
                notify_owner(f"🎉 AISpecLab 쇼츠 공개 완료{label}", f"{meta['title'][:90]}\n{res.get('watchUrl', '')}")
                if english and res.get("watchUrl"):  # our X account is in English
                    x_drafts.offer(meta, res["watchUrl"])
                social_note = _crosspost_after_youtube(cfg, mp4_path, meta, res, lang)
                return True, f"자체검수 통과 → 즉시 공개 완료: {filename} (ID={res['videoId']}){qa_note}{social_note}"

            dkey, slot_kst_iso = pick_next_free_slot_kst(booked_dates, daily_slot)
            slot_utc = yt_mod.parse_schedule_to_utc_iso(slot_kst_iso)
            if dry_run:
                booked_dates.add(dkey)
                scheduled_ahead += 1
                scheduled_this_run += 1
                return True, f"[DRY-RUN] 자동 예약 예정: {filename} -> {dkey} {dailySlot(daily_slot)} KST{qa_note}"
            res = yt_mod.upload_video(
                youtube=yt,
                mp4_path=mp4_path,
                title=meta["title"],
                description=meta["description"],
                tags=tags,
                lang=lang,
                privacy="private",
                publish_at_utc=slot_utc,
                comment_text=meta["comment"],
                post_comment=False,
            )
            booked_dates.add(dkey)
            scheduled_ahead += 1
            scheduled_this_run += 1
            uploads_today += 1
            hours_since_last = 0.0
            history = load_history(lang)
            report["futureScheduled"].append(
                {
                    "videoId": res["videoId"],
                    "title": res["title"],
                    "publishAtKst": f"{dkey} {daily_slot} KST",
                }
            )
            return True, f"자동 예약 완료: {filename} -> {dkey} {daily_slot} KST (ID={res['videoId']}){qa_note}"

        window_open = force_now or in_publish_window(cfg)
        slot_open = immediate_mode and (
            force_now or (window_open and uploads_today < max_per_day and hours_since_last >= min_spacing_h)
        )

        def _refresh_with_story(candidates: list[dict]) -> bool:
            """Make a story unless one is ready among the candidates. True when the queue has a new video."""
            if not cfg.get("storyShorts", True) or story_ready(candidates):
                return False
            made, note = make_story(history, lang)
            print(f"[autopilot] {note}")
            if not made:
                report["waiting"].append(note)
            return made

        # 0. Every slot belongs to a fresh story; the older queue is the fallback when none can be made.
        if review:
            # One video per slot left today is out for review. A reply that never comes frees its slot after a day.
            out = [p for p in pending if p["review"] and (_is_approved(p) or tg_mod.is_fresh(p["review"]))]
            wanted = window_open and not only and uploads_today + len(out) < max_per_day
            if wanted and dry_run:
                report["actions"] += [f"[DRY-RUN] 텔레그램 검수 요청 예정: {p['filename']}" for p in pending if not p["review"]][:1]
            elif wanted and tg_mod.asked_today(lang) >= MAX_REVIEWS_PER_DAY[lang]:
                report["waiting"].append(f"오늘 텔레그램 검수 요청 {MAX_REVIEWS_PER_DAY[lang]}편을 모두 보냈습니다.")
            elif wanted:
                if _refresh_with_story([p for p in pending if not p["review"]]):
                    pending = _load_pending()
                for item in [p for p in pending if not p["review"]]:
                    qa_res, held = _self_qa(item["path"], item["filename"])
                    if held:
                        report["waiting"].append(held)
                        if _was_heard(qa_res):
                            continue
                        break
                    try:
                        item["review"] = tg_mod.request_review(item["path"], item["meta"], qa_res)
                        report["actions"].append(f"텔레그램 검수 요청: {item['filename']}")
                    except tg_mod.TelegramError as exc:
                        report["waiting"].append(f"{item['filename']}: 텔레그램 전송 실패, 다음 실행 때 다시 보냄 ({exc})")
                    break
            asked = [p for p in pending if p["review"] and not _is_approved(p)]
            report["waiting"] += [f"{p['filename']}: 텔레그램 승인 대기" for p in asked]
            pending = [p for p in pending if _is_approved(p)]
        elif slot_open and not dry_run and _refresh_with_story(pending):
            pending = _load_pending()

        # 1. Process any pending rendered Shorts (with 5-Gate Self-QA -> Immediate Public or Scheduled)
        for item in pending:
            # "Publish now" on Telegram skips the daily limit, hours and spacing for that one video.
            right_now = force_now or (_is_approved(item) and bool(item["review"].get("now")))
            if not immediate_mode and scheduled_ahead >= max_ahead:
                report["waiting"].append(
                    f"{item['filename']}: 이미 {scheduled_ahead}일치 선예약 확보됨(상한 {max_ahead}일)"
                )
                still_waiting_count += 1
                continue
            if not right_now and uploads_today >= max_per_day:
                report["waiting"].append(
                    f"{item['filename']}: 오늘 자동 공개 한도({max_per_day}편) 도달 — 내일 자동 진행"
                )
                still_waiting_count += 1
                continue
            if immediate_mode and not right_now and not window_open:
                report["waiting"].append(f"{item['filename']}: 한국 낮·저녁 시간에 공개하려고 대기")
                still_waiting_count += 1
                continue
            if immediate_mode and not right_now and hours_since_last < min_spacing_h:
                rem = round(min_spacing_h - hours_since_last, 1)
                report["waiting"].append(
                    f"{item['filename']}: 쇼츠 간격 보호 대기 ({rem}시간 후 자체검수·즉시공개)"
                )
                still_waiting_count += 1
                continue
            if not immediate_mode and not right_now and item["ageHours"] < grace_hours:
                rem = round(grace_hours - item["ageHours"], 1)
                report["waiting"].append(
                    f"{item['filename']}: 검수 유예 대기 중 ({rem}시간 후 자동 예약 예정)"
                )
                still_waiting_count += 1
                continue

            ok, msg = _publish_candidate(item["path"], item["filename"], item["stem"], item["meta"])
            if ok:
                report["actions"].append(msg)
                if immediate_mode:
                    # Publish at most 1 per hourly tick so each Short gets its own impression wave
                    break
            else:
                report["waiting"].append(msg)

        # 2. If ready to publish another Short today (or queue needs refill), render next script & Self-QA + publish immediately!
        can_render_immediate = slot_open and scheduled_this_run == 0
        can_render_scheduled = (
            not immediate_mode
            and still_waiting_count == 0
            and scheduled_ahead < max_ahead
        )
        # Paid renders in the older format only when stories are off: the median video in that format got 7 views.
        if not english and not schedule_only and not only and not cfg.get("storyShorts", True) and cfg.get("autoRenderWhenLow", True) and (can_render_immediate or can_render_scheduled):
            est_usd = get_monthly_estimated_usd()
            hard_stop = float(cfg.get("hardStopUsd", 9.6))
            soft_cap = float(cfg.get("monthlyBudgetCapUsd", 8.5))
            if held_by_qa >= MAX_HELD_BEFORE_PAUSE:
                report["waiting"].append(
                    f"자동 생성 중지: 자체검수에서 보류된 쇼츠가 {held_by_qa}편 있습니다. 먼저 다시 만들거나 정리해 주세요."
                )
            elif est_usd >= hard_stop:
                report["waiting"].append(
                    f"자동 생성 일시 중지: 이번 달 API 추정 사용량(${est_usd:.2f})이 무료 크레딧 보호선(${hard_stop:.2f}) 도달"
                )
            else:
                # Refresh scripts from latest news.json first
                subprocess.run(
                    ["node", str(SCRIPTS_DIR / "generate-shorts-scripts.mjs")],
                    cwd=str(ROOT),
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    check=False,
                )
                next_script = find_next_unrendered_script(lang, history)
                if next_script:
                    tier = "budget" if est_usd >= soft_cap else str(cfg.get("motionTier", "hybrid"))
                    if tier not in ("budget", "hybrid", "full"):
                        tier = "hybrid"
                    sid = next_script["id"]
                    if dry_run:
                        mode_lbl = "자체검수 통과 시 즉시 공개" if immediate_mode else f"{grace_hours:.0f}시간 유예 후 예약"
                        report["actions"].append(
                            f"[DRY-RUN] 다음 대본 1편 자동 생성 예정: {sid} (tier={tier}, 월 API=${est_usd:.2f}) -> {mode_lbl}"
                        )
                    else:
                        rproc = subprocess.run(
                            [
                                str(PYTHON_EXE),
                                str(SCRIPTS_DIR / "render_shorts.py"),
                                "--id", sid,
                                "--nb3",
                                "--motion-tier", tier,
                                "--tts", "gemini",
                            ],
                            cwd=str(ROOT),
                            stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT,
                            text=True,
                            encoding="utf-8",
                            errors="replace",
                        )
                        if rproc.returncode == 0:
                            rendered_mp4 = VIDEOS_DIR / f"{sid}.mp4"
                            if immediate_mode and not review and rendered_mp4.exists():
                                meta = yt_mod.parse_upload_sidecar(rendered_mp4)
                                ok, msg = _publish_candidate(rendered_mp4, rendered_mp4.name, sid, meta)
                                if ok:
                                    report["actions"].append(f"자동 생성({tier}) → {msg}")
                                else:
                                    report["waiting"].append(f"자동 생성 완료({tier}), {msg}")
                            else:
                                report["actions"].append(
                                    f"다음 쇼츠 1편 자동 생성 완료 ({tier}): {sid} -> {grace_hours:.0f}시간 검수 대기 시작"
                                )
                        else:
                            tail = (rproc.stdout or "")[-240:].replace("\n", " ")
                            report["waiting"].append(f"자동 생성 실패({sid}): {tail}")

        if report["actions"]:
            report["summary"] = " | ".join(report["actions"])
        elif report["waiting"]:
            report["summary"] = " | ".join(report["waiting"][:2])
        elif immediate_mode:
            if uploads_today >= max_per_day:
                report["summary"] = f"자체검수 즉시공개 모드 · 오늘 한도 완료 ({uploads_today}/{max_per_day}편, 내일 자동 진행)"
            elif hours_since_last < min_spacing_h:
                rem = round(min_spacing_h - hours_since_last, 1)
                report["summary"] = f"자체검수 즉시공개 모드 · 다음 자동 생성·공개까지 {rem}시간 간격 대기"
            else:
                report["summary"] = "자체검수 즉시공개 모드 정상 대기 중"
        else:
            report["summary"] = f"정상 대기 중 (선예약 {scheduled_ahead}/{max_ahead}일 확보)"

        if not dry_run and not only:
            remember_run(now_kst_str, report["summary"], auth_error=False, lang=lang)
            append_autopilot_log(report)

        return report
    finally:
        release_lock()


def dailySlot(s: str) -> str:
    return s.strip() or "18:00"


def main() -> None:
    parser = argparse.ArgumentParser(description="AISpecLab Auto-Pilot Fallback Shorts Scheduler")
    parser.add_argument("--dry-run", action="store_true", help="Preview scheduling decisions without uploading/rendering")
    parser.add_argument("--force-now", action="store_true", help="Ignore graceHours and schedule ready pending videos now")
    parser.add_argument("--schedule-only", action="store_true", help="Only auto-schedule ready rendered videos (skip rendering new ones)")
    args = parser.parse_args()

    for lang in ("ko", "en"):
        res = run_autopilot(lang=lang, dry_run=args.dry_run, force_now=args.force_now, schedule_only=args.schedule_only)
        print(json.dumps(res, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        alert_owner(CRASH_ALERT_STAMP_PATH, "⚠️ AISpecLab 쇼츠 자동 작업 중단", f"{type(exc).__name__}: {str(exc)[:200]}")
        sys.exit(1)
