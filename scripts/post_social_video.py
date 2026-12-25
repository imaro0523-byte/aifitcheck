#!/usr/bin/env python3
"""AISpecLab — Threads & Instagram Reels cross-posting module (OFF by default).

Everything stays OFF unless BOTH:
  1. The platform flag in `shorts-videos/autopilot-config.json` is True
     (`threadsEnabled`, `instagramReelsEnabled` — both default False), AND
  2. Valid credentials are present in `shorts-secrets/meta/social-tokens.json`
     (or `.env.shorts.local` / environment variables).

Official Meta documentation verified 2026-12-25:
  - Threads API (`graph.threads.com/v1.0`):
    * Media uploads require a public URL, so v1 publishes `media_type=TEXT` (<= 500 chars,
      emojis counted as UTF-8 bytes, optional `link_attachment`, max 5 links, `is_made_with_ai`).
    * Long-lived tokens last 60 days; refresh via `GET /refresh_access_token?grant_type=th_refresh_token`
      once >= 24h old and before expiry (extends public-profile permission grant for 90 days).
  - Instagram Platform (`graph.facebook.com/v27.0` + `rupload.facebook.com`):
    * Unified Login (Facebook Login for Business, no Facebook Page required) supports local MP4
      resumable upload (`upload_type=resumable` -> `rupload.facebook.com`) without a public URL.
    * Reels limits: 3s-15min, <= 300 MB, 9:16 recommended, caption <= 2200 chars, <= 30 hashtags.
    * AI disclosure parameter: `is_ai_generated=true` on container creation.

Usage (dry run makes ZERO network calls):
  .venv-shorts\\Scripts\\python.exe scripts\\post_social_video.py --file shorts-videos\\story-...-ko.mp4 --dry-run
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import hmac
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Callable

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import social_captions as cap_mod  # noqa: E402
import upload_youtube as yt_mod  # noqa: E402

VIDEOS_DIR = ROOT / "shorts-videos"
CONFIG_PATH = VIDEOS_DIR / "autopilot-config.json"
SOCIAL_HISTORY_PATH = VIDEOS_DIR / "social-history.json"
TOKEN_WARN_STAMP_DIR = VIDEOS_DIR
SECRETS_PATH = ROOT / "shorts-secrets" / "meta" / "social-tokens.json"
ENV_LOCAL_PATH = ROOT / ".env.shorts.local"

THREADS_HOST = "https://graph.threads.com"
THREADS_API_VERSION = "v1.0"
FACEBOOK_GRAPH_HOST = "https://graph.facebook.com"
INSTAGRAM_GRAPH_HOST = "https://graph.instagram.com"
RUPLOAD_HOST = "https://rupload.facebook.com"
DEFAULT_IG_API_VERSION = "v27.0"

MIN_TOKEN_AGE_FOR_REFRESH_SEC = 24 * 3600
REFRESH_BEFORE_EXPIRY_SEC = 10 * 86400
WARN_BEFORE_EXPIRY_SEC = 7 * 86400
WARN_COOLDOWN_SEC = 12 * 3600

THREADS_POLL_INTERVAL_SEC = 2.0
THREADS_POLL_TIMEOUT_SEC = 30.0
IG_POLL_INTERVAL_SEC = 10.0
IG_POLL_TIMEOUT_SEC = 300.0
IG_MAX_BYTES = 300 * 1024 * 1024  # Official IG User Media API reference: 300 MB max

DEFAULT_SOCIAL_CONFIG: dict[str, Any] = {
    "instagramReelsEnabled": False,
    "threadsEnabled": False,
    "socialKoreanOnly": True,
    "threadsIncludeYoutubeLink": True,
    "instagramShareToFeed": True,
    "instagramAiDisclosure": "auto",
    "threadsAiDisclosure": "auto",
}

KST = dt.timezone(dt.timedelta(hours=9))


# ------------------------------------------------------------------ errors
class SocialError(RuntimeError):
    """Base error for Instagram/Threads posting. Never carries secret tokens."""

    def __init__(self, message: str, *, code: int = 0, subcode: int = 0, http_status: int = 0) -> None:
        super().__init__(message)
        self.code = code
        self.subcode = subcode
        self.http_status = http_status


class TokenExpiredError(SocialError):
    """Raised when a token is expired or rejected as invalid OAuth."""


class RateLimitError(SocialError):
    """Raised on HTTP 429 or Meta publishing/call rate limits."""


class ContainerError(SocialError):
    """Raised when a media container reports ERROR or EXPIRED."""


class ContainerTimeoutError(SocialError):
    """Raised when container processing exceeds the polling deadline."""


class PublishUncertainError(SocialError):
    """Raised when a network drop happened on publish and verification could not confirm state."""


def _scrub(text: str, secrets: tuple[str, ...] = ()) -> str:
    """Ensure access tokens or app secrets never leak into logs or exception text."""
    out = str(text or "")
    for sec in secrets:
        if sec and len(sec) >= 6:
            out = out.replace(sec, "[REDACTED]")
    out = re.sub(r"(access_token|client_secret|fb_exchange_token|appsecret_proof)=[^&\s\"']+", r"\1=[REDACTED]", out)
    return out


# ------------------------------------------------------------------ config & secrets
def load_social_config(cfg: dict[str, Any] | None = None) -> dict[str, Any]:
    merged = dict(DEFAULT_SOCIAL_CONFIG)
    if cfg is not None:
        merged.update(cfg)
        return merged
    if CONFIG_PATH.exists():
        try:
            raw = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                merged.update(raw)
        except (OSError, ValueError):
            pass
    return merged


def _read_env_local(path: Path | None = None) -> dict[str, str]:
    target = path or ENV_LOCAL_PATH
    out: dict[str, str] = {}
    if not target.exists():
        return out
    try:
        for raw_line in target.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            key = k.strip()
            val = v.strip().strip('"').strip("'")
            if key and val:
                out[key] = val
    except OSError:
        pass
    return out


def _read_secrets_store(path: Path | None = None) -> dict[str, Any]:
    target = path or SECRETS_PATH
    if not target.exists():
        return {}
    try:
        data = json.loads(target.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def save_platform_credentials(platform: str, creds: dict[str, Any], path: Path | None = None) -> None:
    """Atomically persist refreshed token metadata into gitignored shorts-secrets/meta/social-tokens.json."""
    target = path or SECRETS_PATH
    target.parent.mkdir(parents=True, exist_ok=True)
    store = _read_secrets_store(target)
    store[platform] = dict(creds)
    tmp = target.with_suffix(".tmp")
    tmp.write_text(json.dumps(store, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, target)


def _int_or_zero(val: Any) -> int:
    try:
        return int(float(val)) if val not in (None, "") else 0
    except (TypeError, ValueError):
        return 0


def load_credentials(
    platform: str,
    *,
    secrets_path: Path | None = None,
    env_path: Path | None = None,
) -> dict[str, Any]:
    """Load credentials for `threads` or `instagram` (`os.environ` > JSON store > `.env.shorts.local`)."""
    store = _read_secrets_store(secrets_path)
    saved = store.get(platform) if isinstance(store.get(platform), dict) else {}
    dotenv = _read_env_local(env_path)

    def pick(env_key: str, json_key: str, default: str = "") -> str:
        ev = os.environ.get(env_key, "").strip()
        if ev:
            return ev
        jv = str(saved.get(json_key) or "").strip()
        if jv:
            return jv
        dv = dotenv.get(env_key, "").strip()
        return dv or default

    if platform == "threads":
        return {
            "accessToken": pick("THREADS_ACCESS_TOKEN", "accessToken"),
            "userId": pick("THREADS_USER_ID", "userId"),
            "username": pick("THREADS_USERNAME", "username"),
            "expiresAt": _int_or_zero(pick("THREADS_TOKEN_EXPIRES_AT", "expiresAt", "0")),
            "dataAccessExpiresAt": _int_or_zero(pick("THREADS_DATA_ACCESS_EXPIRES_AT", "dataAccessExpiresAt", "0")),
            "issuedAt": _int_or_zero(saved.get("issuedAt")),
            "lastRefreshedAt": _int_or_zero(saved.get("lastRefreshedAt")),
            "appId": pick("THREADS_APP_ID", "appId"),
            "appSecret": pick("THREADS_APP_SECRET", "appSecret"),
        }
    if platform == "instagram":
        return {
            "accessToken": pick("INSTAGRAM_ACCESS_TOKEN", "accessToken"),
            "userId": pick("INSTAGRAM_USER_ID", "userId"),
            "username": pick("INSTAGRAM_USERNAME", "username"),
            "apiMode": pick("INSTAGRAM_API_MODE", "apiMode", "unified").lower(),
            "apiVersion": pick("INSTAGRAM_API_VERSION", "apiVersion", DEFAULT_IG_API_VERSION),
            "expiresAt": _int_or_zero(pick("INSTAGRAM_TOKEN_EXPIRES_AT", "expiresAt", "0")),
            "issuedAt": _int_or_zero(saved.get("issuedAt")),
            "lastRefreshedAt": _int_or_zero(saved.get("lastRefreshedAt")),
            "appId": pick("META_APP_ID", "appId"),
            "appSecret": pick("META_APP_SECRET", "appSecret"),
            "clientBusinessId": pick("INSTAGRAM_CLIENT_BUSINESS_ID", "clientBusinessId"),
        }
    raise ValueError(f"Unknown platform: {platform}")


def has_credentials(creds: dict[str, Any]) -> bool:
    return bool(str(creds.get("accessToken") or "").strip() and str(creds.get("userId") or "").strip())


# ------------------------------------------------------------------ HTTP layer
def _classify_http_error(http_status: int, raw_body: bytes, secrets: tuple[str, ...]) -> SocialError:
    err_obj: dict[str, Any] = {}
    try:
        parsed = json.loads(raw_body.decode("utf-8", errors="replace"))
        if isinstance(parsed, dict) and isinstance(parsed.get("error"), dict):
            err_obj = parsed["error"]
        elif isinstance(parsed, dict):
            err_obj = parsed
    except ValueError:
        pass

    code = _int_or_zero(err_obj.get("code"))
    subcode = _int_or_zero(err_obj.get("error_subcode"))
    err_type = str(err_obj.get("type") or err_obj.get("error_type") or "")
    msg = _scrub(str(err_obj.get("error_user_msg") or err_obj.get("message") or err_obj.get("error_message") or ""), secrets)
    detail = f"HTTP {http_status}" + (f" (code={code}" + (f", subcode={subcode}" if subcode else "") + ")" if code else "")
    if msg:
        detail = f"{detail}: {msg[:240]}"

    low = msg.lower()
    if http_status == 401 or code == 190 or (err_type == "OAuthException" and ("expired" in low or "invalid oauth" in low or "session" in low)):
        return TokenExpiredError(detail, code=code, subcode=subcode, http_status=http_status)
    if http_status == 429 or code in (4, 17, 32, 613) or (code == 9 and subcode == 2207042) or "rate limit" in low or "maximum number of posts" in low:
        return RateLimitError(detail, code=code, subcode=subcode, http_status=http_status)
    return SocialError(detail, code=code, subcode=subcode, http_status=http_status)


def http_json(
    url: str,
    *,
    method: str = "GET",
    headers: dict[str, str] | None = None,
    form_data: dict[str, Any] | None = None,
    json_data: dict[str, Any] | None = None,
    raw_body: bytes | None = None,
    timeout: int = 30,
    secrets: tuple[str, ...] = (),
) -> dict[str, Any]:
    """Perform an HTTP request and parse JSON response. Never includes secret values in errors."""
    req_headers = {"Accept": "application/json", **(headers or {})}
    body: bytes | None = raw_body
    if form_data is not None:
        encoded = urllib.parse.urlencode({k: v for k, v in form_data.items() if v is not None})
        body = encoded.encode("utf-8")
        req_headers.setdefault("Content-Type", "application/x-www-form-urlencoded")
    elif json_data is not None:
        body = json.dumps(json_data, ensure_ascii=False).encode("utf-8")
        req_headers.setdefault("Content-Type", "application/json")

    req = urllib.request.Request(url, data=body, headers=req_headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            payload = resp.read().decode("utf-8", errors="replace")
            return json.loads(payload) if payload.strip() else {}
    except urllib.error.HTTPError as exc:
        err_body = b""
        try:
            err_body = exc.read()
        except OSError:
            pass
        raise _classify_http_error(exc.code, err_body, secrets) from None
    except ValueError as exc:
        raise SocialError(f"Invalid JSON response: {_scrub(str(exc), secrets)}") from None


# ------------------------------------------------------------------ history & dedup
def load_social_history(path: Path | None = None) -> list[dict[str, Any]]:
    target = path or SOCIAL_HISTORY_PATH
    if not target.exists():
        return []
    try:
        data = json.loads(target.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except (OSError, ValueError):
        return []


def find_in_history(filename: str, platform: str, history_path: Path | None = None) -> dict[str, Any] | None:
    base = Path(filename).name
    for entry in load_social_history(history_path):
        if entry.get("platform") == platform and Path(str(entry.get("file", ""))).name == base:
            return entry
    return None


def record_social_history(entry: dict[str, Any], history_path: Path | None = None) -> None:
    target = history_path or SOCIAL_HISTORY_PATH
    target.parent.mkdir(parents=True, exist_ok=True)
    history = load_social_history(target)
    base = Path(str(entry.get("file", ""))).name
    platform = entry.get("platform")
    history = [
        h for h in history
        if not (h.get("platform") == platform and Path(str(h.get("file", ""))).name == base)
    ]
    history.insert(0, entry)
    tmp = target.with_suffix(".tmp")
    tmp.write_text(json.dumps(history[:400], ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, target)


def _norm_text(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip())


def _first_line(text: str) -> str:
    for line in (text or "").splitlines():
        clean = _norm_text(line)
        if clean:
            return clean
    return ""


def _text_matches(candidate: str, remote_text: str) -> bool:
    nc, nr = _norm_text(candidate), _norm_text(remote_text)
    if not nc or not nr:
        return False
    if nc == nr:
        return True
    fc, fr = _first_line(candidate), _first_line(remote_text)
    if len(fc) >= 10 and fc == fr:
        # Also confirm the start of the post matches so two different stories never collide.
        prefix_len = min(50, len(nc), len(nr))
        if nc[:prefix_len] == nr[:prefix_len]:
            return True
    return False


# ------------------------------------------------------------------ token lifecycle
def _maybe_warn_token(
    platform: str,
    message: str,
    notify: Callable[[str, str], None] | None,
    *,
    now: float | None = None,
    stamp_dir: Path | None = None,
) -> None:
    print(f"[social:{platform}] WARN: {message}")
    if notify is None:
        return
    ts = now if now is not None else time.time()
    sdir = stamp_dir or TOKEN_WARN_STAMP_DIR
    stamp = sdir / f".{platform}-token-warn.txt"
    try:
        if stamp.exists() and ts - stamp.stat().st_mtime < WARN_COOLDOWN_SEC:
            return
        sdir.mkdir(parents=True, exist_ok=True)
        stamp.write_text(dt.datetime.fromtimestamp(ts, KST).isoformat(), encoding="utf-8")
    except OSError:
        pass
    notify(f"⚠️ AISpecLab {platform.capitalize()} 토큰 확인 필요", message)


def ensure_fresh_token(
    platform: str,
    creds: dict[str, Any],
    *,
    now: float | None = None,
    notify: Callable[[str, str], None] | None = None,
    secrets_path: Path | None = None,
    stamp_dir: Path | None = None,
) -> tuple[dict[str, Any], str]:
    """Check expiry and refresh long-lived token before it expires. Returns `(creds, note)`."""
    ts = now if now is not None else time.time()
    token = str(creds.get("accessToken") or "").strip()
    app_secret = str(creds.get("appSecret") or "").strip()
    sec = (token, app_secret)
    expires_at = _int_or_zero(creds.get("expiresAt"))
    issued_at = _int_or_zero(creds.get("issuedAt"))

    if expires_at > 0 and ts >= expires_at:
        msg = f"{platform} 토큰이 만료되었습니다. SOCIAL_SETUP_KO.md 안내에 따라 새 토큰을 등록해 주세요."
        _maybe_warn_token(platform, msg, notify, now=ts, stamp_dir=stamp_dir)
        raise TokenExpiredError(msg)

    # Threads 90-day permission grant warning (critical if profile became private).
    if platform == "threads":
        data_exp = _int_or_zero(creds.get("dataAccessExpiresAt"))
        if data_exp > 0 and data_exp - ts <= WARN_BEFORE_EXPIRY_SEC:
            days = max(0, int((data_exp - ts) // 86400))
            _maybe_warn_token(
                platform,
                f"Threads 권한 승인 만료까지 약 {days}일 남았습니다. 계정이 공개 상태인지 확인해 주세요.",
                notify,
                now=ts,
                stamp_dir=stamp_dir,
            )

    if expires_at <= 0 or (expires_at - ts) > REFRESH_BEFORE_EXPIRY_SEC:
        return creds, ""

    days_left = max(0, int((expires_at - ts) // 86400))
    too_young = issued_at > 0 and (ts - issued_at) < MIN_TOKEN_AGE_FOR_REFRESH_SEC
    if too_young:
        return creds, ""

    refreshed: dict[str, Any] | None = None
    try:
        if platform == "threads":
            qs = urllib.parse.urlencode({"grant_type": "th_refresh_token", "access_token": token})
            refreshed = http_json(f"{THREADS_HOST}/refresh_access_token?{qs}", method="GET", secrets=sec)
        elif platform == "instagram":
            mode = str(creds.get("apiMode") or "unified").lower()
            ver = str(creds.get("apiVersion") or DEFAULT_IG_API_VERSION)
            if mode == "instagram_login":
                qs = urllib.parse.urlencode({"grant_type": "ig_refresh_token", "access_token": token})
                refreshed = http_json(f"{INSTAGRAM_GRAPH_HOST}/refresh_access_token?{qs}", method="GET", secrets=sec)
            elif creds.get("clientBusinessId") and app_secret:
                proof = hmac.new(app_secret.encode("utf-8"), token.encode("utf-8"), hashlib.sha256).hexdigest()
                url = f"{FACEBOOK_GRAPH_HOST}/{ver}/{creds['clientBusinessId']}/system_user_access_tokens"
                refreshed = http_json(
                    url,
                    method="POST",
                    form_data={
                        "access_token": token,
                        "appsecret_proof": proof,
                        "set_token_expires_in_60_days": "true",
                    },
                    secrets=sec,
                )
            elif creds.get("appId") and app_secret:
                qs = urllib.parse.urlencode({
                    "grant_type": "fb_exchange_token",
                    "client_id": creds["appId"],
                    "client_secret": app_secret,
                    "fb_exchange_token": token,
                })
                refreshed = http_json(f"{FACEBOOK_GRAPH_HOST}/{ver}/oauth/access_token?{qs}", method="GET", secrets=sec)
    except SocialError as exc:
        if (expires_at - ts) <= WARN_BEFORE_EXPIRY_SEC:
            _maybe_warn_token(
                platform,
                f"{platform} 토큰 만료까지 약 {days_left}일 남았으나 자동 갱신에 실패했습니다({exc}). 새 토큰을 등록해 주세요.",
                notify,
                now=ts,
                stamp_dir=stamp_dir,
            )
        if isinstance(exc, TokenExpiredError):
            raise
        return creds, f"{platform} token refresh failed (still valid ~{days_left}d)"

    if refreshed and refreshed.get("access_token"):
        new_creds = dict(creds)
        new_creds["accessToken"] = str(refreshed["access_token"]).strip()
        exp_in = _int_or_zero(refreshed.get("expires_in")) or 60 * 86400
        new_creds["expiresAt"] = int(ts) + exp_in
        new_creds["issuedAt"] = int(ts)
        new_creds["lastRefreshedAt"] = int(ts)
        if platform == "threads" and _int_or_zero(creds.get("dataAccessExpiresAt")) > 0:
            new_creds["dataAccessExpiresAt"] = int(ts) + 90 * 86400
        save_platform_credentials(platform, new_creds, path=secrets_path)
        return new_creds, f"{platform} token refreshed"

    if (expires_at - ts) <= WARN_BEFORE_EXPIRY_SEC:
        _maybe_warn_token(
            platform,
            f"{platform} 토큰 만료까지 약 {days_left}일 남았습니다. 만료 전에 새 토큰을 등록해 주세요.",
            notify,
            now=ts,
            stamp_dir=stamp_dir,
        )
    return creds, ""


# ------------------------------------------------------------------ Threads publisher
def fetch_recent_threads_posts(creds: dict[str, Any], limit: int = 25) -> list[dict[str, Any]]:
    token = creds["accessToken"]
    user_id = creds["userId"]
    qs = urllib.parse.urlencode({"fields": "id,text,permalink,link_attachment_url,timestamp", "limit": str(limit)})
    data = http_json(
        f"{THREADS_HOST}/{THREADS_API_VERSION}/{user_id}/threads?{qs}",
        method="GET",
        headers={"Authorization": f"Bearer {token}"},
        secrets=(token,),
    )
    items = data.get("data")
    return items if isinstance(items, list) else []


def _find_matching_threads_post(
    recent: list[dict[str, Any]],
    text: str,
    link_attachment: str,
) -> dict[str, Any] | None:
    for post in recent:
        if not isinstance(post, dict):
            continue
        if link_attachment and str(post.get("link_attachment_url") or "").strip() == link_attachment:
            return post
        if _text_matches(text, str(post.get("text") or "")):
            return post
    return None


def _poll_threads_container(
    container_id: str,
    token: str,
    *,
    poll_interval_sec: float = THREADS_POLL_INTERVAL_SEC,
    poll_timeout_sec: float = THREADS_POLL_TIMEOUT_SEC,
) -> str:
    deadline = time.monotonic() + max(1.0, poll_timeout_sec)
    while True:
        qs = urllib.parse.urlencode({"fields": "status,error_message"})
        res = http_json(
            f"{THREADS_HOST}/{THREADS_API_VERSION}/{container_id}?{qs}",
            method="GET",
            headers={"Authorization": f"Bearer {token}"},
            secrets=(token,),
        )
        status = str(res.get("status") or "").upper()
        if status in ("FINISHED", "PUBLISHED", ""):
            return status or "FINISHED"
        if status in ("ERROR", "EXPIRED"):
            err = str(res.get("error_message") or status)
            raise ContainerError(f"Threads container {status}: {err}")
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise ContainerTimeoutError(f"Threads container timed out while {status}")
        time.sleep(min(poll_interval_sec, remaining))


def _fetch_threads_permalink(media_id: str, token: str) -> str:
    try:
        qs = urllib.parse.urlencode({"fields": "id,permalink"})
        res = http_json(
            f"{THREADS_HOST}/{THREADS_API_VERSION}/{media_id}?{qs}",
            method="GET",
            headers={"Authorization": f"Bearer {token}"},
            secrets=(token,),
        )
        return str(res.get("permalink") or "").strip()
    except (SocialError, OSError):
        return ""


def publish_threads_post(
    mp4_path: Path,
    post: dict[str, Any],
    creds: dict[str, Any],
    *,
    youtube_video_id: str = "",
    history_path: Path | None = None,
    secrets_path: Path | None = None,
    notify: Callable[[str, str], None] | None = None,
    now: float | None = None,
    poll_interval_sec: float = THREADS_POLL_INTERVAL_SEC,
    poll_timeout_sec: float = THREADS_POLL_TIMEOUT_SEC,
) -> dict[str, Any]:
    """Create and publish one Threads text post with crash-safe duplicate protection."""
    filename = mp4_path.name
    existing = find_in_history(filename, "threads", history_path=history_path)
    if existing:
        return {"platform": "threads", "status": "already_published", "source": "history", **existing}

    text = str(post.get("text") or "").strip()
    if not text:
        raise SocialError("Threads text is empty")
    if cap_mod.threads_char_count(text) > cap_mod.THREADS_MAX_CHARS:
        raise SocialError(f"Threads text exceeds {cap_mod.THREADS_MAX_CHARS} characters")

    creds, _ = ensure_fresh_token("threads", creds, now=now, notify=notify, secrets_path=secrets_path)
    token = creds["accessToken"]
    user_id = creds["userId"]
    link_attachment = str(post.get("linkAttachment") or "").strip()

    # Check live recent posts before creating anything (guards against crash between publish & history save).
    recent = fetch_recent_threads_posts(creds, limit=25)
    matched = _find_matching_threads_post(recent, text, link_attachment)
    if matched:
        entry = _build_history_entry(
            mp4_path, "threads", str(matched.get("id") or ""), str(matched.get("permalink") or ""),
            text, str(post.get("title") or ""), youtube_video_id, now=now,
        )
        record_social_history(entry, history_path=history_path)
        return {"platform": "threads", "status": "already_published", "source": "remote", **entry}

    # Step 1: Create TEXT container.
    create_fields: dict[str, Any] = {"media_type": "TEXT", "text": text}
    if link_attachment:
        create_fields["link_attachment"] = link_attachment
    if post.get("isMadeWithAi"):
        create_fields["is_made_with_ai"] = "true"
    if post.get("topicTag"):
        create_fields["topic_tag"] = str(post["topicTag"])

    created = http_json(
        f"{THREADS_HOST}/{THREADS_API_VERSION}/{user_id}/threads",
        method="POST",
        headers={"Authorization": f"Bearer {token}"},
        form_data=create_fields,
        secrets=(token,),
    )
    container_id = str(created.get("id") or "").strip()
    if not container_id:
        raise SocialError("Threads container creation returned no id")

    # Step 2: Check readiness (handles slow processing, ERROR, EXPIRED).
    status = _poll_threads_container(
        container_id, token, poll_interval_sec=poll_interval_sec, poll_timeout_sec=poll_timeout_sec,
    )

    # Step 3: Publish container (recover safely if network drops right after publish).
    media_id = ""
    recovered = False
    try:
        published = http_json(
            f"{THREADS_HOST}/{THREADS_API_VERSION}/{user_id}/threads_publish",
            method="POST",
            headers={"Authorization": f"Bearer {token}"},
            form_data={"creation_id": container_id},
            secrets=(token,),
        )
        media_id = str(published.get("id") or "").strip()
        if not media_id:
            raise SocialError("Threads publish returned no media id")
    except (OSError, urllib.error.URLError) as net_exc:
        # Network dropped during publish — check live recent posts before failing.
        try:
            after = fetch_recent_threads_posts(creds, limit=15)
            found = _find_matching_threads_post(after, text, link_attachment)
            if found:
                media_id = str(found.get("id") or "")
                permalink = str(found.get("permalink") or "")
                entry = _build_history_entry(
                    mp4_path, "threads", media_id, permalink, text, str(post.get("title") or ""), youtube_video_id, now=now,
                )
                record_social_history(entry, history_path=history_path)
                return {"platform": "threads", "status": "published", "recovered": True, **entry}
        except (SocialError, OSError):
            pass
        raise PublishUncertainError(
            f"Threads publish network drop ({type(net_exc).__name__}); next run will check recent posts before retrying."
        ) from None

    permalink = _fetch_threads_permalink(media_id, token)
    entry = _build_history_entry(
        mp4_path, "threads", media_id, permalink, text, str(post.get("title") or ""), youtube_video_id, now=now,
    )
    record_social_history(entry, history_path=history_path)
    return {"platform": "threads", "status": "published", "containerStatus": status, "recovered": recovered, **entry}


def _build_history_entry(
    mp4_path: Path,
    platform: str,
    media_id: str,
    permalink: str,
    text: str,
    title: str,
    youtube_video_id: str,
    *,
    now: float | None = None,
) -> dict[str, Any]:
    ts = now if now is not None else time.time()
    return {
        "file": mp4_path.name,
        "stem": mp4_path.stem,
        "platform": platform,
        "mediaId": media_id,
        "permalink": permalink,
        "textHash": hashlib.sha256(_norm_text(text).encode("utf-8")).hexdigest()[:16],
        "title": title,
        "youtubeVideoId": youtube_video_id,
        "publishedAt": dt.datetime.fromtimestamp(ts, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }


# ------------------------------------------------------------------ Instagram Reels publisher
def _ig_host(creds: dict[str, Any]) -> str:
    return INSTAGRAM_GRAPH_HOST if str(creds.get("apiMode") or "unified").lower() == "instagram_login" else FACEBOOK_GRAPH_HOST


def fetch_recent_instagram_media(creds: dict[str, Any], limit: int = 25) -> list[dict[str, Any]]:
    token = creds["accessToken"]
    user_id = creds["userId"]
    ver = str(creds.get("apiVersion") or DEFAULT_IG_API_VERSION)
    host = _ig_host(creds)
    qs = urllib.parse.urlencode({"fields": "id,caption,permalink,timestamp", "limit": str(limit)})
    data = http_json(
        f"{host}/{ver}/{user_id}/media?{qs}",
        method="GET",
        headers={"Authorization": f"Bearer {token}"},
        secrets=(token,),
    )
    items = data.get("data")
    return items if isinstance(items, list) else []


def _find_matching_instagram_media(recent: list[dict[str, Any]], caption: str) -> dict[str, Any] | None:
    for item in recent:
        if isinstance(item, dict) and _text_matches(caption, str(item.get("caption") or "")):
            return item
    return None


def _poll_instagram_container(
    container_id: str,
    creds: dict[str, Any],
    *,
    poll_interval_sec: float = IG_POLL_INTERVAL_SEC,
    poll_timeout_sec: float = IG_POLL_TIMEOUT_SEC,
) -> str:
    token = creds["accessToken"]
    ver = str(creds.get("apiVersion") or DEFAULT_IG_API_VERSION)
    host = _ig_host(creds)
    deadline = time.monotonic() + max(1.0, poll_timeout_sec)
    while True:
        qs = urllib.parse.urlencode({"fields": "status_code,status"})
        res = http_json(
            f"{host}/{ver}/{container_id}?{qs}",
            method="GET",
            headers={"Authorization": f"Bearer {token}"},
            secrets=(token,),
        )
        code = str(res.get("status_code") or "").upper()
        if code in ("FINISHED", "PUBLISHED"):
            return code
        if code in ("ERROR", "EXPIRED"):
            detail = str(res.get("status") or code)
            raise ContainerError(f"Instagram container {code}: {detail}")
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise ContainerTimeoutError(f"Instagram container timed out while {code or 'IN_PROGRESS'}")
        time.sleep(min(poll_interval_sec, remaining))


def _fetch_instagram_permalink(media_id: str, creds: dict[str, Any]) -> str:
    token = creds["accessToken"]
    ver = str(creds.get("apiVersion") or DEFAULT_IG_API_VERSION)
    host = _ig_host(creds)
    try:
        qs = urllib.parse.urlencode({"fields": "id,permalink,shortcode,timestamp"})
        res = http_json(
            f"{host}/{ver}/{media_id}?{qs}",
            method="GET",
            headers={"Authorization": f"Bearer {token}"},
            secrets=(token,),
        )
        return str(res.get("permalink") or "").strip()
    except (SocialError, OSError):
        return ""


def publish_instagram_reel(
    mp4_path: Path,
    caption_payload: dict[str, Any],
    creds: dict[str, Any],
    *,
    share_to_feed: bool = True,
    video_url: str = "",
    youtube_video_id: str = "",
    history_path: Path | None = None,
    secrets_path: Path | None = None,
    notify: Callable[[str, str], None] | None = None,
    now: float | None = None,
    poll_interval_sec: float = IG_POLL_INTERVAL_SEC,
    poll_timeout_sec: float = IG_POLL_TIMEOUT_SEC,
) -> dict[str, Any]:
    """Upload and publish one local MP4 as an Instagram Reel (Unified Login resumable upload)."""
    filename = mp4_path.name
    existing = find_in_history(filename, "instagram", history_path=history_path)
    if existing:
        return {"platform": "instagram", "status": "already_published", "source": "history", **existing}

    caption = str(caption_payload.get("caption") or "").strip()
    if len(caption) > cap_mod.INSTAGRAM_MAX_CHARS:
        raise SocialError(f"Instagram caption exceeds {cap_mod.INSTAGRAM_MAX_CHARS} characters")
    if len(cap_mod.HASHTAG_RE.findall(caption)) > cap_mod.INSTAGRAM_MAX_HASHTAGS:
        raise SocialError(f"Instagram caption exceeds {cap_mod.INSTAGRAM_MAX_HASHTAGS} hashtags")
    if len(re.findall(r"(?<!\w)@[A-Za-z0-9._]+", caption)) > cap_mod.INSTAGRAM_MAX_MENTIONS:
        raise SocialError(f"Instagram caption exceeds {cap_mod.INSTAGRAM_MAX_MENTIONS} @ mentions")

    api_mode = str(creds.get("apiMode") or "unified").lower()
    if not video_url:
        if api_mode == "instagram_login":
            raise SocialError(
                "Local MP4 resumable upload (rupload.facebook.com) requires Unified Login / Facebook Login for Business, "
                "not legacy Instagram Login."
            )
        if not mp4_path.exists():
            raise SocialError(f"MP4 file not found: {mp4_path.name}")
        file_size = mp4_path.stat().st_size
        if file_size <= 0:
            raise SocialError(f"MP4 file is empty: {mp4_path.name}")
        if file_size > IG_MAX_BYTES:
            raise SocialError(f"MP4 file exceeds Instagram Reels 300 MB API limit ({file_size} bytes)")
    else:
        file_size = 0

    creds, _ = ensure_fresh_token("instagram", creds, now=now, notify=notify, secrets_path=secrets_path)
    token = creds["accessToken"]
    user_id = creds["userId"]
    ver = str(creds.get("apiVersion") or DEFAULT_IG_API_VERSION)
    host = _ig_host(creds)

    # Check live recent media before creating a container (prevents duplicates after crash).
    recent = fetch_recent_instagram_media(creds, limit=25)
    matched = _find_matching_instagram_media(recent, caption)
    if matched:
        entry = _build_history_entry(
            mp4_path, "instagram", str(matched.get("id") or ""), str(matched.get("permalink") or ""),
            caption, str(caption_payload.get("title") or ""), youtube_video_id, now=now,
        )
        record_social_history(entry, history_path=history_path)
        return {"platform": "instagram", "status": "already_published", "source": "remote", **entry}

    # Step 1: Create Reels container (resumable session for local MP4, or video_url if provided).
    create_body: dict[str, Any] = {
        "media_type": "REELS",
        "caption": caption,
        "share_to_feed": bool(share_to_feed),
    }
    if video_url:
        create_body["video_url"] = video_url
    else:
        create_body["upload_type"] = "resumable"
    if caption_payload.get("isAiGenerated"):
        create_body["is_ai_generated"] = True

    created = http_json(
        f"{host}/{ver}/{user_id}/media",
        method="POST",
        headers={"Authorization": f"Bearer {token}"},
        json_data=create_body,
        secrets=(token,),
    )
    container_id = str(created.get("id") or "").strip()
    if not container_id:
        raise SocialError("Instagram container creation returned no id")

    # Step 2: Upload local MP4 bytes to rupload.facebook.com.
    if not video_url:
        upload_uri = str(created.get("uri") or f"{RUPLOAD_HOST}/ig-api-upload/{ver}/{container_id}").strip()
        video_bytes = mp4_path.read_bytes()
        upload_res = http_json(
            upload_uri,
            method="POST",
            headers={
                "Authorization": f"OAuth {token}",
                "offset": "0",
                "file_size": str(len(video_bytes)),
                "Content-Type": "application/octet-stream",
                "Content-Length": str(len(video_bytes)),
            },
            raw_body=video_bytes,
            timeout=300,
            secrets=(token,),
        )
        if upload_res.get("success") is not True:
            debug = upload_res.get("debug_info") if isinstance(upload_res.get("debug_info"), dict) else {}
            detail = _scrub(str(debug.get("message") or upload_res.get("message") or "upload failed"), (token,))
            raise SocialError(f"Instagram rupload failed: {detail[:220]}")

    # Step 3: Poll container processing status with a time limit.
    status_code = _poll_instagram_container(
        container_id, creds, poll_interval_sec=poll_interval_sec, poll_timeout_sec=poll_timeout_sec,
    )
    if status_code == "PUBLISHED":
        after = fetch_recent_instagram_media(creds, limit=15)
        found = _find_matching_instagram_media(after, caption) or {}
        entry = _build_history_entry(
            mp4_path, "instagram", str(found.get("id") or container_id), str(found.get("permalink") or ""),
            caption, str(caption_payload.get("title") or ""), youtube_video_id, now=now,
        )
        record_social_history(entry, history_path=history_path)
        return {"platform": "instagram", "status": "already_published", "source": "container", **entry}

    # Step 4: Publish the container (handle transient 9007/2207027 once, and recover on network drop).
    config_issue = ""
    media_id = ""
    try:
        try:
            published = http_json(
                f"{host}/{ver}/{user_id}/media_publish",
                method="POST",
                headers={"Authorization": f"Bearer {token}"},
                json_data={"creation_id": container_id},
                secrets=(token,),
            )
        except SocialError as pub_exc:
            if pub_exc.code == 9007 and pub_exc.subcode == 2207027:
                _poll_instagram_container(
                    container_id, creds, poll_interval_sec=poll_interval_sec, poll_timeout_sec=min(60.0, poll_timeout_sec),
                )
                published = http_json(
                    f"{host}/{ver}/{user_id}/media_publish",
                    method="POST",
                    headers={"Authorization": f"Bearer {token}"},
                    json_data={"creation_id": container_id},
                    secrets=(token,),
                )
            else:
                raise
        media_id = str(published.get("id") or "").strip()
        config_issue = str(published.get("config_issue") or "").strip()
        if not media_id:
            raise SocialError("Instagram media_publish returned no media id")
    except (OSError, urllib.error.URLError) as net_exc:
        try:
            after = fetch_recent_instagram_media(creds, limit=15)
            found = _find_matching_instagram_media(after, caption)
            if found:
                entry = _build_history_entry(
                    mp4_path, "instagram", str(found.get("id") or ""), str(found.get("permalink") or ""),
                    caption, str(caption_payload.get("title") or ""), youtube_video_id, now=now,
                )
                record_social_history(entry, history_path=history_path)
                return {"platform": "instagram", "status": "published", "recovered": True, **entry}
        except (SocialError, OSError):
            pass
        raise PublishUncertainError(
            f"Instagram publish network drop ({type(net_exc).__name__}); next run will check recent media before retrying."
        ) from None

    if config_issue:
        print(f"[social:instagram] partial success notice: config_issue={config_issue}")

    # Step 5: Get permalink (best-effort; never fail a completed publish).
    permalink = _fetch_instagram_permalink(media_id, creds)
    entry = _build_history_entry(
        mp4_path, "instagram", media_id, permalink, caption, str(caption_payload.get("title") or ""), youtube_video_id, now=now,
    )
    record_social_history(entry, history_path=history_path)
    out = {"platform": "instagram", "status": "published", "recovered": False, **entry}
    if config_issue:
        out["configIssue"] = config_issue
    return out


# ------------------------------------------------------------------ orchestration & dry-run
def build_dry_run_preview(
    mp4_path: Path,
    meta: dict[str, str],
    *,
    script: dict[str, Any] | None = None,
    youtube_url: str = "",
    cfg: dict[str, Any] | None = None,
    secrets_path: Path | None = None,
    env_path: Path | None = None,
) -> dict[str, Any]:
    """Build an exact preview of what would be posted, making ZERO network calls."""
    scfg = load_social_config(cfg)
    resolved_script = script if script is not None else cap_mod.find_approved_script(mp4_path.stem)
    ig_creds = load_credentials("instagram", secrets_path=secrets_path, env_path=env_path)
    th_creds = load_credentials("threads", secrets_path=secrets_path, env_path=env_path)

    ig_preview = cap_mod.build_instagram_caption(
        meta, resolved_script, ai_disclosure_mode=str(scfg.get("instagramAiDisclosure", "auto")),
    )
    th_preview = cap_mod.build_threads_post(
        meta,
        resolved_script,
        youtube_url=youtube_url,
        include_link=bool(scfg.get("threadsIncludeYoutubeLink", True)),
        ai_disclosure_mode=str(scfg.get("threadsAiDisclosure", "auto")),
    )
    size_bytes = mp4_path.stat().st_size if mp4_path.exists() else 0
    return {
        "dryRun": True,
        "file": mp4_path.name,
        "sizeBytes": size_bytes,
        "instagram": {
            "enabled": bool(scfg.get("instagramReelsEnabled", False)),
            "hasCredentials": has_credentials(ig_creds),
            "apiMode": ig_creds.get("apiMode", "unified"),
            "shareToFeed": bool(scfg.get("instagramShareToFeed", True)),
            **ig_preview,
        },
        "threads": {
            "enabled": bool(scfg.get("threadsEnabled", False)),
            "hasCredentials": has_credentials(th_creds),
            **th_preview,
        },
    }


def crosspost_after_youtube(
    mp4_path: Path,
    meta: dict[str, str],
    *,
    youtube_result: dict[str, Any] | None = None,
    video_lang: str = "ko",
    cfg: dict[str, Any] | None = None,
    dry_run: bool = False,
    notify: Callable[[str, str], None] | None = None,
    history_path: Path | None = None,
    secrets_path: Path | None = None,
    env_path: Path | None = None,
    platforms: tuple[str, ...] = ("instagram", "threads"),
    now: float | None = None,
) -> dict[str, Any]:
    """Post to enabled platforms after YouTube goes public. Never raises out of this function."""
    scfg = load_social_config(cfg)
    yt = youtube_result or {}
    yt_url = str(yt.get("watchUrl") or "")
    yt_id = str(yt.get("videoId") or "")

    if dry_run:
        return build_dry_run_preview(
            mp4_path, meta, youtube_url=yt_url, cfg=scfg, secrets_path=secrets_path, env_path=env_path,
        )

    results: dict[str, Any] = {"file": mp4_path.name, "platforms": {}}
    if scfg.get("socialKoreanOnly", True) and video_lang != "ko":
        print(f"[social] skipped non-Korean short: {mp4_path.name}")
        return results

    script = cap_mod.find_approved_script(mp4_path.stem)

    if "instagram" in platforms:
        if not scfg.get("instagramReelsEnabled", False):
            print("[social] instagram skipped: instagramReelsEnabled is false")
            results["platforms"]["instagram"] = {"status": "disabled"}
        else:
            ig_creds = load_credentials("instagram", secrets_path=secrets_path, env_path=env_path)
            if not has_credentials(ig_creds):
                print("[social] instagram skipped: credentials not configured")
                results["platforms"]["instagram"] = {"status": "missing_keys"}
            else:
                try:
                    ig_cap = cap_mod.build_instagram_caption(
                        meta, script, ai_disclosure_mode=str(scfg.get("instagramAiDisclosure", "auto")),
                    )
                    res = publish_instagram_reel(
                        mp4_path,
                        ig_cap,
                        ig_creds,
                        share_to_feed=bool(scfg.get("instagramShareToFeed", True)),
                        youtube_video_id=yt_id,
                        history_path=history_path,
                        secrets_path=secrets_path,
                        notify=notify,
                        now=now,
                    )
                    results["platforms"]["instagram"] = res
                    if res.get("status") == "published" and notify:
                        link = res.get("permalink") or res.get("mediaId", "")
                        notify("📸 AISpecLab 인스타그램 릴스 게시 완료", f"{ig_cap['title'][:90]}\n{link}")
                except Exception as exc:  # noqa: BLE001
                    safe = _scrub(str(exc), (ig_creds.get("accessToken", ""), ig_creds.get("appSecret", "")))
                    print(f"[social] instagram failed: {safe}")
                    results["platforms"]["instagram"] = {"status": "failed", "error": safe}
                    if notify:
                        notify(
                            "⚠️ AISpecLab 인스타그램 릴스 게시 실패",
                            f"유튜브 공개는 완료되었습니다.\n파일: {mp4_path.name}\n원인: {safe[:220]}",
                        )

    if "threads" in platforms:
        if not scfg.get("threadsEnabled", False):
            print("[social] threads skipped: threadsEnabled is false")
            results["platforms"]["threads"] = {"status": "disabled"}
        else:
            th_creds = load_credentials("threads", secrets_path=secrets_path, env_path=env_path)
            if not has_credentials(th_creds):
                print("[social] threads skipped: credentials not configured")
                results["platforms"]["threads"] = {"status": "missing_keys"}
            else:
                try:
                    post = cap_mod.build_threads_post(
                        meta,
                        script,
                        youtube_url=yt_url,
                        include_link=bool(scfg.get("threadsIncludeYoutubeLink", True)),
                        ai_disclosure_mode=str(scfg.get("threadsAiDisclosure", "auto")),
                    )
                    res = publish_threads_post(
                        mp4_path,
                        post,
                        th_creds,
                        youtube_video_id=yt_id,
                        history_path=history_path,
                        secrets_path=secrets_path,
                        notify=notify,
                        now=now,
                    )
                    results["platforms"]["threads"] = res
                    if res.get("status") == "published" and notify:
                        link = res.get("permalink") or res.get("mediaId", "")
                        notify("🧵 AISpecLab 스레드 게시 완료", f"{post['title'][:90]}\n{link}")
                except Exception as exc:  # noqa: BLE001
                    safe = _scrub(str(exc), (th_creds.get("accessToken", ""), th_creds.get("appSecret", "")))
                    print(f"[social] threads failed: {safe}")
                    results["platforms"]["threads"] = {"status": "failed", "error": safe}
                    if notify:
                        notify(
                            "⚠️ AISpecLab 스레드 게시 실패",
                            f"유튜브 공개는 완료되었습니다.\n파일: {mp4_path.name}\n원인: {safe[:220]}",
                        )

    return results


def main() -> int:
    parser = argparse.ArgumentParser(description="AISpecLab Instagram Reels & Threads cross-poster (OFF by default)")
    parser.add_argument("--file", required=True, help="Path to rendered MP4 Short")
    parser.add_argument("--youtube-url", default="", help="Published YouTube watch URL (optional for Threads link)")
    parser.add_argument("--platform", choices=["all", "threads", "instagram"], default="all")
    parser.add_argument("--dry-run", action="store_true", help="Print exact post payload with zero network calls")
    args = parser.parse_args()

    mp4_path = Path(args.file)
    if not mp4_path.is_absolute():
        mp4_path = (ROOT / mp4_path).resolve()
    if not mp4_path.exists():
        print(f"[social] MP4 not found: {mp4_path}", file=sys.stderr)
        return 1

    meta = yt_mod.parse_upload_sidecar(mp4_path)
    video_lang = "en" if mp4_path.stem.endswith("-en") else "ko"
    selected = ("instagram", "threads") if args.platform == "all" else (args.platform,)

    out = crosspost_after_youtube(
        mp4_path,
        meta,
        youtube_result={"watchUrl": args.youtube_url},
        video_lang=video_lang,
        dry_run=args.dry_run,
        platforms=selected,
    )
    print(json.dumps(out, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
