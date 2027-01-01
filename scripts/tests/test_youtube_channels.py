"""The English channel has its own login, and a wrong choice at sign-in never replaces a working one."""

import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import upload_youtube as up  # noqa: E402


class ChannelTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name)
        (self.dir / "client_secret_x.json").write_text("{}", encoding="utf-8")
        (self.dir / "youtube_token.json").write_text("korean login", encoding="utf-8")
        patcher = mock.patch.multiple(up, SECRETS_DIR=self.dir, TOKEN_PATH=up.TOKEN_PATH, HISTORY_PATH=up.HISTORY_PATH,
                                      EXPECTED_CHANNEL_ID=up.EXPECTED_CHANNEL_ID)
        patcher.start()
        self.addCleanup(patcher.stop)

    def sign_in(self, chosen: str):
        creds = mock.Mock(**{"to_json.return_value": "new login"})
        flow = mock.Mock(**{"InstalledAppFlow.from_client_secrets_file.return_value.run_local_server.return_value": creds})
        service = mock.MagicMock()
        service.channels().list().execute.return_value = {"items": [{"id": chosen, "snippet": {"title": "t"}}]}
        mods = {
            "google_auth_oauthlib.flow": flow,
            "googleapiclient.discovery": types.SimpleNamespace(build=lambda *a, **k: service),
        }
        up.use_channel("en")
        with mock.patch.dict(sys.modules, mods):
            up.get_youtube_service(force_reauth=True, interactive=True)

    def test_the_english_login_leaves_the_korean_one_alone(self):
        self.sign_in(up.CHANNELS["en"]["id"])
        self.assertEqual((self.dir / "youtube_token_en.json").read_text(encoding="utf-8"), "new login")
        self.assertEqual((self.dir / "youtube_token.json").read_text(encoding="utf-8"), "korean login")

    def test_a_wrong_channel_is_not_saved(self):
        with self.assertRaisesRegex(RuntimeError, "저장하지 않았으니"):
            self.sign_in(up.CHANNELS["ko"]["id"])
        self.assertFalse((self.dir / "youtube_token_en.json").exists())
        self.assertEqual((self.dir / "youtube_token.json").read_text(encoding="utf-8"), "korean login")


if __name__ == "__main__":
    unittest.main()
