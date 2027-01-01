@echo off
chcp 65001 >nul
cd /d "%~dp0.."
set PYTHONIOENCODING=utf-8
echo A Google sign-in page will open. Choose the AISpecLabEN channel.
echo.
.venv-shorts\Scripts\python.exe scripts\upload_youtube.py --auth-only --reauth --channel en
if errorlevel 1 (
  echo.
  echo [!] Not connected. Nothing was changed. You can run this file again.
) else (
  echo.
  echo [OK] The English channel is connected.
)
pause
