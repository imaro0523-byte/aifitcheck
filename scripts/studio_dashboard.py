#!/usr/bin/env python3
"""
AISpecLab — Local Creator Studio Approval Dashboard (100% Localhost 127.0.0.1:43123)

Human-in-the-Loop Final Quality & Fact-Check Defense Line:
  1. AI generates scripts + Nano Banana 3 + Pretendard + Gemini 3.8 TTS videos locally.
  2. You preview the video inline, check pronunciation/facts, edit Title/Description/Tags/Comment.
  3. Click [승인 & 예약 발행] (or [즉시 공개] / [일부 공개]) -> uploads directly via YouTube Data API v3!

Security:
  - Strictly binds to 127.0.0.1 ONLY (never exposed to LAN/internet).
  - Never returns OAuth secrets or API keys to the browser UI.
  - Strict filename allowlisting (zero path traversal).

Usage:
  .venv-shorts\\Scripts\\python.exe scripts\\studio_dashboard.py
  .venv-shorts\\Scripts\\python.exe scripts\\studio_dashboard.py --port 43123 --no-open
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import mimetypes
import os
import re
import subprocess
import sys
import threading
import time
import urllib.parse
import urllib.request
import webbrowser
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = ROOT / "scripts"
VIDEOS_DIR = ROOT / "shorts-videos"
PACK_PATH = ROOT / "shorts-scripts" / "shorts-pack.json"
HISTORY_PATH = VIDEOS_DIR / "upload-history.json"
PROMO_DIR = ROOT / "promo-kits"
PROMO_PACK_PATH = PROMO_DIR / "global-promo-pack.json"
PROMO_TRACKER_PATH = PROMO_DIR / "submission-tracker.json"
PYTHON_EXE = ROOT / ".venv-shorts" / "Scripts" / "python.exe"
if not PYTHON_EXE.exists():
    PYTHON_EXE = Path(sys.executable)

if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import auto_shorts_scheduler as auto_mod  # noqa: E402
import feedback_triage as fb_mod  # noqa: E402
import launch_scheduler as sched_mod  # noqa: E402
import shorts_self_qa as qa_mod  # noqa: E402
import traffic_report as tr_mod  # noqa: E402
import upload_youtube as yt_mod  # noqa: E402

SAFE_FILENAME_RE = re.compile(r"^[A-Za-z0-9._-]+\.mp4$")
SAFE_SCRIPT_ID_RE = re.compile(r"^[A-Za-z0-9._-]+$")

# In-memory background job store (renders & script refreshes)
JOBS_LOCK = threading.Lock()
JOBS: dict[str, dict] = {}
CHANNEL_CACHE: dict[str, object] = {"checked": False, "info": None, "error": ""}
RADAR_CACHE: dict[str, object] = {"ts": 0.0, "data": None}


def load_upload_history() -> list[dict]:
    if not HISTORY_PATH.exists():
        return []
    try:
        data = json.loads(HISTORY_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def load_promo_pack() -> dict:
    if not PROMO_PACK_PATH.exists():
        try:
            subprocess.run(
                ["node", str(SCRIPTS_DIR / "generate-global-promo-kit.mjs")],
                cwd=str(ROOT),
                check=False,
                timeout=30,
            )
        except Exception:
            pass
    if not PROMO_PACK_PATH.exists():
        return {"generatedAt": "", "channels": [], "stats": {}}
    try:
        return json.loads(PROMO_PACK_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {"generatedAt": "", "channels": [], "stats": {}}


def load_promo_tracker() -> dict:
    if not PROMO_TRACKER_PATH.exists():
        return {}
    try:
        data = json.loads(PROMO_TRACKER_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def save_promo_tracker(tracker: dict) -> None:
    PROMO_DIR.mkdir(parents=True, exist_ok=True)
    PROMO_TRACKER_PATH.write_text(json.dumps(tracker, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def collect_pipeline_status() -> dict:
    """Gather real-time status of the entire AISpecLab automation pipeline."""
    kst = dt.timezone(dt.timedelta(hours=9))
    now_kst = dt.datetime.now(kst)

    gh_runs: list[dict] = []
    open_prs: list[dict] = []
    gh_error = ""
    try:
        req = urllib.request.Request(
            "https://api.github.com/repos/imaro0523-byte/aifitcheck/actions/runs?per_page=12",
            headers={"User-Agent": "AISpecLab-Studio/1.0", "Accept": "application/vnd.github+json"},
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            for r in data.get("workflow_runs") or []:
                gh_runs.append(
                    {
                        "name": r.get("name", ""),
                        "status": r.get("status", ""),
                        "conclusion": r.get("conclusion", ""),
                        "createdAt": r.get("created_at", ""),
                        "url": r.get("html_url", ""),
                    }
                )
        req_pr = urllib.request.Request(
            "https://api.github.com/repos/imaro0523-byte/aifitcheck/pulls?state=open",
            headers={"User-Agent": "AISpecLab-Studio/1.0", "Accept": "application/vnd.github+json"},
        )
        with urllib.request.urlopen(req_pr, timeout=8) as resp:
            prs = json.loads(resp.read().decode("utf-8"))
            for p in prs if isinstance(prs, list) else []:
                open_prs.append(
                    {
                        "number": p.get("number"),
                        "title": p.get("title", ""),
                        "createdAt": p.get("created_at", ""),
                        "url": p.get("html_url", ""),
                    }
                )
    except Exception as exc:
        gh_error = str(exc)

    def latest_workflow(keyword: str) -> dict | None:
        for r in gh_runs:
            if keyword.lower() in r["name"].lower():
                return r
        return None

    scheduler_info = {
        "installed": False,
        "status": "Unknown",
        "lastRun": "",
        "nextRun": "",
        "lastResult": "",
    }
    try:
        proc = subprocess.run(
            ["schtasks", "/Query", "/TN", r"\AISpecLab-AutoShorts", "/FO", "LIST", "/V"],
            capture_output=True,
            text=True,
            timeout=6,
        )
        if proc.returncode == 0:
            scheduler_info["installed"] = True
            for line in proc.stdout.splitlines():
                if ":" not in line:
                    continue
                k, v = line.split(":", 1)
                k = k.strip().lower()
                v = v.strip()
                if k == "status":
                    scheduler_info["status"] = v
                elif k == "last run time":
                    scheduler_info["lastRun"] = v
                elif k == "next run time":
                    scheduler_info["nextRun"] = v
                elif k == "last result":
                    scheduler_info["lastResult"] = v
    except Exception:
        pass

    ap_cfg = auto_mod.load_config()
    history = load_upload_history()
    upcoming = []
    published_recent = []
    for item in history:
        pub = item.get("publishAt", "")
        title = item.get("title", "")
        vid = item.get("videoId", "")
        if pub:
            try:
                pub_dt = dt.datetime.fromisoformat(pub.replace("Z", "+00:00")).astimezone(kst)
                entry = {
                    "videoId": vid,
                    "title": title,
                    "kstTime": pub_dt.strftime("%Y-%m-%d %H:%M KST"),
                    "studioUrl": item.get("studioEditUrl", ""),
                    "watchUrl": item.get("watchUrl", ""),
                }
                if pub_dt > now_kst:
                    upcoming.append(entry)
                else:
                    published_recent.append(entry)
            except Exception:
                pass
    upcoming.sort(key=lambda x: x["kstTime"])
    published_recent.sort(key=lambda x: x["kstTime"], reverse=True)

    def read_last_synced(rel: str) -> str:
        fp = ROOT / rel
        if not fp.exists():
            return "-"
        try:
            obj = json.loads(fp.read_text(encoding="utf-8"))
            return str(obj.get("lastSynced", "-"))
        except Exception:
            return "-"

    promo_pack = load_promo_pack()
    promo_tracker = load_promo_tracker()
    promo_total = len(promo_pack.get("channels") or [])
    promo_done = sum(1 for c in (promo_pack.get("channels") or []) if promo_tracker.get(c["id"]))

    # Detect newly released Big-6 frontier models (cached live HF Orgs + OpenRouter scan, 10m TTL)
    radar_data = RADAR_CACHE.get("data")
    if not radar_data or (time.time() - float(RADAR_CACHE.get("ts") or 0.0)) > 600:
        try:
            radar_data = sched_mod.scan_big6_frontier_radar()
            RADAR_CACHE["ts"] = time.time()
            RADAR_CACHE["data"] = radar_data
        except Exception:
            radar_data = {"checkedAt": "-", "combined": [], "totalUntracked": 0, "radarTask": {"installed": False, "status": "미등록", "nextRun": "-"}}
    untracked_frontier: list[dict] = list((radar_data or {}).get("combined") or [])

    return {
        "checkedAt": now_kst.strftime("%Y-%m-%d %H:%M:%S KST"),
        "github": {
            "error": gh_error,
            "dailyNews": latest_workflow("Daily AI News"),
            "frontierRadar": latest_workflow("Frontier AI Lab Radar"),
            "weeklySync": latest_workflow("Weekly AI Data"),
            "indexNow": latest_workflow("IndexNow"),
            "openPrs": open_prs,
        },
        "dataFreshness": {
            "news": read_last_synced("src/data/news.json"),
            "trends": read_last_synced("src/data/trends.json"),
            "rankings": read_last_synced("src/data/rankings.json"),
            "hardwareRoi": read_last_synced("src/data/hardware-roi.json"),
        },
        "untrackedFrontier": untracked_frontier[:8],
        "radar": radar_data,
        "scheduler": scheduler_info,
        "autopilot": ap_cfg,
        "youtube": {
            "upcomingScheduled": upcoming,
            "publishedRecent": published_recent[:5],
            "totalUploaded": len(history),
        },
        "promo": {"done": promo_done, "total": promo_total},
    }


def count_uploads_today_kst(history: list[dict]) -> int:
    kst = dt.timezone(dt.timedelta(hours=9))
    today_kst = dt.datetime.now(kst).strftime("%Y-%m-%d")
    count = 0
    for item in history:
        ts = item.get("uploadedAt", "")
        if not ts:
            continue
        try:
            parsed = dt.datetime.fromisoformat(ts.replace("Z", "+00:00")).astimezone(kst)
            if parsed.strftime("%Y-%m-%d") == today_kst:
                count += 1
        except Exception:
            pass
    return count


def save_sidecar_file(mp4_path: Path, title: str, description: str, comment: str) -> Path:
    sidecar = mp4_path.with_name(f"{mp4_path.stem}-upload.txt")
    content = (
        f"TITLE:\n{title.strip()}\n\n"
        f"DESCRIPTION:\n{description.strip()}\n\n"
        f"PINNED COMMENT:\n{comment.strip()}\n"
    )
    sidecar.write_text(content, encoding="utf-8")
    return sidecar


def list_rendered_videos(history: list[dict]) -> list[dict]:
    VIDEOS_DIR.mkdir(parents=True, exist_ok=True)
    by_name: dict[str, list[dict]] = {}
    for entry in history:
        fname = Path(entry.get("file", "")).name
        if fname:
            by_name.setdefault(fname, []).append(entry)

    qa_reports = qa_mod.load_qa_reports()
    videos: list[dict] = []
    for mp4 in sorted(VIDEOS_DIR.glob("*.mp4"), key=lambda p: p.stat().st_mtime, reverse=True):
        if not SAFE_FILENAME_RE.match(mp4.name):
            continue
        st = mp4.stat()
        meta = yt_mod.parse_upload_sidecar(mp4)
        tags = yt_mod.extract_tags(meta["title"], meta["description"])
        hist = by_name.get(mp4.name, [])
        latest = hist[0] if hist else None
        status = "pending"
        if latest:
            if latest.get("publishAt"):
                status = "scheduled"
            else:
                status = latest.get("privacyStatus", "uploaded")

        is_bridge = mp4.stem.startswith("bridge-")
        qa_rep = qa_reports.get(mp4.name)
        if qa_rep and qa_rep.get("mtime") != round(st.st_mtime, 2):
            qa_rep = None
        videos.append(
            {
                "filename": mp4.name,
                "stem": mp4.stem,
                "sizeMB": round(st.st_size / (1024 * 1024), 2),
                "modifiedAt": dt.datetime.fromtimestamp(st.st_mtime, tz=dt.timezone(dt.timedelta(hours=9))).strftime(
                    "%Y-%m-%d %H:%M KST"
                ),
                "isBridge": is_bridge,
                "aspect": "16:9" if is_bridge else "9:16",
                "lang": "en" if mp4.stem.endswith("-en") else "ko",
                "title": meta["title"],
                "description": meta["description"],
                "comment": meta["comment"],
                "tags": tags,
                "sidecarExists": bool(meta["sidecar"]),
                "status": status,
                "latestUpload": latest,
                "uploadCount": len(hist),
                "qa": qa_rep,
            }
        )
    return videos


def list_script_queue(rendered_stems: set[str]) -> list[dict]:
    if not PACK_PATH.exists():
        return []
    try:
        pack = json.loads(PACK_PATH.read_text(encoding="utf-8"))
    except Exception:
        return []
    items = (pack.get("scripts") or pack.get("items") or []) if isinstance(pack, dict) else (pack if isinstance(pack, list) else [])
    queue: list[dict] = []
    for it in items:
        sid = str(it.get("id", "")).strip()
        if not sid or not SAFE_SCRIPT_ID_RE.match(sid):
            continue
        queue.append(
            {
                "id": sid,
                "lang": it.get("lang", "ko"),
                "title": it.get("title", sid),
                "category": it.get("archetype") or it.get("category") or "shorts",
                "targetDurationSec": it.get("durationSec") or it.get("targetDurationSec") or 32,
                "hook": it.get("hook", ""),
                "isRendered": sid in rendered_stems,
                "mp4Filename": f"{sid}.mp4",
            }
        )
    return queue


def get_monthly_api_usage() -> dict:
    usage_path = ROOT / "shorts-assets" / ".veo-usage.json"
    ym = time.strftime("%Y-%m")
    data = {"month": ym, "count": 0, "nb3Count": 0, "estimatedUsd": 0.0}
    if usage_path.exists():
        try:
            loaded = json.loads(usage_path.read_text(encoding="utf-8"))
            if loaded.get("month") == ym:
                data.update(loaded)
        except Exception:
            pass
    omni_c = int(data.get("count", 0))
    nb3_c = int(data.get("nb3Count", 0))
    est_usd = round(max(float(data.get("estimatedUsd", 0.0)), omni_c * 0.278 + nb3_c * 0.0336), 2)
    return {
        "month": ym,
        "omniClips": omni_c,
        "nb3Images": nb3_c,
        "estimatedUsd": est_usd,
        "estimatedKrw": int(round(est_usd * 1390)),
        "monthlyCreditUsd": 10.0,
    }


def get_auth_status(verify_live: bool = False) -> dict:
    secret_file = yt_mod.find_client_secret_file()
    token_exists = yt_mod.TOKEN_PATH.exists()
    if verify_live and token_exists:
        try:
            yt = yt_mod.get_youtube_service()
            info = yt_mod.verify_connected_channel(yt)
            CHANNEL_CACHE["checked"] = True
            CHANNEL_CACHE["info"] = info
            CHANNEL_CACHE["error"] = ""
        except Exception as exc:
            CHANNEL_CACHE["checked"] = True
            CHANNEL_CACHE["info"] = None
            CHANNEL_CACHE["error"] = str(exc)

    history = load_upload_history()
    return {
        "clientSecretFound": bool(secret_file),
        "tokenFound": token_exists,
        "channel": CHANNEL_CACHE["info"],
        "channelChecked": bool(CHANNEL_CACHE["checked"]),
        "channelError": str(CHANNEL_CACHE["error"]),
        "expectedChannelId": yt_mod.EXPECTED_CHANNEL_ID,
        "dailyUploadedToday": count_uploads_today_kst(history),
        "dailyQuotaCap": 6,
        "apiUsage": get_monthly_api_usage(),
    }


def start_background_job(job_type: str, label: str, cmd: list[str]) -> dict:
    with JOBS_LOCK:
        for existing in JOBS.values():
            if existing["status"] == "running":
                raise RuntimeError(f"이미 실행 중인 작업이 있습니다: {existing['label']}")
        job_id = f"{job_type}-{int(time.time())}"
        job = {
            "id": job_id,
            "type": job_type,
            "label": label,
            "status": "running",
            "startedAt": dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).strftime("%H:%M:%S"),
            "finishedAt": "",
            "exitCode": None,
            "logs": [f"[start] {label}"],
        }
        JOBS[job_id] = job

    def _runner():
        env = os.environ.copy()
        env["PYTHONIOENCODING"] = "utf-8"
        try:
            proc = subprocess.Popen(
                cmd,
                cwd=str(ROOT),
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                encoding="utf-8",
                errors="replace",
                env=env,
            )
            assert proc.stdout is not None
            for raw_line in proc.stdout:
                line = raw_line.rstrip()
                if not line:
                    continue
                with JOBS_LOCK:
                    job["logs"].append(line)
                    if len(job["logs"]) > 200:
                        job["logs"] = job["logs"][-200:]
            rc = proc.wait()
            with JOBS_LOCK:
                job["exitCode"] = rc
                job["status"] = "done" if rc == 0 else "failed"
                job["finishedAt"] = dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).strftime("%H:%M:%S")
        except Exception as exc:
            with JOBS_LOCK:
                job["logs"].append(f"[ERROR] {exc}")
                job["exitCode"] = -1
                job["status"] = "failed"
                job["finishedAt"] = dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).strftime("%H:%M:%S")

    threading.Thread(target=_runner, daemon=True).start()
    return job


def friendly_youtube_error(err: Exception) -> str:
    msg = str(err)
    lower = msg.lower()
    if "uploadlimitexceeded" in lower:
        return "유튜브 일일 업로드 한도(신규 채널 제한)에 도달했습니다. 내일 다시 시도하거나 YouTube Studio에서 전화번호 중급 기능 인증을 완료해 주세요."
    if "quotaexceeded" in lower:
        return "오늘 YouTube Data API 무료 할당량(10,000유닛 · 약 6편)을 모두 사용했습니다. 태평양 표준시 자정(한국시간 오후 4~5시)에 자동 초기화됩니다."
    if "invalid_grant" in lower or "token has been expired or revoked" in lower:
        return "YouTube OAuth 토큰이 만료되었습니다. 터미널에서 `upload_youtube.py --auth-only --reauth`로 재인증해 주세요."
    return msg


DASHBOARD_HTML = r"""<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>AISpecLab · Local Creator Studio</title>
<style>
  :root {
    --bg: #070d1a;
    --panel: #0f172a;
    --panel-2: #162038;
    --border: #233252;
    --text: #f8fafc;
    --muted: #94a3b8;
    --blue: #2563eb;
    --blue-hi: #3b82f6;
    --green: #10b981;
    --amber: #f59e0b;
    --red: #ef4444;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Pretendard", -apple-system, BlinkMacSystemFont, "Segoe UI", "Malgun Gothic", sans-serif;
    background: radial-gradient(circle at 10% 0%, #132145 0%, var(--bg) 52%);
    color: var(--text);
    min-height: 100vh;
  }
  header {
    position: sticky; top: 0; z-index: 30;
    display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
    padding: 14px 24px;
    background: rgba(7, 13, 26, 0.9);
    backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--border);
  }
  .brand { display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 18px; letter-spacing: -0.02em; }
  .brand-badge {
    width: 34px; height: 34px; border-radius: 10px;
    background: linear-gradient(135deg, var(--blue), #1d4ed8);
    display: grid; place-items: center; font-size: 17px; box-shadow: 0 4px 16px rgba(37,99,235,0.4);
  }
  .pill {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 700;
    border: 1px solid var(--border); background: var(--panel);
  }
  .pill.ok { border-color: rgba(16,185,129,0.45); color: #6ee7b7; background: rgba(16,185,129,0.12); }
  .pill.warn { border-color: rgba(245,158,11,0.45); color: #fcd34d; background: rgba(245,158,11,0.12); }
  .pill.blue { border-color: rgba(59,130,246,0.45); color: #93c5fd; background: rgba(37,99,235,0.16); }
  .header-right { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  button {
    cursor: pointer; border: none; font-family: inherit; font-weight: 700;
    border-radius: 10px; transition: all 0.15s ease;
  }
  button:disabled { opacity: 0.45; cursor: not-allowed; }
  .btn-ghost {
    padding: 8px 13px; font-size: 12px; color: var(--text);
    background: var(--panel-2); border: 1px solid var(--border);
  }
  .btn-ghost:hover:not(:disabled) { border-color: var(--blue-hi); background: #1e2d4d; }
  .btn-primary {
    padding: 13px 20px; font-size: 15px; color: #fff;
    background: linear-gradient(135deg, var(--green), #059669);
    box-shadow: 0 8px 24px rgba(16,185,129,0.3);
  }
  .btn-primary:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.07); }
  .btn-blue {
    padding: 10px 16px; font-size: 13px; color: #fff;
    background: linear-gradient(135deg, var(--blue), #1d4ed8);
  }
  .btn-blue:hover:not(:disabled) { filter: brightness(1.08); }

  .layout {
    display: grid;
    grid-template-columns: 330px 1fr;
    gap: 20px;
    max-width: 1520px;
    margin: 0 auto;
    padding: 20px 24px 40px;
  }
  @media (max-width: 1080px) {
    .layout { grid-template-columns: 1fr; }
  }
  .card {
    background: rgba(15, 23, 42, 0.92);
    border: 1px solid var(--border);
    border-radius: 18px;
    padding: 18px;
  }
  .tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 14px; }
  .tab {
    padding: 9px 10px; font-size: 13px; border-radius: 10px;
    background: var(--panel-2); color: var(--muted); border: 1px solid transparent;
  }
  .tab.active { background: rgba(37,99,235,0.22); color: #fff; border-color: rgba(59,130,246,0.55); }
  .list { display: flex; flex-direction: column; gap: 8px; max-height: calc(100vh - 210px); overflow-y: auto; padding-right: 4px; }
  .item {
    text-align: left; width: 100%; padding: 12px; border-radius: 12px;
    background: var(--panel-2); border: 1px solid var(--border); color: var(--text);
  }
  .item:hover { border-color: #3b82f6; }
  .item.selected { border-color: #3b82f6; background: rgba(37,99,235,0.2); box-shadow: inset 0 0 0 1px rgba(59,130,246,0.4); }
  .item-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 6px; }
  .item-title { font-size: 13px; font-weight: 700; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .item-sub { font-size: 11px; color: var(--muted); margin-top: 6px; display: flex; justify-content: space-between; }
  .badge { font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 999px; }
  .b-pending { background: rgba(245,158,11,0.18); color: #fcd34d; }
  .b-public { background: rgba(16,185,129,0.2); color: #6ee7b7; }
  .b-scheduled { background: rgba(59,130,246,0.22); color: #93c5fd; }
  .b-unlisted, .b-private { background: rgba(148,163,184,0.2); color: #cbd5e1; }
  .b-aspect { background: rgba(255,255,255,0.08); color: #e2e8f0; }

  .workspace { display: grid; grid-template-columns: 380px 1fr; gap: 20px; align-items: start; }
  @media (max-width: 1260px) { .workspace { grid-template-columns: 1fr; } }

  .player-shell {
    background: #020617; border-radius: 16px; border: 1px solid var(--border);
    overflow: hidden; display: flex; flex-direction: column; align-items: center;
  }
  .player-shell video { width: 100%; max-height: 620px; background: #000; display: block; }
  .player-meta {
    width: 100%; padding: 12px 14px; font-size: 12px; color: var(--muted);
    display: flex; justify-content: space-between; border-top: 1px solid var(--border);
  }
  .checklist {
    margin-top: 12px; padding: 12px 14px; border-radius: 12px;
    background: rgba(16,185,129,0.08); border: 1px solid rgba(16,185,129,0.28);
    font-size: 12px;
  }
  .checklist label { display: flex; align-items: center; gap: 8px; margin-top: 7px; cursor: pointer; color: #e2e8f0; }
  .checklist input[type="checkbox"] { accent-color: var(--green); width: 15px; height: 15px; }

  .field { margin-bottom: 14px; }
  .field-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; font-size: 12px; font-weight: 700; color: #cbd5e1; }
  input[type="text"], input[type="datetime-local"], textarea {
    width: 100%; border-radius: 11px; border: 1px solid var(--border);
    background: #081022; color: var(--text); padding: 10px 12px;
    font-family: inherit; font-size: 13px; line-height: 1.5; outline: none;
  }
  input:focus, textarea:focus { border-color: var(--blue-hi); box-shadow: 0 0 0 3px rgba(37,99,235,0.18); }
  textarea { resize: vertical; }

  .publish-box {
    margin-top: 16px; padding: 16px; border-radius: 14px;
    background: linear-gradient(180deg, rgba(37,99,235,0.12), rgba(16,185,129,0.08));
    border: 1px solid rgba(59,130,246,0.35);
  }
  .mode-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 10px 0 12px; }
  .mode-btn {
    padding: 10px 8px; font-size: 12px; border-radius: 10px;
    background: var(--panel); color: var(--muted); border: 1px solid var(--border);
  }
  .mode-btn.active { background: rgba(37,99,235,0.28); color: #fff; border-color: var(--blue-hi); }
  .tier-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 6px; }
  .tier-btn {
    padding: 8px 6px; font-size: 11px; line-height: 1.3; border-radius: 10px;
    background: #111c36; color: var(--muted); border: 1px solid #334155; text-align: center;
  }
  .tier-btn.active { background: rgba(16,185,129,0.22); color: #fff; border-color: var(--green); box-shadow: inset 0 0 0 1px rgba(16,185,129,0.45); }

  .alert {
    margin-top: 12px; padding: 12px 14px; border-radius: 12px; font-size: 13px; line-height: 1.5;
    display: none;
  }
  .alert.show { display: block; }
  .alert.ok { background: rgba(16,185,129,0.14); border: 1px solid rgba(16,185,129,0.45); color: #a7f3d0; }
  .alert.err { background: rgba(239,68,68,0.14); border: 1px solid rgba(239,68,68,0.45); color: #fecaca; }
  .alert a { color: #93c5fd; font-weight: 700; }

  .job-box {
    margin-top: 14px; padding: 12px 14px; border-radius: 12px;
    background: #040812; border: 1px solid var(--border);
    font-family: ui-monospace, Consolas, monospace; font-size: 11px;
    color: #93c5fd; max-height: 190px; overflow-y: auto; white-space: pre-wrap;
    display: none;
  }
  .job-box.show { display: block; }
  .history-card {
    margin-top: 14px; padding: 12px 14px; border-radius: 12px;
    background: rgba(30,41,59,0.55); border: 1px solid var(--border); font-size: 12px;
  }
  .history-card a { color: #60a5fa; text-decoration: none; font-weight: 700; }
  .history-card a:hover { text-decoration: underline; }
  .promo-wrap { max-width: 1280px; margin: 0 auto; padding: 20px; display: none; }
  .promo-wrap.show { display: block; }
  .promo-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(460px, 1fr)); gap: 16px; margin-top: 16px; }
  @media (max-width: 600px) { .promo-grid { grid-template-columns: 1fr; } }
  .promo-card { background: var(--panel); border: 1px solid var(--border); border-radius: 16px; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  .promo-card.done { border-color: rgba(16,185,129,0.55); background: rgba(16,185,129,0.06); }
  .promo-pre { background: #070e1d; border: 1px solid var(--border); border-radius: 10px; padding: 10px; font-size: 12px; color: #cbd5e1; white-space: pre-wrap; max-height: 180px; overflow-y: auto; line-height: 1.5; }
  .promo-filter-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  .pipe-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; margin-top: 16px; }
  .pipe-stage { background: #0a1326; border: 1px solid var(--border); border-radius: 14px; padding: 14px; display: flex; flex-direction: column; gap: 8px; }
  .pipe-stage.ok { border-color: rgba(16,185,129,0.5); }
  .pipe-stage.warn { border-color: rgba(245,158,11,0.6); }
  .pipe-arrow { font-size: 11px; color: #60a5fa; font-weight: 800; }
</style>
</head>
<body>
<header>
  <div class="brand">
    <div class="brand-badge">⚡</div>
    <div>
      <div>AISpecLab <span style="color:#60a5fa">Creator Studio</span></div>
      <div style="font-size:11px;color:var(--muted);font-weight:500;">100% 로컬 승인 &amp; YouTube API + 글로벌 무료 홍보 대시보드 (127.0.0.1)</div>
    </div>
  </div>
  <div class="header-right">
    <button id="btnViewStudio" class="btn-primary" style="padding:8px 13px;font-size:12px;">🎬 쇼츠 스튜디오</button>
    <button id="btnViewTraffic" class="btn-ghost" style="padding:8px 13px;font-size:12px;border-color:rgba(56,189,248,0.55);color:#7dd3fc;">📈 유입·성장 리포트</button>
    <button id="btnViewPipeline" class="btn-ghost" style="padding:8px 13px;font-size:12px;border-color:rgba(96,165,250,0.5);color:#93c5fd;">⚙️ 전체 자동화 현황</button>
    <button id="btnViewFeedback" class="btn-ghost" style="padding:8px 13px;font-size:12px;border-color:rgba(245,158,11,0.55);color:#fcd34d;">💬 피드백·댓글 (<span id="cntFeedbackBadge">0</span>)</button>
    <button id="btnViewPromo" class="btn-ghost" style="padding:8px 13px;font-size:12px;border-color:rgba(16,185,129,0.5);color:#6ee7b7;">🌍 글로벌 무료 홍보</button>
    <span id="authPill" class="pill warn">YouTube API 확인 중...</span>
    <span id="quotaPill" class="pill blue">오늘 업로드 0 / 6편</span>
    <span id="creditPill" class="pill ok">💳 이번 달 API $0.00 / $10</span>
    <button id="btnCheckAuth" class="btn-ghost">🔍 채널 연결 확인</button>
    <button id="btnRefreshScripts" class="btn-ghost">🔄 최신 대본 새로고침</button>
    <button id="btnReload" class="btn-ghost">↻ 목록 새로고침</button>
  </div>
</header>

<section id="trafficView" class="promo-wrap">
  <div class="card">
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
      <div>
        <h2 style="margin:0;font-size:20px;">📈 AISpecLab 사이트 유입·SNS 성장 자동 리포트</h2>
        <div id="trafficMeta" style="font-size:12px;color:var(--muted);margin-top:4px;">실시간 익명 유입·채널별 UTM·YouTube/Bluesky 성과 집계 중...</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button id="btnRefreshTraffic" class="btn-primary" style="padding:8px 13px;font-size:12px;">🔄 지금 새로 집계</button>
        <button id="btnNotifyTraffic" class="btn-ghost" style="padding:8px 13px;font-size:12px;border-color:rgba(16,185,129,0.55);color:#6ee7b7;">📲 텔레그램으로 리포트 보내기</button>
      </div>
    </div>
    <div id="trafficAlert" class="alert"></div>
    <div id="trafficKpis" class="pipe-grid" style="margin-top:14px;"></div>
    <div id="trafficChart" style="margin-top:16px;padding:14px;border-radius:12px;background:#081022;border:1px solid var(--border);"></div>
    <div id="trafficTables" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;margin-top:16px;"></div>
  </div>
</section>

<section id="pipelineView" class="promo-wrap">
  <div class="card">
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
      <div>
        <h2 style="margin:0;font-size:20px;">⚙️ AISpecLab 전체 자동화 파이프라인 실시간 현황</h2>
        <div id="pipeCheckedAt" style="font-size:12px;color:var(--muted);margin-top:4px;">실시간 상태 조회 중...</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button id="btnScanRadar" class="btn-primary" style="padding:8px 13px;font-size:12px;background:#7c3aed;">🛰️ 빅6 신모델 레이더 지금 스캔</button>
        <button id="btnRefreshPipeline" class="btn-primary" style="padding:8px 13px;font-size:12px;">🔄 전체 현황 새로고침</button>
        <a href="https://github.com/imaro0523-byte/aifitcheck/pulls" target="_blank" rel="noopener noreferrer" class="btn-ghost" style="text-decoration:none;padding:8px 13px;font-size:12px;">🔀 GitHub 자동 PR 확인 ↗</a>
        <a href="https://github.com/imaro0523-byte/aifitcheck/actions" target="_blank" rel="noopener noreferrer" class="btn-ghost" style="text-decoration:none;padding:8px 13px;font-size:12px;">⚡ GitHub Actions 로그 ↗</a>
      </div>
    </div>

    <div id="pipePrBanner" class="alert"></div>
    <div id="pipeStages" class="pipe-grid"></div>

    <div class="pipe-stage" style="margin-top:18px;border-color:rgba(59,130,246,0.45);">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">
        <div>
          <div style="font-size:15px;font-weight:800;color:#93c5fd;">📅 시일별 남은 런칭·확산 일정 &amp; 매일 10:00 자동 알림</div>
          <div id="schedMeta" style="font-size:12px;color:var(--muted);margin-top:3px;">일정 불러오는 중...</div>
        </div>
        <button id="btnRunDailyCheck" class="btn-primary" style="padding:7px 12px;font-size:12px;">⚡ 지금 데일리 자동 점검 실행 (피드백+IndexNow)</button>
      </div>
      <div id="schedAlert" class="alert"></div>
      <div id="schedList" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:10px;margin-top:10px;"></div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;margin-top:18px;">
      <div class="pipe-stage">
        <div style="font-size:14px;font-weight:800;color:#93c5fd;">📅 YouTube 쇼츠 자동 예약 큐 (선예약)</div>
        <div id="pipeUpcomingList" style="font-size:12px;line-height:1.6;color:#e2e8f0;"></div>
      </div>
      <div class="pipe-stage">
        <div style="font-size:14px;font-weight:800;color:#6ee7b7;">✅ 최근 자동 공개 완료된 쇼츠</div>
        <div id="pipePublishedList" style="font-size:12px;line-height:1.6;color:#cbd5e1;"></div>
      </div>
    </div>
  </div>
</section>

<section id="feedbackView" class="promo-wrap">
  <div class="card">
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
      <div>
        <h2 style="margin:0;font-size:20px;">💬 댓글·문의 팩트체크 &amp; 따뜻한 대댓글 승인 허브</h2>
        <div id="fbSyncMeta" style="font-size:12px;color:var(--muted);margin-top:4px;">YouTube 댓글 · 웹앱 문의(GitHub) · Dev.to 댓글을 자동 수집하고 사실/가치 판별 후 승인 받아 반영합니다.</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <button id="btnSyncFeedback" class="btn-primary" style="padding:8px 13px;font-size:12px;">🔄 새 댓글·문의 수집 &amp; AI 판별</button>
      </div>
    </div>

    <div id="fbSourcePills" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;"></div>
    <div id="fbLaunchedBar" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;padding:10px 12px;border-radius:12px;background:rgba(15,23,42,0.7);border:1px solid var(--border);align-items:center;"></div>
    <div id="fbAlert" class="alert"></div>

    <!-- External Platform Comment Import & Humble Reply Triage -->
    <div style="margin-top:14px;padding:12px 14px;border-radius:12px;background:#0a1326;border:1px solid rgba(59,130,246,0.32);">
      <div style="font-size:12px;font-weight:800;color:#93c5fd;">📥 외부 채널(Product Hunt · Medium · AlternativeTo · Reddit · 이메일 등) 댓글 붙여넣기 → 팩트 판별 &amp; 대댓글 작성</div>
      <div style="display:grid;grid-template-columns:160px 140px 1fr;gap:8px;margin-top:8px;">
        <select id="selFbSource" style="border-radius:10px;border:1px solid var(--border);background:#081022;color:var(--text);padding:8px 10px;font-size:12px;">
          <option value="Product Hunt">Product Hunt</option>
          <option value="Medium">Medium</option>
          <option value="AlternativeTo">AlternativeTo</option>
          <option value="Reddit">Reddit</option>
          <option value="Uneed / SaaSHub / BetaList">Uneed / SaaSHub / BetaList</option>
          <option value="GeekNews">GeekNews</option>
          <option value="이메일 / 기타">이메일 / 기타</option>
        </select>
        <input id="inpFbAuthor" type="text" placeholder="작성자 (선택)" />
        <input id="inpFbUrl" type="text" placeholder="원문 댓글 링크 URL (선택)" />
      </div>
      <div style="display:flex;gap:8px;margin-top:8px;">
        <input id="inpFbTest" type="text" placeholder="들어온 댓글·문의·오류 제보 내용을 붙여넣어 주세요..." style="flex:1;" />
        <button id="btnFbImport" class="btn-primary" style="white-space:nowrap;padding:8px 12px;font-size:12px;">📥 인박스 저장 &amp; 판별</button>
        <button id="btnFbTest" class="btn-ghost" style="white-space:nowrap;padding:8px 12px;font-size:12px;">🧪 테스트만 보기</button>
      </div>
      <div id="fbTestResult" style="margin-top:10px;display:none;font-size:12px;line-height:1.55;padding:10px;border-radius:10px;background:#070e1d;border:1px solid var(--border);"></div>
    </div>

    <div id="fbList" class="promo-grid"></div>
  </div>
</section>

<section id="promoView" class="promo-wrap">
  <div class="card">
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
      <div>
        <h2 style="margin:0;font-size:20px;">🌍 AISpecLab 글로벌 무료 홍보 허브 (0원 · 14개 핵심 채널)</h2>
        <div style="font-size:12px;color:var(--muted);margin-top:4px;">
          Hacker News · Reddit · Dev.to · Medium · Product Hunt · 무료 AI 디렉토리 · 한/일/스페인어 커뮤니티 맞춤 문구 원클릭 복사 + 진행 체크
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
        <span id="promoProgressPill" class="pill ok">완료 0 / 14</span>
        <button id="btnIndexNowPing" class="btn-primary" style="padding:8px 13px;font-size:12px;">⚡ IndexNow 글로벌 즉시 색인</button>
        <button id="btnPromoRefresh" class="btn-ghost" style="padding:8px 13px;font-size:12px;">🔄 최신 데이터로 문구 재생성</button>
      </div>
    </div>
    <div id="promoAlert" class="alert"></div>
    <div class="promo-filter-row">
      <button type="button" class="btn-ghost promo-tier-btn" data-ptier="all">전체 보기</button>
      <button type="button" class="btn-ghost promo-tier-btn" data-ptier="community">🔥 글로벌 커뮤니티 (HN·Reddit)</button>
      <button type="button" class="btn-ghost promo-tier-btn" data-ptier="syndication">📝 무료 블로그 연동 (Dev.to·Medium)</button>
      <button type="button" class="btn-ghost promo-tier-btn" data-ptier="directory">🏆 무료 디렉토리 (PH·AlternativeTo·Awesome)</button>
      <button type="button" class="btn-ghost promo-tier-btn" data-ptier="social">🐦 X·Bluesky 스레드</button>
      <button type="button" class="btn-ghost promo-tier-btn" data-ptier="regional">🌏 한·일·스페인어</button>
    </div>
    <div id="promoGrid" class="promo-grid"></div>
  </div>
</section>

<div id="studioView" class="layout">
  <aside class="card">
    <div class="tabs">
      <button id="tabVideos" class="tab active">🎥 검수 영상 (<span id="cntVideos">0</span>)</button>
      <button id="tabScripts" class="tab">📝 AI 대본 (<span id="cntScripts">0</span>)</button>
    </div>
    <div id="motionTierWrap" style="margin-bottom:12px;padding:10px;border-radius:12px;background:#0a1326;border:1px solid rgba(59,130,246,0.35);">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:11px;font-weight:800;color:#93c5fd;">🎬 V5 모션 생성 등급</span>
        <span style="font-size:10px;color:#6ee7b7;">재렌더 시 캐시 0원</span>
      </div>
      <div class="tier-row">
        <button type="button" class="tier-btn" data-tier="budget">⚡ 절약형<br/><span style="font-size:10px;opacity:0.85;">~195원</span></button>
        <button type="button" class="tier-btn active" data-tier="hybrid">🔥 하이브리드<br/><span style="font-size:10px;opacity:0.85;">~540원 ★추천</span></button>
        <button type="button" class="tier-btn" data-tier="full">👑 풀 모션<br/><span style="font-size:10px;opacity:0.85;">~1,550원</span></button>
      </div>
      <div id="tierHint" style="margin-top:7px;font-size:11px;color:#cbd5e1;line-height:1.4;">
        훅 4초 AI 실사 움직임 + 본론 3장면 NB3 + 30fps 게이지/파티클 (월 무료 크레딧 ~25편)
      </div>
    </div>
    <div id="autopilotBox" style="margin-bottom:12px;padding:10px;border-radius:12px;background:#091720;border:1px solid rgba(16,185,129,0.38);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
        <label style="display:flex;align-items:center;gap:6px;font-size:11px;font-weight:800;color:#6ee7b7;cursor:pointer;">
          <input id="chkAutoPilot" type="checkbox" checked style="accent-color:#10b981;width:14px;height:14px;" />
          🤖 미검수 자동 예약 (Auto-Pilot)
        </label>
        <button id="btnRunAutoPilot" class="btn-ghost" style="padding:4px 8px;font-size:10px;">▶ 지금 점검</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;margin-top:8px;font-size:10px;color:#94a3b8;">
        <div>유예(시간)<input id="inpGraceH" type="text" value="6" style="padding:4px 6px;font-size:11px;margin-top:2px;" /></div>
        <div>매일(KST)<input id="inpDailySlot" type="text" value="18:00" style="padding:4px 6px;font-size:11px;margin-top:2px;" /></div>
        <div>선예약(일)<input id="inpMaxAhead" type="text" value="3" style="padding:4px 6px;font-size:11px;margin-top:2px;" /></div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:7px;gap:6px;">
        <label style="display:flex;align-items:center;gap:5px;font-size:10px;color:#cbd5e1;cursor:pointer;">
          <input id="chkAutoRender" type="checkbox" checked style="accent-color:#3b82f6;" />
          대기열 비면 1편 자동생성 ($8.50가드)
        </label>
        <button id="btnSaveAutoPilot" class="btn-ghost" style="padding:4px 8px;font-size:10px;">💾 저장</button>
      </div>
      <div id="autoPilotStatus" style="margin-top:6px;font-size:10px;color:#93c5fd;line-height:1.4;">대기 중...</div>
    </div>
    <div id="videoList" class="list"></div>
    <div id="scriptList" class="list" style="display:none;"></div>
    <div id="jobBox" class="job-box"></div>
  </aside>

  <main class="card">
    <div id="emptyState" style="padding:48px 16px;text-align:center;color:var(--muted);">
      왼쪽 목록에서 검수할 영상을 선택하거나, AI 대본 탭에서 1편을 생성해 주세요.
    </div>

    <div id="editorPane" class="workspace" style="display:none;">
      <div>
        <div class="player-shell">
          <video id="videoPlayer" controls preload="metadata"></video>
          <div class="player-meta">
            <span id="metaFile">-</span>
            <span id="metaSize">-</span>
          </div>
        </div>

        <div class="checklist">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="font-weight:800;color:#6ee7b7;">🛡️ 5단계 AI 발음·품질 자체 검수</div>
            <button id="btnRunQa" class="btn-ghost" style="padding:5px 10px;font-size:11px;border-color:rgba(16,185,129,0.5);color:#6ee7b7;">🎧 오디오 직접 듣고 검수</button>
          </div>
          <div id="qaResultBox" style="margin-top:8px;font-size:11.5px;line-height:1.5;color:#cbd5e1;">
            아직 AI 자체 검수 전입니다. [오디오 직접 듣고 검수]를 누르거나 Auto-Pilot 실행 시 자동 판별됩니다.
          </div>
          <label><input type="checkbox" class="chk" /> 전문 용어 발음(브이램·모델명) 및 목소리 자연스러움 확인</label>
          <label><input type="checkbox" class="chk" /> Pretendard 자막 잘림·오탈자·도메인(aispeclab.com) 확인</label>
          <label><input type="checkbox" class="chk" /> 수치·벤치마크·무료 티어 팩트 정확성 확인</label>
        </div>

        <div id="historyBox" class="history-card" style="display:none;"></div>
      </div>

      <div>
        <div class="field">
          <div class="field-head">
            <span>제목 (Title)</span>
            <span id="titleCounter" style="color:var(--muted);">0 / 100자</span>
          </div>
          <input id="inpTitle" type="text" maxlength="100" />
        </div>

        <div class="field">
          <div class="field-head">
            <span>설명 (Description · 링크 포함)</span>
            <span style="color:var(--muted);">유튜브 설명란 그대로 발행</span>
          </div>
          <textarea id="inpDesc" rows="6"></textarea>
        </div>

        <div class="field">
          <div class="field-head">
            <span>태그 (Tags · 쉼표 구분)</span>
            <span style="color:var(--muted);">#해시태그 자동 추출</span>
          </div>
          <input id="inpTags" type="text" />
        </div>

        <div class="field">
          <div class="field-head">
            <span>첫 댓글 / 고정 댓글용 텍스트</span>
            <button id="btnCopyComment" class="btn-ghost" style="padding:4px 9px;font-size:11px;">📋 댓글 복사</button>
          </div>
          <textarea id="inpComment" rows="3"></textarea>
        </div>

        <div style="display:flex;gap:8px;justify-content:space-between;align-items:center;flex-wrap:wrap;">
          <button id="btnRerenderSelected" class="btn-blue" style="display:none;font-size:12px;padding:8px 12px;">🔁 선택한 모션 등급으로 이 영상 다시 생성</button>
          <button id="btnSaveMeta" class="btn-ghost" style="margin-left:auto;">💾 수정 내용만 저장</button>
        </div>

        <div class="publish-box">
          <div style="font-weight:800;font-size:14px;">🚀 원클릭 승인 &amp; YouTube API 발행</div>
          <div class="mode-row">
            <button class="mode-btn active" data-mode="schedule">📅 예약 발행 (추천)</button>
            <button class="mode-btn" data-mode="unlisted">🔗 일부 공개</button>
            <button class="mode-btn" data-mode="public">🌐 즉시 공개</button>
          </div>

          <div id="scheduleWrap" class="field" style="margin-bottom:10px;">
            <div class="field-head">
              <span>예약 공개 시각 (한국시간 KST)</span>
              <span style="color:#93c5fd;">기본: 내일 오후 6시 (쇼츠 황금시간대)</span>
            </div>
            <input id="inpSchedule" type="datetime-local" />
          </div>

          <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#cbd5e1;margin-bottom:14px;cursor:pointer;">
            <input id="chkAutoComment" type="checkbox" checked style="accent-color:var(--blue-hi);" />
            공개/일부공개 시 첫 댓글 자동 작성 *(예약 발행 영상은 공개 후 스튜디오에서 붙여넣기)*
          </label>

          <button id="btnPublish" class="btn-primary" style="width:100%;">✅ 승인 &amp; 유튜브 예약 발행</button>
          <div id="publishAlert" class="alert"></div>
        </div>
      </div>
    </div>
  </main>
</div>

<script>
let STATE = { auth: {}, videos: [], scripts: [] };
let SELECTED = null;
let MODE = "schedule";
let MOTION_TIER = "hybrid";
let JOB_TIMER = null;

const TIER_HINTS = {
  budget: "NB3 4장 + 6종 카메라 모션 + 30fps 파티클·게이지 (월 무료 크레딧 ~70편 · 데일리 빠른 뉴스용)",
  hybrid: "훅 4초 AI 실사 움직임 + 본론 3장면 NB3 + 30fps 게이지/파티클 (월 무료 크레딧 ~25편 · 주력 추천)",
  full: "4장면 전부 AI 실사 GIF 루프 + 30fps 게이지/파티클 (월 무료 크레딧 ~9편 · 주 1회 대형 이슈용)",
};

function setMotionTier(t) {
  MOTION_TIER = t;
  document.querySelectorAll(".tier-btn").forEach(b => b.classList.toggle("active", b.dataset.tier === t));
  const hint = document.getElementById("tierHint");
  if (hint) hint.textContent = TIER_HINTS[t] || "";
}

function defaultTomorrow1800Kst() {
  const d = new Date(Date.now() + 24 * 3600 * 1000);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T18:00`;
}

function statusBadge(s) {
  if (s === "public") return ['b-public', '공개 완료'];
  if (s === "scheduled") return ['b-scheduled', '예약 완료'];
  if (s === "unlisted") return ['b-unlisted', '일부 공개'];
  if (s === "private") return ['b-private', '비공개'];
  return ['b-pending', '검수 대기'];
}

function showAlert(el, ok, html) {
  el.className = "alert show " + (ok ? "ok" : "err");
  el.innerHTML = html;
}

async function fetchState(verifyChannel = false) {
  const res = await fetch(verifyChannel ? "/api/state?verify=1" : "/api/state");
  STATE = await res.json();
  renderHeader();
  renderLists();
  if (SELECTED) {
    const updated = STATE.videos.find(v => v.filename === SELECTED.filename);
    if (updated) selectVideo(updated, false);
  } else if (STATE.videos.length > 0) {
    selectVideo(STATE.videos[0], true);
  }
}

function renderHeader() {
  const a = STATE.auth || {};
  const pill = document.getElementById("authPill");
  if (a.tokenFound) {
    const chLabel = a.channel ? `${a.channel.title} (${a.channel.customUrl || a.channel.id})` : "OAuth 토큰 연결됨";
    pill.className = "pill ok";
    pill.textContent = `✅ ${chLabel}`;
  } else if (a.clientSecretFound) {
    pill.className = "pill warn";
    pill.textContent = "⚠️ --auth-only 최초 인증 필요";
  } else {
    pill.className = "pill warn";
    pill.textContent = "⚠️ shorts-secrets JSON 미설정";
  }
  document.getElementById("quotaPill").textContent = `오늘 API 업로드 ${a.dailyUploadedToday ?? 0} / ${a.dailyQuotaCap ?? 6}편`;
  const u = a.apiUsage || {};
  document.getElementById("creditPill").textContent = `💳 월 API ~$${(u.estimatedUsd ?? 0).toFixed(2)} / $${(u.monthlyCreditUsd ?? 10).toFixed(0)} (약 ${(u.estimatedKrw ?? 0).toLocaleString()}원)`;
  document.getElementById("cntVideos").textContent = STATE.videos.length;
  document.getElementById("cntScripts").textContent = STATE.scripts.length;
  const ap = STATE.autopilot || {};
  const chkAp = document.getElementById("chkAutoPilot");
  if (chkAp) {
    chkAp.checked = ap.enabled !== false;
    document.getElementById("inpGraceH").value = ap.graceHours ?? 6;
    document.getElementById("inpDailySlot").value = ap.dailySlotKst || "18:00";
    document.getElementById("inpMaxAhead").value = ap.maxScheduledAhead ?? 3;
    document.getElementById("chkAutoRender").checked = ap.autoRenderWhenLow !== false;
    document.getElementById("autoPilotStatus").textContent = ap.lastRunAt
      ? `최근: ${ap.lastRunAt} · ${ap.lastSummary || "정상"}`
      : "Windows 매시간 + 대시보드 30분 주기 자동 감시 활성화됨";
  }
}

function renderLists() {
  const vList = document.getElementById("videoList");
  vList.innerHTML = "";
  for (const v of STATE.videos) {
    const [cls, label] = statusBadge(v.status);
    const qaTag = v.qa
      ? (v.qa.passed
          ? `<span class="badge b-public">🛡️ 발음 ${v.qa.pronunciationScore}점</span>`
          : `<span class="badge b-pending">⚠️ 발음 보류</span>`)
      : '';
    const btn = document.createElement("button");
    btn.className = "item" + (SELECTED && SELECTED.filename === v.filename ? " selected" : "");
    btn.innerHTML = `
      <div class="item-top">
        <span class="badge ${cls}">${label}</span>
        <div style="display:flex;gap:4px;align-items:center;">${qaTag}<span class="badge b-aspect">${v.aspect} · ${v.lang.toUpperCase()}</span></div>
      </div>
      <div class="item-title">${escapeHtml(v.title)}</div>
      <div class="item-sub">
        <span>${escapeHtml(v.filename)}</span>
        <span>${v.sizeMB} MB</span>
      </div>
    `;
    btn.onclick = () => selectVideo(v, true);
    vList.appendChild(btn);
  }

  const sList = document.getElementById("scriptList");
  sList.innerHTML = "";
  for (const s of STATE.scripts) {
    const div = document.createElement("div");
    div.className = "item";
    div.style.cursor = "default";
    div.innerHTML = `
      <div class="item-top">
        <span class="badge ${s.isRendered ? 'b-public' : 'b-pending'}">${s.isRendered ? '렌더링됨' : '미생성'}</span>
        <span class="badge b-aspect">${s.lang.toUpperCase()} · ~${s.targetDurationSec}s</span>
      </div>
      <div class="item-title">${escapeHtml(s.title)}</div>
      <div style="margin-top:8px;display:flex;justify-content:space-between;align-items:center;gap:6px;">
        <span style="font-size:11px;color:var(--muted);">${escapeHtml(s.id)}</span>
        <button class="btn-blue" style="padding:6px 10px;font-size:11px;" onclick="triggerRender('${s.id}')">
          ${s.isRendered ? '🔁 V5 재렌더' : '🎬 V5 1편 생성'}
        </button>
      </div>
    `;
    sList.appendChild(div);
  }
}

function selectVideo(v, reloadVideo) {
  SELECTED = v;
  document.getElementById("emptyState").style.display = "none";
  document.getElementById("editorPane").style.display = "grid";
  renderLists();

  if (reloadVideo) {
    const player = document.getElementById("videoPlayer");
    player.src = `/media/${encodeURIComponent(v.filename)}?t=${Date.now()}`;
    document.querySelectorAll(".chk").forEach(c => c.checked = false);
    document.getElementById("publishAlert").className = "alert";
  }
  document.getElementById("metaFile").textContent = `${v.filename} (${v.aspect})`;
  document.getElementById("metaSize").textContent = `${v.sizeMB} MB · ${v.modifiedAt}`;
  document.getElementById("inpTitle").value = v.title;
  document.getElementById("inpDesc").value = v.description;
  document.getElementById("inpTags").value = (v.tags || []).join(", ");
  document.getElementById("inpComment").value = v.comment;
  updateTitleCounter();

  const hasScript = STATE.scripts.some(s => s.id === v.stem);
  const btnRe = document.getElementById("btnRerenderSelected");
  if (btnRe) btnRe.style.display = hasScript ? "inline-flex" : "none";

  renderQaBox(v.qa);

  const hBox = document.getElementById("historyBox");
  if (v.latestUpload) {
    const u = v.latestUpload;
    hBox.style.display = "block";
    hBox.innerHTML = `
      <div style="font-weight:800;margin-bottom:6px;color:#93c5fd;">📌 최근 YouTube API 업로드 이력 (${v.uploadCount}회)</div>
      <div>상태: <b>${escapeHtml(u.privacyStatus)}</b> ${u.publishAt ? `· 예약 UTC: ${escapeHtml(u.publishAt)}` : ''}</div>
      <div style="margin-top:6px;display:flex;gap:12px;flex-wrap:wrap;">
        <a href="${escapeHtml(u.watchUrl)}" target="_blank">▶ YouTube에서 보기</a>
        <a href="${escapeHtml(u.studioEditUrl)}" target="_blank">⚙️ Studio 5초 편집 (관련동영상 연결)</a>
      </div>
    `;
  } else {
    hBox.style.display = "none";
  }
}

function renderQaBox(qa) {
  const box = document.getElementById("qaResultBox");
  if (!box) return;
  if (!qa) {
    box.innerHTML = `<span style="color:#94a3b8;">아직 AI 자체 검수 기록 없음 · [🎧 오디오 직접 듣고 검수] 클릭 또는 Auto-Pilot 자동 실행 시 발음·음질·메타를 판별합니다.</span>`;
    return;
  }
  const color = qa.passed ? "#6ee7b7" : "#fcd34d";
  const badge = qa.passed ? "✅ 자체검수 통과 (즉시 공개 가능)" : "⚠️ 자체검수 보류 (발음·품질 재확인 필요)";
  const mis = (qa.mispronouncedTerms || []).length
    ? `<div style="color:#fca5a5;margin-top:4px;">❌ 발음 오류 의심: ${escapeHtml(qa.mispronouncedTerms.join(", "))}</div>`
    : "";
  const blk = (qa.blockingReasons || []).length
    ? `<div style="color:#fde68a;margin-top:4px;">보류 사유: ${escapeHtml(qa.blockingReasons.join(" | "))}</div>`
    : "";
  box.innerHTML = `
    <div style="font-weight:800;color:${color};">${badge}</div>
    <div style="margin-top:4px;color:#e2e8f0;">발음 <b>${qa.pronunciationScore ?? 0}점</b> · 유창성 <b>${qa.fluencyScore ?? 0}점</b> · 팩트정합 <b>${qa.factAlignmentScore ?? 0}점</b> <span style="color:#94a3b8;">(${escapeHtml(qa.checkedAt || "")})</span></div>
    <div style="margin-top:4px;color:#cbd5e1;">${escapeHtml(qa.summaryKo || "")}</div>
    ${mis}${blk}
  `;
}

async function runSelfQaSelected() {
  if (!SELECTED) return;
  const btn = document.getElementById("btnRunQa");
  const box = document.getElementById("qaResultBox");
  btn.disabled = true;
  btn.textContent = "🎧 AI 오디오 청취 검수 중...";
  box.innerHTML = `<span style="color:#93c5fd;">⏳ 실제 MP4 음성을 추출해 Gemini AI가 전문 용어 발음·속도·음질을 직접 듣고 검수하는 중...</span>`;
  try {
    const res = await fetch("/api/qa-check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename: SELECTED.filename, force: true }),
    });
    const data = await res.json();
    if (data.ok) {
      renderQaBox(data.qa);
      await fetchState(false);
    } else {
      box.innerHTML = `<span style="color:#fca5a5;">검수 오류: ${escapeHtml(data.error || "실패")}</span>`;
    }
  } finally {
    btn.disabled = false;
    btn.textContent = "🎧 오디오 직접 듣고 검수";
  }
}

function escapeHtml(s) {
  return String(s || "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
}

function updateTitleCounter() {
  const len = document.getElementById("inpTitle").value.length;
  const el = document.getElementById("titleCounter");
  el.textContent = `${len} / 100자`;
  el.style.color = len > 95 ? "#fcd34d" : "var(--muted)";
}

function setMode(m) {
  MODE = m;
  document.querySelectorAll(".mode-btn").forEach(b => b.classList.toggle("active", b.dataset.mode === m));
  document.getElementById("scheduleWrap").style.display = m === "schedule" ? "block" : "none";
  const btn = document.getElementById("btnPublish");
  if (m === "schedule") btn.textContent = "✅ 승인 & 유튜브 예약 발행";
  else if (m === "unlisted") btn.textContent = "✅ 승인 & 일부 공개 업로드 (관련영상 연결용)";
  else btn.textContent = "✅ 승인 & 즉시 공개 업로드";
}

async function saveMeta() {
  if (!SELECTED) return;
  const payload = {
    filename: SELECTED.filename,
    title: document.getElementById("inpTitle").value.trim(),
    description: document.getElementById("inpDesc").value.trim(),
    comment: document.getElementById("inpComment").value.trim(),
  };
  const res = await fetch("/api/save-meta", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  const al = document.getElementById("publishAlert");
  if (data.ok) {
    showAlert(al, true, `💾 수정 내용을 <code>${escapeHtml(SELECTED.stem)}-upload.txt</code>에 저장했습니다.`);
    await fetchState(false);
  } else {
    showAlert(al, false, `저장 실패: ${escapeHtml(data.error)}`);
  }
}

async function publishSelected() {
  if (!SELECTED) return;
  const btn = document.getElementById("btnPublish");
  const al = document.getElementById("publishAlert");
  const tags = document.getElementById("inpTags").value.split(",").map(s => s.trim()).filter(Boolean);
  const schedRaw = document.getElementById("inpSchedule").value;
  if (MODE === "schedule" && !schedRaw) {
    showAlert(al, false, "예약 공개 시각을 선택해 주세요.");
    return;
  }

  btn.disabled = true;
  const oldLabel = btn.textContent;
  btn.textContent = "⏳ YouTube Data API v3로 업로드 중...";
  al.className = "alert";

  try {
    const res = await fetch("/api/publish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: SELECTED.filename,
        title: document.getElementById("inpTitle").value.trim(),
        description: document.getElementById("inpDesc").value.trim(),
        tags,
        comment: document.getElementById("inpComment").value.trim(),
        mode: MODE,
        scheduleKst: MODE === "schedule" ? `${schedRaw}:00+09:00` : "",
        postComment: document.getElementById("chkAutoComment").checked,
      }),
    });
    const data = await res.json();
    if (data.ok) {
      const r = data.result;
      showAlert(al, true, `
        <b>🎉 업로드 &amp; 발행 성공!</b> (Video ID: <code>${escapeHtml(r.videoId)}</code>)<br/>
        • <a href="${escapeHtml(r.watchUrl)}" target="_blank">▶ YouTube에서 바로 확인</a><br/>
        • <a href="${escapeHtml(r.studioEditUrl)}" target="_blank">⚙️ YouTube Studio 5초 편집 (관련 동영상 연결 · 댓글 고정)</a>
      `);
      await fetchState(false);
    } else {
      showAlert(al, false, `<b>⚠️ 업로드 중단:</b> ${escapeHtml(data.error)}`);
    }
  } catch (err) {
    showAlert(al, false, `네트워크 오류: ${escapeHtml(err.message)}`);
  } finally {
    btn.disabled = false;
    btn.textContent = oldLabel;
  }
}

async function triggerRender(scriptId) {
  const res = await fetch("/api/render-one", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scriptId, motionTier: MOTION_TIER }),
  });
  const data = await res.json();
  if (!data.ok) {
    alert(data.error);
    return;
  }
  pollJob(data.job.id);
}

async function triggerRefreshScripts() {
  const res = await fetch("/api/refresh-scripts", { method: "POST" });
  const data = await res.json();
  if (!data.ok) {
    alert(data.error);
    return;
  }
  pollJob(data.job.id);
}

function pollJob(jobId) {
  const box = document.getElementById("jobBox");
  box.classList.add("show");
  if (JOB_TIMER) clearInterval(JOB_TIMER);
  const tick = async () => {
    const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
    const data = await res.json();
    if (!data.ok) return;
    const j = data.job;
    box.textContent = `[${j.status.toUpperCase()}] ${j.label}\n` + j.logs.join("\n");
    box.scrollTop = box.scrollHeight;
    if (j.status !== "running") {
      clearInterval(JOB_TIMER);
      JOB_TIMER = null;
      await fetchState(false);
    }
  };
  tick();
  JOB_TIMER = setInterval(tick, 1800);
}

async function saveAutoPilotConfig() {
  const payload = {
    enabled: document.getElementById("chkAutoPilot").checked,
    graceHours: Math.max(0.5, parseFloat(document.getElementById("inpGraceH").value) || 6),
    dailySlotKst: document.getElementById("inpDailySlot").value.trim() || "18:00",
    maxScheduledAhead: Math.max(1, Math.min(7, parseInt(document.getElementById("inpMaxAhead").value, 10) || 3)),
    autoRenderWhenLow: document.getElementById("chkAutoRender").checked,
    motionTier: MOTION_TIER,
  };
  const res = await fetch("/api/autopilot-config", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (data.ok) {
    document.getElementById("autoPilotStatus").textContent = `✅ 설정 저장 완료 (${payload.enabled ? 'ON' : 'OFF'} · ${payload.graceHours}h 유예 · ${payload.dailySlotKst} KST)`;
  } else {
    alert(data.error || "저장 실패");
  }
}

async function runAutoPilotNow() {
  const res = await fetch("/api/autopilot-run", { method: "POST" });
  const data = await res.json();
  if (!data.ok) {
    alert(data.error);
    return;
  }
  pollJob(data.job.id);
}

document.getElementById("inpTitle").addEventListener("input", updateTitleCounter);
document.querySelectorAll(".mode-btn").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
document.querySelectorAll(".tier-btn").forEach(b => b.addEventListener("click", () => setMotionTier(b.dataset.tier)));
document.getElementById("btnSaveAutoPilot").addEventListener("click", saveAutoPilotConfig);
document.getElementById("btnRunAutoPilot").addEventListener("click", runAutoPilotNow);
document.getElementById("btnRerenderSelected").addEventListener("click", () => {
  if (SELECTED) triggerRender(SELECTED.stem);
});
document.getElementById("btnSaveMeta").addEventListener("click", saveMeta);
document.getElementById("btnPublish").addEventListener("click", publishSelected);
document.getElementById("btnReload").addEventListener("click", () => fetchState(false));
document.getElementById("btnCheckAuth").addEventListener("click", () => fetchState(true));
document.getElementById("btnRefreshScripts").addEventListener("click", triggerRefreshScripts);
document.getElementById("btnCopyComment").addEventListener("click", async () => {
  await navigator.clipboard.writeText(document.getElementById("inpComment").value);
  const b = document.getElementById("btnCopyComment");
  b.textContent = "✅ 복사됨!";
  setTimeout(() => b.textContent = "📋 댓글 복사", 1500);
});
document.getElementById("tabVideos").addEventListener("click", () => {
  document.getElementById("tabVideos").classList.add("active");
  document.getElementById("tabScripts").classList.remove("active");
  document.getElementById("videoList").style.display = "flex";
  document.getElementById("scriptList").style.display = "none";
});
document.getElementById("tabScripts").addEventListener("click", () => {
  document.getElementById("tabScripts").classList.add("active");
  document.getElementById("tabVideos").classList.remove("active");
  document.getElementById("scriptList").style.display = "flex";
  document.getElementById("videoList").style.display = "none";
});

document.getElementById("inpSchedule").value = defaultTomorrow1800Kst();
fetchState(false);

let PROMO_DATA = { pack: { channels: [] }, tracker: {} };
let PROMO_TIER = "all";
const esc = (v) => escapeHtml(v);

function switchMainView(view) {
  const isPromo = view === "promo";
  const isPipe = view === "pipeline";
  const isFb = view === "feedback";
  const isTr = view === "traffic";
  document.getElementById("promoView").classList.toggle("show", isPromo);
  document.getElementById("pipelineView").classList.toggle("show", isPipe);
  document.getElementById("feedbackView").classList.toggle("show", isFb);
  document.getElementById("trafficView").classList.toggle("show", isTr);
  document.getElementById("studioView").style.display = (!isPromo && !isPipe && !isFb && !isTr) ? "grid" : "none";
  document.getElementById("btnViewStudio").className = (!isPromo && !isPipe && !isFb && !isTr) ? "btn-primary" : "btn-ghost";
  document.getElementById("btnViewTraffic").className = isTr ? "btn-primary" : "btn-ghost";
  document.getElementById("btnViewPipeline").className = isPipe ? "btn-primary" : "btn-ghost";
  document.getElementById("btnViewFeedback").className = isFb ? "btn-primary" : "btn-ghost";
  document.getElementById("btnViewPromo").className = isPromo ? "btn-primary" : "btn-ghost";
  if (isPromo) loadPromoHub();
  if (isPipe) loadPipelineStatus();
  if (isFb) loadFeedbackInbox(false);
  if (isTr) loadTrafficReport(false);
}

async function loadTrafficReport(forceRefresh = false) {
  const meta = document.getElementById("trafficMeta");
  meta.textContent = forceRefresh ? "사이트 익명 유입·YouTube·Bluesky 최신 수치 재집계 중..." : "유입·성장 리포트 불러오는 중...";
  const res = await fetch(forceRefresh ? "/api/traffic?refresh=1" : "/api/traffic");
  const data = await res.json();
  if (!data.ok || !data.report) {
    meta.textContent = "집계 실패: " + (data.error || "알 수 없는 오류");
    return;
  }
  const r = data.report;
  const s = r.site || {};
  const g = s.growth || {};
  const yt = r.youtube || {};
  const fmtPct = (v) => (typeof v === "number" ? (v > 0 ? "+" : "") + v.toFixed(1) + "%" : "수집 중");
  meta.textContent = `최종 집계: ${r.generatedAtKst} · 기준선(${g.baselineSince || "-"} 이전 평균 ${g.baselineDailyAvg || "-"}회/일) 대비 자동 비교`;

  document.getElementById("trafficKpis").innerHTML = [
    { lbl: "누적 사이트 방문", val: (s.totalVisits || 0).toLocaleString(), sub: `오늘(UTC): ${(g.todayVisits || 0).toLocaleString()}회` },
    { lbl: `어제 방문 (${g.yesterdayDate || "-"})`, val: (g.yesterdayVisits || 0).toLocaleString(), sub: `전일 대비 ${fmtPct(g.dayOverDayPct)} · 기준선 대비 ${fmtPct(g.yesterdayVsBaselinePct)}` },
    { lbl: "최근 7일 합계", val: (g.last7DaysSum || 0).toLocaleString(), sub: `일평균 ${g.last7DaysAvg || 0}회 · 직전 7일 대비 ${fmtPct(g.weekOverWeekPct)}` },
    { lbl: "최근 7일 SNS / 검색 유입", val: `${(s.snsVisits7d || 0).toLocaleString()} / ${(s.searchVisits7d || 0).toLocaleString()}`, sub: "UTM·리퍼러 익명 집계" },
    { lbl: "YouTube 누적 조회수", val: yt.available ? (yt.totalViews || 0).toLocaleString() : "-", sub: yt.available ? `영상 ${yt.videoCount}편 · 구독자 ${yt.subscribers}명` : "미연결" },
  ].map(k => `<div class="pipe-stage"><div style="font-size:11px;color:var(--muted);">${esc(k.lbl)}</div><div style="font-size:24px;font-weight:800;margin-top:4px;">${esc(k.val)}</div><div style="font-size:11px;color:#93c5fd;margin-top:3px;">${esc(k.sub)}</div></div>`).join("");

  const series = s.dailySeries || [];
  const maxV = Math.max(1, ...series.map(x => x.visits || 0));
  document.getElementById("trafficChart").innerHTML =
    `<div style="font-size:13px;font-weight:800;margin-bottom:10px;color:#93c5fd;">일별 사이트 방문 추이 (최근 ${series.length}일 · UTC)</div>` +
    `<div style="display:flex;align-items:flex-end;gap:6px;height:140px;">` +
    series.map(it => {
      const pct = Math.max(5, Math.round(((it.visits || 0) / maxV) * 100));
      return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;height:100%;" title="${esc(it.date)}: ${it.visits}"><div style="font-size:10px;color:var(--muted);">${it.visits}</div><div style="flex:1;width:100%;display:flex;align-items:flex-end;background:rgba(148,163,184,0.1);border-radius:5px;overflow:hidden;"><div style="width:100%;height:${pct}%;background:linear-gradient(180deg,#38bdf8,#2563eb);"></div></div><div style="font-size:10px;color:var(--muted);margin-top:4px;">${esc(it.date.slice(5))}</div></div>`;
    }).join("") + `</div>`;

  const renderMapBox = (title, mapObj, prefix = "") => {
    const entries = Object.entries(mapObj || {}).sort((a, b) => b[1] - a[1]);
    const body = entries.length
      ? entries.map(([k, v]) => `<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid rgba(148,163,184,0.12);font-size:12px;"><span>${esc(prefix + k)}</span><strong>${Number(v).toLocaleString()}</strong></div>`).join("")
      : `<div style="font-size:12px;color:var(--muted);">새 방문이 들어오면 자동 누적됩니다.</div>`;
    return `<div class="pipe-stage"><div style="font-size:13px;font-weight:800;margin-bottom:8px;color:#e2e8f0;">${esc(title)}</div>${body}</div>`;
  };
  const a7 = s.attribution7d || {};
  const ytList = (yt.recentVideos || []).slice(0, 8).map(v => `<div style="display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px solid rgba(148,163,184,0.12);font-size:12px;"><a href="${esc(v.url)}" target="_blank" style="color:#93c5fd;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(v.title)}</a><strong style="white-space:nowrap;">${Number(v.views || 0).toLocaleString()}회</strong></div>`).join("") || `<div style="font-size:12px;color:var(--muted);">데이터 없음</div>`;
  document.getElementById("trafficTables").innerHTML =
    renderMapBox("채널별 유입 (최근 7일)", a7.channels) +
    renderMapBox("쇼츠·캠페인별 클릭 (최근 7일)", a7.clips) +
    renderMapBox("인기 페이지 분류 (최근 7일)", a7.sections, "/") +
    `<div class="pipe-stage"><div style="font-size:13px;font-weight:800;margin-bottom:8px;color:#e2e8f0;">▶️ YouTube 최신 쇼츠 조회수</div>${ytList}</div>`;
}

const VERDICT_META = {
  factual_error_confirmed: { label: "🔴 오류 확인 · 수정 추천", color: "#fecaca", bg: "rgba(239,68,68,0.16)" },
  good_idea: { label: "💡 좋은 아이디어 · 반영 추천", color: "#a7f3d0", bg: "rgba(16,185,129,0.16)" },
  uncertain_needs_check: { label: "❓ 사실 확인 필요", color: "#fde68a", bg: "rgba(245,158,11,0.16)" },
  question_or_thanks: { label: "💬 일반 질문·응원", color: "#93c5fd", bg: "rgba(59,130,246,0.16)" },
  spam_or_troll: { label: "🚫 스팸/어그로 (무시 권장)", color: "#cbd5e1", bg: "rgba(100,116,139,0.22)" },
};

function showFbMsg(ok, msg) {
  const el = document.getElementById("fbAlert");
  el.className = "alert show " + (ok ? "ok" : "err");
  el.textContent = msg;
}

async function loadFeedbackInbox(runSync) {
  const url = runSync ? "/api/feedback-sync" : "/api/feedback";
  const res = await fetch(url, { method: runSync ? "POST" : "GET" });
  const data = await res.json();
  if (!data.ok) {
    showFbMsg(false, data.error || "불러오기 실패");
    return;
  }
  const inbox = data.inbox || { items: [], sourcesStatus: {} };
  const items = inbox.items || [];
  const pendingCount = items.filter(it => it.ownerStatus === "new" && it.replyStatus !== "replied").length;
  document.getElementById("cntFeedbackBadge").textContent = String(pendingCount);
  document.getElementById("fbSyncMeta").textContent = `최근 수집: ${inbox.lastSyncedAt || "아직 수집 전"} · 미처리 ${pendingCount}건 / 전체 ${items.length}건 (모든 수정·답변은 내 승인 후에만 반영)`;

  const st = inbox.sourcesStatus || {};
  document.getElementById("fbSourcePills").innerHTML = [
    `<span class="pill blue">YouTube: ${esc(st.youtube || "대기")}</span>`,
    `<span class="pill ok">웹앱 문의(GitHub): ${esc(st.github || "대기")}</span>`,
    `<span class="pill ok">Dev.to: ${esc(st.devto || "대기")}</span>`,
    `<span class="pill blue">Hacker News: ${esc(st.hackernews || "대기")}</span>`,
    `<span class="pill ok">Medium: ${esc(st.medium || "대기")}</span>`,
    `<span class="pill warn">웹 언급 RSS: ${esc(st.webMentions || "대기")}</span>`,
  ].join("");

  const launched = inbox.launchedChannels || [];
  document.getElementById("fbLaunchedBar").innerHTML =
    `<span style="font-size:11px;font-weight:800;color:#cbd5e1;margin-right:4px;">🚀 등록 완료 채널 알림 바로가기:</span>` +
    launched.map(ch => `<a href="${esc(ch.url)}" target="_blank" rel="noopener noreferrer" class="pill blue" style="text-decoration:none;font-size:11px;padding:4px 9px;" title="${esc(ch.mode)}">${esc(ch.name)} ↗</a>`).join("");

  if (runSync) {
    showFbMsg(true, `✅ 최신 댓글·문의 수집 완료! 신규 ${data.newCount || 0}건 (YouTube · 웹앱 문의 · Dev.to 모두 확인됨)`);
  }

  const list = document.getElementById("fbList");
  list.innerHTML = "";
  if (items.length === 0) {
    list.innerHTML = `<div class="promo-card" style="grid-column:1/-1;text-align:center;color:var(--muted);padding:28px;">
      아직 들어온 외부 댓글이나 웹앱 오류 제보가 없습니다. (YouTube · Dev.to · 웹앱 문의함 모두 정상 연동 완료!)<br/>
      <span style="font-size:12px;color:#93c5fd;">위 테스트 박스에 예시 댓글을 입력해 AI 팩트 판별과 따뜻한 대댓글 톤을 바로 체험해 보실 수 있습니다.</span>
    </div>`;
    return;
  }

  items.forEach(it => {
    const vm = VERDICT_META[it.verdict] || VERDICT_META.uncertain_needs_check;
    const card = document.createElement("div");
    card.className = "promo-card" + (it.ownerStatus === "done" || it.ownerStatus === "approved_for_site" ? " done" : "");
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
        <div>
          <span class="pill blue" style="font-size:10px;padding:3px 8px;">${esc(it.sourceLabel)} · ${esc(it.author)}</span>
          <span style="display:inline-block;margin-left:6px;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:800;color:${vm.color};background:${vm.bg};">${vm.label}</span>
          <div style="font-size:13px;font-weight:800;margin-top:6px;">
            <a href="${esc(it.contextUrl)}" target="_blank" rel="noopener noreferrer" style="color:#e2e8f0;text-decoration:none;">${esc(it.contextTitle)} ↗</a>
          </div>
        </div>
        <span class="pill ${it.replyStatus === "replied" ? "ok" : "warn"}" style="font-size:10px;">
          ${it.replyStatus === "replied" ? "✅ 대댓글 완료" : "⏳ 대댓글 대기"} · ${esc(it.ownerStatus)}
        </span>
      </div>
      <div class="promo-pre" style="max-height:110px;">${esc(it.text)}</div>
      <div style="font-size:12px;color:#fde68a;background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.35);padding:9px 11px;border-radius:10px;line-height:1.5;">
        <strong>📋 AI 사전 검토 보고 (반영 전 알림):</strong><br/>
        ${esc(it.reportToOwnerKo)}<br/>
        <span style="color:#93c5fd;"><strong>제안 조치:</strong> ${esc(it.proposedChangeKo)}</span>
      </div>
      <div>
        <div style="font-size:11px;color:var(--muted);font-weight:700;margin-bottom:4px;">💌 따뜻한 대댓글 초안 (수정 후 게시 가능)</div>
        <textarea class="fb-reply-ta" rows="3">${esc(it.draftReply || "")}</textarea>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        ${it.canAutoReply
          ? `<button type="button" class="btn-primary fb-post-yt" style="padding:7px 12px;font-size:12px;">💬 YouTube 대댓글 바로 게시</button>`
          : `<button type="button" class="btn-primary fb-copy-open" style="padding:7px 12px;font-size:12px;">📋 대댓글 복사 &amp; 원문 열기 ↗</button>`}
        <button type="button" class="btn-ghost fb-approve-site" style="padding:7px 10px;font-size:12px;border-color:rgba(16,185,129,0.5);color:#6ee7b7;">📌 사이트 반영 승인 (개선 큐)</button>
        <button type="button" class="btn-ghost fb-mark-done" style="padding:7px 10px;font-size:12px;">✅ 처리 완료</button>
        <button type="button" class="btn-ghost fb-mark-ignore" style="padding:7px 10px;font-size:12px;">🙈 무시</button>
      </div>
    `;
    const ta = card.querySelector(".fb-reply-ta");
    const ytBtn = card.querySelector(".fb-post-yt");
    if (ytBtn) {
      ytBtn.addEventListener("click", async () => {
        ytBtn.disabled = true;
        const r = await fetch("/api/feedback-reply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: it.id, replyText: ta.value }),
        });
        const out = await r.json();
        ytBtn.disabled = false;
        showFbMsg(!!out.ok, out.ok ? "✅ YouTube 대댓글을 성공적으로 게시했습니다!" : (out.error || "게시 실패"));
        if (out.ok) loadFeedbackInbox(false);
      });
    }
    const copyOpenBtn = card.querySelector(".fb-copy-open");
    if (copyOpenBtn) {
      copyOpenBtn.addEventListener("click", async () => {
        await navigator.clipboard.writeText(ta.value);
        window.open(it.contextUrl, "_blank", "noopener");
        showFbMsg(true, "✅ 대댓글 초안을 복사하고 원문 페이지를 열었습니다.");
      });
    }
    const updateSt = async (status) => {
      const r = await fetch("/api/feedback-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: it.id, ownerStatus: status, draftReply: ta.value }),
      });
      const out = await r.json();
      if (out.ok) {
        showFbMsg(true, status === "approved_for_site"
          ? "📌 사이트 반영 승인 완료! feedback-inbox/approved-improvements.md에 기록되었습니다."
          : "✅ 상태가 업데이트되었습니다.");
        loadFeedbackInbox(false);
      }
    };
    card.querySelector(".fb-approve-site").addEventListener("click", () => updateSt("approved_for_site"));
    card.querySelector(".fb-mark-done").addEventListener("click", () => updateSt("done"));
    card.querySelector(".fb-mark-ignore").addEventListener("click", () => updateSt("ignored"));
    list.appendChild(card);
  });
}

async function loadPipelineStatus() {
  document.getElementById("pipeCheckedAt").textContent = "GitHub Actions · Windows 스케줄러 · YouTube 예약 큐 조회 중...";
  const res = await fetch("/api/pipeline");
  const data = await res.json();
  if (!data.ok) return;
  const p = data.pipeline;
  document.getElementById("pipeCheckedAt").textContent = `최근 조회: ${p.checkedAt} · 자동화 5단계 실시간 모니터링`;

  const prBanner = document.getElementById("pipePrBanner");
  const prs = (p.github && p.github.openPrs) || [];
  if (prs.length > 0) {
    prBanner.className = "alert show ok";
    prBanner.style.background = "rgba(245,158,11,0.14)";
    prBanner.style.borderColor = "rgba(245,158,11,0.5)";
    prBanner.style.color = "#fde68a";
    prBanner.innerHTML = `<strong>🔔 자동 수집된 최신 뉴스·데이터 ${prs.length}건이 사이트 반영 대기 중입니다!</strong><br/>` +
      `<span style="font-size:12px;opacity:0.9;">(반영 방법: 아래 링크 클릭 → GitHub 페이지 맨 아래 초록색 <strong>[Merge pull request]</strong> → <strong>[Confirm merge]</strong> 클릭하면 2분 내 aispeclab.com에 자동 게시됩니다)</span><br/>` +
      prs.map(pr => `<a href="${esc(pr.url)}" target="_blank" rel="noopener noreferrer">#${pr.number} ${esc(pr.title)} ↗</a>`).join(" &nbsp;|&nbsp; ");
  } else {
    prBanner.className = "alert show ok";
    prBanner.textContent = "✅ 대기 중인 미승인 PR 없이 모든 자동 업데이트가 최신 상태로 main에 반영되어 있습니다.";
  }

  const fmtRun = (run) => {
    if (!run) return "실행 기록 없음";
    const ok = run.conclusion === "success";
    const ts = (run.createdAt || "").replace("T", " ").slice(0, 16) + " UTC";
    return `${ok ? "✅ 성공" : "⚠️ " + (run.conclusion || run.status)} (${ts})`;
  };

  const ap = p.autopilot || {};
  const sc = p.scheduler || {};
  const up = (p.youtube && p.youtube.upcomingScheduled) || [];
  const rd = p.radar || {};
  const rTask = rd.radarTask || {};
  const stages = [
    {
      step: "0단계 · 6시간마다 실시간 감지",
      title: "🛰️ 빅6 AI 연구소 + X 신모델 레이더",
      ok: (p.untrackedFrontier || []).length === 0,
      detail: `감시 대상: Anthropic·OpenAI·Google·DeepSeek·Qwen·Meta (HF Org + OpenRouter + X)<br/>GitHub 6h Radar: ${fmtRun(p.github?.frontierRadar)} · PC 알림(\\AISpecLab-FrontierRadar): ${rTask.installed ? esc(rTask.status) + " (다음 " + esc(rTask.nextRun) + ")" : "미등록"}<br/>` +
        ((p.untrackedFrontier && p.untrackedFrontier.length)
          ? `<span style="color:#fde68a;">🚨 미반영 신규 출시 ${p.untrackedFrontier.length}건 감지: ${p.untrackedFrontier.slice(0, 4).map(x => `<a href="${esc(x.url || '#')}" target="_blank" style="color:#fde68a;">${esc(x.name)}</a>`).join(", ")}</span>`
          : `✅ 빅6 연구소 최신 신모델이 랭킹·카탈로그에 모두 반영됨 (${esc(rd.checkedAt || "-")})`),
    },
    {
      step: "1단계 · 매일 07:17 & 19:17 KST (2회)",
      title: "📰 AI 데일리 뉴스 · X 빅6 속보 & 트렌드",
      ok: p.github?.dailyNews?.conclusion === "success",
      detail: `GitHub Actions: ${fmtRun(p.github?.dailyNews)}<br/>로컬 반영일: 뉴스 ${esc(p.dataFreshness?.news)} · 트렌드 ${esc(p.dataFreshness?.trends)}<br/>방식: 빅6 X/공식 블로그/HF/OpenRouter + 조코딩·커뮤니티 20+ 소스 → 안전 PR 생성`,
    },
    {
      step: "2단계 · 매주 월 13:23 KST",
      title: "📊 AI 랭킹·로컬 모델·공식 링크 검증",
      ok: p.github?.weeklySync?.conclusion === "success",
      detail: `GitHub Actions: ${fmtRun(p.github?.weeklySync)}<br/>로컬 반영일: 랭킹 ${esc(p.dataFreshness?.rankings)} · 장비/환율 ${esc(p.dataFreshness?.hardwareRoi)}<br/>방식: 160+ 공식 다운로드 링크 생존 체크 + HF 다운로드·환율 자동 갱신`,
    },
    {
      step: "3단계 · main 반영 즉시 자동",
      title: "🌐 Cloudflare 배포 + 15개 언어 IndexNow 색인",
      ok: p.github?.indexNow?.conclusion === "success",
      detail: `IndexNow Ping: ${fmtRun(p.github?.indexNow)}<br/>대상: Bing(중국 본토 직결)·ChatGPT Search·DuckDuckGo·Copilot (15개 언어 · 220+ URL)<br/>RSS: EN/KO/JA/ZH-CN/ZH-TW/VI/ID/TH/ES 10종 + PNG OG 카드`,
    },
    {
      step: "4단계 · 매시간 :30 자동 실행",
      title: "🎬 YouTube 쇼츠 AI 자체검수 → 즉시 공개",
      ok: !!ap.enabled && sc.installed && sc.lastResult === "0",
      detail: `스케줄러(\\AISpecLab-AutoShorts): ${sc.installed ? esc(sc.status) + " (코드 " + esc(sc.lastResult) + ")" : "미등록"} · 다음: ${esc(sc.nextRun || "-")}<br/>모드: <strong>${ap.publishMode === "self_qa_immediate_public" ? "🛡️ 5단계 AI 발음 자체검수 → 통과 시 즉시 공개(public)" : "예약 발행"}</strong> (하루 최대 ${ap.maxAutoUploadsPerDay || 2}편 · ${ap.minHoursBetweenPublishes || 5}시간 간격)<br/>최근 상태: <strong>${esc(ap.lastSummary || "-")}</strong>`,
    },
    {
      step: "5단계 · 글로벌 & 아시아 확산",
      title: "🌍 17개 글로벌·중화권·동남아 홍보 허브",
      ok: (p.promo?.done || 0) > 0,
      detail: `진행률: <strong>${p.promo?.done || 0} / ${p.promo?.total || 17} 채널 완료</strong><br/>문화·예절 검토 완료 (HN·Reddit·Dev.to·Medium·PH·중국 V2EX·대만 iThome·동남아·한/일/스페인어)<br/>상단 [🌍 글로벌 무료 홍보] 탭에서 원클릭 복사·진행`,
    },
  ];

  const wrap = document.getElementById("pipeStages");
  wrap.innerHTML = stages.map(s => `
    <div class="pipe-stage ${s.ok ? "ok" : "warn"}">
      <div class="pipe-arrow">${esc(s.step)}</div>
      <div style="font-size:15px;font-weight:800;">${esc(s.title)}</div>
      <div style="font-size:12px;color:#cbd5e1;line-height:1.55;">${s.detail}</div>
    </div>
  `).join("");

  const upEl = document.getElementById("pipeUpcomingList");
  upEl.innerHTML = up.length
    ? up.map(v => `<div style="padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.15);"><strong>${esc(v.kstTime)}</strong> · <a href="${esc(v.studioUrl)}" target="_blank" style="color:#93c5fd;text-decoration:none;">${esc(v.title)}</a></div>`).join("")
    : `<div style="color:var(--muted);">현재 예약 대기 중인 쇼츠가 없습니다. 다음 매시간 실행 시 자동 생성됩니다.</div>`;

  const pub = (p.youtube && p.youtube.publishedRecent) || [];
  const pubEl = document.getElementById("pipePublishedList");
  pubEl.innerHTML = pub.length
    ? pub.map(v => `<div style="padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.15);"><strong>${esc(v.kstTime)}</strong> · <a href="${esc(v.watchUrl)}" target="_blank" style="color:#6ee7b7;text-decoration:none;">${esc(v.title)}</a></div>`).join("")
    : `<div style="color:var(--muted);">공개 완료 기록이 아직 없습니다.</div>`;

  await loadScheduleBox();
}

async function loadScheduleBox() {
  try {
    const res = await fetch("/api/schedule");
    const data = await res.json();
    if (!data.ok || !data.schedule) return;
    renderScheduleBox(data.schedule);
  } catch (e) {}
}

function renderScheduleBox(s) {
  const rt = s.reminderTask || {};
  const lc = s.lastDailyCheck || {};
  document.getElementById("schedMeta").innerHTML =
    `오늘(${esc(s.todayKst)}) · 완료 <strong>${s.doneCount}/${s.totalCount}</strong> · 오늘 할 일 <strong>${s.dueCount}건</strong> · Windows 매일 알림(\\AISpecLab-LaunchReminder): <strong>${rt.installed ? esc(rt.status) + " (다음 " + esc(rt.nextRun) + ")" : "미등록"}</strong>` +
    (lc.ranAt ? ` · 마지막 자동 점검: ${esc(lc.ranAt)}` : "");

  const box = document.getElementById("schedList");
  box.innerHTML = "";
  (s.items || []).forEach(it => {
    const borderCol = it.done
      ? "rgba(16,185,129,0.45)"
      : (it.urgency === "today" || it.urgency === "overdue" ? "rgba(245,158,11,0.7)" : "rgba(148,163,184,0.22)");
    const badgeCol = it.done ? "ok" : (it.urgency === "today" || it.urgency === "overdue" ? "warn" : "blue");
    const el = document.createElement("div");
    el.style.cssText = `background:#081022;border:1px solid ${borderCol};border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:6px;`;
    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <span class="pill ${badgeCol}" style="font-size:10px;padding:2px 8px;">${esc(it.dueDate)} · ${esc(it.ddayLabel)}</span>
        <label style="display:flex;align-items:center;gap:5px;font-size:11px;font-weight:700;cursor:pointer;color:${it.done ? '#6ee7b7' : '#cbd5e1'};">
          <input type="checkbox" ${it.done ? "checked" : ""} style="accent-color:#10b981;width:15px;height:15px;" />
          <span>${it.done ? "완료됨" : "체크"}</span>
        </label>
      </div>
      <div style="font-size:13px;font-weight:800;color:${it.done ? '#94a3b8' : '#f8fafc'};${it.done ? 'text-decoration:line-through;' : ''}">${esc(it.title)}</div>
      <div style="font-size:11.5px;color:#cbd5e1;line-height:1.5;">${esc(it.detail)}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:auto;padding-top:4px;">
        <span style="font-size:10.5px;color:#94a3b8;">💡 ${esc(it.policyNote)}</span>
        <a href="${esc(it.actionUrl)}" target="_blank" rel="noopener noreferrer" class="btn-ghost" style="text-decoration:none;padding:4px 9px;font-size:11px;white-space:nowrap;">열기 ↗</a>
      </div>
    `;
    el.querySelector('input[type="checkbox"]').addEventListener("change", async (e) => {
      const r = await fetch("/api/schedule-toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: it.id, done: e.target.checked }),
      });
      const out = await r.json();
      if (out.ok && out.schedule) renderScheduleBox(out.schedule);
    });
    box.appendChild(el);
  });
}

function showPromoMsg(ok, msg) {
  const el = document.getElementById("promoAlert");
  el.className = "alert show " + (ok ? "ok" : "err");
  el.textContent = msg;
}

async function loadPromoHub() {
  const res = await fetch("/api/promo");
  const data = await res.json();
  if (!data.ok) return;
  PROMO_DATA = data;
  renderPromoGrid();
}

function renderPromoGrid() {
  const channels = (PROMO_DATA.pack && PROMO_DATA.pack.channels) || [];
  const tracker = PROMO_DATA.tracker || {};
  const doneCount = channels.filter(c => !!tracker[c.id]).length;
  document.getElementById("promoProgressPill").textContent = `완료 ${doneCount} / ${channels.length}`;

  const filtered = PROMO_TIER === "all" ? channels : channels.filter(c => c.tier === PROMO_TIER);
  const grid = document.getElementById("promoGrid");
  grid.innerHTML = "";

  filtered.forEach(ch => {
    const isDone = !!tracker[ch.id];
    const card = document.createElement("div");
    card.className = "promo-card" + (isDone ? " done" : "");
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
        <div>
          <span class="pill blue" style="font-size:10px;padding:3px 8px;">${esc(ch.region)} · ${esc(ch.cost)}</span>
          <div style="font-size:15px;font-weight:800;margin-top:6px;">${esc(ch.name)}</div>
          <div style="font-size:11px;color:#fcd34d;margin-top:2px;">${esc(ch.impact)}</div>
        </div>
        <label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;cursor:pointer;color:${isDone ? '#6ee7b7' : '#cbd5e1'};">
          <input type="checkbox" ${isDone ? "checked" : ""} style="accent-color:#10b981;width:16px;height:16px;" />
          <span>${isDone ? "등록 완료" : "대기 중"}</span>
        </label>
      </div>
      <div style="font-size:12px;color:#93c5fd;background:rgba(37,99,235,0.12);border:1px solid rgba(59,130,246,0.28);padding:8px 10px;border-radius:10px;line-height:1.45;">
        💡 ${esc(ch.tips)}
      </div>
      ${ch.culturalAudit ? `<div style="font-size:11px;color:#a7f3d0;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.32);padding:7px 10px;border-radius:10px;line-height:1.45;">✅ ${esc(ch.culturalAudit)}</div>` : ""}
      <div>
        <div style="font-size:11px;color:var(--muted);font-weight:700;margin-bottom:4px;">제목 (Title)</div>
        <div class="promo-pre" style="max-height:60px;">${esc(ch.title)}</div>
      </div>
      <div>
        <div style="font-size:11px;color:var(--muted);font-weight:700;margin-bottom:4px;">본문 / 복붙 패키지</div>
        <div class="promo-pre">${esc(ch.body)}</div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:auto;padding-top:4px;">
        <a href="${esc(ch.submitUrl)}" target="_blank" rel="noopener noreferrer" class="btn-primary" style="text-decoration:none;padding:7px 12px;font-size:12px;border-radius:10px;">🚀 등록 페이지 열기 ↗</a>
        <button type="button" class="btn-ghost copy-title-btn" style="padding:7px 10px;font-size:12px;">📋 제목 복사</button>
        <button type="button" class="btn-ghost copy-body-btn" style="padding:7px 10px;font-size:12px;">📄 본문 복사</button>
      </div>
    `;
    card.querySelector('input[type="checkbox"]').addEventListener("change", async (e) => {
      const res = await fetch("/api/promo-toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ch.id, done: e.target.checked }),
      });
      const out = await res.json();
      if (out.ok) {
        PROMO_DATA.tracker = out.tracker;
        renderPromoGrid();
      }
    });
    card.querySelector(".copy-title-btn").addEventListener("click", async (e) => {
      await navigator.clipboard.writeText(ch.title);
      e.target.textContent = "✅ 제목 복사됨";
      setTimeout(() => e.target.textContent = "📋 제목 복사", 1500);
    });
    card.querySelector(".copy-body-btn").addEventListener("click", async (e) => {
      await navigator.clipboard.writeText(ch.body);
      e.target.textContent = "✅ 본문 복사됨";
      setTimeout(() => e.target.textContent = "📄 본문 복사", 1500);
    });
    grid.appendChild(card);
  });
}

document.getElementById("btnRunQa").addEventListener("click", runSelfQaSelected);
document.getElementById("btnViewStudio").addEventListener("click", () => switchMainView("studio"));
document.getElementById("btnViewTraffic").addEventListener("click", () => switchMainView("traffic"));
document.getElementById("btnRefreshTraffic").addEventListener("click", () => loadTrafficReport(true));
document.getElementById("btnNotifyTraffic").addEventListener("click", async () => {
  const el = document.getElementById("trafficAlert");
  el.className = "alert show ok";
  el.textContent = "텔레그램으로 최신 유입·성장 리포트를 전송 중입니다...";
  const res = await fetch("/api/traffic-notify", { method: "POST" });
  const data = await res.json();
  el.className = "alert show " + (data.ok ? "ok" : "err");
  el.textContent = data.ok ? "✅ 텔레그램으로 일일 유입·성장 리포트를 보냈습니다." : "❌ 전송 실패: " + (data.error || "");
});
document.getElementById("btnViewPipeline").addEventListener("click", () => switchMainView("pipeline"));
document.getElementById("btnViewFeedback").addEventListener("click", () => switchMainView("feedback"));
document.getElementById("btnViewPromo").addEventListener("click", () => switchMainView("promo"));
document.getElementById("btnRefreshPipeline").addEventListener("click", loadPipelineStatus);
document.getElementById("btnScanRadar").addEventListener("click", async () => {
  const btn = document.getElementById("btnScanRadar");
  btn.disabled = true;
  btn.textContent = "🛰️ 빅6 HF·OpenRouter 실시간 스캔 중...";
  try {
    await fetch("/api/radar-scan", { method: "POST" });
    await loadPipelineStatus();
  } finally {
    btn.disabled = false;
    btn.textContent = "🛰️ 빅6 신모델 레이더 지금 스캔";
  }
});
document.getElementById("btnSyncFeedback").addEventListener("click", () => loadFeedbackInbox(true));
document.getElementById("btnFbImport").addEventListener("click", async () => {
  const txt = document.getElementById("inpFbTest").value.trim();
  if (!txt) return;
  showFbMsg(true, "외부 채널 댓글을 AI 팩트·가치 판별 후 인박스에 저장 중...");
  const res = await fetch("/api/feedback-import", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sourceName: document.getElementById("selFbSource").value,
      author: document.getElementById("inpFbAuthor").value,
      contextUrl: document.getElementById("inpFbUrl").value,
      text: txt,
    }),
  });
  const data = await res.json();
  if (data.ok) {
    document.getElementById("inpFbTest").value = "";
    document.getElementById("inpFbAuthor").value = "";
    document.getElementById("inpFbUrl").value = "";
    showFbMsg(true, "✅ 외부 댓글을 AI 판별 + 따뜻한 대댓글 초안과 함께 인박스에 저장했습니다!");
    loadFeedbackInbox(false);
  } else {
    showFbMsg(false, data.error || "저장 실패");
  }
});
document.getElementById("btnFbTest").addEventListener("click", async () => {
  const txt = document.getElementById("inpFbTest").value.trim();
  if (!txt) return;
  const box = document.getElementById("fbTestResult");
  box.style.display = "block";
  box.textContent = "AI가 팩트·아이디어 가치를 판별하고 따뜻한 대댓글 초안을 작성 중...";
  const res = await fetch("/api/feedback-test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: txt }),
  });
  const data = await res.json();
  if (!data.ok) {
    box.textContent = "오류: " + (data.error || "테스트 실패");
    return;
  }
  const r = data.result;
  const vm = VERDICT_META[r.verdict] || VERDICT_META.uncertain_needs_check;
  box.innerHTML = `
    <div><span style="padding:2px 8px;border-radius:999px;font-weight:800;color:${vm.color};background:${vm.bg};">${vm.label}</span> <span style="color:var(--muted);margin-left:6px;">(${esc(r.evaluatedBy)})</span></div>
    <div style="margin-top:8px;color:#fde68a;"><strong>📋 나에게 사전 보고:</strong> ${esc(r.reportToOwnerKo)}</div>
    <div style="margin-top:4px;color:#93c5fd;"><strong>🔧 제안 수정:</strong> ${esc(r.proposedChangeKo)}</div>
    <div style="margin-top:8px;color:#a7f3d0;"><strong>💌 따뜻한 대댓글 초안:</strong><br/>${esc(r.draftReply || "(스팸으로 판별되어 무응답 권장)")}</div>
  `;
});
loadFeedbackInbox(false);
document.querySelectorAll(".promo-tier-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    PROMO_TIER = btn.dataset.ptier;
    renderPromoGrid();
  });
});
document.getElementById("btnPromoRefresh").addEventListener("click", async () => {
  showPromoMsg(true, "최신 뉴스·랭킹·장비 데이터로 글로벌 홍보 문구를 재생성 중...");
  const res = await fetch("/api/promo-refresh", { method: "POST" });
  const data = await res.json();
  if (data.ok) {
    PROMO_DATA = data;
    renderPromoGrid();
    showPromoMsg(true, `✅ 최신 데이터 기준으로 ${data.pack.channels.length}개 글로벌 홍보 패키지를 재생성했습니다!`);
  } else {
    showPromoMsg(false, data.error || "재생성 실패");
  }
});
document.getElementById("btnIndexNowPing").addEventListener("click", async () => {
  showPromoMsg(true, "Bing(중국 직결 포함) · ChatGPT Search · DuckDuckGo · Yandex IndexNow API에 15개 언어 URL 전송 중...");
  const res = await fetch("/api/indexnow-ping", { method: "POST" });
  const data = await res.json();
  showPromoMsg(!!data.ok, data.message || data.error || "완료");
});
document.getElementById("btnRunDailyCheck").addEventListener("click", async () => {
  const al = document.getElementById("schedAlert");
  al.className = "alert show ok";
  al.textContent = "⏳ 피드백 6개 소스 수집 + 15개 언어 IndexNow 전송 + 오늘 일정 점검 중...";
  const res = await fetch("/api/schedule-run", { method: "POST" });
  const data = await res.json();
  if (data.ok) {
    renderScheduleBox(data.schedule);
    const l = data.log || {};
    al.className = "alert show ok";
    al.textContent = `✅ 데일리 점검 완료 (${l.ranAt || ""}) · 피드백: ${l.feedbackSync || "-"} · IndexNow: ${l.indexNow || "-"}`;
  } else {
    al.className = "alert show err";
    al.textContent = data.error || "점검 실패";
  }
});
</script>
</body>
</html>
"""


class StudioHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args) -> None:
        # Keep terminal clean
        return

    def _from_this_studio(self) -> bool:
        """Any website open in the owner's browser can send requests to 127.0.0.1, so answer only our own page."""
        port = self.server.server_address[1]
        own = {f"127.0.0.1:{port}", f"localhost:{port}"}
        origin = self.headers.get("Origin")
        if self.headers.get("Host") in own and (origin is None or origin.removeprefix("http://") in own):
            return True
        self.send_error(HTTPStatus.FORBIDDEN, "Not from this studio")
        return False

    def _send_json(self, data: dict, status: int = 200) -> None:
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 2 * 1024 * 1024:
            return {}
        raw = self.rfile.read(length).decode("utf-8", errors="replace")
        return json.loads(raw)

    def _serve_video(self, filename: str) -> None:
        if not SAFE_FILENAME_RE.match(filename):
            self.send_error(HTTPStatus.BAD_REQUEST, "Invalid video filename")
            return
        fp = (VIDEOS_DIR / filename).resolve()
        if fp.parent != VIDEOS_DIR.resolve() or not fp.exists():
            self.send_error(HTTPStatus.NOT_FOUND, "Video not found")
            return

        file_size = fp.stat().st_size
        mime = mimetypes.guess_type(str(fp))[0] or "video/mp4"
        range_hdr = self.headers.get("Range")
        start, end = 0, file_size - 1
        status = HTTPStatus.OK

        if range_hdr and range_hdr.startswith("bytes="):
            m = re.match(r"bytes=(\d*)-(\d*)", range_hdr)
            if m:
                if m.group(1):
                    start = int(m.group(1))
                if m.group(2):
                    end = min(int(m.group(2)), file_size - 1)
                if start <= end < file_size:
                    status = HTTPStatus.PARTIAL_CONTENT

        chunk_len = end - start + 1
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(chunk_len))
        if status == HTTPStatus.PARTIAL_CONTENT:
            self.send_header("Content-Range", f"bytes {start}-{end}/{file_size}")
        self.end_headers()

        with fp.open("rb") as f:
            f.seek(start)
            remaining = chunk_len
            while remaining > 0:
                buf = f.read(min(64 * 1024, remaining))
                if not buf:
                    break
                try:
                    self.wfile.write(buf)
                except BrokenPipeError:
                    break
                remaining -= len(buf)

    def do_GET(self) -> None:
        if not self._from_this_studio():
            return
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        if path in ("/", "/index.html"):
            body = DASHBOARD_HTML.encode("utf-8")
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if path == "/api/state":
            try:
                verify = qs.get("verify", ["0"])[0] == "1"
                history = load_upload_history()
                videos = list_rendered_videos(history)
                scripts = list_script_queue({v["stem"] for v in videos})
                self._send_json(
                    {
                        "ok": True,
                        "auth": get_auth_status(verify_live=verify),
                        "videos": videos,
                        "scripts": scripts,
                        "autopilot": auto_mod.load_config(),
                    }
                )
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/promo":
            try:
                self._send_json({"ok": True, "pack": load_promo_pack(), "tracker": load_promo_tracker()})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/traffic":
            try:
                force = qs.get("refresh", ["0"])[0] == "1"
                paths = tr_mod.get_paths()
                hist = tr_mod.load_history(paths["history"])
                rep = hist.get("latestReport") if (not force and isinstance(hist.get("latestReport"), dict)) else None
                if not rep:
                    rep = tr_mod.collect_traffic_report()
                self._send_json({"ok": True, "report": rep})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/pipeline":
            try:
                self._send_json({"ok": True, "pipeline": collect_pipeline_status()})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/schedule":
            try:
                self._send_json({"ok": True, "schedule": sched_mod.get_schedule_status()})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/feedback":
            try:
                inbox = fb_mod.load_inbox()
                inbox["launchedChannels"] = fb_mod.LAUNCHED_CHANNELS
                self._send_json({"ok": True, "inbox": inbox})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path.startswith("/api/jobs/"):
            job_id = urllib.parse.unquote(path[len("/api/jobs/") :])
            with JOBS_LOCK:
                job = JOBS.get(job_id)
            if not job:
                self._send_json({"ok": False, "error": "Job not found"}, 404)
                return
            self._send_json({"ok": True, "job": job})
            return

        if path.startswith("/media/"):
            fname = urllib.parse.unquote(path[len("/media/") :])
            self._serve_video(fname)
            return

        self.send_error(HTTPStatus.NOT_FOUND, "Not found")

    def do_POST(self) -> None:
        if not self._from_this_studio():
            return
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == "/api/traffic-notify":
            try:
                import telegram_review as tg_mod  # noqa: E402

                rep = tr_mod.collect_traffic_report()
                sent = tg_mod.say(tr_mod.format_telegram_summary(rep))
                self._send_json({"ok": bool(sent), "report": rep, "error": "" if sent else "Telegram 전송 실패"})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/save-meta":
            try:
                body = self._read_json()
                fname = str(body.get("filename", ""))
                if not SAFE_FILENAME_RE.match(fname):
                    self._send_json({"ok": False, "error": "유효하지 않은 파일명입니다."}, 400)
                    return
                mp4_path = (VIDEOS_DIR / fname).resolve()
                if mp4_path.parent != VIDEOS_DIR.resolve() or not mp4_path.exists():
                    self._send_json({"ok": False, "error": "영상 파일을 찾을 수 없습니다."}, 404)
                    return
                save_sidecar_file(
                    mp4_path,
                    str(body.get("title", "")),
                    str(body.get("description", "")),
                    str(body.get("comment", "")),
                )
                self._send_json({"ok": True})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/publish":
            try:
                body = self._read_json()
                fname = str(body.get("filename", ""))
                if not SAFE_FILENAME_RE.match(fname):
                    self._send_json({"ok": False, "error": "유효하지 않은 파일명입니다."}, 400)
                    return
                mp4_path = (VIDEOS_DIR / fname).resolve()
                if mp4_path.parent != VIDEOS_DIR.resolve() or not mp4_path.exists():
                    self._send_json({"ok": False, "error": "영상 파일을 찾을 수 없습니다."}, 404)
                    return

                title = str(body.get("title", "")).strip()
                description = str(body.get("description", "")).strip()
                comment = str(body.get("comment", "")).strip()
                tags = [str(t).strip() for t in (body.get("tags") or []) if str(t).strip()]
                mode = str(body.get("mode", "schedule"))
                schedule_kst = str(body.get("scheduleKst", "")).strip()
                post_comment = bool(body.get("postComment", True))

                if not title:
                    self._send_json({"ok": False, "error": "제목을 입력해 주세요."}, 400)
                    return

                # Always persist edited metadata to sidecar before uploading
                save_sidecar_file(mp4_path, title, description, comment)

                publish_at_utc = yt_mod.parse_schedule_to_utc_iso(schedule_kst) if mode == "schedule" else None
                privacy = "private" if mode == "schedule" else (mode if mode in ("public", "unlisted", "private") else "unlisted")
                lang = "en" if mp4_path.stem.endswith("-en") else "ko"

                yt = yt_mod.get_youtube_service()
                info = yt_mod.verify_connected_channel(yt)
                CHANNEL_CACHE["checked"] = True
                CHANNEL_CACHE["info"] = info
                CHANNEL_CACHE["error"] = ""

                result = yt_mod.upload_video(
                    youtube=yt,
                    mp4_path=mp4_path,
                    title=title,
                    description=description,
                    tags=tags or yt_mod.extract_tags(title, description),
                    lang=lang,
                    privacy=privacy,
                    publish_at_utc=publish_at_utc,
                    comment_text=comment,
                    post_comment=post_comment,
                )
                self._send_json({"ok": True, "result": result})
            except Exception as exc:
                self._send_json({"ok": False, "error": friendly_youtube_error(exc)}, 500)
            return

        if path == "/api/render-one":
            try:
                body = self._read_json()
                sid = str(body.get("scriptId", "")).strip()
                tier = str(body.get("motionTier", "hybrid")).strip().lower()
                if tier not in ("budget", "hybrid", "full"):
                    tier = "hybrid"
                if not sid or not SAFE_SCRIPT_ID_RE.match(sid):
                    self._send_json({"ok": False, "error": "유효하지 않은 스크립트 ID입니다."}, 400)
                    return
                tier_label = {"budget": "절약형(195원)", "hybrid": "하이브리드(540원)", "full": "풀모션(1,550원)"}[tier]
                cmd = [
                    str(PYTHON_EXE),
                    str(SCRIPTS_DIR / "render_shorts.py"),
                    "--id",
                    sid,
                    "--nb3",
                    "--motion-tier",
                    tier,
                    "--tts",
                    "gemini",
                ]
                job = start_background_job("render", f"V5 {tier_label} 쇼츠 1편 생성: {sid}", cmd)
                self._send_json({"ok": True, "job": job})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 409)
            return

        if path == "/api/qa-check":
            try:
                body = self._read_json()
                fname = str(body.get("filename", ""))
                if not SAFE_FILENAME_RE.match(fname):
                    self._send_json({"ok": False, "error": "유효하지 않은 파일명입니다."}, 400)
                    return
                mp4_path = (VIDEOS_DIR / fname).resolve()
                if mp4_path.parent != VIDEOS_DIR.resolve() or not mp4_path.exists():
                    self._send_json({"ok": False, "error": "영상 파일을 찾을 수 없습니다."}, 404)
                    return
                qa_res = qa_mod.run_self_qa(mp4_path, force=bool(body.get("force", True)))
                self._send_json({"ok": True, "qa": qa_res})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/autopilot-config":
            try:
                body = self._read_json()
                cfg = auto_mod.load_config()
                cfg["enabled"] = bool(body.get("enabled", True))
                cfg["graceHours"] = max(0.5, float(body.get("graceHours", 6.0)))
                cfg["dailySlotKst"] = str(body.get("dailySlotKst", "18:00")).strip() or "18:00"
                cfg["maxScheduledAhead"] = max(1, min(7, int(body.get("maxScheduledAhead", 3))))
                cfg["autoRenderWhenLow"] = bool(body.get("autoRenderWhenLow", True))
                tier = str(body.get("motionTier", cfg.get("motionTier", "hybrid"))).strip().lower()
                if tier in ("budget", "hybrid", "full"):
                    cfg["motionTier"] = tier
                auto_mod.save_config(cfg)
                self._send_json({"ok": True, "autopilot": cfg})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 400)
            return

        if path == "/api/autopilot-run":
            try:
                cmd = [str(PYTHON_EXE), str(SCRIPTS_DIR / "auto_shorts_scheduler.py")]
                job = start_background_job("autopilot", "Auto-Pilot 미검수 영상 자동 예약 & 대기열 점검", cmd)
                self._send_json({"ok": True, "job": job})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 409)
            return

        if path == "/api/promo-toggle":
            try:
                body = self._read_json()
                cid = str(body.get("id", "")).strip()
                if not cid:
                    self._send_json({"ok": False, "error": "Missing channel id"}, 400)
                    return
                tracker = load_promo_tracker()
                tracker[cid] = bool(body.get("done", False))
                save_promo_tracker(tracker)
                self._send_json({"ok": True, "tracker": tracker})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/promo-refresh":
            try:
                proc = subprocess.run(
                    ["node", str(SCRIPTS_DIR / "generate-global-promo-kit.mjs")],
                    cwd=str(ROOT),
                    capture_output=True,
                    text=True,
                    timeout=30,
                )
                if proc.returncode != 0:
                    self._send_json({"ok": False, "error": proc.stderr or proc.stdout}, 500)
                    return
                self._send_json({"ok": True, "pack": load_promo_pack(), "tracker": load_promo_tracker()})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/feedback-sync":
            try:
                res = fb_mod.sync_all_feedback(force_reeval=False)
                self._send_json({"ok": True, "inbox": res["inbox"], "newCount": res["newCount"]})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/feedback-reply":
            try:
                body = self._read_json()
                out = fb_mod.post_youtube_reply(str(body.get("id", "")), str(body.get("replyText", "")))
                self._send_json({"ok": True, **out})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/feedback-status":
            try:
                body = self._read_json()
                item = fb_mod.update_item_status(
                    str(body.get("id", "")),
                    str(body.get("ownerStatus", "done")),
                    draft_reply=body.get("draftReply"),
                    owner_note=body.get("ownerNote"),
                )
                self._send_json({"ok": True, "item": item})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/feedback-import":
            try:
                body = self._read_json()
                item = fb_mod.import_manual_feedback(
                    str(body.get("sourceName", "Product Hunt")),
                    str(body.get("author", "")),
                    str(body.get("contextUrl", "")),
                    str(body.get("text", "")),
                )
                self._send_json({"ok": True, "item": item})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 400)
            return

        if path == "/api/feedback-test":
            try:
                body = self._read_json()
                txt = str(body.get("text", "")).strip()
                cfg = fb_mod.load_config()
                sample = {
                    "id": "test:ui",
                    "source": "youtube",
                    "sourceLabel": "테스트 댓글",
                    "author": "방문자",
                    "contextTitle": "AISpecLab 테스트",
                    "text": txt,
                }
                res = fb_mod.evaluate_item(sample, fb_mod.load_site_grounding_summary())
                self._send_json({"ok": True, "result": res})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/schedule-toggle":
            try:
                body = self._read_json()
                st = sched_mod.toggle_milestone(str(body.get("id", "")), bool(body.get("done", False)))
                self._send_json({"ok": True, "schedule": st})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 400)
            return

        if path == "/api/radar-scan":
            try:
                radar = sched_mod.scan_big6_frontier_radar()
                RADAR_CACHE["ts"] = time.time()
                RADAR_CACHE["data"] = radar
                self._send_json({"ok": True, "radar": radar})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/schedule-run":
            try:
                out = sched_mod.run_daily_check(notify=False, ping_indexnow=True)
                self._send_json({"ok": True, **out})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/indexnow-ping":
            try:
                proc = subprocess.run(
                    ["node", str(SCRIPTS_DIR / "ping-indexnow.mjs")],
                    cwd=str(ROOT),
                    capture_output=True,
                    text=True,
                    timeout=30,
                )
                out = (proc.stdout or proc.stderr or "").strip()
                self._send_json({"ok": proc.returncode == 0, "message": out or "IndexNow 완료"})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 500)
            return

        if path == "/api/refresh-scripts":
            try:
                cmd = ["node", str(SCRIPTS_DIR / "generate-shorts-scripts.mjs")]
                job = start_background_job("scripts", "최신 뉴스/가이드 기반 대본 목록 재생성", cmd)
                self._send_json({"ok": True, "job": job})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, 409)
            return

        self.send_error(HTTPStatus.NOT_FOUND, "Not found")


def main() -> None:
    parser = argparse.ArgumentParser(description="AISpecLab Local Creator Studio Approval Dashboard")
    parser.add_argument("--port", type=int, default=43123, help="Localhost port (default: 43123)")
    parser.add_argument("--no-open", action="store_true", help="Do not auto-open the browser")
    args = parser.parse_args()

    # Windows Hyper-V / WSL2 often reserves random ports (WinError 10013), so try clean fallbacks automatically!
    server = None
    bound_port = args.port
    for candidate in (args.port, 43123, 45123, 5179, 3456, 0):
        try:
            server = ThreadingHTTPServer(("127.0.0.1", candidate), StudioHandler)
            bound_port = server.server_address[1]
            break
        except OSError:
            continue
    if server is None:
        raise RuntimeError("Could not bind any localhost port for Creator Studio.")

    def _autopilot_bg_loop() -> None:
        # Check every 30 minutes while Creator Studio runs locally
        time.sleep(120)
        while True:
            try:
                cfg = auto_mod.load_config()
                if cfg.get("enabled", True):
                    res = auto_mod.run_autopilot(dry_run=False)
                    print(f"[Auto-Pilot 30m tick] {res.get('summary', '')}", flush=True)
                fb_res = fb_mod.sync_all_feedback(force_reeval=False)
                if fb_res.get("newCount", 0) > 0:
                    print(f"[Feedback 30m tick] 신규 댓글/문의 {fb_res['newCount']}건 수집 완료!", flush=True)
            except Exception as exc:
                print(f"[Auto-Pilot tick error] {exc}", flush=True)
            time.sleep(1800)

    threading.Thread(target=_autopilot_bg_loop, daemon=True).start()

    url = f"http://127.0.0.1:{bound_port}"
    print(f"[AISpecLab Creator Studio] Running locally at {url} (Ctrl+C to stop)", flush=True)
    if not args.no_open:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[AISpecLab Creator Studio] Stopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
