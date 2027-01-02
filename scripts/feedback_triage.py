#!/usr/bin/env python3
"""
AISpecLab — Multi-Channel Feedback Collector, AI Fact-Checker & Humble Reply Engine

Monitors incoming community feedback across:
  1. YouTube comments on @AISpecLab and @AISpecLabEN via official YouTube Data API v3 (`youtube.force-ssl`)
  2. Dev.to article comments via Dev.to public API
  3. Website Bug Reports / Spec Corrections / Feature Ideas via GitHub Issues API
  4. Instagram comments and replies via the Graph API, read with the key that publishes our Reels
  5. Threads replies via the Threads API, with the key that publishes our posts
  6. Bluesky replies via the public API, and the state of our GitHub awesome-list requests

With --notify, anything new is sent to the owner's Telegram room between 08:00 and 22:00 KST.
The task AISpecLab-Comments runs --sync --notify every hour from 08:35 to 21:35.
YouTube, Instagram and Threads comments carry a button there that posts the drafted reply (`comment_buttons.py`).

For every new item, evaluates factual accuracy & product improvement merit against
AISpecLab's real catalogs, prepares a clear Korean report for the owner BEFORE
any site edit happens, and drafts a warm, humble, non-defensive reply:
  - Never provokes, lectures, or argues defensively.
  - Admits mistakes openly and thanks the commenter ("덕분에 고쳤습니다, 고맙습니다!").
  - Admits unknowns honestly ("이 부분은 아직 직접 확인 전이라 확인 후 공유드리겠습니다!").

All outgoing replies and site changes require explicit Owner Approval on Telegram or in Creator Studio.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
import zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = ROOT / "scripts"
INBOX_DIR = ROOT / "feedback-inbox"
INBOX_PATH = INBOX_DIR / "inbox.json"
CONFIG_PATH = INBOX_DIR / "config.json"
APPROVED_MD_PATH = INBOX_DIR / "approved-improvements.md"

if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import comment_buttons as btn_mod  # noqa: E402
import post_social_video as social_mod  # noqa: E402
import telegram_review as tg_mod  # noqa: E402
import upload_youtube as yt_mod  # noqa: E402

KST = dt.timezone(dt.timedelta(hours=9))
DEFAULT_CONFIG = {
    "githubRepo": "imaro0523-byte/aifitcheck",
    "devtoUsername": "_5641bfd26c43aa2add69d",
    "mediumUsername": "imaro0523",
    "hnUsername": "Aispeclab",
    "youtubeChannelId": yt_mod.EXPECTED_CHANNEL_ID,
    "youtubeGlobalChannelId": "UC3gjPQ-Ljk0fVhkRtSqTJ9A",
    "blueskyHandle": "aispeclab.bsky.social",
    "geminiModel": "gemini-3.5-flash-lite",
}

# Requests to be listed in other people's GitHub lists. Nothing here posts to them: a maintainer decides, we only watch.
# autoCloseDays: that list's own bot closes a request after so many days without activity.
LISTING_REQUESTS = [
    {"repo": "mahseema/awesome-ai-tools", "number": 3236},
    {"repo": "rafska/awesome-local-llm", "number": 510},
    {"repo": "ikaijua/Awesome-AITools", "number": 2443, "autoCloseDays": 14},
]
NOTIFY_HOURS_KST = (8, 22)
RESEND_DAYS = 14  # a comment the owner already heard about comes again when its reply button becomes available
MAX_REPLY_CHARS = 1000
REPLY_TIMEOUT_SEC = 600  # with a web search when the article does not answer the question
CHECK_VERSION = 3  # raise it to judge open comments again after the rules change
MAX_CHECKS_PER_SYNC = 6  # a reply takes one to three minutes; the rest waits for the next run


class ReplyUncertain(RuntimeError):
    """The reply may or may not be public, so it must not be sent again."""


class ReplyNotSent(RuntimeError):
    """It failed before anything could become public, so it may be tried again."""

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
        "mode": "공개 페이지 없음 (1/1 확인) · 제출 상태 확인",
        "url": "https://alternativeto.net/user/profile/",
    },
    {
        "id": "uneed",
        "name": "Uneed",
        "mode": "공개 페이지 없음 (1/1 확인) · 대시보드 확인",
        "url": "https://www.uneed.best/edit/waiting-line/91768?new=true&tab=media",
    },
    {
        "id": "saashub",
        "name": "SaaSHub",
        "mode": "승인 대기 중 (1/1 확인)",
        "url": "https://www.saashub.com/aispeclab",
    },
    {
        "id": "betalist",
        "name": "BetaList",
        "mode": "공개 페이지 없음 (1/1 확인) · 제출 상태 확인",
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
        "mode": "프로필 완료 · 글 미등록 (1/1 확인)",
        "url": "https://news.hada.io/@aispeclab",
    },
    {
        "id": "x",
        "name": "X",
        "mode": "알림 확인 + 붙여넣기",
        "url": "https://x.com/notifications",
    },
    {
        "id": "threads",
        "name": "Threads",
        "mode": "API 자동 수집 중 · 답글은 승인 후 게시",
        "url": "https://www.threads.com/activity",
    },
    {
        "id": "instagram",
        "name": "Instagram",
        "mode": "API 자동 수집 중 · 답글은 승인 후 게시",
        "url": "https://www.instagram.com/aispeclab/",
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
def youtube_token(lang: str) -> Path:
    return yt_mod.SECRETS_DIR / yt_mod.CHANNELS[lang]["token"]


def story_text(stem: str) -> str:
    """What one of our story Shorts says, and the article behind it."""
    try:
        story = json.loads((ROOT / "shorts-scripts" / "stories" / f"{stem}.json").read_text(encoding="utf-8"))
        source = story.get("source") or {}
        narration = " ".join(str(b.get("narration", "")) for b in story["beats"])
    except (OSError, ValueError, KeyError, AttributeError):
        return ""
    return f"\n\nNarration: {narration}\nSource: {source.get('name', '')} ({source.get('url', '')})"


def social_stories() -> dict[str, str]:
    """Instagram or Threads post id -> the Short it was made from."""
    try:
        rows = json.loads((ROOT / "shorts-videos" / "social-history.json").read_text(encoding="utf-8"))
        return {str(r["mediaId"]): str(r["stem"]) for r in rows if r.get("mediaId") and r.get("stem")}
    except (OSError, ValueError, TypeError, AttributeError):
        return {}


def video_texts(yt, video_ids: set[str]) -> dict[str, str]:
    """Title, description and, for our story Shorts, the narration: what the commenter has just watched."""
    texts = {}
    if video_ids:
        for v in yt.videos().list(part="snippet", id=",".join(sorted(video_ids)[:50])).execute().get("items", []):
            texts[v["id"]] = f"{v['snippet'].get('title', '')}\n\n{v['snippet'].get('description', '')}"
    for name in ("upload-history.json", "upload-history-en.json"):
        try:
            uploads = json.loads((ROOT / "shorts-videos" / name).read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        for up in uploads:
            if up.get("videoId") not in texts:
                continue
            texts[up["videoId"]] += story_text(re.split(r"[\\/]", str(up.get("file")))[-1].removesuffix(".mp4"))
    return texts


def fetch_youtube_comments(channel_id: str, own_ids: tuple[str, ...] = (), lang: str = "ko") -> tuple[list[dict], str]:
    """Comments by others, read with the login of that channel so a reply comes from the right account."""
    items: list[dict] = []
    ours = {channel_id, *own_ids}
    token = youtube_token(lang)
    can_reply = token.exists()
    if not can_reply:  # comments are public, so the Korean login can still read them
        token = youtube_token("ko")
    if not token.exists():
        return items, "YouTube OAuth 토큰 없음 (미연결)"
    try:
        yt = yt_mod.get_youtube_service(token_path=token)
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
            if author_ch in ours:
                continue

            thread_id = thread.get("id", "") or top.get("id", "")
            video_id = top_snip.get("videoId", "") or thread.get("snippet", {}).get("videoId", "")
            text = (top_snip.get("textDisplay") or top_snip.get("textOriginal") or "").strip()
            if not text:
                continue

            # Check if @AISpecLab already replied to this thread
            replies = (thread.get("replies") or {}).get("comments") or []
            already_replied = any(
                ((r.get("snippet") or {}).get("authorChannelId") or {}).get("value") in ours
                for r in replies
            )

            items.append(
                {
                    "id": f"yt:{thread_id}",
                    "source": "youtube" if lang == "ko" else "youtube-en",
                    "sourceLabel": "YouTube 댓글" if lang == "ko" else "YouTube 댓글 (영어 채널)",
                    "externalId": thread_id,
                    "author": top_snip.get("authorDisplayName") or "YouTube User",
                    "contextTitle": f"YouTube 영상 ({video_id})",
                    "contextUrl": f"https://www.youtube.com/watch?v={video_id}&lc={thread_id}",
                    "text": text,
                    "createdAt": top_snip.get("publishedAt", ""),
                    "canAutoReply": can_reply,
                    "alreadyRepliedRemote": already_replied,
                    "videoId": video_id,
                    "threadBefore": "",
                }
            )
        texts = video_texts(yt, {i["videoId"] for i in items if i["videoId"]})
        for i in items:
            i["postText"] = texts.get(i["videoId"], "")
            if i["postText"]:
                i["contextTitle"] = i["postText"].split("\n")[0][:120]
        return items, f"정상 조회 (외부 댓글 {len(items)}건)"
    except Exception as exc:
        return items, f"조회 실패: {str(exc)[:140]}"


def fetch_instagram_comments(creds: dict | None = None) -> tuple[list[dict], str]:
    """Comments and replies under our posts.

    Without the permission instagram_manage_comments we cannot reply, and Instagram leaves out who wrote a comment,
    so a reply of our own cannot be told apart.
    """
    items: list[dict] = []
    creds = creds or social_mod.load_credentials("instagram")
    if not social_mod.has_credentials(creds):
        return items, "Instagram 키 없음 (미연결)"
    token, me = creds["accessToken"], str(creds.get("username") or "").lower()

    def get(path: str, **query: str) -> list[dict]:
        url = f"{social_mod._ig_host(creds)}/{creds['apiVersion']}/{path}?{urllib.parse.urlencode(query)}"
        return social_mod.http_json(url, headers={"Authorization": f"Bearer {token}"}, secrets=(token,)).get("data") or []

    def is_mine(row: dict) -> bool:
        return bool(me) and str(row.get("username") or "").lower() == me

    def answers(mine: dict, row: dict, top: dict) -> bool:
        """Every reply lands under the top comment, so one meant for somebody else starts with their @name."""
        said = str(mine.get("text") or "").strip().lower()
        to_row = said.startswith(f"@{str(row.get('username') or '?').lower()}")
        return is_mine(mine) and (to_row or (row is top and not said.startswith("@")))

    try:
        granted = {p.get("permission") for p in get("me/permissions") if p.get("status") == "granted"}
        can_reply = "instagram_manage_comments" in granted
        stories = social_stories()
        for post in get(f"{creds['userId']}/media", fields="id,caption,permalink,comments_count", limit="50"):
            if not post.get("comments_count"):
                continue
            caption = str(post.get("caption") or "").strip()
            fields = "id,text,username,timestamp,replies.limit(50){id,text,username,timestamp}"
            for top in get(f"{post['id']}/comments", fields=fields, limit="50"):
                thread = [top, *((top.get("replies") or {}).get("data") or [])]
                thread.sort(key=lambda c: str(c.get("timestamp") or ""))
                for i, row in enumerate(thread):
                    text = str(row.get("text") or "").strip()
                    if not text or is_mine(row):
                        continue
                    before = "\n".join(f"- {c.get('text', '')}" for c in thread[:i])
                    items.append(
                        {
                            "id": f"ig:{row['id']}",
                            "source": "instagram",
                            "sourceLabel": "Instagram 댓글" if row is top else "Instagram 답글",
                            "externalId": str(top["id"]),  # Instagram takes a reply only under the top comment
                            "mention": f"@{row['username']} " if row is not top and row.get("username") else "",
                            "author": row.get("username") or "Instagram 사용자",
                            "contextTitle": caption.split("\n")[0][:120] or "Instagram 게시물",
                            "postText": caption + story_text(stories.get(str(post["id"]), "")),
                            "threadBefore": before,
                            "contextUrl": post.get("permalink") or "https://www.instagram.com/aispeclab/",
                            "text": text[:1800],
                            "createdAt": row.get("timestamp", ""),
                            "canAutoReply": can_reply,
                            "alreadyRepliedRemote": any(answers(c, row, top) for c in thread[i + 1 :]),
                        }
                    )
        return items, f"정상 조회 (댓글·답글 {len(items)}건)"
    except Exception as exc:
        return items, f"조회 실패: {str(exc)[:140]}"


def fetch_threads_replies(creds: dict | None = None) -> tuple[list[dict], str]:
    """Replies by others under our Threads posts, at any depth."""
    items: list[dict] = []
    creds = creds or social_mod.load_credentials("threads")
    if not social_mod.has_credentials(creds):
        return items, "Threads 키 없음 (미연결)"
    token = creds["accessToken"]

    def get(path: str, **query: str) -> list[dict]:
        url = f"{social_mod.THREADS_HOST}/{social_mod.THREADS_API_VERSION}/{path}?{urllib.parse.urlencode(query)}"
        return social_mod.http_json(url, headers={"Authorization": f"Bearer {token}"}, secrets=(token,)).get("data") or []

    try:
        stories = social_stories()
        for post in get(f"{creds['userId']}/threads", fields="id,text,permalink,has_replies", limit="50"):
            if not post.get("has_replies"):
                continue
            said = str(post.get("text") or "").strip()
            fields = "id,text,username,timestamp,permalink,is_reply_owned_by_me,replied_to"
            rows = get(f"{post['id']}/conversation", fields=fields, limit="100")
            rows.sort(key=lambda r: str(r.get("timestamp") or ""))
            answered = {str((r.get("replied_to") or {}).get("id")) for r in rows if r.get("is_reply_owned_by_me")}
            for i, row in enumerate(rows):
                text = str(row.get("text") or "").strip()
                if not text or row.get("is_reply_owned_by_me"):
                    continue
                items.append(
                    {
                        "id": f"th:{row['id']}",
                        "source": "threads",
                        "sourceLabel": "Threads 답글",
                        "externalId": str(row["id"]),
                        "author": row.get("username") or "Threads 사용자",
                        "contextTitle": said.split("\n")[0][:120] or "Threads 게시물",
                        "postText": said + story_text(stories.get(str(post["id"]), "")),
                        "threadBefore": "\n".join(f"- {r.get('username', '')}: {r.get('text', '')}" for r in rows[:i]),
                        "contextUrl": row.get("permalink") or post.get("permalink") or "https://www.threads.com/@aispeclab",
                        "text": text[:1800],
                        "createdAt": row.get("timestamp", ""),
                        "canAutoReply": True,
                        "alreadyRepliedRemote": str(row["id"]) in answered,
                    }
                )
        return items, f"정상 조회 (답글 {len(items)}건)"
    except Exception as exc:
        return items, f"조회 실패: {str(exc)[:140]}"


def fetch_bluesky_replies(handle: str) -> tuple[list[dict], str]:
    """Replies under our own posts. The public API needs no sign-in."""
    api = "https://public.api.bsky.app/xrpc"
    items: list[dict] = []
    try:
        feed = http_get_json(f"{api}/app.bsky.feed.getAuthorFeed?actor={urllib.parse.quote(handle)}&limit=50")
        posts = [row["post"] for row in feed.get("feed", []) if (row.get("post") or {}).get("replyCount")]
        for post in posts:
            thread = http_get_json(f"{api}/app.bsky.feed.getPostThread?uri={urllib.parse.quote(post['uri'], safe='')}&depth=2")
            for node in (thread.get("thread") or {}).get("replies") or []:
                reply = node.get("post") or {}
                author = (reply.get("author") or {}).get("handle", "")
                text = str((reply.get("record") or {}).get("text") or "").strip()
                if not text or author == handle:
                    continue
                rkey = reply["uri"].rsplit("/", 1)[-1]
                items.append(
                    {
                        "id": f"bsky:{reply['uri']}",
                        "source": "bluesky",
                        "sourceLabel": "Bluesky 답글",
                        "externalId": reply["uri"],
                        "author": author or "Bluesky User",
                        "contextTitle": str((post.get("record") or {}).get("text") or "Bluesky")[:120],
                        "contextUrl": f"https://bsky.app/profile/{author}/post/{rkey}",
                        "text": text[:1800],
                        "createdAt": (reply.get("record") or {}).get("createdAt", ""),
                        "canAutoReply": False,
                        "alreadyRepliedRemote": any(
                            ((n.get("post") or {}).get("author") or {}).get("handle") == handle for n in node.get("replies") or []
                        ),
                    }
                )
        return items, f"정상 조회 (답글 {len(items)}건)"
    except Exception as exc:
        return items, f"조회 실패: {str(exc)[:140]}"


def check_listing_requests(known: dict, now: dt.datetime | None = None) -> tuple[dict, list[str], str]:
    """State of each awesome-list request, what the owner should hear about it, and a one-line status."""
    now = now or dt.datetime.now(dt.timezone.utc)
    states, alerts, failed = dict(known), [], 0
    for req in LISTING_REQUESTS:
        key = f"{req['repo']}#{req['number']}"
        try:
            pr = http_get_json(f"https://api.github.com/repos/{req['repo']}/pulls/{req['number']}")
            state = "merged" if pr.get("merged_at") else str(pr["state"])
            updated = str(pr["updated_at"])
        except Exception:
            failed += 1
            continue
        prev = known.get(key) or {}
        entry = {"state": state, "updatedAt": updated, "warnedFor": prev.get("warnedFor", "")}
        link = f"https://github.com/{req['repo']}/pull/{req['number']}"
        if prev and prev.get("state") != state:
            label = {"merged": "✅ 등록 완료", "closed": "⛔ 등록 없이 닫힘", "open": "🔄 다시 열림"}.get(state, state)
            alerts.append(f"[소개 사이트] {req['repo']}: {label}\n{link}")
        limit = req.get("autoCloseDays")
        idle = (now - dt.datetime.fromisoformat(updated.replace("Z", "+00:00"))).days
        if state == "open" and limit and idle >= limit - 4 and entry["warnedFor"] != updated:
            alerts.append(f"[소개 사이트] {req['repo']}: {idle}일째 움직임이 없습니다. {limit}일이 되면 자동으로 닫힙니다.\n{link}")
            entry["warnedFor"] = updated
        states[key] = entry
    count = lambda s: sum(v["state"] == s for v in states.values())  # noqa: E731
    status = f"등록 {count('merged')} · 대기 {count('open')} · 닫힘 {count('closed')}" + (f" · 조회 실패 {failed}" if failed else "")
    return states, alerts, status


def review_text(review: dict) -> str:
    """What the reply rests on, so the owner can judge it without opening the article."""
    if not review["passed"]:
        return "\n".join(["⚠️ 검수를 통과하지 못했습니다.", *(f"- {str(p)[:160]}" for p in review["problems"][:3])])
    if not review["claims"]:
        return "🔎 검수 통과: 사실을 주장하지 않는 인사말입니다."
    lines = ["🔎 검수 통과: 원문과 대조했습니다."]
    for c in review["claims"][:5]:
        where = urllib.parse.urlparse(str(c.get("url") or "")).netloc.removeprefix("www.") or "원문"
        label = f"{where}에서 추론" if c.get("type") == "derived" else where
        proof = f"기사에 “{c.get('term')}” 언급 없음 확인" if c.get("type") == "absent" else f"{label}: “{str(c.get('quote'))[:160]}”"
        lines.append(f"- {str(c.get('claim'))[:120]}\n  {proof}")
    looked_up = list(dict.fromkeys(str(c["url"]) for c in review["claims"] if c.get("url")))
    return "\n".join([*lines, *(["조사한 자료:", *looked_up[:4]] if looked_up else [])])


def notify_owner(inbox: dict, now: dt.datetime | None = None) -> int:
    """Send what the owner has not heard yet. Kept for the next run at night or when Telegram does not answer."""
    hour = (now or dt.datetime.now(KST)).hour
    if not NOTIFY_HOURS_KST[0] <= hour < NOTIFY_HOURS_KST[1]:
        return 0
    sent = 0
    waiting = []
    for text in inbox.get("alerts") or []:
        if tg_mod.say(text):
            sent += 1
        else:
            waiting.append(text)
    inbox["alerts"] = waiting
    recent = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=RESEND_DAYS)).isoformat()
    quiet = []
    for item in inbox.get("items", []):
        if item.get("ownerStatus") != "new" or item.get("replyStatus") != "pending":
            continue
        if item.get("needsReply") is False or item.get("verdict") == "spam_or_troll":
            if not item.get("notifiedAt"):
                quiet.append(item)
            continue
        reply = f"{item.get('mention', '')}{item.get('draftReply', '')}".strip()
        review = item.get("review") or {"passed": False, "claims": [], "problems": ["검수 전에 쓴 초안입니다"]}
        button = bool(item.get("canAutoReply") and reply and review["passed"] and len(reply) <= MAX_REPLY_CHARS)
        offered = (btn_mod.load(item["id"]) or {"status": "withdrawn"})["status"] != "withdrawn"
        if item.get("notifiedAt") and not (button and str(item.get("createdAt")) > recent and not offered):
            continue
        lines = [
            f"💬 [AISpecLab 새 댓글] {item['sourceLabel']}",
            f"{item['author']}: {item['text'][:500]}",
            "",
            f"답글이 필요한 이유: {item['needsReplyReasonKo'][:200]}" if item.get("needsReplyReasonKo") else "",
            f"답글 초안: {reply[:MAX_REPLY_CHARS]}",
            review_text(review),
            "버튼을 누르면 위 초안이 그대로 올라갑니다." if button
            else "초안을 그대로 올리지 말고, 답글을 달려면 내용을 직접 확인해 주세요." if not review["passed"]
            else "답글을 달려면 초안을 복사해 아래 링크에서 직접 올려 주세요.",
            item["contextUrl"],
        ]
        text = "\n".join(x for i, x in enumerate(lines) if x or i == 2)
        if btn_mod.send(item["id"], text, reply, item["contextUrl"]) if button else tg_mod.say(text):
            item["notifiedAt"] = dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M KST")
            sent += 1
    for start in range(0, len(quiet), 10):  # one message for all of them
        group = quiet[start : start + 10]
        lines = [f"- {i['sourceLabel']}: {' '.join(i['text'].split())[:120]}" for i in group]
        if tg_mod.say("\n".join([f"💬 [AISpecLab] 답글이 필요 없는 새 댓글 {len(group)}개", *lines])):
            for i in group:
                i["notifiedAt"] = dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M KST")
            sent += 1
    return sent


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
                    "id": f"web:{zlib.crc32((url or title).encode())}",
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
    triage = evaluate_item(raw, load_site_grounding_summary())
    item = {
        **raw,
        **triage,
        "ownerStatus": "new",
        "replyStatus": "pending",
        "repliedAt": "",
        "ownerNote": "",
        "notifiedAt": now_kst.strftime("%Y-%m-%d %H:%M KST"),  # the owner typed it in
        "syncedAt": now_kst.strftime("%Y-%m-%d %H:%M KST"),
    }
    inbox["items"] = [item] + [x for x in inbox.get("items", []) if x.get("id") != iid]
    inbox["launchedChannels"] = LAUNCHED_CHANNELS
    save_inbox(inbox)
    return item


def load_site_grounding_summary() -> str:
    """Compact factual snapshot of AISpecLab's catalogs so Gemini fact-checks accurately."""
    parts = [
        "AISpecLab (https://aispeclab.com): 100% browser-local WebGPU/WebGL2 Local AI hardware checker (zero server upload), 15 languages.",
        "Exact Data Files: src/data/devices.json (hardware specs), src/data/hardware-roi.json (PC vs Cloud prices/wattage/Reddit reviews), src/data/local-models.json (models), src/data/rankings.json (rankings), src/data/trends.json (trends/free courses).",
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


def evaluate_item(item: dict, grounding: str) -> dict:
    """A reply written from the article behind the post and checked against it (`write-comment-reply.mjs`).

    Runs on the subscriptions, so it costs no API money. Without a finished check there is no post button.
    """
    post = str(item.get("postText") or item.get("contextTitle") or "")
    source = re.search(r"(?:출처|Source)\s*:[^\n]*?(https://[^\s)]+)", post)
    question = {
        "comment": item.get("text", ""),
        "earlier": item.get("threadBefore", ""),
        "author": item.get("author", ""),
        "where": item.get("sourceLabel", ""),
        "post": post[:5000],
        "sourceUrl": source.group(1) if source else "",
        "facts": grounding,
    }
    try:
        p = subprocess.run(
            ["node", str(Path(__file__).with_name("write-comment-reply.mjs"))],
            input=json.dumps(question, ensure_ascii=False),
            capture_output=True,
            encoding="utf-8",
            timeout=REPLY_TIMEOUT_SEC,
            check=True,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        answer = json.loads(p.stdout)
        valid = {"factual_error_confirmed", "good_idea", "uncertain_needs_check", "question_or_thanks", "spam_or_troll"}
        review = answer["review"]
        return {
            "verdict": answer.get("verdict") if answer.get("verdict") in valid else "uncertain_needs_check",
            "shouldUpdateSite": bool(answer.get("shouldUpdateSite", False)),
            "confidence": str(answer.get("confidence", "medium")),
            "reportToOwnerKo": str(answer.get("reportToOwnerKo", "")).strip(),
            "proposedChangeKo": str(answer.get("proposedChangeKo", "")).strip(),
            "draftReply": str(answer.get("draftReply", "")).strip(),
            "needsReply": answer.get("needsReply") is True,
            "checkVersion": CHECK_VERSION,
            "needsReplyReasonKo": str(answer.get("needsReplyReasonKo", "")).strip(),
            "evaluatedBy": str(answer.get("evaluatedBy", "")),
            "review": {"passed": review["passed"] is True, "claims": review["claims"], "problems": review["problems"]},
        }
    except Exception as exc:
        print(f"[feedback] reply check failed: {type(exc).__name__} {str(getattr(exc, 'stderr', '') or '')[-300:]}", file=sys.stderr)
        return {**fallback_triage(item), "needsReply": True, "checkVersion": CHECK_VERSION, "review": {"passed": False, "claims": [], "problems": ["검수를 끝내지 못했습니다"]}}


def needs_check(item: dict, now: dt.datetime | None = None) -> bool:
    """Open comments that may need a reply and were judged by older rules. They are judged again once."""
    recent = ((now or dt.datetime.now(dt.timezone.utc)) - dt.timedelta(days=RESEND_DAYS)).isoformat()
    return (
        item.get("needsReply") is not False and item.get("checkVersion") != CHECK_VERSION and item.get("source") in SENDERS and item.get("verdict") != "spam_or_troll"
        and item.get("ownerStatus") == "new" and item.get("replyStatus") == "pending" and str(item.get("createdAt")) > recent
    )


def sync_all_feedback(force_reeval: bool = False, notify: bool = False) -> dict:
    cfg = load_config()
    inbox = load_inbox()
    existing_by_id = {it["id"]: it for it in inbox.get("items", []) if isinstance(it, dict) and it.get("id")}

    kr_id, en_id = cfg["youtubeChannelId"], cfg["youtubeGlobalChannelId"]
    yt_items, yt_status = fetch_youtube_comments(kr_id, (en_id,))
    en_items, en_status = fetch_youtube_comments(en_id, (kr_id,), lang="en")
    ig_items, ig_status = fetch_instagram_comments()
    th_items, th_status = fetch_threads_replies()
    bsky_items, bsky_status = fetch_bluesky_replies(cfg["blueskyHandle"])
    listings, listing_alerts, listing_status = check_listing_requests(inbox.get("listings") or {})
    gh_items, gh_status = fetch_github_issues(cfg["githubRepo"])
    devto_items, devto_status = fetch_devto_comments(cfg["devtoUsername"])
    hn_items, hn_status = fetch_hn_mentions(cfg.get("hnUsername", "Aispeclab"))
    web_items, web_status = fetch_web_mentions()
    medium_status = check_medium_rss(cfg.get("mediumUsername", "imaro0523"))

    all_fetched = yt_items + en_items + ig_items + th_items + bsky_items + gh_items + devto_items + hn_items + web_items
    new_count = 0
    waiting = [
        raw for raw in all_fetched
        if force_reeval or raw["id"] not in existing_by_id or needs_check(existing_by_id[raw["id"]])
    ][:MAX_CHECKS_PER_SYNC]
    grounding = load_site_grounding_summary()
    with ThreadPoolExecutor(3) as pool:
        checked = dict(zip((r["id"] for r in waiting), pool.map(lambda r: evaluate_item(r, grounding), waiting)))
    # The checks take minutes, so read again what the owner decided in Creator Studio meanwhile.
    inbox = load_inbox()
    existing_by_id = {it["id"]: it for it in inbox.get("items", []) if isinstance(it, dict) and it.get("id")}

    for raw in all_fetched:
        iid = raw["id"]
        prev = existing_by_id.get(iid)
        if not prev and iid not in checked:
            continue  # found again by the next run
        if prev and iid not in checked:
            # Refresh live metadata while preserving owner's status/edits
            prev["alreadyRepliedRemote"] = raw["alreadyRepliedRemote"]
            prev["canAutoReply"] = raw["canAutoReply"]
            if raw["source"] == "instagram":  # names appear once the key may manage comments
                prev.update({k: raw[k] for k in ("author", "mention", "externalId")})
            if raw["alreadyRepliedRemote"] and prev.get("replyStatus") == "pending":
                prev["replyStatus"] = "replied"
            continue

        merged = {
            **raw,
            **checked[iid],
            "ownerStatus": prev.get("ownerStatus", "new") if prev else "new",  # new | approved_for_site | done | ignored
            "replyStatus": (
                "replied"
                if raw["alreadyRepliedRemote"]
                else (prev.get("replyStatus", "pending") if prev else "pending")
            ),
            "repliedAt": prev.get("repliedAt", "") if prev else "",
            "ownerNote": prev.get("ownerNote", "") if prev else "",
            "notifiedAt": prev.get("notifiedAt", "") if prev else "",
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
        "youtubeGlobal": en_status,
        "instagram": ig_status,
        "threads": th_status,
        "bluesky": bsky_status,
        "githubListings": listing_status,
        "github": gh_status,
        "devto": devto_status,
        "hackernews": hn_status,
        "medium": medium_status,
        "webMentions": web_status,
    }
    inbox["launchedChannels"] = LAUNCHED_CHANNELS
    inbox["items"] = items_sorted[:200]
    inbox["listings"] = listings
    inbox["alerts"] = (inbox.get("alerts") or []) + listing_alerts
    apply_presses(inbox)
    save_inbox(inbox)  # before the messages, so a crash while sending loses nothing
    if notify and notify_owner(inbox):
        save_inbox(inbox)
    return {"inbox": inbox, "newCount": new_count}


def apply_presses(inbox: dict) -> None:
    """Presses made while this sync was running are only in the button records."""
    for item in inbox["items"]:
        status = (btn_mod.load(item["id"]) or {}).get("status")
        if status in ("posted", "uncertain"):
            item["replyStatus"] = "replied"
        elif status == "skipped" and item.get("ownerStatus") == "new":
            item["ownerStatus"] = "ignored"
        elif status == "waiting" and item.get("needsReply") is False:
            btn_mod.close(btn_mod.load(item["id"]), "withdrawn")
        elif status == "waiting" and (item.get("replyStatus") == "replied" or item.get("ownerStatus") in ("done", "ignored")):
            btn_mod.close(btn_mod.load(item["id"]), "answered")  # settled on the site or in Creator Studio


def send_youtube_reply(item: dict, text: str) -> str:
    yt = yt_mod.get_youtube_service(token_path=youtube_token("en" if item["source"] == "youtube-en" else "ko"))
    body = {"snippet": {"parentId": item["externalId"], "textOriginal": text}}
    return yt.comments().insert(part="snippet", body=body).execute().get("id", "")


def send_instagram_reply(item: dict, text: str) -> str:
    creds = social_mod.load_credentials("instagram")
    token = creds["accessToken"]
    url = f"{social_mod._ig_host(creds)}/{creds['apiVersion']}/{item['externalId']}/replies"
    headers = {"Authorization": f"Bearer {token}"}
    return social_mod.http_json(url, method="POST", headers=headers, form_data={"message": text}, secrets=(token,)).get("id", "")


def send_threads_reply(item: dict, text: str) -> str:
    """Threads publishes in two steps, and only the second one makes the reply public."""
    creds = social_mod.load_credentials("threads")
    token = creds["accessToken"]
    base = f"{social_mod.THREADS_HOST}/{social_mod.THREADS_API_VERSION}/{creds['userId']}"

    def post(path: str, **form: str) -> str:
        headers = {"Authorization": f"Bearer {token}"}
        return str(social_mod.http_json(f"{base}/{path}", method="POST", headers=headers, form_data=form, secrets=(token,)).get("id") or "")

    try:
        draft = post("threads", media_type="TEXT", text=text, reply_to_id=item["externalId"])
        if not draft:
            raise ValueError("Threads가 답글 번호를 주지 않았습니다")
        social_mod._poll_threads_container(draft, token)
    except Exception as exc:
        raise ReplyNotSent(str(exc)[:200]) from None
    return post("threads_publish", creation_id=draft)


SENDERS = {
    "youtube": send_youtube_reply, "youtube-en": send_youtube_reply, "instagram": send_instagram_reply, "threads": send_threads_reply,
}


def was_refused(exc: Exception) -> bool:
    """True when nothing was posted: the site refused it, or it failed before the last step."""
    if isinstance(exc, ReplyNotSent):
        return True
    status = getattr(exc, "http_status", 0) or getattr(getattr(exc, "resp", None), "status", 0)
    return 400 <= int(status or 0) < 500


def post_reply(item_id: str, reply_text: str) -> dict:
    reply_text = reply_text.strip()
    if not reply_text:
        raise ValueError("대댓글 내용이 비어 있습니다.")

    inbox = load_inbox()
    target = next((it for it in inbox["items"] if it.get("id") == item_id), None)
    if not target:
        raise ValueError("해당 항목을 찾을 수 없습니다.")
    if target.get("source") not in SENDERS or not target.get("externalId"):
        raise ValueError("대댓글 자동 게시는 YouTube, Instagram, Threads 댓글에서만 됩니다.")
    if not btn_mod.claim(item_id):
        raise ReplyUncertain("이미 답글을 올렸거나 올리던 중에 멈춘 댓글입니다. 원문에서 확인해 주세요.")
    try:
        reply_id = SENDERS[target["source"]](target, reply_text)
    except Exception as exc:
        if was_refused(exc):
            btn_mod.release(item_id)
            raise
        raise ReplyUncertain(f"답글이 올라갔는지 알 수 없습니다: {str(exc)[:140]}") from None
    if (record := btn_mod.load(item_id)) and record["status"] == "waiting":
        btn_mod.close(record, "posted")
    inbox = load_inbox()  # a sync may have written it meanwhile
    target = next((it for it in inbox["items"] if it.get("id") == item_id), target)
    target["draftReply"] = reply_text
    target["replyStatus"] = "replied"
    target["alreadyRepliedRemote"] = True
    target["repliedAt"] = dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M KST")
    if target.get("ownerStatus") == "new" and not target.get("shouldUpdateSite"):
        target["ownerStatus"] = "done"
    save_inbox(inbox)
    return {"replyId": reply_id, "item": target}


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
    parser.add_argument("--notify", action="store_true", help="Send new comments and listing changes to the owner on Telegram")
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
        res = evaluate_item(sample, load_site_grounding_summary())
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return

    res = sync_all_feedback(force_reeval=args.force_reeval, notify=args.notify)
    inbox = res["inbox"]
    print(f"[feedback] Synced at {inbox['lastSyncedAt']} | New: {res['newCount']} | Total: {len(inbox['items'])}")
    for k, v in inbox["sourcesStatus"].items():
        print(f"  - {k}: {v}")


if __name__ == "__main__":
    main()
