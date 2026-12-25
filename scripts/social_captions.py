#!/usr/bin/env python3
"""Pure Korean caption and Threads text builders for AISpecLab Shorts (no network, no secrets).

Reuses ONLY text already present in the approved Short script and its `*-upload.txt` sidecar:
  - One incident, plain Korean, no invented numbers or new claims.
  - No site advertising, channel mention, or subscribe pitch in the first line.
  - Includes a source line (`출처: ...`) and few hashtags (never `#Shorts`).
  - Preserves CC BY photo credits and AI image disclosure when present.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
STORIES_DIR = ROOT / "shorts-scripts" / "stories"
PACK_PATH = ROOT / "shorts-scripts" / "shorts-pack.json"

AI_IMAGE_NOTE = "일부 장면은 이해를 돕기 위해 AI로 만든 이미지입니다."
INSTAGRAM_MAX_CHARS = 2200
INSTAGRAM_MAX_HASHTAGS = 30
INSTAGRAM_MAX_MENTIONS = 20
THREADS_MAX_CHARS = 500
THREADS_MAX_LINKS = 5

DEFAULT_HASHTAGS = ("#AI", "#로컬AI", "#IT뉴스")
SKIP_HASHTAGS = {"#shorts", "#youtubeshorts", "#쇼츠", "#aispeclab"}

URL_RE = re.compile(r"https?://[^\s)\]>\"']+")
HASHTAG_RE = re.compile(r"#[^\s#]+")
PROMO_LINE_RE = re.compile(
    r"(aispeclab\.com|aifitcheck|프로필\s*링크|관련\s*동영상|관련\s*영상|내\s*PC.*확인|공식\s*사이트|구독|좋아요)",
    re.IGNORECASE,
)
STRIP_FIRST_LINE_RE = re.compile(
    r"\s*(?:#shorts|https?://\S+|aispeclab\.com\S*)\s*",
    re.IGNORECASE,
)


def find_approved_script(
    stem: str,
    stories_dir: Path | None = None,
    pack_path: Path | None = None,
) -> dict[str, Any] | None:
    """Find the approved script JSON matching `stem` in stories/ or shorts-pack.json."""
    s_dir = stories_dir or STORIES_DIR
    story_file = s_dir / f"{stem}.json"
    if story_file.exists():
        try:
            data = json.loads(story_file.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
        except (OSError, ValueError):
            pass

    p_path = pack_path or PACK_PATH
    if p_path.exists():
        try:
            pack = json.loads(p_path.read_text(encoding="utf-8"))
            for item in pack.get("scripts") or []:
                if isinstance(item, dict) and str(item.get("id", "")).strip() == stem:
                    return item
        except (OSError, ValueError):
            pass
    return None


def threads_char_count(text: str) -> int:
    """Count Threads text length per official docs (emojis counted as UTF-8 bytes)."""
    total = 0
    for ch in text:
        encoded = ch.encode("utf-8")
        if len(encoded) == 4:  # astral plane (emojis, pictographs)
            total += len(encoded)
        else:
            total += 1
    return total


def clip_chars(text: str, max_len: int, *, threads_mode: bool = False) -> str:
    """Clip text cleanly to `max_len` without breaking words where possible."""
    measure = threads_char_count if threads_mode else len
    if measure(text) <= max_len:
        return text
    if max_len <= 1:
        return text[:max_len]
    out: list[str] = []
    used = 0
    limit = max_len - 1  # reserve space for ellipsis
    for ch in text:
        w = len(ch.encode("utf-8")) if (threads_mode and len(ch.encode("utf-8")) == 4) else 1
        if used + w > limit:
            break
        out.append(ch)
        used += w
    clipped = "".join(out).rstrip(" ,·-:/\n")
    return f"{clipped}…"


def extract_numbers(text: str) -> set[str]:
    """Return normalized numeric tokens found in `text` (for no-invented-numbers checks)."""
    return {m.replace(",", "") for m in re.findall(r"\d+(?:,\d{3})*(?:\.\d+)?", text or "")}


def unique_urls(text: str, extra_url: str = "") -> list[str]:
    """Return unique URLs in order across text and optional attachment URL."""
    seen: list[str] = []
    for raw in [*URL_RE.findall(text or ""), *([extra_url] if extra_url else [])]:
        clean = raw.strip().rstrip(".,);]")
        if clean and clean not in seen:
            seen.append(clean)
    return seen


def clean_first_line(raw_title: str) -> str:
    """Build a clean Korean first line with no #Shorts tag or site advertising."""
    line = STRIP_FIRST_LINE_RE.sub(" ", (raw_title or "").replace("\r", " ").replace("\n", " "))
    line = re.sub(r"\s{2,}", " ", line).strip()
    if PROMO_LINE_RE.search(line):
        # Remove trailing site/promo clauses after separators if a legacy title had one.
        parts = [p.strip() for p in re.split(r"[|—–]", line) if p.strip() and not PROMO_LINE_RE.search(p)]
        if parts:
            line = parts[0]
    return line


def parse_sidecar_sections(meta: dict[str, str], script: dict[str, Any] | None = None) -> dict[str, Any]:
    """Extract structured, verified fields from an approved script and/or `*-upload.txt` sidecar."""
    raw_title = str((script or {}).get("title") or meta.get("title") or "").strip()
    title = clean_first_line(raw_title)

    raw_desc = str(meta.get("description") or "").replace("\r\n", "\n")
    source_name = ""
    source_url = ""
    if isinstance((script or {}).get("source"), dict):
        source_name = str(script["source"].get("name") or "").strip()
        source_url = str(script["source"].get("url") or "").strip()

    body_lines: list[str] = []
    credit_lines: list[str] = []
    found_tags: list[str] = []
    in_credits = False
    has_ai_note = AI_IMAGE_NOTE in raw_desc

    for raw_line in raw_desc.split("\n"):
        line = raw_line.strip()
        if not line:
            in_credits = False
            continue
        if line.startswith("출처:"):
            in_credits = False
            if not source_name:
                rest = line[len("출처:"):].strip()
                m_url = URL_RE.search(rest)
                if m_url:
                    source_url = m_url.group(0)
                    source_name = rest[:m_url.start()].strip().rstrip("·-:")
                else:
                    source_name = rest
            continue
        if line.startswith("사진 ("):
            in_credits = True
            credit_lines.append(line)
            continue
        if in_credits and line.startswith("- "):
            credit_lines.append(line)
            continue
        in_credits = False
        if line == AI_IMAGE_NOTE:
            has_ai_note = True
            continue
        if all(tok.startswith("#") for tok in line.split()):
            found_tags.extend(HASHTAG_RE.findall(line))
            continue
        if PROMO_LINE_RE.search(line):
            continue
        body_lines.append(line)

    # Prefer the fact-checked script description when available (story Shorts).
    script_desc = str((script or {}).get("description") or "").strip()
    if script_desc and not PROMO_LINE_RE.search(script_desc):
        summary = script_desc
    else:
        summary = "\n".join(ln for ln in body_lines if clean_first_line(ln) != title).strip()

    # Reuse approved comment only if it has no site promo.
    raw_comment = str((script or {}).get("pinnedCommentText") or meta.get("comment") or "").strip()
    comment = "" if (not raw_comment or PROMO_LINE_RE.search(raw_comment)) else raw_comment

    # If still no summary, fall back to approved comment or first approved beat narration.
    if not summary:
        if comment:
            summary = comment
            comment = ""
        elif script and isinstance(script.get("beats"), list) and script["beats"]:
            first_nar = str(script["beats"][0].get("narration") or "").strip()
            if first_nar and not PROMO_LINE_RE.search(first_nar):
                summary = first_nar

    # Collect approved hashtags (excluding YouTube-only tags like #Shorts).
    raw_tags: list[str] = []
    if script and isinstance(script.get("hashtags"), list):
        raw_tags.extend(str(t).strip() for t in script["hashtags"])
    raw_tags.extend(found_tags)

    hashtags: list[str] = []
    seen_lower: set[str] = set()
    for tag in raw_tags:
        clean_tag = tag if tag.startswith("#") else f"#{tag}"
        clean_tag = re.sub(r"[^\w가-힣#]", "", clean_tag)
        if len(clean_tag) < 2:
            continue
        low = clean_tag.lower()
        if low in SKIP_HASHTAGS or low in seen_lower:
            continue
        seen_lower.add(low)
        hashtags.append(clean_tag)
    if not hashtags:
        hashtags = list(DEFAULT_HASHTAGS)

    return {
        "title": title,
        "summary": summary,
        "comment": comment,
        "sourceName": source_name,
        "sourceUrl": source_url,
        "creditLines": credit_lines,
        "hasAiImageNote": has_ai_note,
        "hashtags": hashtags,
    }


def _resolve_ai_disclosure(mode: str, has_ai_note: bool) -> bool:
    norm = (mode or "auto").strip().lower()
    if norm == "always":
        return True
    if norm in ("never", "off", "false"):
        return False
    return bool(has_ai_note)


def build_instagram_caption(
    meta: dict[str, str],
    script: dict[str, Any] | None = None,
    *,
    max_hashtags: int = 4,
    ai_disclosure_mode: str = "auto",
) -> dict[str, Any]:
    """Build a Korean Instagram Reels caption strictly from approved script/sidecar text."""
    parsed = parse_sidecar_sections(meta, script)
    title = parsed["title"]
    summary = parsed["summary"]
    source_name = parsed["sourceName"]
    source_url = parsed["sourceUrl"]
    tags = parsed["hashtags"][: max(0, min(max_hashtags, INSTAGRAM_MAX_HASHTAGS))]

    source_line = ""
    if source_name and source_url:
        source_line = f"출처: {source_name} ({source_url})"
    elif source_name:
        source_line = f"출처: {source_name}"

    blocks: list[str] = []
    if title:
        blocks.append(title)
    if summary and summary != title:
        blocks.append(summary)
    if source_line:
        blocks.append(source_line)
    if parsed["hasAiImageNote"]:
        blocks.append(AI_IMAGE_NOTE)
    if parsed["creditLines"]:
        blocks.append("\n".join(parsed["creditLines"]))
    if tags:
        blocks.append(" ".join(tags))

    caption = "\n\n".join(blocks).strip()
    if len(caption) > INSTAGRAM_MAX_CHARS:
        # Preserve first line, source line, and hashtags while clipping body first.
        tail = "\n\n".join(b for b in (source_line, " ".join(tags)) if b)
        budget = INSTAGRAM_MAX_CHARS - len(title) - len(tail) - 4
        if budget > 30 and summary:
            trimmed_summary = clip_chars(summary, budget)
            caption = "\n\n".join(b for b in (title, trimmed_summary, tail) if b)
        else:
            caption = clip_chars(caption, INSTAGRAM_MAX_CHARS)

    return {
        "caption": caption,
        "title": title,
        "sourceLine": source_line,
        "hashtags": tags,
        "isAiGenerated": _resolve_ai_disclosure(ai_disclosure_mode, parsed["hasAiImageNote"]),
        "charCount": len(caption),
    }


def _clean_threads_topic_tag(hashtags: list[str]) -> str:
    """Threads topic_tag: 1-50 chars, no periods (.) or ampersands (&), without leading #."""
    for tag in hashtags:
        cand = tag.lstrip("#").replace(".", "").replace("&", "").strip()
        if 1 <= len(cand) <= 50 and not cand.isdigit():
            return cand
    return ""


def build_threads_post(
    meta: dict[str, str],
    script: dict[str, Any] | None = None,
    *,
    youtube_url: str = "",
    include_link: bool = True,
    max_hashtags: int = 2,
    ai_disclosure_mode: str = "auto",
) -> dict[str, Any]:
    """Build a short Korean Threads text post (<= 500 chars) strictly from approved script text.

    Version 1 posts text (optionally with `link_attachment`), because Threads API requires
    video media to be hosted on a public URL.
    """
    parsed = parse_sidecar_sections(meta, script)
    title = parsed["title"]
    summary = parsed["summary"]
    source_name = parsed["sourceName"]
    source_url = parsed["sourceUrl"]

    link_attachment = ""
    if include_link:
        if youtube_url and youtube_url.startswith(("http://", "https://")):
            link_attachment = youtube_url.strip()
        elif source_url and source_url.startswith(("http://", "https://")):
            link_attachment = source_url.strip()

    # Keep the source line concise so only one clean link preview attaches on Threads.
    source_line = f"출처: {source_name}" if source_name else ""
    if not source_line and source_url and not link_attachment:
        source_line = f"출처: {source_url}"

    tags = parsed["hashtags"][: max(0, min(max_hashtags, 3))]
    topic_tag = _clean_threads_topic_tag(tags)
    tag_line = " ".join(tags)

    def assemble(sum_text: str, include_tags: bool) -> str:
        parts = [p for p in (title, sum_text if sum_text != title else "", source_line, tag_line if include_tags else "") if p]
        return "\n\n".join(parts).strip()

    text = assemble(summary, include_tags=bool(tag_line))
    if threads_char_count(text) > THREADS_MAX_CHARS:
        fixed = "\n\n".join(p for p in (title, source_line, tag_line) if p)
        budget = THREADS_MAX_CHARS - threads_char_count(fixed) - 2
        if budget >= 20 and summary:
            text = assemble(clip_chars(summary, budget, threads_mode=True), include_tags=bool(tag_line))
        else:
            text = assemble(summary, include_tags=False)
            if threads_char_count(text) > THREADS_MAX_CHARS:
                text = clip_chars(text, THREADS_MAX_CHARS, threads_mode=True)

    # Guarantee <= 5 unique links across text + link_attachment (Meta rule since Dec 22, 2025).
    if len(unique_urls(text, link_attachment)) > THREADS_MAX_LINKS:
        link_attachment = ""

    return {
        "text": text,
        "title": title,
        "linkAttachment": link_attachment,
        "topicTag": topic_tag,
        "sourceLine": source_line,
        "hashtags": tags,
        "isMadeWithAi": _resolve_ai_disclosure(ai_disclosure_mode, parsed["hasAiImageNote"]),
        "charCount": threads_char_count(text),
    }
