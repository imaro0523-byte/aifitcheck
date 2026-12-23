#!/usr/bin/env python3
"""
AISpecLab - publishes the daily news from this PC using the Claude Code subscription.

Run by the Windows task `AISpecLab-DailyNews` (morning and evening). Works in its own
git worktree so that it never touches files someone is editing, and goes through a pull
request like every other automated change. The GitHub workflow `daily-ai-news.yml` is only
a backup for days when this PC was off.
"""

from __future__ import annotations

import datetime as dt
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOME = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "AISpecLab"
WORKTREE = HOME / "news-worktree"
LOG = HOME / "news.log"
REPO = "imaro0523-byte/aifitcheck"
BRANCH = "chore/daily-ai-news-local"
NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def log(message: str) -> None:
    HOME.mkdir(parents=True, exist_ok=True)
    with LOG.open("a", encoding="utf-8") as f:
        f.write(f"{dt.datetime.now():%Y-%m-%d %H:%M:%S} {message}\n")


def shell(args: list, cwd: Path | None = None, timeout: int = 300) -> str:
    exe = shutil.which(str(args[0])) or str(args[0])
    p = subprocess.run(
        [exe, *map(str, args[1:])],
        cwd=str(cwd or ROOT),
        stdin=subprocess.DEVNULL,
        capture_output=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
        creationflags=NO_WINDOW,
    )
    if p.stdout.strip() or p.stderr.strip():
        log(f"$ {' '.join(map(str, args))[:120]}\n{(p.stdout + p.stderr).strip()[-3000:]}")
    if p.returncode != 0:
        raise RuntimeError(f"{args[0]} {args[1]} exited {p.returncode}: {(p.stderr or p.stdout).strip()[-300:]}")
    return p.stdout.strip()


def prepare_worktree() -> None:
    shell(["git", "fetch", "origin", "main"])
    if not (WORKTREE / ".git").exists():
        shell(["git", "worktree", "prune"])
        shell(["git", "worktree", "add", "--detach", WORKTREE, "origin/main"])
    shell(["git", "checkout", "--force", "--detach", "origin/main"], cwd=WORKTREE)
    (WORKTREE / "daily-news-report.md").unlink(missing_ok=True)
    modules = WORKTREE / "node_modules"
    if not modules.exists():
        import _winapi

        _winapi.CreateJunction(str(ROOT / "node_modules"), str(modules))


def publish(sh, worktree: Path, has_report) -> bool:
    """Writes, checks and merges today's issue. Returns False when there was nothing new."""
    sh(["node", "scripts/sync-daily-ai-news.mjs", "--evening-refresh"], cwd=worktree, timeout=1500)
    if not has_report():
        return False
    sh(["node", "scripts/generate-rss.mjs"], cwd=worktree)
    sh(["node", "--test", "scripts/tests/news-grounding.test.mjs"], cwd=worktree)
    sh(["node", "node_modules/typescript/bin/tsc", "--noEmit"], cwd=worktree)

    title = "chore(news): publish daily AI briefing issue"
    files = ["src/data/news.json", "src/data/trends.json", ":(glob)public/rss*.xml"]
    sh(["git", "add", "--", *files], cwd=worktree)
    sh(["git", "commit", "-m", title], cwd=worktree)
    sh(["git", "push", "--force", "origin", f"HEAD:refs/heads/{BRANCH}"], cwd=worktree)
    find = ["gh", "pr", "list", "-R", REPO, "--head", BRANCH, "--state", "open", "--json", "number", "-q", ".[0].number"]
    number = sh(find, cwd=worktree)
    if not number:
        sh(["gh", "pr", "create", "-R", REPO, "--head", BRANCH, "--base", "main", "--title", title,
            "--body-file", "daily-news-report.md"], cwd=worktree)
        number = sh(find, cwd=worktree)
    for attempt in range(4):  # GitHub needs a moment to decide a new PR is mergeable
        try:
            sh(["gh", "pr", "merge", number, "-R", REPO, "--squash", "--delete-branch"], cwd=worktree)
            break
        except RuntimeError:
            if attempt == 3:
                raise
            time.sleep(10)
    return True


def update_live_checkout() -> None:
    """Shorts are generated from the live checkout, so let it follow main when that is safe."""
    if shell(["git", "branch", "--show-current"]) != "main":
        return
    shell(["git", "checkout", "--", ":(glob)public/rss*.xml"])  # generated files, rewritten by every build
    shell(["git", "fetch", "origin", "main"])
    shell(["git", "merge", "--ff-only", "origin/main"])


def main() -> int:
    log("=== run started")
    try:
        prepare_worktree()
        published = publish(shell, WORKTREE, (WORKTREE / "daily-news-report.md").exists)
        log("=== published" if published else "=== nothing new")
    except Exception as exc:
        log(f"=== FAILED: {exc}")
        from launch_scheduler import send_windows_toast

        send_windows_toast("AISpecLab 뉴스 발행 실패", f"다음 실행 때 다시 시도합니다. 기록: {LOG}")
        return 1
    try:
        update_live_checkout()
    except Exception as exc:
        log(f"live checkout not updated: {exc}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
