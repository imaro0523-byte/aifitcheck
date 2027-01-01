"""X drafts for English Shorts: inside the limit, whole sentences, and never in the way of publishing."""

import sys
import unittest
from pathlib import Path
from unittest import mock
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import telegram_review as tg  # noqa: E402
import x_drafts as x  # noqa: E402

URL = "https://www.youtube.com/watch?v=abc"


def meta(title: str = "96GB RTX 5090 for $3,888 — Can This GPU Be Real? #Shorts", summary: str = "A factory listed a card for $3,888. It claims GDDR6X."):
    return {"title": title, "comment": "", "description":
            f"Check your PC: https://aispeclab.com/en/\n\n{summary}\n\nSource: Tom's Hardware https://example.com/a\n\n#LocalAI"}


class DraftTests(unittest.TestCase):
    def test_title_and_summary_without_ads_tags_or_source(self):
        self.assertEqual(x.draft_text(meta()), "96GB RTX 5090 for $3,888 — Can This GPU Be Real?\n\nA factory listed a card for $3,888. It claims GDDR6X.")

    def test_only_whole_sentences_inside_the_limit(self):
        for m in (meta(summary="First fact here. " + "X" * 250 + ". Third."), meta(title="T" * 400), meta(title="한" * 150)):
            self.assertLessEqual(x.x_length(x.draft_text(m)) + x.LINK_LENGTH + 2, x.LIMIT)
        self.assertTrue(x.draft_text(meta(summary="First fact here. " + "X" * 250 + ".")).endswith("First fact here."))

    def test_the_button_opens_x_with_the_same_text(self):
        with mock.patch.object(tg, "api") as api, mock.patch.object(tg, "credentials", return_value=("t", "1")):
            self.assertTrue(x.offer(meta(), URL))
        button = api.call_args.args[1]["reply_markup"]["inline_keyboard"][0][0]
        self.assertEqual(parse_qs(urlparse(button["url"]).query)["text"], [f"{x.draft_text(meta())}\n\n{URL}"])

    def test_a_telegram_fault_is_swallowed(self):
        with mock.patch.object(tg, "api", side_effect=tg.TelegramError(0, "down")):
            self.assertFalse(x.offer(meta(), URL))


if __name__ == "__main__":
    unittest.main()
