#!/usr/bin/env python3
"""Owner review of finished Shorts, in the Telegram chat the Market Strip project already uses.

The autopilot sends a finished video here with buttons, and nothing goes public before a press.

Both projects share one bot, and Telegram gives each press to a single reader, so:
  - while Market Strip is listening it drops our presses (callback data "ais:...") into INBOX;
  - otherwise this script reads them itself. It never acknowledges an update that belongs to Market Strip,
    so that project still finds its own presses and pasted briefings when it starts.

Usage (the task AISpecLab-ShortsReview runs the first form every 5 minutes; it ends at once when nothing is open):
  .venv-shorts\\Scripts\\python.exe scripts\\telegram_review.py
  .venv-shorts\\Scripts\\python.exe scripts\\telegram_review.py --send story-2026-12-24-x-ko.mp4
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

VIDEOS_DIR = ROOT / "shorts-videos"
ITEMS_DIR = VIDEOS_DIR / "telegram-review"
INBOX = VIDEOS_DIR / "telegram-inbox"
HISTORY_PATH = VIDEOS_DIR / "upload-history.json"
MARKET_STRIP = Path(os.environ.get("MARKET_STRIP_DIR") or ROOT.parent / "market-strip")
MARKET_STRIP_LISTENING = MARKET_STRIP / "output" / ".telegram_listening"

KST = dt.timezone(dt.timedelta(hours=9))
PREFIX = "ais"
OPEN = ("waiting", "approved")
# An unanswered video stops holding up the next one after a day and is dropped after three.
FRESH_SEC = 24 * 3600
EXPIRE_SEC = 3 * 86400
REMIND_SEC = 3 * 3600
MAX_VIDEO_BYTES = 49 * 1024 * 1024  # Bot API limit is 50 MB

ASK_BUTTONS = (("✅ 승인 (정해진 시간에 공개)", "ok"),), (("🚀 지금 바로 공개", "now"), ("❌ 올리지 않기", "no"))
CANCEL_BUTTONS = ((("❌ 승인 취소", "no"),),)


class TelegramError(RuntimeError):
    def __init__(self, code: int, detail: str) -> None:
        super().__init__(f"Telegram {code}: {detail}")
        self.code = code


def credentials() -> tuple[str, str]:
    """Our own settings win; otherwise read Market Strip's, so the token lives in one place."""
    found = {k: os.environ.get(k, "").strip() for k in ("TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID")}
    for path in (ROOT / ".env.shorts.local", MARKET_STRIP / ".env.shorts.local", MARKET_STRIP / ".env"):
        if not path.exists():
            continue
        for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
            key, _, value = line.strip().partition("=")
            if key.strip() in found and not found[key.strip()]:
                found[key.strip()] = value.strip().strip("\"'")
    return found["TELEGRAM_BOT_TOKEN"], found["TELEGRAM_CHAT_ID"]


def api(method: str, payload: dict[str, Any], video: Path | None = None, timeout: int = 30) -> Any:
    """Call the Bot API. Errors never carry the request URL, because the token is part of it."""
    token, _ = credentials()
    if not token:
        raise TelegramError(0, "TELEGRAM_BOT_TOKEN 이 없습니다")
    if video is None:
        body, kind = json.dumps(payload, ensure_ascii=False).encode("utf-8"), "application/json"
    else:
        edge = f"----aispeclab{uuid.uuid4().hex}"
        parts = []
        for key, value in payload.items():
            text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
            parts.append(f'--{edge}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{text}\r\n'.encode("utf-8"))
        parts.append(
            f'--{edge}\r\nContent-Disposition: form-data; name="video"; filename="{video.name}"\r\n'
            "Content-Type: video/mp4\r\n\r\n".encode("utf-8")
        )
        body = b"".join(parts) + video.read_bytes() + f"\r\n--{edge}--\r\n".encode("utf-8")
        kind = f"multipart/form-data; boundary={edge}"
    req = urllib.request.Request(f"https://api.telegram.org/bot{token}/{method}", data=body, headers={"Content-Type": kind})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8")).get("result")
    except urllib.error.HTTPError as exc:
        try:
            detail = str(json.loads(exc.read().decode("utf-8")).get("description") or "")
        except ValueError:
            detail = ""
        raise TelegramError(exc.code, detail) from None
    except (OSError, ValueError) as exc:
        raise TelegramError(0, type(exc).__name__) from None


def say(text: str, reply_to: int | None = None) -> bool:
    """Message the owner. Never raises, so a notice cannot stop the work it reports on."""
    payload: dict[str, Any] = {"chat_id": credentials()[1], "text": text[:3900], "link_preview_options": {"is_disabled": True}}
    if reply_to:
        payload["reply_parameters"] = {"message_id": reply_to, "allow_sending_without_reply": True}
    try:
        api("sendMessage", payload)
        return True
    except TelegramError as exc:
        print(f"[review] {exc}")
        return False


# --- review records: one file per video ------------------------------------------------------------


def item_id(mp4: Path) -> str:
    """Changes when the file is rendered again, so a remade video is reviewed again."""
    return hashlib.sha1(f"{mp4.name}:{int(mp4.stat().st_mtime)}".encode()).hexdigest()[:12]


def load_item(key: str) -> dict | None:
    path = ITEMS_DIR / f"{key}.json"
    if not re.fullmatch(r"[0-9a-f]{12}", key) or not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except ValueError:
        return None


def save_item(item: dict) -> None:
    ITEMS_DIR.mkdir(parents=True, exist_ok=True)
    tmp = ITEMS_DIR / f"{item['id']}.tmp"
    tmp.write_text(json.dumps(item, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, ITEMS_DIR / f"{item['id']}.json")


def review_of(mp4: Path) -> dict | None:
    return load_item(item_id(mp4)) if mp4.exists() else None


def is_fresh(item: dict) -> bool:
    return time.time() - item["sentAt"] < FRESH_SEC


def is_uploaded(item: dict) -> bool:
    """Each YouTube channel keeps its own history."""
    path = HISTORY_PATH.with_name("upload-history-en.json") if item["file"].endswith("-en.mp4") else HISTORY_PATH
    try:
        history = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return False
    return any(Path(str(h.get("file", ""))).name == item["file"] for h in history)


def all_items() -> list[dict]:
    return [i for i in (load_item(p.stem) for p in sorted(ITEMS_DIR.glob("*.json"))) if i]


def open_items() -> list[dict]:
    return [i for i in all_items() if i["status"] in OPEN]


def asked_today(lang: str = "ko") -> int:
    day = lambda ts: dt.datetime.fromtimestamp(ts, KST).date()  # noqa: E731
    return sum(day(i["sentAt"]) == day(time.time()) and i["file"].endswith("-en.mp4") == (lang == "en") for i in all_items())


def keyboard(key: str, rows: tuple) -> dict:
    return {"inline_keyboard": [[{"text": t, "callback_data": f"{PREFIX}:{a}:{key}"} for t, a in row] for row in rows]}


def set_buttons(item: dict, rows: tuple = ()) -> None:
    try:
        api("editMessageReplyMarkup", {
            "chat_id": credentials()[1], "message_id": item["messageId"], "reply_markup": keyboard(item["id"], rows),
        })
    except TelegramError as exc:
        print(f"[review] {exc}")


def caption(mp4: Path, meta: dict, qa: dict) -> str:
    source = re.search(r"^(?:출처|Source): (.+)$", meta["description"], re.M)
    kind = "사건형" if mp4.stem.startswith("story-") else "뉴스" if mp4.stem.startswith("news-") else "기존 형식"
    lines = [
        "🎬 [AISpecLab 쇼츠 검수]",
        f"제목: {meta['title']}",
        f"종류: {kind} · {'영어 채널' if mp4.stem.endswith('-en') else '한국어'}",
        f"자동 검수 통과: 발음 {qa.get('pronunciationScore', 0)}점 · 유창성 {qa.get('fluencyScore', 0)}점",
        *([f"출처: {source.group(1)}"] if source else []),
        "",
        "버튼을 누르기 전에는 공개되지 않습니다.",
    ]
    return "\n".join(lines)[:1000]


def request_review(mp4: Path, meta: dict, qa: dict) -> dict:
    """Send the video with its buttons. Raises TelegramError, so an unsent video is simply asked about again later."""
    if mp4.stat().st_size > MAX_VIDEO_BYTES:
        raise TelegramError(413, f"{mp4.name} 은 텔레그램 용량 제한(50MB)보다 큽니다")
    key = item_id(mp4)
    sent = api("sendVideo", {
        "chat_id": credentials()[1], "caption": caption(mp4, meta, qa), "width": 1080, "height": 1920,
        "supports_streaming": True, "reply_markup": keyboard(key, ASK_BUTTONS),
    }, video=mp4, timeout=240)
    item = {
        "id": key, "file": mp4.name, "title": meta["title"], "status": "waiting", "now": False,
        "sentAt": time.time(), "messageId": sent["message_id"], "reminded": False, "updates": [],
    }
    save_item(item)
    return item


# --- button presses --------------------------------------------------------------------------------


def is_ours(update: dict) -> bool:
    return str((update.get("callback_query") or {}).get("data") or "").startswith(f"{PREFIX}:")


def market_strip_is_listening() -> bool:
    try:
        return time.time() - MARKET_STRIP_LISTENING.stat().st_mtime < 60
    except OSError:
        return False


class Reader:
    """Collects our presses from the hand-over folder or, when Market Strip is not listening, from Telegram."""

    def __init__(self) -> None:
        self.offset = 0
        self.seen: set[int] = set()

    def read(self) -> list[dict]:
        handed = []
        for path in sorted(INBOX.glob("*.json")):
            try:
                handed.append(json.loads(path.read_text(encoding="utf-8")))
            except ValueError:
                print(f"[review] unreadable press: {path.name}")
            path.unlink(missing_ok=True)
        if handed:
            return handed
        if market_strip_is_listening():
            time.sleep(2)
            return []
        try:
            # No allowed_updates here: Telegram would remember it for Market Strip as well.
            updates = api("getUpdates", {"timeout": 20, **({"offset": self.offset} if self.offset else {})}, timeout=30)
        except TelegramError as exc:  # 409: Market Strip has just started listening
            print(f"[review] {exc}")
            time.sleep(5)
            return []
        # The next call acknowledges everything below the offset, so stop at the first update that is not ours.
        foreign = [u["update_id"] for u in updates if not is_ours(u)]
        if updates:
            self.offset = min(foreign) if foreign else max(u["update_id"] for u in updates) + 1
        ours = [u for u in updates if is_ours(u) and u["update_id"] not in self.seen]
        self.seen.update(u["update_id"] for u in ours)
        if foreign and not ours:
            time.sleep(3)  # the waiting foreign update makes every call return at once
        return ours


def publish(item: dict) -> None:
    """Hand an approved video to the autopilot, which keeps the daily limit, spacing and hours."""
    import auto_shorts_scheduler as auto

    item.pop("retryAt", None)
    if auto.is_locked():
        first_time = "busy" not in item
        item.update(busy=True, retryAt=time.time() + 60)
        save_item(item)
        if first_time:
            say("✅ 승인했습니다. 지금 다른 영상을 처리하고 있어서 끝나면 이어서 진행합니다.", item["messageId"])
        return
    save_item(item)
    try:
        report = auto.run_autopilot(only=item["file"])
    except Exception as exc:  # noqa: BLE001 - whatever went wrong, the owner has to hear about it
        say(f"⚠️ 승인했지만 공개하지 못했습니다({type(exc).__name__}). 매시 30분에 다시 시도합니다.", item["messageId"])
        return
    if report["actions"] or is_uploaded(item):
        return  # the autopilot has already sent the link
    why = (report["waiting"] or [report["summary"]])[0].removeprefix(f"{item['file']}: ")
    say(f"✅ 승인했습니다. 아직 공개 전입니다.\n{why}", item["messageId"])


def handle(update: dict) -> None:
    press = update.get("callback_query") or {}
    chat = str(((press.get("message") or {}).get("chat") or {}).get("id") or "")
    if not is_ours(update) or not chat or chat != credentials()[1]:
        return
    _, action, key = (str(press["data"]).split(":") + ["", ""])[:3]
    if action in ("posted", "stop"):
        import post_reminders

        try:
            api("answerCallbackQuery", {"callback_query_id": press["id"]})
        except TelegramError:
            pass
        return post_reminders.press(action, key)
    if action in ("reply", "skip"):
        import comment_buttons

        try:
            api("answerCallbackQuery", {"callback_query_id": press["id"], "text": "처리 중..."})
        except TelegramError:
            pass
        return comment_buttons.press(action, key)
    item = load_item(key)
    if not item or update["update_id"] in item["updates"]:
        return
    item["updates"].append(update["update_id"])
    save_item(item)
    try:
        api("answerCallbackQuery", {"callback_query_id": press["id"], "text": "처리 중..."})
    except TelegramError:
        pass  # Market Strip has answered it already, or the press is too old to answer

    if is_uploaded(item):
        say("이미 공개된 영상입니다.", item["messageId"])
    elif action == "no" and item["status"] in OPEN:
        item["status"] = "rejected"
        save_item(item)
        set_buttons(item)
        say(f"🛑 올리지 않습니다: {item['title']}", item["messageId"])
    elif action in ("ok", "now") and item["status"] == "waiting":
        item.update(status="approved", now=action == "now")
        save_item(item)
        set_buttons(item, CANCEL_BUTTONS)
        publish(item)


def tidy(now: float | None = None) -> list[dict]:
    """Close finished records, remind once, drop videos nobody answered, and return what is still open."""
    now = now or time.time()
    still_open = []
    for item in open_items():
        mp4 = VIDEOS_DIR / item["file"]
        if is_uploaded(item) or not mp4.exists() or item_id(mp4) != item["id"]:  # published, deleted or remade
            item["status"] = "published" if is_uploaded(item) else "replaced"
            save_item(item)
            set_buttons(item)
            continue
        age = now - item["sentAt"]
        if item["status"] == "waiting" and age > EXPIRE_SEC:
            item["status"] = "expired"
            save_item(item)
            set_buttons(item)
            say(f"3일 동안 답이 없어 올리지 않습니다: {item['title']}", item["messageId"])
            continue
        hour = dt.datetime.fromtimestamp(now, KST).hour
        if item["status"] == "waiting" and age > REMIND_SEC and not item["reminded"] and 9 <= hour < 22:
            item["reminded"] = True
            save_item(item)
            say("⏰ 아직 검수 전인 쇼츠입니다. 버튼을 눌러야 공개됩니다.", item["messageId"])
        still_open.append(item)
    return still_open


def listen() -> int:
    import msvcrt

    import comment_buttons
    import post_reminders

    VIDEOS_DIR.mkdir(parents=True, exist_ok=True)
    with (VIDEOS_DIR / ".telegram-review.lock").open("a+") as lock:
        try:
            lock.seek(0)
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)  # Windows frees it even if this process is killed
        except OSError:
            return 0
        reader = Reader()
        # This can run for days, so stop when the code is updated; the task starts the new version.
        code = [SCRIPTS_DIR / n for n in (
            "telegram_review.py", "auto_shorts_scheduler.py", "post_reminders.py", "comment_buttons.py", "feedback_triage.py",
        )]
        version = [p.stat().st_mtime for p in code]
        while ((waiting := tidy()) or post_reminders.is_open() or comment_buttons.is_open()) and version == [p.stat().st_mtime for p in code]:
            for item in waiting:
                if item["status"] == "approved" and item.get("retryAt", float("inf")) <= time.time():
                    publish(item)
            for update in reader.read():
                handle(update)
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="AISpecLab Shorts review over Telegram")
    parser.add_argument("--send", metavar="MP4", help="Ask for a review of one finished video now")
    args = parser.parse_args()
    if not args.send:
        return listen()

    import shorts_self_qa as qa_mod
    import upload_youtube as yt_mod

    mp4 = VIDEOS_DIR / Path(args.send).name
    qa = qa_mod.run_self_qa(mp4)
    if not qa.get("passed"):
        print(f"[review] 자동 검수에서 보류된 영상입니다: {'; '.join(qa.get('blockingReasons') or [])}")
        return 1
    request_review(mp4, yt_mod.parse_upload_sidecar(mp4), qa)
    print(f"[review] 검수 요청을 보냈습니다: {mp4.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
