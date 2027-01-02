#!/usr/bin/env python3
"""Buttons under a new comment on Telegram: post the drafted reply, or leave the comment alone.

`feedback_triage.py --sync --notify` sends the message; `telegram_review.py` reads the presses and calls `press`.
What the owner reads is exactly what is posted, and nothing is posted without a press.

One small file per comment, apart from inbox.json: a sync runs for minutes and would overwrite a press made meanwhile.
The `.claim` file next to it is made just before posting, so two presses or a crash can never post a reply twice.
"""

from __future__ import annotations

import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import telegram_review as tg_mod  # noqa: E402

RECORDS_DIR = ROOT / "feedback-inbox" / "replies"
LISTEN_SEC = 3 * 86400
BUTTONS = ((("✅ 이 답글 올리기", "reply"), ("🙈 답글 안 달기", "skip")),)


def key_of(comment_id: str) -> str:
    return hashlib.sha256(comment_id.encode("utf-8")).hexdigest()[:16]


def load(comment_id: str = "", key: str = "") -> dict | None:
    try:
        return json.loads((RECORDS_DIR / f"{key or key_of(comment_id)}.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def save(record: dict) -> None:
    RECORDS_DIR.mkdir(parents=True, exist_ok=True)
    path = RECORDS_DIR / f"{record['id']}.json"
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)


def claim(comment_id: str) -> bool:
    """False when a reply to this comment was posted, or may have been."""
    RECORDS_DIR.mkdir(parents=True, exist_ok=True)
    try:
        (RECORDS_DIR / f"{key_of(comment_id)}.claim").open("x").close()
        return True
    except FileExistsError:
        return False


def release(comment_id: str) -> None:
    (RECORDS_DIR / f"{key_of(comment_id)}.claim").unlink(missing_ok=True)


def send(comment_id: str, text: str, reply: str, url: str) -> bool:
    key = key_of(comment_id)
    try:
        sent = tg_mod.api("sendMessage", {
            "chat_id": tg_mod.credentials()[1], "text": text, "link_preview_options": {"is_disabled": True},
            "reply_markup": tg_mod.keyboard(key, BUTTONS),
        })
    except tg_mod.TelegramError as exc:
        print(f"[reply] {exc}")
        return False
    save({"id": key, "commentId": comment_id, "reply": reply, "url": url, "status": "waiting", "sentAt": time.time(), "messageId": sent["message_id"]})
    return True


def is_open(now: float | None = None) -> bool:
    """Whether a press may still come. Takes the buttons off messages nobody answered."""
    now, found = now or time.time(), False
    for path in RECORDS_DIR.glob("*.json"):
        record = load(key=path.stem)
        if not record or record["status"] != "waiting":
            continue
        if now - record["sentAt"] < LISTEN_SEC:
            found = True
        else:
            close(record, "expired")
    return found


def close(record: dict, status: str) -> None:
    record["status"] = status
    save(record)
    tg_mod.set_buttons(record)


def press(action: str, key: str) -> None:
    """Handle a button. Pressing again after it is settled changes nothing."""
    record = load(key=key)
    if not record or record["status"] != "waiting":
        return
    if action == "skip":
        close(record, "skipped")
        tg_mod.say("🙈 답글을 달지 않습니다.", record["messageId"])
        return
    import feedback_triage as fb_mod

    try:
        fb_mod.post_reply(record["commentId"], record["reply"])
    except fb_mod.ReplyUncertain:
        close(record, "uncertain")
        tg_mod.say(f"⚠️ 답글이 달렸는지 알 수 없습니다. 두 번 달리지 않게 다시 올리지 않으니 직접 확인해 주세요.\n{record['url']}", record["messageId"])
    except Exception as exc:  # noqa: BLE001 - the owner has to hear about any failure; the buttons stay
        tg_mod.say(f"⚠️ 답글을 올리지 못했습니다. 잠시 뒤 버튼을 다시 눌러 주세요.\n{str(exc)[:300]}", record["messageId"])
    else:
        tg_mod.say(f"✅ 답글을 올렸습니다.\n{record['url']}", record["messageId"])
