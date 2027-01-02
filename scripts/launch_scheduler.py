#!/usr/bin/env python3
"""
AISpecLab Dated Launch Scheduler & Daily Automated Reminder Runner.

Keeps every remaining global launch & maintenance milestone on track by exact date:
- Persists checklist state in `promo-kit/schedule-state.json`
- Auto-syncs with `promo-kit/promo-tracker.json`
- Daily `--daily-check` runs:
  1) `feedback_triage.py --sync` (all 6 auto-monitored comment/mention channels)
  2) `node scripts/ping-indexnow.mjs` (keeps Bing China/Taiwan/SEA & ChatGPT Search fresh)
  3) GitHub open PR check
  4) Today's D-Day / overdue milestone check -> native Windows toast notification (only when action is due!)
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = ROOT / "scripts"
PROMO_DIR = ROOT / "promo-kits"
STATE_PATH = PROMO_DIR / "schedule-state.json"
TRACKER_PATH = PROMO_DIR / "submission-tracker.json"
LAST_CHECK_PATH = PROMO_DIR / "last-daily-check.json"
LAST_RADAR_PATH = PROMO_DIR / "last-radar-check.json"
RADAR_SEEN_PATH = PROMO_DIR / "radar-seen.json"
# Labs open a repo weeks after creating it, so this is looser than the 14-day update window.
HF_NEW_REPO_DAYS = 60
# Models we looked at and chose not to rank; `sync-ai-data.mjs` reads the same file.
RADAR_IGNORE_PATH = SCRIPTS_DIR / "radar-ignore.json"
PYTHON_EXE = ROOT / ".venv-shorts" / "Scripts" / "python.exe"
if not PYTHON_EXE.exists():
    PYTHON_EXE = Path(sys.executable)

KST = dt.timezone(dt.timedelta(hours=9))
GITHUB_REPO = "imaro0523-byte/aifitcheck"
BIG6_HF_ORGS = ("meta-models", "meta-llama", "deepseek-ai", "Qwen", "google", "moonshotai", "mistralai")
BIG6_OR_PREFIXES = (
    "openai/",
    "anthropic/",
    "google/",
    "deepseek/",
    "qwen/",
    "meta/",
    "meta-llama/",
    "moonshotai/",
    "x-ai/",
    "mistralai/",
)

DEFAULT_MILESTONES: list[dict[str, Any]] = [
    {
        "id": "ph-post-launch",
        "dueDate": "2026-12-15",
        "category": "follow-up",
        "title": "Product Hunt 런칭 결과·댓글 확인 & 감사 답변",
        "detail": "어제(12/14 17:01 KST) 공개된 Product Hunt 페이지의 댓글·업보트를 확인하고, 댓글이 있으면 [💬 피드백·댓글] 붙여넣기로 따뜻한 감사 대댓글을 남겨주세요.",
        "actionUrl": "https://www.producthunt.com/products/aispeclab?launch=aispeclab",
        "promoChannelId": None,
        "policyNote": "댓글 응답은 런칭 48시간 내 반응률이 가장 높습니다.",
    },
    {
        "id": "betalist-confirm",
        "dueDate": "2026-12-15",
        "category": "directory",
        "title": "BetaList 무료 제출 완료 최종 확인 (10초)",
        "detail": "리뷰 화면에서 Free 제출 버튼이 완료 처리되었는지 최종 확인해 주세요.",
        "actionUrl": "https://betalist.com/submissions/210250/wizard/review",
        "promoChannelId": None,
        "policyNote": "무료 심사 대기열 등록 확인용",
    },
    {
        "id": "warmup-day1",
        "dueDate": "2026-12-15",
        "category": "warmup",
        "title": "Reddit r/LocalLLaMA & Hacker News 워밍업 1일차",
        "detail": "홍보 링크 없이 다른 사람 글에 진심 어린 짧은 댓글 1~2개만 남겨주세요 (Reddit 카르마 5+ · HN /showlim 해제 준비).",
        "actionUrl": "https://www.reddit.com/r/LocalLLaMA/new/",
        "promoChannelId": None,
        "policyNote": "인간 참여 정책 준수 — 자동 봇 댓글 절대 금지",
    },
    {
        "id": "asia-cn-tw-sea-promo",
        "dueDate": "2026-12-16",
        "category": "regional",
        "title": "중화권(V2EX·iThome) & 동남아(Viblo·SEA) 무료 홍보 배포",
        "detail": "방금 추가한 15개 언어(简体/繁體/VI/ID/TH), 중국 ModelScope 직결, 대만 NT$·동남아 통화 계산기를 [🌍 글로벌 무료 홍보] 탭 원고로 공유하세요.",
        "actionUrl": "https://www.v2ex.com/new/share",
        "promoChannelId": "china-v2ex-juejin",
        "policyNote": "V2EX는 /go/share 노드, 대만 iThome은 정통 번체 원고 사용",
    },
    {
        "id": "warmup-day2-3",
        "dueDate": "2026-12-17",
        "category": "warmup",
        "title": "Reddit/HN 워밍업 마무리 + 일본 Zenn/Qiita & GitHub Awesome PR",
        "detail": "Reddit 카르마가 5 이상 되었는지 확인하고, 여유가 되면 일본 Zenn·Qiita 또는 GitHub Awesome Local AI 목록에 영구 백링크 PR을 보내세요.",
        "actionUrl": "https://github.com/search?q=awesome+local+ai+OR+awesome+ollama&type=repositories",
        "promoChannelId": "github-awesome-lists",
        "policyNote": "각 레포 CONTRIBUTING.md 알파벳 순·1줄 규격 준수",
    },
    {
        "id": "reddit-hn-launch",
        "dueDate": "2026-12-19",
        "category": "launch-dday",
        "title": "Reddit (r/LocalLLaMA) & Show HN 직접 등록",
        "detail": "좋은 시간에 텔레그램으로 등록 주소와 사실 정리를 보내 드립니다. Hacker News는 AI가 쓰거나 다듬은 글을 금지하므로 준비된 원고를 복사하지 말고 직접 써 주세요.",
        "actionUrl": "https://news.ycombinator.com/submit",
        "promoChannelId": "hacker-news-show",
        "policyNote": "HN은 미국 동부 오전 9~11시(한국 밤 11시~새벽 1시) 등록 추천",
    },
    {
        "id": "geeknews-launch",
        "dueDate": "2026-12-21",
        "category": "launch-dday",
        "title": "GeekNews (Show GN) 직접 등록",
        "detail": "평일 오전에 텔레그램으로 등록 주소와 사실 정리를 보내 드립니다. GeekNews는 AI가 글을 쓰거나 등록하는 것을 금지하므로 준비된 원고를 복사하지 말고 직접 써 주세요.",
        "actionUrl": "https://news.hada.io/write",
        "promoChannelId": "korea-geeknews-disquiet",
        "policyNote": "GeekNews AI 대리 금지 정책 준수 — 반드시 사용자 직접 등록",
    },
    {
        "id": "global-wave2-adsense",
        "dueDate": "2026-12-24",
        "category": "growth",
        "title": "스페인어권·X/Bluesky 확산 & 트래픽/애드센스 심사 시점 점검",
        "detail": "Google Search Console·Bing·Naver 유입 추이와 일 방문자 수를 점검하고, 기준이 안정되면 Google AdSense 심사를 신청하세요.",
        "actionUrl": "https://search.google.com/search-console",
        "promoChannelId": "x-bluesky-threads-en",
        "policyNote": "콘텐츠 15개 언어·2,100+ 페이지 정적 배포 완료 상태",
    },
]


def load_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def save_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def get_schedule_status() -> dict[str, Any]:
    now_kst = dt.datetime.now(KST)
    today = now_kst.date()
    state = load_json(STATE_PATH, {"completed": {}})
    completed_map: dict[str, bool] = dict(state.get("completed") or {})
    tracker = load_json(TRACKER_PATH, {})
    last_check = load_json(LAST_CHECK_PATH, {})

    items: list[dict[str, Any]] = []
    due_today_or_overdue: list[dict[str, Any]] = []

    for m in DEFAULT_MILESTONES:
        mid = m["id"]
        promo_id = m.get("promoChannelId")
        done = bool(completed_map.get(mid)) or (bool(promo_id) and bool(tracker.get(promo_id)))
        due_dt = dt.date.fromisoformat(m["dueDate"])
        delta_days = (due_dt - today).days

        if done:
            urgency = "done"
            dday_label = "완료"
        elif delta_days < 0:
            urgency = "overdue"
            dday_label = f"D+{abs(delta_days)} (진행 필요)"
        elif delta_days == 0:
            urgency = "today"
            dday_label = "🔥 오늘 실행!"
        elif delta_days <= 2:
            urgency = "soon"
            dday_label = f"D-{delta_days}"
        else:
            urgency = "upcoming"
            dday_label = f"D-{delta_days}"

        entry = {
            **m,
            "done": done,
            "deltaDays": delta_days,
            "urgency": urgency,
            "ddayLabel": dday_label,
        }
        items.append(entry)
        if not done and delta_days <= 0:
            due_today_or_overdue.append(entry)

    # Check Windows Task Scheduler status for \AISpecLab-LaunchReminder
    reminder_task = {"installed": False, "status": "미등록", "nextRun": "-"}
    try:
        proc = subprocess.run(
            ["schtasks", "/Query", "/TN", "\\AISpecLab-LaunchReminder", "/FO", "LIST", "/V"],
            capture_output=True,
            text=True,
            timeout=6,
        )
        if proc.returncode == 0:
            reminder_task["installed"] = True
            for line in proc.stdout.splitlines():
                if ":" not in line:
                    continue
                k, v = [p.strip() for p in line.split(":", 1)]
                if k in ("Status", "상태"):
                    reminder_task["status"] = v
                elif k in ("Next Run Time", "다음 실행 시간"):
                    reminder_task["nextRun"] = v
    except Exception:
        pass

    return {
        "todayKst": today.isoformat(),
        "checkedAt": now_kst.strftime("%Y-%m-%d %H:%M:%S KST"),
        "doneCount": sum(1 for x in items if x["done"]),
        "totalCount": len(items),
        "dueCount": len(due_today_or_overdue),
        "dueItems": due_today_or_overdue,
        "items": items,
        "reminderTask": reminder_task,
        "lastDailyCheck": last_check,
    }


def toggle_milestone(milestone_id: str, done: bool) -> dict[str, Any]:
    state = load_json(STATE_PATH, {"completed": {}})
    completed = dict(state.get("completed") or {})
    completed[milestone_id] = bool(done)
    state["completed"] = completed
    state["updatedAt"] = dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M:%S KST")
    save_json(STATE_PATH, state)

    # Sync linked promo channel if marking done
    for m in DEFAULT_MILESTONES:
        if m["id"] == milestone_id and m.get("promoChannelId") and done:
            tracker = load_json(TRACKER_PATH, {})
            tracker[m["promoChannelId"]] = True
            save_json(TRACKER_PATH, tracker)
            break

    return get_schedule_status()


def fetch_open_github_prs() -> list[dict[str, Any]]:
    try:
        req = urllib.request.Request(
            f"https://api.github.com/repos/{GITHUB_REPO}/pulls?state=open&per_page=10",
            headers={"User-Agent": "AISpecLab-Scheduler/1.0", "Accept": "application/vnd.github+json"},
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return [{"number": p.get("number"), "title": p.get("title"), "url": p.get("html_url")} for p in data]
    except Exception:
        return []


def send_windows_toast(title: str, message: str) -> bool:
    """Display a clean native Windows notification (non-blocking, zero external deps)."""
    # Titles come from outside, so they travel as data and are never part of the command.
    ps_script = """
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$n = New-Object System.Windows.Forms.NotifyIcon
$n.Icon = [System.Drawing.SystemIcons]::Information
$n.BalloonTipTitle = $env:NOTICE_TITLE
$n.BalloonTipText = $env:NOTICE_TEXT
$n.Visible = $true
$n.ShowBalloonTip(9000)
Start-Sleep -Milliseconds 1500
$n.Dispose()
"""
    try:
        subprocess.run(
            ["powershell", "-NoProfile", "-WindowStyle", "Hidden", "-Command", ps_script],
            env={**os.environ, "NOTICE_TITLE": title, "NOTICE_TEXT": message},
            capture_output=True,
            timeout=12,
        )
        return True
    except Exception:
        return False


def sync_feedback(notify: bool) -> str:
    """Collect comments and listing changes; returns the first line of the result."""
    try:
        p = subprocess.run(
            [str(PYTHON_EXE), str(SCRIPTS_DIR / "feedback_triage.py"), "--sync", *(["--notify"] if notify else [])],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            env={**os.environ, "PYTHONIOENCODING": "utf-8"},
            timeout=1200,  # new replies are checked against their articles
        )
        lines = (p.stdout if p.returncode == 0 else p.stderr or p.stdout or "").strip().splitlines()
        if p.returncode != 0:
            return f"error: {lines[-1] if lines else p.returncode}"[:160]
        return (lines[0] if lines else "ok")[:160]
    except Exception as exc:
        return f"error: {exc}"


def run_daily_check(notify: bool = False, ping_indexnow: bool = True) -> dict[str, Any]:
    now_str = dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M:%S KST")
    log: dict[str, Any] = {
        "ranAt": now_str,
        "feedbackSync": "skipped",
        "indexNow": "skipped",
        "openPrCount": 0,
        "dueCount": 0,
        "notified": False,
    }

    # 1. Sync feedback inbox across all 6 live channels
    log["feedbackSync"] = sync_feedback(notify)

    # 2. Ping IndexNow (Bing China/Taiwan/SEA + ChatGPT Search)
    if ping_indexnow:
        try:
            p = subprocess.run(
                ["node", str(SCRIPTS_DIR / "ping-indexnow.mjs")],
                cwd=str(ROOT),
                capture_output=True,
                text=True,
                timeout=30,
            )
            lines = [ln.strip() for ln in (p.stdout or p.stderr or "").splitlines() if ln.strip()]
            log["indexNow"] = (lines[-1] if lines else "done")[:160]
        except Exception as exc:
            log["indexNow"] = f"error: {exc}"

    # 3. Check open PRs + schedule due items
    open_prs = fetch_open_github_prs()
    log["openPrCount"] = len(open_prs)
    sched = get_schedule_status()
    due_items = sched["dueItems"]
    log["dueCount"] = len(due_items)

    # 4. Notify ONLY when something actually needs attention today
    if notify and (due_items or open_prs):
        parts: list[str] = []
        if due_items:
            parts.append(f"오늘 예정 {len(due_items)}건: {due_items[0]['title']}")
        if open_prs:
            parts.append(f"미병합 자동 PR {len(open_prs)}건")
        parts.append("Creator Studio(127.0.0.1:43123)에서 확인하세요.")
        log["notified"] = send_windows_toast("AISpecLab 오늘의 일정 알림", " | ".join(parts))

    save_json(LAST_CHECK_PATH, log)
    return {"log": log, "schedule": get_schedule_status()}


def normalize_model_family(repo_id: str) -> str:
    lower = str(repo_id or "").lower().split(":")[0]
    org, name = lower.split("/", 1) if "/" in lower else ("", lower)
    cleaned = re.sub(
        r"-(executorch|nvfp4|fp8|fp4|int4|int8|awq|gptq|gguf|mlx|bf16|exl2|assistant|instruct|chat|base|preview).*$",
        "",
        name,
    )
    cleaned = re.sub(r"[^a-z0-9.]+", "-", cleaned).strip("-")
    return f"{org}/{cleaned}"


def query_windows_task(task_name: str) -> dict[str, Any]:
    info = {"installed": False, "status": "미등록", "nextRun": "-"}
    try:
        proc = subprocess.run(
            ["schtasks", "/Query", "/TN", task_name, "/FO", "LIST", "/V"],
            capture_output=True,
            text=True,
            timeout=6,
        )
        if proc.returncode == 0:
            info["installed"] = True
            for line in proc.stdout.splitlines():
                if ":" not in line:
                    continue
                k, v = [p.strip() for p in line.split(":", 1)]
                if k in ("Status", "상태"):
                    info["status"] = v
                elif k in ("Next Run Time", "다음 실행 시간"):
                    info["nextRun"] = v
    except Exception:
        pass
    return info


def scan_big6_frontier_radar(window_days: int = 14) -> dict[str, Any]:
    """Live zero-key scan of Big-6 Hugging Face Orgs + OpenRouter frontier drops vs local catalog."""
    now_kst = dt.datetime.now(KST)
    now_utc = dt.datetime.now(dt.timezone.utc)
    cutoff_dt = now_utc - dt.timedelta(days=window_days)
    cutoff_ts = cutoff_dt.timestamp()

    known_hf_exact: set[str] = set()
    known_hf_families: set[str] = set()
    known_or: set[str] = set()

    for rel in ("src/data/local-models.json", "src/data/rankings.json"):
        fp = ROOT / rel
        if not fp.exists():
            continue
        try:
            obj = json.loads(fp.read_text(encoding="utf-8"))
            items = obj if isinstance(obj, list) else (obj.get("entries") or [])
            for item in items:
                hf_id = str(item.get("hfRepoId") or "").strip()
                if hf_id:
                    known_hf_exact.add(hf_id.lower())
                    known_hf_families.add(normalize_model_family(hf_id))
                or_id = str(item.get("openRouterId") or "").strip()
                if or_id:
                    known_or.add(or_id.lower().split(":")[0])
        except Exception:
            pass

    ignored = {m["id"] for m in load_json(RADAR_IGNORE_PATH, [])}

    untracked_hf: list[dict[str, Any]] = []
    seen_hf_fam: set[str] = set()
    for org in BIG6_HF_ORGS:
        try:
            url = f"https://huggingface.co/api/models?author={urllib.parse.quote(org)}&sort=lastModified&direction=-1&limit=5"
            req = urllib.request.Request(url, headers={"User-Agent": "AISpecLab-Radar/1.0"})
            with urllib.request.urlopen(req, timeout=8) as resp:
                rows = json.loads(resp.read().decode("utf-8"))
            for m in rows if isinstance(rows, list) else []:
                mid = str(m.get("id") or m.get("modelId") or "")
                if not mid:
                    continue
                lm_raw = str(m.get("lastModified") or "")
                try:
                    lm_dt = dt.datetime.fromisoformat(lm_raw.replace("Z", "+00:00"))
                    if lm_dt < cutoff_dt:
                        continue
                except Exception:
                    continue
                try:
                    created_dt = dt.datetime.fromisoformat(str(m.get("createdAt") or "").replace("Z", "+00:00"))
                    if created_dt < now_utc - dt.timedelta(days=HF_NEW_REPO_DAYS):
                        continue  # an old model that was only edited
                except ValueError:
                    pass
                downloads = int(m.get("downloads") or 0)
                likes = int(m.get("likes") or 0)
                tag = str(m.get("pipeline_tag") or "")
                ai_tags = {
                    "text-generation",
                    "image-text-to-text",
                    "any-to-any",
                    "text-to-image",
                    "text-to-video",
                    "image-to-video",
                    "text-to-audio",
                    "text-to-speech",
                    "audio-text-to-text",
                    "automatic-speech-recognition",
                }
                if org == "google" and (not tag or tag not in ai_tags) and likes < 150:
                    continue
                if downloads < 300 and likes < 15:
                    continue
                fam = normalize_model_family(mid)
                if mid.lower() in ignored or mid.lower() in known_hf_exact or fam in known_hf_families or fam in seen_hf_fam:
                    continue
                seen_hf_fam.add(fam)
                untracked_hf.append(
                    {
                        "id": mid,
                        "name": mid,
                        "org": org,
                        "source": "Hugging Face",
                        "releasedAt": lm_raw[:10],
                        "downloads": downloads,
                        "likes": likes,
                        "url": f"https://huggingface.co/{mid}",
                    }
                )
        except Exception:
            continue

    untracked_or: list[dict[str, Any]] = []
    seen_or: set[str] = set()
    try:
        req = urllib.request.Request(
            "https://openrouter.ai/api/v1/models",
            headers={"User-Agent": "AISpecLab-Radar/1.0"},
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            or_data = json.loads(resp.read().decode("utf-8")).get("data") or []
        for m in sorted(or_data, key=lambda x: x.get("created") or 0, reverse=True):
            created = m.get("created")
            if not isinstance(created, (int, float)) or created < cutoff_ts:
                continue
            base_id = str(m.get("id") or "").lower().split(":")[0]
            if not base_id.startswith(BIG6_OR_PREFIXES):
                continue
            if base_id in ignored or base_id in known_or or base_id in seen_or:
                continue
            seen_or.add(base_id)
            untracked_or.append(
                {
                    "id": base_id,
                    "name": re.sub(r"\s*\((batch|free|extended|beta)\)\s*$", "", str(m.get("name") or base_id), flags=re.I),
                    "org": base_id.split("/")[0],
                    "source": "OpenRouter",
                    "releasedAt": dt.datetime.fromtimestamp(created, tz=dt.timezone.utc).strftime("%Y-%m-%d"),
                    "contextLength": m.get("context_length"),
                    "url": f"https://openrouter.ai/{base_id}",
                }
            )
            if len(untracked_or) >= 8:
                break
    except Exception:
        pass

    untracked_hf.sort(key=lambda x: x.get("likes", 0) * 10 + x.get("downloads", 0) / 100, reverse=True)
    combined = (untracked_or + untracked_hf)[:10]
    return {
        "checkedAt": now_kst.strftime("%Y-%m-%d %H:%M:%S KST"),
        "untrackedOpenRouter": untracked_or,
        "untrackedHf": untracked_hf[:8],
        "combined": combined,
        "totalUntracked": len(untracked_or) + len(untracked_hf),
        "radarTask": query_windows_task("\\AISpecLab-FrontierRadar"),
    }


def run_radar_check(notify: bool = False) -> dict[str, Any]:
    radar = scan_big6_frontier_radar()
    open_prs = fetch_open_github_prs()
    radar_prs = [p for p in open_prs if "radar" in str(p.get("title", "")).lower() or "news" in str(p.get("title", "")).lower()]

    seen_data = load_json(RADAR_SEEN_PATH, {"seenIds": []})
    seen_ids = set(seen_data.get("seenIds") or [])
    fresh_models = [item for item in radar["combined"] if item["id"] not in seen_ids]

    # A waiting PR is not a new model: it gets its own title, once a day.
    today = radar["checkedAt"][:10]
    pr_due = bool(radar_prs) and seen_data.get("prNotifiedOn") != today

    notified = False
    if notify and (fresh_models or pr_due):
        parts: list[str] = []
        if fresh_models:
            names = ", ".join(m["name"] for m in fresh_models[:3])
            parts.append(f"신규 미반영 빅6 모델 {len(fresh_models)}건: {names}")
        if radar_prs:
            parts.append(f"대기 PR {len(radar_prs)}건")
        parts.append("Creator Studio(127.0.0.1:43123)에서 확인하세요.")
        title = "🚨 AISpecLab 빅6 AI 신모델 감지" if fresh_models else f"AISpecLab 승인 대기 {len(radar_prs)}건"
        notified = send_windows_toast(title, " | ".join(parts))
        if notified:
            seen_ids.update(m["id"] for m in fresh_models)
            seen_data.update(seenIds=sorted(seen_ids), updatedAt=radar["checkedAt"])
            if radar_prs:
                seen_data["prNotifiedOn"] = today
            save_json(RADAR_SEEN_PATH, seen_data)

    summary = {
        "checkedAt": radar["checkedAt"],
        "totalUntracked": radar["totalUntracked"],
        "freshCount": len(fresh_models),
        "freshIds": [m["id"] for m in fresh_models],
        "openRadarPrs": len(radar_prs),
        "notified": notified,
    }
    save_json(LAST_RADAR_PATH, summary)
    return {"summary": summary, "radar": radar}


def main() -> None:
    parser = argparse.ArgumentParser(description="AISpecLab Dated Launch Scheduler & Big-6 Frontier Radar")
    parser.add_argument("--daily-check", action="store_true", help="Run daily sync, IndexNow ping & due-item check")
    parser.add_argument("--radar-check", action="store_true", help="Scan Big-6 AI Labs (HF Orgs + OpenRouter) for new drops")
    parser.add_argument("--notify", action="store_true", help="Show Windows notification if tasks/PRs/new models are detected")
    parser.add_argument("--skip-indexnow", action="store_true", help="Skip IndexNow ping during check")
    args = parser.parse_args()

    if args.radar_check:
        # The radar task runs every 6 hours, so comments do not wait for the daily check.
        print(sync_feedback(args.notify))
        if args.notify:
            import post_reminders

            print(f"[reminder] {post_reminders.send_due() or 'none'}")
        res = run_radar_check(notify=args.notify)
        print(json.dumps(res["summary"], ensure_ascii=False, indent=2))
    elif args.daily_check:
        res = run_daily_check(notify=args.notify, ping_indexnow=not args.skip_indexnow)
        print(json.dumps(res["log"], ensure_ascii=False, indent=2))
    else:
        st = get_schedule_status()
        print(f"[schedule] {st['todayKst']} | Done: {st['doneCount']}/{st['totalCount']} | Due today: {st['dueCount']}")
        for it in st["items"]:
            mark = "DONE" if it["done"] else it["ddayLabel"]
            print(f"  - [{it['dueDate']}] ({mark}) {it['title']}")


if __name__ == "__main__":
    main()
