import datetime as dt
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import launch_scheduler as ls  # noqa: E402

NOW = dt.datetime.now(dt.timezone.utc)


def fake_urlopen(req, timeout=0):
    """Answers like Hugging Face and OpenRouter with one ignored and one new model each."""
    if "openrouter" in req.full_url:
        ids = ["openai/gpt-6.2-cyber", "google/lyria-4", "openai/gpt-new"]
        body = {"data": [{"id": i, "name": i, "created": NOW.timestamp()} for i in ids]}
    elif "author=google" in req.full_url:
        ids = ["google/gmr-v4", "google/embeddinggemma-biomed", "google/new-model"]
        body = [{"id": i, "lastModified": NOW.isoformat(), "likes": 500, "downloads": 9000} for i in ids]
    else:
        body = []
    return io.BytesIO(json.dumps(body).encode())


class RadarIgnoreTests(unittest.TestCase):
    def scan(self):
        with mock.patch.object(ls.urllib.request, "urlopen", fake_urlopen), mock.patch.object(ls, "query_windows_task", return_value={}):
            return ls.scan_big6_frontier_radar()

    def test_only_models_we_did_not_rule_out_are_reported(self):
        radar = self.scan()
        self.assertEqual([m["id"] for m in radar["combined"]], ["openai/gpt-new", "google/new-model"])
        self.assertEqual(radar["totalUntracked"], 2)

    def test_a_missing_or_broken_list_hides_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            broken = Path(tmp) / "broken.json"
            broken.write_text("{", encoding="utf-8")
            for path in (Path(tmp) / "none.json", broken):
                with mock.patch.object(ls, "RADAR_IGNORE_PATH", path):
                    self.assertEqual(self.scan()["totalUntracked"], 6)


if __name__ == "__main__":
    unittest.main()
