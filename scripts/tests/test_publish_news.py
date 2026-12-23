import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import publish_news_local as pub  # noqa: E402


class FakeShell:
    """Records commands; `fail` names a word that makes the matching command fail."""

    def __init__(self, fail=None):
        self.commands, self.fail = [], fail

    def __call__(self, args, cwd=None, timeout=0):
        line = " ".join(str(a) for a in args)
        self.commands.append(line)
        if self.fail and self.fail in line:
            raise RuntimeError(f"{self.fail} failed")
        return "42" if "pr list" in line else ""

    def ran(self, text):
        return any(text in c for c in self.commands)


class PublishTests(unittest.TestCase):
    def test_nothing_new_means_no_pull_request(self):
        sh = FakeShell()
        self.assertFalse(pub.publish(sh, Path("wt"), has_report=lambda: False))
        self.assertFalse(sh.ran("push"))

    def test_verified_issue_is_merged_through_a_pull_request(self):
        sh = FakeShell()
        self.assertTrue(pub.publish(sh, Path("wt"), has_report=lambda: True))
        self.assertTrue(sh.ran("pr merge 42"))
        self.assertFalse(any("push" in c and "main" in c for c in sh.commands))

    def test_a_failed_check_stops_before_anything_is_pushed(self):
        for step in ("sync-daily-ai-news", "tsc", "--test"):
            sh = FakeShell(fail=step)
            with self.assertRaises(RuntimeError):
                pub.publish(sh, Path("wt"), has_report=lambda: True)
            self.assertFalse(sh.ran("push"), step)


if __name__ == "__main__":
    unittest.main()
