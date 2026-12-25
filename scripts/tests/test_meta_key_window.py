"""The key window must learn when an Instagram token expires, so the owner is warned in time."""

import shutil
import subprocess
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "register-meta-social-keys.ps1"
POWERSHELL = shutil.which("powershell")

# Loads only the named function from the script, so no window opens.
HARNESS = r"""
$ast = [System.Management.Automation.Language.Parser]::ParseFile('{script}', [ref]$null, [ref]$null)
$fn = $ast.Find({{ $args[0] -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $args[0].Name -eq 'Get-InstagramTokenExpiry' }}, $true)
if (-not $fn) {{ 'missing'; exit }}
Invoke-Expression $fn.Extent.Text
$igApiVersion = 'v27.0'
function Invoke-RestMethod {{ {mock} }}
Get-InstagramTokenExpiry 'tok' '{mode}' 1000
"""


@unittest.skipUnless(POWERSHELL, "Windows PowerShell only")
class InstagramTokenExpiryTest(unittest.TestCase):
    def expiry(self, mock: str, mode: str = "unified") -> str:
        code = HARNESS.format(script=str(SCRIPT).replace("'", "''"), mock=mock, mode=mode)
        done = subprocess.run([POWERSHELL, "-NoProfile", "-Command", code], capture_output=True, text=True, timeout=60)
        return done.stdout.strip()

    def test_expiry_reported_by_meta_is_saved(self):
        self.assertEqual(self.expiry("@{ data = @{ expires_at = 5000 } }"), "5000")

    def test_unknown_expiry_is_saved_as_zero(self):
        self.assertEqual(self.expiry("throw 'offline'"), "0")

    def test_instagram_login_token_lasts_sixty_days(self):
        self.assertEqual(self.expiry("throw 'not called'", mode="instagram_login"), str(1000 + 60 * 86400))


if __name__ == "__main__":
    unittest.main()
