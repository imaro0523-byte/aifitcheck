#!/usr/bin/env python3
"""Ready-to-post X drafts on Telegram. X charges for API posts, so the owner presses the post button there.

Our X account is in English, so a draft goes out when an English Short becomes public: at most one a day.
The button opens X with the text already filled in. Nothing is posted from here.

Preview without sending: python scripts/x_drafts.py --file shorts-videos/story-...-en.mp4 --youtube-url https://...
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path
from urllib.parse import quote

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import telegram_review as tg_mod  # noqa: E402

LIMIT = 280
LINK_LENGTH = 23  # X counts every link as 23


def x_length(text: str) -> int:
    """X counts Latin letters and common punctuation as 1 and everything else, such as Korean or emoji, as 2."""
    light = lambda c: c <= 4351 or 8192 <= c <= 8205 or 8208 <= c <= 8223 or 8242 <= c <= 8247  # noqa: E731
    return sum(1 if light(ord(ch)) else 2 for ch in text)


def draft_text(meta: dict[str, str]) -> str:
    """Title and as many whole sentences of the checked summary as fit next to the link."""
    title = re.sub(r"\s*#\w+", "", meta["title"]).strip()
    # The summary is the paragraph before the source line; the first one only advertises the site.
    before_source = re.split(r"^Source:", meta["description"], maxsplit=1, flags=re.M)[0]
    paragraphs = [p.strip() for p in before_source.split("\n\n") if p.strip() and "http" not in p]
    text, room = title, LIMIT - LINK_LENGTH - 2
    if x_length(text) > room:
        while x_length(text) > room - 2:
            text = text[:-1]
        return text.rstrip() + "…"
    joiner = "\n\n"
    for sentence in re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"'])", paragraphs[-1]) if paragraphs else []:
        if x_length(text + joiner + sentence) > room:
            break
        text, joiner = text + joiner + sentence, " "
    return text


def post_link(text: str, url: str) -> str:
    return f"https://x.com/intent/post?text={quote(f'{text}{chr(10)}{chr(10)}{url}', safe='')}"


def offer(meta: dict[str, str], url: str) -> bool:
    """Send the draft. Never raises, so it cannot stop the run that published the video."""
    try:
        text = draft_text(meta)
        tg_mod.api("sendMessage", {
            "chat_id": tg_mod.credentials()[1],
            "text": f"🐦 [AISpecLab X 초안]\n버튼을 누르면 글이 채워진 채 X가 열립니다. 확인하고 게시만 눌러 주세요.\n\n{text}\n\n{url}",
            "link_preview_options": {"is_disabled": True},
            "reply_markup": {"inline_keyboard": [[{"text": "🐦 X에 올리기", "url": post_link(text, url)}]]},
        })
        return True
    except Exception as exc:  # noqa: BLE001
        print(f"[x] draft not sent: {type(exc).__name__}")
        return False


def main() -> None:
    import upload_youtube as yt_mod

    parser = argparse.ArgumentParser(description="Preview the X draft of one English Short")
    parser.add_argument("--file", required=True)
    parser.add_argument("--youtube-url", required=True)
    args = parser.parse_args()
    text = draft_text(yt_mod.parse_upload_sidecar(Path(args.file)))
    print(f"{text}\n\n{args.youtube_url}\n\n[{x_length(text) + LINK_LENGTH + 2}/{LIMIT}] {post_link(text, args.youtube_url)}")


if __name__ == "__main__":
    main()
