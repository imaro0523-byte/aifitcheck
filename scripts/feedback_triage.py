#!/usr/bin/env python3
"""
AISpecLab — Multi-Channel Feedback Collector, AI Fact-Checker & Humble Reply Engine

Monitors incoming community feedback across:
  1. YouTube (@AISpecLab) comments via official YouTube Data API v3 (`youtube.force-ssl`)
  2. Dev.to article comments via Dev.to public API
  3. Website Bug Reports / Spec Corrections / Feature Ideas via GitHub Issues API

For every new item, evaluates factual accuracy & product improvement merit against
AISpecLab's real catalogs, prepares a clear Korean report for the owner BEFORE
any site edit happens, and drafts a warm, humble, non-defensive reply:
  - Never provokes, lectures, or argues defensively.
  - Admits mistakes openly and thanks the commenter ("덕분에 고쳤습니다, 고맙습니다!").
  - Admits unknowns honestly ("이 부분은 아직 직접 확인 전이라 확인 후 공유드리겠습니다!").

All outgoing replies and site changes require explicit Owner Approval in Creator Studio.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = ROOT / "scripts"
INBOX_DIR = ROOT / "feedback-inbox"
INBOX_PATH = INBOX_DIR / "inbox.json"
CONFIG_PATH = INBOX_DIR / "config.json"
APPROVED_MD_PATH = INBOX_DIR / "approved-improvements.md"

if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import upload_youtube as yt_mod  # noqa: E402

KST = dt.timezone(dt.timedelta(hours=9))
DEFAULT_CONFIG = {
    "githubRepo": "imaro0523-byte/aifitcheck",
    "devtoUsername": "_5641bfd26c43aa2add69d",
    "mediumUsername": "imaro0523",
    "hnUsername": "Aispeclab",
    "youtubeChannelId": yt_mod.EXPECTED_CHANNEL_ID,
    "geminiModel": "gemini-3.5-flash-lite",
}

LAUNCHED_CHANNELS = [
    {
        "id": "product-hunt",
        "name": "Product Hunt",
        "mode": "알림 확인 + 붙여넣기 판별",
        "url": "https://www.producthunt.com/products/aispeclab?launch=aispeclab",
    },
    {
        "id": "medium",
        "name": "Medium (3편)",
        "mode": "RSS 확인 + 알림함",
        "url": "https://medium.com/me/notifications",
    },
    {
        "id": "alternativeto",
        "name": "AlternativeTo",
        "mode": "승인·리뷰 확인",
        "url": "https://alternativeto.net/user/profile/",
    },
    {
        "id": "uneed",
        "name": "Uneed",
        "mode": "대시보드 확인",
        "url": "https://www.uneed.best/edit/waiting-line/91768?new=true&tab=media",
    },
    {
        "id": "saashub",
        "name": "SaaSHub",
        "mode": "등록 상태 확인",
        "url": "https://www.saashub.com/",
    },
    {
        "id": "betalist",
        "name": "BetaList",
        "mode": "제출 상태 확인",
        "url": "https://betalist.com/submissions/210250/wizard/review",
    },
    {
        "id": "devto",
        "name": "Dev.to",
        "mode": "API 자동 수집 중",
        "url": "https://dev.to/notifications",
    },
    {
        "id": "reddit",
        "name": "Reddit",
        "mode": "인박스 확인 + 붙여넣기",
        "url": "https://www.reddit.com/message/inbox",
    },
    {
        "id": "hackernews",
        "name": "Hacker News",
        "mode": "Algolia API 자동 감시 중",
        "url": "https://news.ycombinator.com/threads?id=Aispeclab",
    },
    {
        "id": "geeknews",
        "name": "GeekNews (12/21~)",
        "mode": "프로필 완료 · 7일 대기",
        "url": "https://news.hada.io/@aispeclab",
    },
]


def load_local_env() -> None:
    for fname in (".env.shorts.local", ".env.local", ".env"):
        p = ROOT / fname
        if not p.exists():
            continue
        for raw in p.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip("'\"")
            if k and v and k not in os.environ:
                os.environ[k] = v


load_local_env()


def load_config() -> dict:
    INBOX_DIR.mkdir(parents=True, exist_ok=True)
    if not CONFIG_PATH.exists():
        CONFIG_PATH.write_text(json.dumps(DEFAULT_CONFIG, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        return dict(DEFAULT_CONFIG)
    try:
        data = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        merged = dict(DEFAULT_CONFIG)
        if isinstance(data, dict):
            merged.update(data)
        return merged
    except Exception:
        return dict(DEFAULT_CONFIG)


def save_config(cfg: dict) -> None:
    INBOX_DIR.mkdir(parents=True, exist_ok=True)
    CONFIG_PATH.write_text(json.dumps(cfg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def load_inbox() -> dict:
    INBOX_DIR.mkdir(parents=True, exist_ok=True)
    if not INBOX_PATH.exists():
        return {"lastSyncedAt": "", "sourcesStatus": {}, "items": []}
    try:
        data = json.loads(INBOX_PATH.read_text(encoding="utf-8"))
        if isinstance(data, dict) and isinstance(data.get("items"), list):
            return data
    except Exception:
        pass
    return {"lastSyncedAt": "", "sourcesStatus": {}, "items": []}


def save_inbox(inbox: dict) -> None:
    INBOX_DIR.mkdir(parents=True, exist_ok=True)
    INBOX_PATH.write_text(json.dumps(inbox, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def strip_html(text: str) -> str:
    clean = re.sub(r"<br\s*/?>", "\n", str(text or ""), flags=re.I)
    clean = re.sub(r"<[^>]+>", "", clean)
    return re.sub(r"\n{3,}", "\n\n", clean).strip()


def http_get_json(url: str, timeout: int = 10) -> object:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "AISpecLab-FeedbackTriage/1.0 (+https://aispeclab.com)",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


# --- Source 1: YouTube Comments ---
def fetch_youtube_comments(channel_id: str) -> tuple[list[dict], str]:
    items: list[dict] = []
    if not yt_mod.TOKEN_PATH.exists():
        return items, "YouTube OAuth 토큰 없음 (미연결)"
    try:
        yt = yt_mod.get_youtube_service()
        resp = (
            yt.commentThreads()
            .list(
                part="snippet,replies",
                allThreadsRelatedToChannelId=channel_id,
                maxResults=40,
                order="time",
                textFormat="plainText",
            )
            .execute()
        )
        for thread in resp.get("items", []):
            top = thread.get("snippet", {}).get("topLevelComment", {})
            top_snip = top.get("snippet", {})
            author_ch = (top_snip.get("authorChannelId") or {}).get("value", "")
            # Skip our own pinned/channel comments
            if author_ch == channel_id:
                continue

            thread_id = thread.get("id", "") or top.get("id", "")
            video_id = top_snip.get("videoId", "") or thread.get("snippet", {}).get("videoId", "")
            text = (top_snip.get("textDisplay") or top_snip.get("textOriginal") or "").strip()
            if not text:
                continue

            # Check if @AISpecLab already replied to this thread
            replies = (thread.get("replies") or {}).get("comments") or []
            already_replied = any(
                ((r.get("snippet") or {}).get("authorChannelId") or {}).get("value") == channel_id
                for r in replies
            )

            items.append(
                {
                    "id": f"yt:{thread_id}",
                    "source": "youtube",
                    "sourceLabel": "YouTube 댓글",
                    "externalId": thread_id,
                    "author": top_snip.get("authorDisplayName") or "YouTube User",
                    "contextTitle": f"YouTube 영상 ({video_id})",
                    "contextUrl": f"https://www.youtube.com/watch?v={video_id}&lc={thread_id}",
                    "text": text,
                    "createdAt": top_snip.get("publishedAt", ""),
                    "canAutoReply": True,
                    "alreadyRepliedRemote": already_replied,
                }
            )
        return items, f"정상 조회 (외부 댓글 {len(items)}건)"
    except Exception as exc:
        return items, f"조회 실패: {str(exc)[:140]}"


def fetch_github_issues(repo: str) -> tuple[list[dict], str]:
    items: list[dict] = []
    try:
        raw = http_get_json(f"https://api.github.com/repos/{repo}/issues?state=open&per_page=30")
        if not isinstance(raw, list):
            return items, "응답 형식 오류"
        for issue in raw:
            # GitHub Issues API also returns Pull Requests; skip PRs
            if "pull_request" in issue:
                continue
            num = issue.get("number")
            title = (issue.get("title") or "").strip()
            body = (issue.get("body") or "").strip()
            author = ((issue.get("user") or {}).get("login") or "GitHub User").strip()
            combined = f"{title}\n\n{body}".strip()
            items.append(
                {
                    "id": f"gh:{num}",
                    "source": "website-github",
                    "sourceLabel": "웹앱 문의·제보 (GitHub)",
                    "externalId": str(num),
                    "author": author,
                    "contextTitle": f"Issue #{num}: {title}",
                    "contextUrl": issue.get("html_url", f"https://github.com/{repo}/issues/{num}"),
                    "text": combined[:2000],
                    "createdAt": issue.get("created_at", ""),
                    "canAutoReply": False,
                    "alreadyRepliedRemote": (issue.get("comments") or 0) > 0,
                }
            )
        return items, f"정상 조회 (열린 문의·제보 {len(items)}건)"
    except Exception as exc:
        return items, f"조회 실패: {str(exc)[:140]}"


def fetch_devto_comments(username: str) -> tuple[list[dict], str]:
    items: list[dict] = []
    if not username:
        return items, "Dev.to 사용자명 미설정"
    try:
        articles = http_get_json(f"https://dev.to/api/articles?username={urllib.parse.quote(username)}&per_page=10")
        if not isinstance(articles, list):
            return items, "기사 목록 없음"
        for art in articles:
            art_id = art.get("id")
            art_title = art.get("title") or "Dev.to Article"
            art_url = art.get("url") or "https://dev.to/"
            if not art_id:
                continue
            if (art.get("comments_count") or 0) == 0:
                continue
            comments = http_get_json(f"https://dev.to/api/comments?a_id={art_id}")
            if not isinstance(comments, list):
                continue

            def walk(clist: list[dict]) -> None:
                for c in clist:
                    u = c.get("user") or {}
                    uname = (u.get("username") or "").strip()
                    cid = c.get("id_code") or ""
                    body = strip_html(c.get("body_html") or "")
                    if uname.lower() != username.lower() and body:
                        children = c.get("children") or []
                        replied = any(
                            ((ch.get("user") or {}).get("username") or "").lower() == username.lower()
                            for ch in children
                        )
                        items.append(
                            {
                                "id": f"devto:{cid}",
                                "source": "devto",
                                "sourceLabel": "Dev.to 댓글",
                                "externalId": cid,
                                "author": u.get("name") or uname or "Dev.to Reader",
                                "contextTitle": art_title,
                                "contextUrl": f"{art_url}#comment-{cid}",
                                "text": body[:1800],
                                "createdAt": c.get("created_at", ""),
                                "canAutoReply": False,
                                "alreadyRepliedRemote": replied,
                            }
                        )
                    if c.get("children"):
                        walk(c["children"])

            walk(comments)
        return items, f"정상 조회 (기사 {len(articles)}편 / 댓글 {len(items)}건)"
    except Exception as exc:
        return items, f"조회 실패: {str(exc)[:140]}"


def fetch_hn_mentions(hn_username: str) -> tuple[list[dict], str]:
    items: list[dict] = []
    try:
        data = http_get_json(
            "https://hn.algolia.com/api/v1/search_by_date?query=aispeclab&tags=(story,comment)&hitsPerPage=20"
        )
        hits = (data or {}).get("hits") if isinstance(data, dict) else []
        for h in hits or []:
            author = (h.get("author") or "").strip()
            if hn_username and author.lower() == hn_username.lower():
                continue
            oid = str(h.get("objectID") or "")
            raw_text = h.get("comment_text") or h.get("story_text") or h.get("title") or ""
            text = strip_html(raw_text)
            story_title = h.get("story_title") or h.get("title") or "Hacker News Discussion"
            hit_url = str(h.get("url") or "")
            if not oid or not text:
                continue
            if "aispeclab" not in f"{text} {story_title} {hit_url}".lower():
                continue
            items.append(
                {
                    "id": f"hn:{oid}",
                    "source": "hackernews",
                    "sourceLabel": "Hacker News 댓글/언급",
                    "externalId": oid,
                    "author": author or "HN User",
                    "contextTitle": f"HN: {story_title}",
                    "contextUrl": f"https://news.ycombinator.com/item?id={oid}",
                    "text": text[:1800],
                    "createdAt": h.get("created_at", ""),
                    "canAutoReply": False,
                    "alreadyRepliedRemote": False,
                }
            )
        return items, f"정상 감시 (외부 언급 {len(items)}건)"
    except Exception as exc:
        return items, f"조회 실패: {str(exc)[:140]}"


def check_medium_rss(medium_username: str) -> str:
    if not medium_username:
        return "Medium 계정 미설정"
    try:
        req = urllib.request.Request(
            f"https://medium.com/feed/@{urllib.parse.quote(medium_username)}",
            headers={"User-Agent": "AISpecLab-FeedbackTriage/1.0 (+https://aispeclab.com)"},
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            xml = resp.read().decode("utf-8", errors="ignore")
        cnt = len(re.findall(r"<item\b", xml, flags=re.I))
        return f"정상 연결 (발행 글 {cnt}편 확인 · 댓글은 알림함/붙여넣기 연동)"
    except Exception as exc:
        return f"조회 실패: {str(exc)[:120]}"


def fetch_web_mentions() -> tuple[list[dict], str]:
    items: list[dict] = []
    try:
        req = urllib.request.Request(
            "https://news.google.com/rss/search?q=%22aispeclab.com%22+OR+%22AISpecLab%22",
            headers={"User-Agent": "AISpecLab-FeedbackTriage/1.0 (+https://aispeclab.com)"},
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            xml = resp.read().decode("utf-8", errors="ignore")
        blocks = re.findall(r"<item\b[^>]*>([\s\S]*?)</item>", xml, flags=re.I)
        for idx, blk in enumerate(blocks[:10]):
            tm = re.search(r"<title[^>]*>([\s\S]*?)</title>", blk, flags=re.I)
            lm = re.search(r"<link[^>]*>([\s\S]*?)</link>", blk, flags=re.I)
            pm = re.search(r"<pubDate[^>]*>([\s\S]*?)</pubDate>", blk, flags=re.I)
            title = strip_html(tm.group(1) if tm else "")
            url = strip_html(lm.group(1) if lm else "")
            if not title or "aispeclab" not in (title + " " + url).lower():
                continue
            items.append(
                {
                    "id": f"web:{abs(hash(url or title)) % 10**9}",
                    "source": "web-mention",
                    "sourceLabel": "웹·뉴스 언급",
                    "externalId": str(idx),
                    "author": "Web Mention",
                    "contextTitle": title[:140],
                    "contextUrl": url or "https://aispeclab.com/",
                    "text": title,
                    "createdAt": strip_html(pm.group(1) if pm else ""),
                    "canAutoReply": False,
                    "alreadyRepliedRemote": False,
                }
            )
        return items, f"정상 감시 (외부 웹 언급 {len(items)}건)"
    except Exception as exc:
        return items, f"조회 실패: {str(exc)[:120]}"


def import_manual_feedback(source_name: str, author: str, context_url: str, text: str) -> dict:
    """Import a comment/review from Product Hunt, Medium, AlternativeTo, Reddit, BetaList, or email into the approval inbox."""
    text = text.strip()
    if not text:
        raise ValueError("댓글 또는 문의 내용을 입력해 주세요.")
    cfg = load_config()
    inbox = load_inbox()
    now_kst = dt.datetime.now(KST)
    iid = f"manual:{now_kst.strftime('%Y%m%d%H%M%S')}"
    raw = {
        "id": iid,
        "source": source_name.lower().replace(" ", "-"),
        "sourceLabel": f"{source_name} (수동 접수)",
        "externalId": iid,
        "author": author.strip() or f"{source_name} 사용자",
        "contextTitle": f"{source_name} 피드백·댓글",
        "contextUrl": context_url.strip() or "https://aispeclab.com/",
        "text": text[:2000],
        "createdAt": now_kst.isoformat(),
        "canAutoReply": False,
        "alreadyRepliedRemote": False,
    }
    triage = evaluate_item_with_gemini(raw, load_site_grounding_summary(), cfg["geminiModel"])
    item = {
        **raw,
        **triage,
        "ownerStatus": "new",
        "replyStatus": "pending",
        "repliedAt": "",
        "ownerNote": "",
        "syncedAt": now_kst.strftime("%Y-%m-%d %H:%M KST"),
    }
    inbox["items"] = [item] + [x for x in inbox.get("items", []) if x.get("id") != iid]
    inbox["launchedChannels"] = LAUNCHED_CHANNELS
    save_inbox(inbox)
    return item


def load_site_grounding_summary() -> str:
    """Compact factual snapshot of AISpecLab's catalogs so Gemini fact-checks accurately."""
    parts = [
        "AISpecLab (https://aispeclab.com): 100% browser-local WebGPU/WebGL2 Local AI hardware checker (zero server upload), 10 languages.",
        "Exact Data Files: src/data/devices.json (82+ hardware specs), src/data/hardware-roi.json (PC vs Cloud prices/wattage/Reddit reviews), src/data/local-models.json (models), src/data/rankings.json (rankings), src/data/trends.json (trends/free courses).",
        "OS Safe Memory Margins: Discrete GPU = VRAM - 1GB; Apple Silicon = 70% unified default (note sysctl can raise); Smartphones = 60%.",
    ]
    try:
        hw = json.loads((ROOT / "src/data/hardware-roi.json").read_text(encoding="utf-8"))
        presets = [
            f"{p['deviceSlug']}(${p['priceUsd']}/{p['priceKrw']}KRW, {p['loadWatts']}W)"
            for p in hw.get("presets", [])
        ]
        parts.append("ROI Hardware Presets: " + ", ".join(presets))
    except Exception:
        pass
    try:
        devs = json.loads((ROOT / "src/data/devices.json").read_text(encoding="utf-8"))
        parts.append(f"Total Catalog Devices: {len(devs)} (incl. Mac mini M4/M4 Pro, Mac Studio M5 Max 128GB 614GB/s, NVIDIA DGX Spark 128GB 273GB/s, RTX 5090/4060/3060).")
    except Exception:
        pass
    return "\n".join(parts)


def fallback_triage(item: dict) -> dict:
    """Warm, humble deterministic fallback when Gemini API is unavailable."""
    text = item.get("text", "")
    is_korean = bool(re.search(r"[가-힣]", text))
    lower = text.lower()
    is_error_hint = any(k in lower for k in ["틀렸", "오류", "잘못", "안됨", "버그", "wrong", "incorrect", "bug", "broken", "outdated"])
    is_idea_hint = any(k in lower for k in ["추가", "있으면 좋", "개선", "제안", "feature", "add ", "suggest", "would be nice"])

    if is_error_hint:
        verdict = "uncertain_needs_check"
        should_update = True
        report = "사용자가 오류 또는 수정 사항을 제보했습니다. 실제 사이트 데이터와 공식 스펙을 교차 확인한 뒤 반영 여부를 결정해 주세요."
        proposed = "제보된 항목의 실제 수치/동작 확인 후 수정 여부 결정"
        reply = (
            "소중한 제보 정말 감사합니다! 말씀해 주신 부분 바로 다시 확인해 보겠습니다. "
            "제가 잘못 적은 부분이 확인되면 덕분에 빠르게 고쳐서 반영해 두겠습니다. 알려주셔서 고맙습니다!"
            if is_korean
            else "Thank you so much for pointing this out! I'll double-check this right away—if I got it wrong, I'll fix it promptly. Really appreciate you taking the time to let me know!"
        )
    elif is_idea_hint:
        verdict = "good_idea"
        should_update = True
        report = "사용자가 기능/기기 추가 등 개선 아이디어를 제안했습니다. 검토 후 반영 대기열에 올릴지 결정해 주세요."
        proposed = "제안된 기능/기기 추가 검토"
        reply = (
            "오, 정말 좋은 아이디어네요! 말씀해 주신 내용 바로 메모해서 사이트 개선 검토 리스트에 올려두겠습니다. "
            "귀한 의견 나눠주셔서 진심으로 감사합니다!"
            if is_korean
            else "That's a really practical suggestion—thank you! I've added it to my improvement review list so I can look into adding it. Really appreciate the feedback!"
        )
    else:
        verdict = "question_or_thanks"
        should_update = False
        report = "일반 의견 또는 질문 댓글입니다. 친절하게 대댓글로 응답해 주시면 좋습니다."
        proposed = "사이트 수정 불필요 · 친절한 대댓글 응답 권장"
        reply = (
            "댓글 남겨주셔서 정말 감사합니다! 궁금하신 점이나 더 확인해 봤으면 하는 기기·모델이 있으시면 언제든 편하게 알려주세요. "
            "혹시 제가 아직 직접 확인해 보지 못한 부분은 솔직히 확인해 보고 다시 공유드리겠습니다!"
            if is_korean
            else "Thanks so much for leaving a comment! Feel free to let me know if there's any hardware or model you'd like checked—and if I'm not 100% sure on something, I'll happily verify it first."
        )

    return {
        "verdict": verdict,
        "shouldUpdateSite": should_update,
        "confidence": "medium",
        "reportToOwnerKo": report,
        "proposedChangeKo": proposed,
        "draftReply": reply,
        "evaluatedBy": "deterministic-fallback",
    }


def evaluate_item_with_gemini(item: dict, grounding: str, model_name: str) -> dict:
    api_key = (os.environ.get("GEMINI_API_KEY") or "").strip()
    if not api_key or not api_key.isascii():
        return fallback_triage(item)

    prompt = f"""You are the honest, humble community & product triage assistant for AISpecLab.
Analyze this incoming user comment / bug report / suggestion and return ONLY valid raw JSON (no markdown fences).

SITE CONTEXT:
{grounding}

INCOMING MESSAGE:
- Source: {item.get('sourceLabel')}
- Context: {item.get('contextTitle')}
- Author: {item.get('author')}
- Message:
{item.get('text')}

STRICT EVALUATION & REPLY RULES:
1. Fact-check objectively: Is the user pointing out a real mistake/outdated fact, proposing a genuinely helpful feature/device, asking a question, or posting spam/trolling?
2. NEVER auto-modify anything; write `reportToOwnerKo` (in clear Korean) advising the owner whether this is factually true / genuinely valuable and what file or content to update if approved.
3. Draft `draftReply` in the SAME LANGUAGE as the user's message (Korean->Korean, English->English, Japanese->Japanese, etc.) obeying these exact tone rules:
   - NEVER provoke, argue defensively, talk down, lecture, or sound sarcastic ("글 올린 사람을 절대 긁지 말고 따뜻하고 친절하게").
   - If the user caught an actual error or valid correction: admit it openly without excuses, thank them warmly, and say you will fix it thanks to them ("확인해 보니 제가 틀렸네요! 덕분에 바로 고쳐서 반영하겠습니다. 정말 고맙습니다!").
   - If you are NOT 100% certain of a fact/claim: NEVER bluff or make up an answer—honestly say you don't know yet / need to verify it yourself first ("솔직히 이 부분은 제가 아직 직접 확인해 보지 못해 확답드리기 어렵네요. 꼼꼼히 확인해 보고 알려드리겠습니다!").
   - If the user shared a great idea: thank them sincerely and note it's queued for review/improvement.
   - If the user slightly misunderstood something: empathize first without making them feel wrong, gently clarify, and offer to make the UI/wording clearer.
   - If it is obvious spam/abusive trolling (`spam_or_troll`): leave `draftReply` as empty string `""` (do not feed trolls).
   - Keep `draftReply` concise (2–4 natural, human sentences — never robotic corporate boilerplate).

Return raw JSON with this exact schema:
{{
  "verdict": "factual_error_confirmed | good_idea | uncertain_needs_check | question_or_thanks | spam_or_troll",
  "shouldUpdateSite": true,
  "confidence": "high | medium | low",
  "reportToOwnerKo": "운영자에게 보고하는 2~3문장 한국어 분석 (사실 여부 + 반영 가치)",
  "proposedChangeKo": "승인 시 수정 제안 (예: src/data/devices.json 스펙 수정 / 수정 불필요)",
  "draftReply": "상대방 언어에 맞춘 따뜻하고 솔직한 대댓글 초안 (스팸이면 빈 문자열)"
}}"""

    endpoint = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{urllib.parse.quote(model_name)}:generateContent?key={urllib.parse.quote(api_key)}"
    )
    payload = json.dumps(
        {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0.35},
        }
    ).encode("utf-8")

    try:
        req = urllib.request.Request(
            endpoint,
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
        cleaned = re.sub(r"^```json\s*|\s*```$", "", raw_text.strip())
        parsed = json.loads(cleaned)
        valid_verdicts = {
            "factual_error_confirmed",
            "good_idea",
            "uncertain_needs_check",
            "question_or_thanks",
            "spam_or_troll",
        }
        verdict = parsed.get("verdict") if parsed.get("verdict") in valid_verdicts else "uncertain_needs_check"
        return {
            "verdict": verdict,
            "shouldUpdateSite": bool(parsed.get("shouldUpdateSite", False)),
            "confidence": str(parsed.get("confidence", "medium")),
            "reportToOwnerKo": str(parsed.get("reportToOwnerKo", "")).strip(),
            "proposedChangeKo": str(parsed.get("proposedChangeKo", "")).strip(),
            "draftReply": str(parsed.get("draftReply", "")).strip(),
            "evaluatedBy": model_name,
        }
    except Exception:
        return fallback_triage(item)


def sync_all_feedback(force_reeval: bool = False) -> dict:
    cfg = load_config()
    inbox = load_inbox()
    existing_by_id = {it["id"]: it for it in inbox.get("items", []) if isinstance(it, dict) and it.get("id")}

    yt_items, yt_status = fetch_youtube_comments(cfg["youtubeChannelId"])
    gh_items, gh_status = fetch_github_issues(cfg["githubRepo"])
    devto_items, devto_status = fetch_devto_comments(cfg["devtoUsername"])
    hn_items, hn_status = fetch_hn_mentions(cfg.get("hnUsername", "Aispeclab"))
    web_items, web_status = fetch_web_mentions()
    medium_status = check_medium_rss(cfg.get("mediumUsername", "imaro0523"))

    grounding = load_site_grounding_summary()
    all_fetched = yt_items + gh_items + devto_items + hn_items + web_items
    new_count = 0

    for raw in all_fetched:
        iid = raw["id"]
        prev = existing_by_id.get(iid)
        if prev and not force_reeval:
            # Refresh live metadata while preserving owner's status/edits
            prev["alreadyRepliedRemote"] = raw["alreadyRepliedRemote"]
            if raw["alreadyRepliedRemote"] and prev.get("replyStatus") == "pending":
                prev["replyStatus"] = "replied"
            continue

        triage = evaluate_item_with_gemini(raw, grounding, cfg["geminiModel"])
        merged = {
            **raw,
            **triage,
            "ownerStatus": prev.get("ownerStatus", "new") if prev else "new",  # new | approved_for_site | done | ignored
            "replyStatus": (
                "replied"
                if raw["alreadyRepliedRemote"]
                else (prev.get("replyStatus", "pending") if prev else "pending")
            ),
            "repliedAt": prev.get("repliedAt", "") if prev else "",
            "ownerNote": prev.get("ownerNote", "") if prev else "",
            "syncedAt": dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M KST"),
        }
        existing_by_id[iid] = merged
        new_count += 1

    items_sorted = sorted(
        existing_by_id.values(),
        key=lambda x: (
            0 if x.get("ownerStatus") == "new" and x.get("replyStatus") == "pending" else 1,
            x.get("createdAt") or "",
        ),
        reverse=False,
    )
    # Sort newest first within each group
    pending_items = sorted(
        [x for x in existing_by_id.values() if x.get("ownerStatus") == "new"],
        key=lambda x: x.get("createdAt") or "",
        reverse=True,
    )
    other_items = sorted(
        [x for x in existing_by_id.values() if x.get("ownerStatus") != "new"],
        key=lambda x: x.get("createdAt") or "",
        reverse=True,
    )
    items_sorted = pending_items + other_items

    inbox["lastSyncedAt"] = dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M:%S KST")
    inbox["sourcesStatus"] = {
        "youtube": yt_status,
        "github": gh_status,
        "devto": devto_status,
        "hackernews": hn_status,
        "medium": medium_status,
        "webMentions": web_status,
    }
    inbox["launchedChannels"] = LAUNCHED_CHANNELS
    inbox["items"] = items_sorted[:200]
    save_inbox(inbox)
    return {"inbox": inbox, "newCount": new_count}


def post_youtube_reply(item_id: str, reply_text: str) -> dict:
    reply_text = reply_text.strip()
    if not reply_text:
        raise ValueError("대댓글 내용이 비어 있습니다.")

    inbox = load_inbox()
    target = next((it for it in inbox["items"] if it.get("id") == item_id), None)
    if not target:
        raise ValueError("해당 항목을 찾을 수 없습니다.")
    if target.get("source") != "youtube":
        raise ValueError("자동 대댓글 API 게시는 YouTube 댓글에서만 지원됩니다.")

    parent_id = target.get("externalId", "")
    if not parent_id:
        raise ValueError("YouTube 댓글 스레드 ID가 없습니다.")

    yt = yt_mod.get_youtube_service()
    res = (
        yt.comments()
        .insert(
            part="snippet",
            body={
                "snippet": {
                    "parentId": parent_id,
                    "textOriginal": reply_text,
                }
            },
        )
        .execute()
    )
    target["draftReply"] = reply_text
    target["replyStatus"] = "replied"
    target["alreadyRepliedRemote"] = True
    target["repliedAt"] = dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M KST")
    if target.get("ownerStatus") == "new" and not target.get("shouldUpdateSite"):
        target["ownerStatus"] = "done"
    save_inbox(inbox)
    return {"replyId": res.get("id", ""), "item": target}


def update_item_status(item_id: str, owner_status: str, draft_reply: str | None = None, owner_note: str | None = None) -> dict:
    if owner_status not in ("new", "approved_for_site", "done", "ignored"):
        raise ValueError("Invalid ownerStatus")
    inbox = load_inbox()
    target = next((it for it in inbox["items"] if it.get("id") == item_id), None)
    if not target:
        raise ValueError("해당 항목을 찾을 수 없습니다.")
    target["ownerStatus"] = owner_status
    if draft_reply is not None:
        target["draftReply"] = draft_reply
    if owner_note is not None:
        target["ownerNote"] = owner_note
    save_inbox(inbox)

    if owner_status == "approved_for_site":
        append_approved_improvement(target)
    return target


def append_approved_improvement(item: dict) -> None:
    INBOX_DIR.mkdir(parents=True, exist_ok=True)
    header = "# AISpecLab Owner-Approved Improvements Queue\n\n"
    existing = APPROVED_MD_PATH.read_text(encoding="utf-8") if APPROVED_MD_PATH.exists() else header
    marker = f"<!-- id:{item['id']} -->"
    if marker in existing:
        return
    now_str = dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M KST")
    block = "\n".join(
        [
            marker,
            f"## [{item.get('verdict')}] {item.get('contextTitle')} ({now_str})",
            f"- **Source:** {item.get('sourceLabel')} by `{item.get('author')}` ({item.get('contextUrl')})",
            f"- **AI Assessment:** {item.get('reportToOwnerKo')}",
            f"- **Proposed Change:** {item.get('proposedChangeKo')}",
            f"- **Owner Note:** {item.get('ownerNote') or '(없음)'}",
            "- **Original Feedback:**",
            f"  > {item.get('text', '').replace(chr(10), ' ')}",
            "",
        ]
    )
    APPROVED_MD_PATH.write_text(existing.rstrip() + "\n\n" + block + "\n", encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="AISpecLab Feedback Collector & Humble Reply Triage Engine")
    parser.add_argument("--sync", action="store_true", help="Collect and evaluate feedback across YouTube, Dev.to, GitHub")
    parser.add_argument("--force-reeval", action="store_true", help="Re-evaluate existing items with Gemini")
    parser.add_argument("--test-reply", type=str, default="", help="Test humble reply evaluation on a sample comment text")
    args = parser.parse_args()

    if args.test_reply:
        cfg = load_config()
        sample = {
            "id": "test:1",
            "source": "youtube",
            "sourceLabel": "YouTube 댓글",
            "author": "테스터",
            "contextTitle": "맥미니 vs DGX 스파크 비교",
            "text": args.test_reply,
        }
        res = evaluate_item_with_gemini(sample, load_site_grounding_summary(), cfg["geminiModel"])
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return

    res = sync_all_feedback(force_reeval=args.force_reeval)
    inbox = res["inbox"]
    print(f"[feedback] Synced at {inbox['lastSyncedAt']} | New: {res['newCount']} | Total: {len(inbox['items'])}")
    for k, v in inbox["sourcesStatus"].items():
        print(f"  - {k}: {v}")


if __name__ == "__main__":
    main()
