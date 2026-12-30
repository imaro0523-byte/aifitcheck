#!/usr/bin/env python3
"""
AISpecLab — Automatic Site Traffic & Multi-Channel Growth Tracker

Collects, stores, visualizes, and reports traffic growth automatically:
  1. Site visits & privacy-first anonymous attribution from Abacus (`aifitcheck-pages-live`):
     - Daily total visitors (14-day trend + 7d vs prev 7d growth % + pre-campaign baseline %)
     - Anonymous channel breakdown (YouTube, Instagram, Threads, X, Bluesky, Dev.to, Reddit, Google, Naver, Bing, Direct, Other)
     - Anonymous landing section breakdown (/mac/, /rtx/, /laptop/, /iphone/, /galaxy/, /android/, /shorts/, /trends/, etc.)
     - Anonymous campaign & clip breakdown (device_fit_ko, device_fit_en, mac_fit_en, 4060, mini, oneplus, 5090, redmi, etc.)
  2. YouTube (@AISpecLab) live channel & per-video view/like/comment counts via YouTube Data API v3
  3. Bluesky (aispeclab.bsky.social) & Dev.to public engagement stats
  4. Writes persistent history (`promo-kits/traffic-history.json`) and interactive HTML report (`promo-kits/traffic-dashboard.html`)
  5. Optional `--notify` sends a concise daily Korean growth briefing to Telegram

Usage:
  .venv-shorts\\Scripts\\python.exe scripts\\traffic_report.py
  .venv-shorts\\Scripts\\python.exe scripts\\traffic_report.py --notify
  .venv-shorts\\Scripts\\python.exe scripts\\traffic_report.py --json --days 14
"""

from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

KST = dt.timezone(dt.timedelta(hours=9))
ABACUS_BASE = "https://abacus.jasoncameron.dev"
COUNTER_NAMESPACE = os.environ.get("NEXT_PUBLIC_COUNTER_NAMESPACE", "aifitcheck-pages-live").strip() or "aifitcheck-pages-live"
BLUESKY_HANDLE = os.environ.get("BLUESKY_PUBLIC_HANDLE", "aispeclab.bsky.social").strip()
DEVTO_USERNAME = os.environ.get("DEVTO_PUBLIC_USERNAME", "_5641bfd26c43aa2add69d").strip()

CHANNELS = (
    "youtube",
    "instagram",
    "threads",
    "x",
    "bluesky",
    "devto",
    "reddit",
    "google",
    "naver",
    "bing",
    "direct",
    "other",
)
SNS_CHANNELS = ("youtube", "instagram", "threads", "x", "bluesky", "devto", "reddit")
SEARCH_CHANNELS = ("google", "naver", "bing")

SECTIONS = (
    "home",
    "mac",
    "rtx",
    "laptop",
    "iphone",
    "galaxy",
    "android",
    "shorts",
    "trends",
    "device",
    "model",
    "guides",
    "news",
    "rankings",
    "roi",
    "cloud",
    "other",
)

CAMPAIGNS = (
    "device_fit_ko",
    "device_fit_en",
    "mac_fit_en",
    "local_ai_devices",
    "bluesky_daily",
    "bluesky_device",
    "youtube_shorts",
    "story_short_ko",
    "story_short_en",
    "social_profile",
)

CLIPS = (
    "mini",
    "4060",
    "5090",
    "oneplus",
    "redmi",
    "air",
    "studio",
    "rtx",
    "laptop",
    "iphone",
    "galaxy",
    "story",
    "profile",
    "channel_profile",
    "news",
    "guide",
)


def resolve_data_root() -> Path:
    """Resolve persistent local data directory (works seamlessly from git worktrees too)."""
    env_root = os.environ.get("AISPECLAB_DATA_ROOT", "").strip()
    if env_root:
        return Path(env_root)
    if (ROOT / "shorts-secrets" / "youtube_token.json").exists():
        return ROOT
    fallback = Path(r"C:\projects\aifitcheck")
    if (fallback / "shorts-secrets" / "youtube_token.json").exists():
        return fallback
    return ROOT


def get_paths(data_root: Path | None = None) -> dict[str, Path]:
    base = data_root or resolve_data_root()
    promo = base / "promo-kits"
    return {
        "root": base,
        "promo": promo,
        "history": promo / "traffic-history.json",
        "dashboard": promo / "traffic-dashboard.html",
        "publish_log": promo / "sns-publish-log.json",
        "youtube_queue": promo / "youtube-campaign-queue.json",
    }


def write_safely(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f"{path.name}.tmp")
    tmp.write_text(text, encoding="utf-8")
    for attempt in range(10):
        try:
            os.replace(tmp, path)
            return
        except PermissionError:
            if attempt == 9:
                raise
            time.sleep(0.15)


class AbacusClient:
    """Rate-limit-aware read-only client for Abacus counter API (30 req / 10s policy)."""

    def __init__(self, namespace: str = COUNTER_NAMESPACE, timeout: float = 6.0) -> None:
        self.namespace = namespace
        self.timeout = timeout
        self._remaining: int | None = None
        self._reset_ts: float = 0.0
        self.request_count = 0

    def _pace(self) -> None:
        if self._remaining is not None and self._remaining <= 2:
            wait = max(0.25, self._reset_ts - time.time() + 0.35)
            if 0 < wait <= 12:
                time.sleep(wait)
            self._remaining = None

    def get(self, key: str) -> int:
        url = f"{ABACUS_BASE}/get/{self.namespace}/{key}"
        for attempt in range(3):
            self._pace()
            req = urllib.request.Request(url, headers={"User-Agent": "AISpecLab-TrafficReport/1.0"})
            try:
                self.request_count += 1
                with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                    rem = resp.headers.get("ratelimit-remaining")
                    rst = resp.headers.get("ratelimit-reset")
                    if rem is not None and rem.isdigit():
                        self._remaining = int(rem)
                    if rst is not None:
                        try:
                            self._reset_ts = float(rst)
                        except ValueError:
                            pass
                    data = json.loads(resp.read().decode("utf-8"))
                    val = data.get("value", 0)
                    return int(val) if isinstance(val, (int, float)) else 0
            except urllib.error.HTTPError as exc:
                rem = exc.headers.get("ratelimit-remaining") if exc.headers else None
                rst = exc.headers.get("ratelimit-reset") if exc.headers else None
                if rem is not None and rem.isdigit():
                    self._remaining = int(rem)
                if rst is not None:
                    try:
                        self._reset_ts = float(rst)
                    except ValueError:
                        pass
                if exc.code == 404:
                    return 0
                if exc.code == 429 and attempt < 2:
                    wait = max(1.5, self._reset_ts - time.time() + 0.5) if self._reset_ts else 4.0
                    time.sleep(min(wait, 11.0))
                    self._remaining = None
                    continue
                return 0
            except (OSError, ValueError):
                if attempt < 2:
                    time.sleep(0.5)
                    continue
                return 0
        return 0


def load_history(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {"baseline": None, "dailyTotals": {}, "dailyAttribution": {}, "snapshots": []}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            data.setdefault("baseline", None)
            data.setdefault("dailyTotals", {})
            data.setdefault("dailyAttribution", {})
            data.setdefault("snapshots", [])
            return data
    except (OSError, ValueError):
        pass
    return {"baseline": None, "dailyTotals": {}, "dailyAttribution": {}, "snapshots": []}


def pct_change(current: float, previous: float) -> float | None:
    if previous <= 0:
        return None
    return round(((current - previous) / previous) * 100.0, 1)


def compute_growth_metrics(
    daily_totals: dict[str, int],
    today_utc: str,
    baseline: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Compute yesterday, 7d vs prev 7d, and post-baseline growth metrics from daily UTC visitor counts."""
    today_dt = dt.date.fromisoformat(today_utc)
    yesterday_dt = today_dt - dt.timedelta(days=1)
    prev_day_dt = today_dt - dt.timedelta(days=2)

    last_7_days = [(today_dt - dt.timedelta(days=i)).isoformat() for i in range(7, 0, -1)]
    prev_7_days = [(today_dt - dt.timedelta(days=i)).isoformat() for i in range(14, 7, -1)]

    today_val = int(daily_totals.get(today_utc, 0))
    yesterday_val = int(daily_totals.get(yesterday_dt.isoformat(), 0))
    prev_day_val = int(daily_totals.get(prev_day_dt.isoformat(), 0))

    last_7_sum = sum(int(daily_totals.get(d, 0)) for d in last_7_days)
    prev_7_sum = sum(int(daily_totals.get(d, 0)) for d in prev_7_days)
    last_7_avg = round(last_7_sum / 7.0, 1)
    prev_7_avg = round(prev_7_sum / 7.0, 1)

    baseline_avg = float(baseline.get("dailyAvg", 0)) if isinstance(baseline, dict) else 0.0
    baseline_since = str(baseline.get("recordedAtDate", "")) if isinstance(baseline, dict) else ""

    post_days = [
        int(v)
        for d, v in sorted(daily_totals.items())
        if baseline_since and d >= baseline_since and d < today_utc
    ]
    post_avg = round(sum(post_days) / len(post_days), 1) if post_days else None

    return {
        "todayUtc": today_utc,
        "todayVisits": today_val,
        "yesterdayDate": yesterday_dt.isoformat(),
        "yesterdayVisits": yesterday_val,
        "dayOverDayPct": pct_change(yesterday_val, prev_day_val),
        "last7DaysSum": last_7_sum,
        "last7DaysAvg": last_7_avg,
        "prev7DaysSum": prev_7_sum,
        "prev7DaysAvg": prev_7_avg,
        "weekOverWeekPct": pct_change(last_7_sum, prev_7_sum),
        "baselineDailyAvg": baseline_avg or None,
        "baselineSince": baseline_since or None,
        "postBaselineAvg": post_avg,
        "vsBaselinePct": pct_change(post_avg, baseline_avg) if (post_avg is not None and baseline_avg > 0) else None,
        "yesterdayVsBaselinePct": pct_change(yesterday_val, baseline_avg) if baseline_avg > 0 else None,
    }


def aggregate_attribution(daily_attribution: dict[str, dict[str, dict[str, int]]], dates: list[str]) -> dict[str, dict[str, int]]:
    agg: dict[str, dict[str, int]] = {"channels": {}, "sections": {}, "campaigns": {}, "clips": {}}
    for d in dates:
        entry = daily_attribution.get(d)
        if not isinstance(entry, dict):
            continue
        for group in ("channels", "sections", "campaigns", "clips"):
            bucket = entry.get(group) or {}
            for k, v in bucket.items():
                if v:
                    agg[group][k] = agg[group].get(k, 0) + int(v)
    return agg


def fetch_youtube_metrics(data_root: Path) -> dict[str, Any]:
    token_path = data_root / "shorts-secrets" / "youtube_token.json"
    if not token_path.exists():
        return {"available": False, "error": "youtube_token.json not found"}
    try:
        import upload_youtube as yt_mod  # noqa: E402

        orig_secrets = yt_mod.SECRETS_DIR
        orig_token = yt_mod.TOKEN_PATH
        yt_mod.SECRETS_DIR = data_root / "shorts-secrets"
        yt_mod.TOKEN_PATH = token_path
        try:
            service = yt_mod.get_youtube_service(interactive=False)
        finally:
            yt_mod.SECRETS_DIR = orig_secrets
            yt_mod.TOKEN_PATH = orig_token

        ch_resp = service.channels().list(part="snippet,statistics,contentDetails", mine=True).execute()
        items = ch_resp.get("items") or []
        if not items:
            return {"available": False, "error": "No channel returned"}
        ch = items[0]
        stats = ch.get("statistics") or {}
        uploads_pl = (ch.get("contentDetails") or {}).get("relatedPlaylists", {}).get("uploads", "")

        videos: list[dict[str, Any]] = []
        if uploads_pl:
            pl_items = (
                service.playlistItems()
                .list(part="snippet,status", playlistId=uploads_pl, maxResults=25)
                .execute()
                .get("items")
                or []
            )
            vid_ids = [i["snippet"]["resourceId"]["videoId"] for i in pl_items if i.get("snippet", {}).get("resourceId", {}).get("videoId")]
            vid_stats: dict[str, dict[str, Any]] = {}
            if vid_ids:
                v_resp = service.videos().list(part="statistics,status", id=",".join(vid_ids)).execute()
                for v in v_resp.get("items") or []:
                    vid_stats[v["id"]] = v
            for item in pl_items:
                vid = item["snippet"]["resourceId"]["videoId"]
                vinfo = vid_stats.get(vid, {})
                vstat = vinfo.get("statistics") or {}
                vstatus = vinfo.get("status") or item.get("status") or {}
                videos.append(
                    {
                        "videoId": vid,
                        "title": item["snippet"].get("title", ""),
                        "publishedAt": item["snippet"].get("publishedAt", ""),
                        "privacyStatus": vstatus.get("privacyStatus", ""),
                        "publishAt": vstatus.get("publishAt", ""),
                        "views": int(vstat.get("viewCount", 0) or 0),
                        "likes": int(vstat.get("likeCount", 0) or 0),
                        "comments": int(vstat.get("commentCount", 0) or 0),
                        "url": f"https://www.youtube.com/watch?v={vid}",
                    }
                )

        return {
            "available": True,
            "channelTitle": ch.get("snippet", {}).get("title", ""),
            "customUrl": ch.get("snippet", {}).get("customUrl", ""),
            "totalViews": int(stats.get("viewCount", 0) or 0),
            "subscribers": int(stats.get("subscriberCount", 0) or 0),
            "videoCount": int(stats.get("videoCount", 0) or 0),
            "recentVideos": videos,
        }
    except Exception as exc:
        return {"available": False, "error": str(exc)}


def fetch_bluesky_metrics(handle: str = BLUESKY_HANDLE) -> dict[str, Any]:
    try:
        prof_url = f"https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor={handle}"
        req = urllib.request.Request(prof_url, headers={"User-Agent": "AISpecLab-TrafficReport/1.0"})
        with urllib.request.urlopen(req, timeout=8) as resp:
            prof = json.loads(resp.read().decode("utf-8"))
        feed_url = f"https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor={handle}&limit=10"
        req2 = urllib.request.Request(feed_url, headers={"User-Agent": "AISpecLab-TrafficReport/1.0"})
        with urllib.request.urlopen(req2, timeout=8) as resp2:
            feed = json.loads(resp2.read().decode("utf-8")).get("feed") or []
        posts = []
        for entry in feed:
            post = entry.get("post") or {}
            rec = post.get("record") or {}
            embed_uri = ((rec.get("embed") or {}).get("external") or {}).get("uri", "")
            posts.append(
                {
                    "createdAt": rec.get("createdAt", ""),
                    "text": (rec.get("text") or "")[:140],
                    "url": embed_uri,
                    "likes": int(post.get("likeCount", 0) or 0),
                    "reposts": int(post.get("repostCount", 0) or 0),
                    "replies": int(post.get("replyCount", 0) or 0),
                }
            )
        return {
            "available": True,
            "handle": prof.get("handle", handle),
            "followers": int(prof.get("followersCount", 0) or 0),
            "postsCount": int(prof.get("postsCount", 0) or 0),
            "recentPosts": posts,
        }
    except Exception as exc:
        return {"available": False, "handle": handle, "error": str(exc)}


def fetch_devto_metrics(username: str = DEVTO_USERNAME) -> dict[str, Any]:
    try:
        url = f"https://dev.to/api/articles?username={username}&per_page=30"
        req = urllib.request.Request(url, headers={"User-Agent": "AISpecLab-TrafficReport/1.0"})
        with urllib.request.urlopen(req, timeout=8) as resp:
            articles = json.loads(resp.read().decode("utf-8"))
        if not isinstance(articles, list):
            articles = []
        return {
            "available": True,
            "username": username,
            "articleCount": len(articles),
            "totalReactions": sum(int(a.get("public_reactions_count", 0) or 0) for a in articles),
            "totalComments": sum(int(a.get("comments_count", 0) or 0) for a in articles),
            "recentArticles": [
                {
                    "title": a.get("title", ""),
                    "publishedAt": a.get("published_at", ""),
                    "reactions": int(a.get("public_reactions_count", 0) or 0),
                    "comments": int(a.get("comments_count", 0) or 0),
                    "url": a.get("url", ""),
                }
                for a in articles[:5]
            ],
        }
    except Exception as exc:
        return {"available": False, "username": username, "error": str(exc)}


def load_publish_log(path: Path) -> list[dict[str, Any]]:
    if not path.exists():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except (OSError, ValueError):
        return []


def collect_traffic_report(
    *,
    days: int = 14,
    attribution_days: int = 7,
    data_root: Path | None = None,
    abacus_client: AbacusClient | None = None,
    skip_external_social: bool = False,
) -> dict[str, Any]:
    paths = get_paths(data_root)
    history = load_history(paths["history"])
    client = abacus_client or AbacusClient()

    now_utc = dt.datetime.now(dt.timezone.utc)
    now_kst = now_utc.astimezone(KST)
    today_utc = now_utc.date().isoformat()
    yesterday_utc = (now_utc.date() - dt.timedelta(days=1)).isoformat()

    total_visits = client.get("total")
    daily_totals: dict[str, int] = dict(history.get("dailyTotals") or {})
    daily_attribution: dict[str, dict[str, dict[str, int]]] = dict(history.get("dailyAttribution") or {})

    # Refresh daily totals (cached for strictly finalized past days older than yesterday UTC).
    dates_window = [(now_utc.date() - dt.timedelta(days=i)).isoformat() for i in range(days - 1, -1, -1)]
    for d in dates_window:
        if d in daily_totals and d < yesterday_utc and daily_totals[d] > 0:
            continue
        daily_totals[d] = client.get(f"day-{d}")

    # Establish pre-campaign baseline once (average of complete days prior to first tracking snapshot).
    if not history.get("baseline"):
        complete_prior = [int(daily_totals[d]) for d in dates_window if d < today_utc and daily_totals.get(d, 0) > 0]
        if complete_prior:
            history["baseline"] = {
                "recordedAtDate": today_utc,
                "sampleDays": len(complete_prior),
                "dailyAvg": round(sum(complete_prior) / len(complete_prior), 1),
            }

    # Collect per-day attribution buckets for recent days (skip finalized cached days).
    attr_dates = [(now_utc.date() - dt.timedelta(days=i)).isoformat() for i in range(attribution_days - 1, -1, -1)]
    for d in attr_dates:
        existing = daily_attribution.get(d)
        if existing and existing.get("_finalized") and d < yesterday_utc:
            continue
        ch_map = {ch: client.get(f"d-{d}-ch-{ch}") for ch in CHANNELS}
        sec_map = {sec: client.get(f"d-{d}-sec-{sec}") for sec in SECTIONS}
        camp_map = {camp: client.get(f"d-{d}-camp-{camp}") for camp in CAMPAIGNS}
        clip_map = {clip: client.get(f"d-{d}-clip-{clip}") for clip in CLIPS}
        daily_attribution[d] = {
            "channels": {k: v for k, v in ch_map.items() if v > 0},
            "sections": {k: v for k, v in sec_map.items() if v > 0},
            "campaigns": {k: v for k, v in camp_map.items() if v > 0},
            "clips": {k: v for k, v in clip_map.items() if v > 0},
            "_finalized": d < yesterday_utc,
        }

    growth = compute_growth_metrics(daily_totals, today_utc, history.get("baseline"))
    attr_7d = aggregate_attribution(daily_attribution, attr_dates)
    attr_today = aggregate_attribution(daily_attribution, [today_utc])

    sns_7d = sum(attr_7d["channels"].get(c, 0) for c in SNS_CHANNELS)
    search_7d = sum(attr_7d["channels"].get(c, 0) for c in SEARCH_CHANNELS)

    youtube = {"available": False} if skip_external_social else fetch_youtube_metrics(paths["root"])
    bluesky = {"available": False} if skip_external_social else fetch_bluesky_metrics()
    devto = {"available": False} if skip_external_social else fetch_devto_metrics()
    publish_log = load_publish_log(paths["publish_log"])

    # Compute YouTube delta vs previous snapshot
    prev_snapshots = history.get("snapshots") or []
    prev_yt_views = None
    prev_yt_subs = None
    for snap in prev_snapshots:
        if isinstance(snap.get("youtubeTotalViews"), int):
            prev_yt_views = snap["youtubeTotalViews"]
            prev_yt_subs = snap.get("youtubeSubscribers")
            break
    if youtube.get("available"):
        youtube["viewsDelta"] = (youtube["totalViews"] - prev_yt_views) if prev_yt_views is not None else None
        youtube["subsDelta"] = (youtube["subscribers"] - prev_yt_subs) if prev_yt_subs is not None else None

    report: dict[str, Any] = {
        "generatedAtKst": now_kst.strftime("%Y-%m-%d %H:%M KST"),
        "generatedAtUtc": now_utc.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "site": {
            "namespace": client.namespace,
            "totalVisits": total_visits,
            "growth": growth,
            "dailySeries": [{"date": d, "visits": int(daily_totals.get(d, 0))} for d in dates_window],
            "attribution7d": attr_7d,
            "attributionToday": attr_today,
            "snsVisits7d": sns_7d,
            "searchVisits7d": search_7d,
            "abacusRequests": client.request_count,
        },
        "youtube": youtube,
        "bluesky": bluesky,
        "devto": devto,
        "publishLog": publish_log[:30],
    }

    snapshot = {
        "dateKst": now_kst.strftime("%Y-%m-%d"),
        "generatedAtUtc": report["generatedAtUtc"],
        "totalVisits": total_visits,
        "todayVisits": growth["todayVisits"],
        "yesterdayVisits": growth["yesterdayVisits"],
        "last7DaysSum": growth["last7DaysSum"],
        "snsVisits7d": sns_7d,
        "searchVisits7d": search_7d,
        "youtubeTotalViews": youtube.get("totalViews") if youtube.get("available") else None,
        "youtubeSubscribers": youtube.get("subscribers") if youtube.get("available") else None,
        "blueskyFollowers": bluesky.get("followers") if bluesky.get("available") else None,
        "blueskyPosts": bluesky.get("postsCount") if bluesky.get("available") else None,
    }

    # Keep at most 1 snapshot per KST date (latest wins) for clean daily trends.
    snaps = [s for s in prev_snapshots if s.get("dateKst") != snapshot["dateKst"]]
    snaps.insert(0, snapshot)

    history["dailyTotals"] = dict(sorted(daily_totals.items())[-90:])
    history["dailyAttribution"] = dict(sorted(daily_attribution.items())[-45:])
    history["snapshots"] = snaps[:90]
    history["latestReport"] = report

    write_safely(paths["history"], json.dumps(history, ensure_ascii=False, indent=2))
    write_safely(paths["dashboard"], render_html_dashboard(report))
    return report


def fmt_delta(val: float | None) -> str:
    if val is None:
        return "데이터 수집 중"
    sign = "+" if val > 0 else ""
    return f"{sign}{val:.1f}%"


def format_telegram_summary(report: dict[str, Any]) -> str:
    site = report["site"]
    g = site["growth"]
    yt = report.get("youtube") or {}
    bs = report.get("bluesky") or {}
    dev = report.get("devto") or {}

    lines = [
        f"📈 AISpecLab 일일 유입·성장 리포트 ({report['generatedAtKst']})",
        "",
        "🌐 사이트 방문자 (aispeclab.com)",
        f"• 누적: {site['totalVisits']:,}회 | 오늘(UTC): {g['todayVisits']:,}회",
        f"• 어제({g['yesterdayDate']}): {g['yesterdayVisits']:,}회 (전일 대비 {fmt_delta(g['dayOverDayPct'])})",
        f"• 최근 7일: {g['last7DaysSum']:,}회 (일평균 {g['last7DaysAvg']}회 · 직전 7일 대비 {fmt_delta(g['weekOverWeekPct'])})",
    ]
    if g.get("baselineDailyAvg"):
        lines.append(f"• 캠페인 기준선({g['baselineSince']} 이전 평균 {g['baselineDailyAvg']}회/일) 대비 어제: {fmt_delta(g['yesterdayVsBaselinePct'])}")

    ch = (site.get("attribution7d") or {}).get("channels") or {}
    if ch:
        top_ch = sorted(ch.items(), key=lambda kv: kv[1], reverse=True)[:6]
        lines.append("• 최근 7일 채널별 유입: " + " · ".join(f"{k} {v}" for k, v in top_ch))
    else:
        lines.append("• 채널별 UTM·리퍼러 집계: 방금 활성화되어 오늘부터 누적됩니다.")

    clips = (site.get("attribution7d") or {}).get("clips") or {}
    if clips:
        top_clips = sorted(clips.items(), key=lambda kv: kv[1], reverse=True)[:5]
        lines.append("• 인기 쇼츠·콘텐츠 클릭: " + " · ".join(f"{k} {v}" for k, v in top_clips))

    sec = (site.get("attribution7d") or {}).get("sections") or {}
    if sec:
        top_sec = sorted(sec.items(), key=lambda kv: kv[1], reverse=True)[:5]
        lines.append("• 인기 페이지 분류: " + " · ".join(f"/{k}/ {v}" for k, v in top_sec))

    if yt.get("available"):
        delta_txt = f" ({yt['viewsDelta']:+,})" if isinstance(yt.get("viewsDelta"), int) else ""
        lines.extend(
            [
                "",
                "▶️ YouTube (@AISpecLab)",
                f"• 누적 조회수: {yt['totalViews']:,}회{delta_txt} · 영상 {yt['videoCount']}편 · 구독자 {yt['subscribers']}명",
            ]
        )
        top_vids = sorted(yt.get("recentVideos") or [], key=lambda v: v.get("views", 0), reverse=True)[:3]
        for v in top_vids:
            lines.append(f"  - {v['views']:,}회 | {v['title'][:40]}")

    social_bits = []
    if bs.get("available"):
        social_bits.append(f"Bluesky 게시 {bs['postsCount']}건 · 팔로워 {bs['followers']}")
    if dev.get("available"):
        social_bits.append(f"Dev.to 글 {dev['articleCount']}편 · 반응 {dev['totalReactions']}")
    if social_bits:
        lines.append("")
        lines.append("📣 SNS 현황: " + " | ".join(social_bits))

    return "\n".join(lines)


def render_html_dashboard(report: dict[str, Any]) -> str:
    site = report["site"]
    g = site["growth"]
    series = site.get("dailySeries") or []
    max_v = max([s["visits"] for s in series] + [1])

    bars_html = []
    for item in series:
        pct = max(4, int((item["visits"] / max_v) * 100))
        d_short = html.escape(item["date"][5:])
        bars_html.append(
            f'<div class="bar-col" title="{html.escape(item["date"])}: {item["visits"]} visits">'
            f'<div class="bar-val">{item["visits"]}</div>'
            f'<div class="bar-track"><div class="bar-fill" style="height:{pct}%"></div></div>'
            f'<div class="bar-lbl">{d_short}</div></div>'
        )

    def kv_rows(mapping: dict[str, int], prefix: str = "") -> str:
        if not mapping:
            return '<tr><td colspan="2" class="muted">집계 데이터 대기 중 (새 방문이 들어오면 자동 표시됩니다)</td></tr>'
        rows = []
        for k, v in sorted(mapping.items(), key=lambda x: x[1], reverse=True):
            rows.append(f"<tr><td>{html.escape(prefix + k)}</td><td class='num'>{v:,}</td></tr>")
        return "".join(rows)

    attr7 = site.get("attribution7d") or {}
    yt = report.get("youtube") or {}
    yt_rows = []
    for v in (yt.get("recentVideos") or [])[:12]:
        badge = "공개" if v["privacyStatus"] == "public" else ("예약" if v.get("publishAt") else v["privacyStatus"])
        yt_rows.append(
            f"<tr><td><a href='{html.escape(v['url'])}' target='_blank' rel='noopener'>{html.escape(v['title'][:58])}</a></td>"
            f"<td>{html.escape(badge)}</td>"
            f"<td class='num'>{v['views']:,}</td>"
            f"<td class='num'>{v['likes']:,}</td></tr>"
        )
    yt_table = "".join(yt_rows) or '<tr><td colspan="4" class="muted">YouTube 데이터 없음</td></tr>'

    pub_rows = []
    for p in (report.get("publishLog") or [])[:15]:
        url = html.escape(str(p.get("url") or ""))
        link = f"<a href='{url}' target='_blank' rel='noopener'>{html.escape(str(p.get('title') or url)[:55])}</a>" if url else html.escape(str(p.get("title") or ""))
        pub_rows.append(
            f"<tr><td>{html.escape(str(p.get('postedAt', ''))[:16])}</td>"
            f"<td>{html.escape(str(p.get('platform', '')))}</td>"
            f"<td>{link}</td>"
            f"<td>{html.escape(str(p.get('status', '')))}</td></tr>"
        )
    pub_table = "".join(pub_rows) or '<tr><td colspan="4" class="muted">아직 기록된 캠페인 게시 이력이 없습니다.</td></tr>'

    wow = fmt_delta(g.get("weekOverWeekPct"))
    dod = fmt_delta(g.get("dayOverDayPct"))
    base_txt = f"{g['baselineDailyAvg']}/일" if g.get("baselineDailyAvg") else "—"

    return f"""<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>AISpecLab 유입·성장 자동 대시보드</title>
<style>
  :root {{ --bg:#0f172a; --card:#1e293b; --border:#334155; --text:#f8fafc; --muted:#94a3b8; --blue:#3b82f6; --green:#10b981; --amber:#f59e0b; }}
  * {{ box-sizing:border-box; }}
  body {{ margin:0; padding:24px; background:var(--bg); color:var(--text); font-family:system-ui,-apple-system,Segoe UI,sans-serif; }}
  .wrap {{ max-width:1180px; margin:0 auto; }}
  h1 {{ margin:0 0 6px; font-size:24px; }}
  .sub {{ color:var(--muted); font-size:13px; margin-bottom:20px; }}
  .kpis {{ display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:12px; margin-bottom:20px; }}
  .card {{ background:var(--card); border:1px solid var(--border); border-radius:14px; padding:16px; }}
  .kpi-lbl {{ font-size:12px; color:var(--muted); }}
  .kpi-val {{ font-size:26px; font-weight:800; margin-top:6px; }}
  .kpi-sub {{ font-size:12px; color:#93c5fd; margin-top:4px; }}
  .bars {{ display:flex; align-items:flex-end; gap:8px; height:180px; padding-top:16px; }}
  .bar-col {{ flex:1; display:flex; flex-direction:column; align-items:center; height:100%; }}
  .bar-val {{ font-size:11px; color:var(--muted); margin-bottom:4px; }}
  .bar-track {{ flex:1; width:100%; display:flex; align-items:flex-end; background:rgba(148,163,184,0.08); border-radius:6px; overflow:hidden; }}
  .bar-fill {{ width:100%; background:linear-gradient(180deg,#60a5fa,#2563eb); border-radius:6px 6px 0 0; }}
  .bar-lbl {{ font-size:11px; color:var(--muted); margin-top:6px; }}
  .grid2 {{ display:grid; grid-template-columns:repeat(auto-fit,minmax(320px,1fr)); gap:16px; margin-top:16px; }}
  table {{ width:100%; border-collapse:collapse; font-size:13px; margin-top:10px; }}
  th,td {{ padding:8px 6px; border-bottom:1px solid var(--border); text-align:left; }}
  th {{ color:var(--muted); font-weight:600; font-size:12px; }}
  td.num {{ text-align:right; font-variant-numeric:tabular-nums; font-weight:700; }}
  .muted {{ color:var(--muted); }}
  a {{ color:#93c5fd; text-decoration:none; }}
  a:hover {{ text-decoration:underline; }}
  h2 {{ margin:0; font-size:16px; }}
</style>
</head>
<body>
<div class="wrap">
  <h1>📈 AISpecLab 사이트 유입·SNS 성장 자동 대시보드</h1>
  <div class="sub">최종 갱신: {html.escape(report['generatedAtKst'])} · 프라이버시 100% 보호 익명 집계 (하드웨어 스펙·쿠키 전송 0%)</div>

  <div class="kpis">
    <div class="card">
      <div class="kpi-lbl">누적 사이트 방문</div>
      <div class="kpi-val">{site['totalVisits']:,}</div>
      <div class="kpi-sub">오늘(UTC): {g['todayVisits']:,}회</div>
    </div>
    <div class="card">
      <div class="kpi-lbl">어제 방문자 ({html.escape(g['yesterdayDate'])})</div>
      <div class="kpi-val">{g['yesterdayVisits']:,}</div>
      <div class="kpi-sub">전일 대비 {html.escape(dod)} · 기준선 {html.escape(base_txt)}</div>
    </div>
    <div class="card">
      <div class="kpi-lbl">최근 7일 합계</div>
      <div class="kpi-val">{g['last7DaysSum']:,}</div>
      <div class="kpi-sub">일평균 {g['last7DaysAvg']}회 · 직전 7일 대비 {html.escape(wow)}</div>
    </div>
    <div class="card">
      <div class="kpi-lbl">YouTube 누적 조회수 (@AISpecLab)</div>
      <div class="kpi-val">{yt.get('totalViews', 0):,}</div>
      <div class="kpi-sub">영상 {yt.get('videoCount', 0)}편 · 구독자 {yt.get('subscribers', 0)}명</div>
    </div>
    <div class="card">
      <div class="kpi-lbl">최근 7일 확인된 SNS / 검색 유입</div>
      <div class="kpi-val">{site['snsVisits7d']:,} / {site['searchVisits7d']:,}</div>
      <div class="kpi-sub">익명 채널·UTM 집계 기준</div>
    </div>
  </div>

  <div class="card">
    <h2>일별 사이트 방문자 추이 (최근 {len(series)}일 · UTC)</h2>
    <div class="bars">{''.join(bars_html)}</div>
  </div>

  <div class="grid2">
    <div class="card">
      <h2>채널별 유입 (최근 7일 · UTM + 리퍼러)</h2>
      <table><thead><tr><th>채널</th><th class="num">방문</th></tr></thead><tbody>{kv_rows(attr7.get('channels') or {})}</tbody></table>
    </div>
    <div class="card">
      <h2>쇼츠·캠페인 콘텐츠별 클릭 (최근 7일)</h2>
      <table><thead><tr><th>콘텐츠</th><th class="num">클릭</th></tr></thead><tbody>{kv_rows(attr7.get('clips') or {})}</tbody></table>
    </div>
    <div class="card">
      <h2>캠페인별 유입 (최근 7일)</h2>
      <table><thead><tr><th>캠페인</th><th class="num">방문</th></tr></thead><tbody>{kv_rows(attr7.get('campaigns') or {})}</tbody></table>
    </div>
    <div class="card">
      <h2>인기 페이지 분류 (최근 7일)</h2>
      <table><thead><tr><th>경로</th><th class="num">방문</th></tr></thead><tbody>{kv_rows(attr7.get('sections') or {}, '/')}</tbody></table>
    </div>
  </div>

  <div class="grid2">
    <div class="card">
      <h2>YouTube 최신 쇼츠 성과</h2>
      <table><thead><tr><th>제목</th><th>상태</th><th class="num">조회</th><th class="num">좋아요</th></tr></thead><tbody>{yt_table}</tbody></table>
    </div>
    <div class="card">
      <h2>최근 SNS 캠페인 게시 기록</h2>
      <table><thead><tr><th>시각</th><th>채널</th><th>내용</th><th>상태</th></tr></thead><tbody>{pub_table}</tbody></table>
    </div>
  </div>
</div>
</body>
</html>
"""


def main() -> None:
    parser = argparse.ArgumentParser(description="Collect AISpecLab traffic & SNS growth metrics")
    parser.add_argument("--days", type=int, default=14, help="Days of daily site totals to collect")
    parser.add_argument("--attr-days", type=int, default=7, help="Days of channel/section attribution to collect")
    parser.add_argument("--notify", action="store_true", help="Send daily Korean growth summary to Telegram")
    parser.add_argument("--json", action="store_true", help="Print report JSON to stdout")
    parser.add_argument("--skip-social", action="store_true", help="Skip YouTube/Bluesky/Dev.to external fetches")
    args = parser.parse_args()

    report = collect_traffic_report(
        days=max(7, min(args.days, 30)),
        attribution_days=max(1, min(args.attr_days, 14)),
        skip_external_social=args.skip_social,
    )
    summary = format_telegram_summary(report)

    if args.notify:
        import telegram_review as tg_mod  # noqa: E402

        ok = tg_mod.say(summary)
        print(f"[traffic] Telegram notify: {'sent' if ok else 'failed'}", file=sys.stderr)

    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(summary)


if __name__ == "__main__":
    main()
