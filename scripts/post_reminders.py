#!/usr/bin/env python3
"""Telegram reminders for the communities that only accept posts written and submitted by a person.

Hacker News, GeekNews and Reddit do not want automated posts, and the first two do not want AI-written text either.
So this sends the submit page, the rules and a fact sheet with current numbers at a good hour, and never a draft.
One site at a time, at most three reminders each. "올렸어요" and "이 사이트는 그만" on the message end the reminders.

`launch_scheduler.py --radar-check --notify` (every 6 hours) calls `send_due`; `telegram_review.py` handles the buttons.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import telegram_review as tg_mod  # noqa: E402

STATE_PATH = ROOT / "promo-kits" / "post-reminders.json"
KST = dt.timezone(dt.timedelta(hours=9))
MAX_REMINDERS = 3
REPEAT_DAYS = 7  # for the same site
GAP_DAYS = 2  # between two sites
LISTEN_SEC = 36 * 3600  # how long a button press on the message is waited for

# Weekdays count from Monday = 0. The evening hours in Korea are the morning in the United States.
SITES = {
    "geeknews": {
        "name": "GeekNews (Show GN)", "url": "https://news.hada.io/write", "days": (0, 1, 2, 3, 4), "hours": (9, 12),
        "when": "평일 오전", "site": "https://aispeclab.com/ko/",
        "rules": ["제목은 'Show GN: '으로 시작", "글은 직접 쓰고 직접 등록 (AI가 쓰거나 등록하면 안 됨)", "왜 만들었는지, 써 보고 느낀 점을 두세 줄로"],
    },
    "hackernews": {
        "name": "Hacker News (Show HN)", "url": "https://news.ycombinator.com/submit", "days": (1, 2, 3), "hours": (21, 24),
        "when": "오늘 밤 11시~새벽 1시", "site": "https://aispeclab.com/en/",
        "rules": [
            "제목은 'Show HN: '으로 시작 (영어)", "글은 직접 쓰기: AI가 쓰거나 다듬은 글은 금지. 짧고 서툴러도 괜찮음",
            "주변에 추천을 부탁하지 않기", "새 계정은 막힐 수 있음. 안내가 나오면 다른 글에 댓글부터 달기",
        ],
    },
    "reddit": {
        "name": "Reddit r/LocalLLaMA", "url": "https://www.reddit.com/r/LocalLLaMA/submit", "days": (1, 2, 3), "hours": (21, 24),
        "when": "오늘 밤 10시~새벽 1시", "site": "https://aispeclab.com/en/",
        "rules": ["올리기 전에 오른쪽의 게시판 규칙 확인", "광고처럼 보이지 않게: 직접 만든 사이트라고 밝히고 의견을 묻기", "댓글이 달리면 직접 답하기"],
    },
}
BUTTONS = ((("✅ 올렸어요", "posted"), ("🚫 이 사이트는 그만", "stop")),)


def load_state() -> dict:
    try:
        state = json.loads(STATE_PATH.read_text(encoding="utf-8"))
        return state if isinstance(state, dict) else {}
    except (OSError, ValueError):
        return {}


def save_state(state: dict) -> None:
    STATE_PATH.parent.mkdir(parents=True, exist_ok=True)
    STATE_PATH.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")


def facts() -> list[str]:
    """Counted from the site's own data, so the sheet cannot go out of date."""
    count = lambda name: len(json.loads((ROOT / "src" / "data" / name).read_text(encoding="utf-8")))  # noqa: E731
    languages = len(list((ROOT / "src" / "i18n").glob("*.json")))
    return [
        f"기기 {count('devices.json')}종, 로컬 AI 모델 {count('local-models.json')}개, {languages}개 언어",
        "무료, 가입 없음. PC 사양은 브라우저 안에서만 확인하고 서버로 보내지 않음",
        "속도는 메모리 대역폭으로 계산한 추정치이고 실제 측정값이 아님 (먼저 밝히면 신뢰를 얻음)",
    ]


def due(state: dict, now: dt.datetime) -> str | None:
    """The site to remind about now, or None."""
    sent = [v["sentAt"] for v in state.values() if v.get("sentAt")]
    if sent and now.timestamp() - max(sent) < GAP_DAYS * 86400:
        return None
    for key, site in SITES.items():
        mine = state.get(key) or {}
        if mine.get("status") in ("posted", "stop") or mine.get("count", 0) >= MAX_REMINDERS:
            continue
        if mine.get("sentAt") and now.timestamp() - mine["sentAt"] < REPEAT_DAYS * 86400 - 3600:
            continue
        if now.weekday() in site["days"] and site["hours"][0] <= now.hour < site["hours"][1]:
            return key
    return None


def message(key: str, count: int) -> str:
    site = SITES[key]
    return "\n".join([
        f"🗓 [AISpecLab] {site['name']}에 올리기 좋은 때입니다 ({site['when']})",
        f"등록 화면: {site['url']}",
        f"넣을 주소: {site['site']}",
        "",
        "지킬 것",
        *(f"- {r}" for r in site["rules"]),
        "",
        "글에 쓸 수 있는 사실",
        *(f"- {f}" for f in facts()),
        "",
        "이 사이트는 사람이 직접 올려야 해서 대신 올리지 않습니다." + (" 마지막 알림입니다." if count >= MAX_REMINDERS else ""),
    ])


def send_due(now: dt.datetime | None = None) -> str | None:
    """Send at most one reminder. Returns the site, or None when nothing was sent."""
    now = now or dt.datetime.now(KST)
    state = load_state()
    key = due(state, now)
    if not key:
        return None
    count = (state.get(key) or {}).get("count", 0) + 1
    try:
        sent = tg_mod.api("sendMessage", {
            "chat_id": tg_mod.credentials()[1], "text": message(key, count), "link_preview_options": {"is_disabled": True},
            "reply_markup": tg_mod.keyboard(key, BUTTONS),
        })
    except tg_mod.TelegramError as exc:  # asked again by the next run in the same hours or next week
        print(f"[reminder] {exc}")
        return None
    state[key] = {**(state.get(key) or {}), "status": "waiting", "sentAt": now.timestamp(), "count": count, "messageId": sent["message_id"]}
    save_state(state)
    return key


def is_open(now: float | None = None) -> bool:
    now = now or time.time()
    return any(v.get("status") == "waiting" and now - v.get("sentAt", 0) < LISTEN_SEC for v in load_state().values())


def finished_milestone(state: dict, key: str) -> str | None:
    """The launch schedule has one entry for GeekNews and one shared by Reddit and Hacker News."""
    if key == "geeknews":
        return "geeknews-launch"
    both = all((state.get(k) or {}).get("status") == "posted" for k in ("hackernews", "reddit"))
    return "reddit-hn-launch" if both else None


def press(action: str, key: str) -> None:
    """Handle a button. Pressing the same one again changes nothing."""
    state = load_state()
    item = state.get(key)
    if key not in SITES or not item or item.get("status") != "waiting":
        return
    item["status"] = action
    save_state(state)
    tg_mod.set_buttons({"id": key, "messageId": item["messageId"]})
    if action == "posted" and (milestone := finished_milestone(state, key)):
        import launch_scheduler

        launch_scheduler.toggle_milestone(milestone, True)
    name = SITES[key]["name"]
    tg_mod.say(f"✅ {name}: 등록으로 기록했습니다." if action == "posted" else f"🚫 {name}: 더 알리지 않습니다.", item["messageId"])


def main() -> None:
    parser = argparse.ArgumentParser(description="Reminders for sites that need a person to post")
    parser.add_argument("--preview", choices=list(SITES), help="Print one reminder without sending it")
    args = parser.parse_args()
    print(message(args.preview, 1) if args.preview else json.dumps(load_state(), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
