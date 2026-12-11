@echo off
setlocal
cd /d "%~dp0"
echo Retain Testing - local Flask server
echo No changes to PC2, GitHub or your Excel files.
if not exist ".venv-retain\Scripts\python.exe" (
  py -3.12 -m venv .venv-retain
  if errorlevel 1 py -3.11 -m venv .venv-retain
  if errorlevel 1 (
    echo Python 3.11 or 3.12 is required.
    pause
    exit /b 1
  )
)
if not exist ".venv-retain\retain-installed.ok" (
  ".venv-retain\Scripts\python.exe" -m pip install -r requirements-retain.txt
  if errorlevel 1 (
    echo Dependency installation failed.
    pause
    exit /b 1
  )
  type nul > ".venv-retain\retain-installed.ok"
)
".venv-retain\Scripts\python.exe" -c "import socket; s=socket.socket(); s.settimeout(1); raise SystemExit(1 if s.connect_ex(('127.0.0.1',8765))==0 else 0)"
if errorlevel 1 (
  echo Port 8765 is already in use. Stop the previous Retain server first.
  pause
  exit /b 1
)
start "" /b powershell -NoProfile -Command "Start-Sleep -Seconds 3; Start-Process 'http://127.0.0.1:8765/'"
".venv-retain\Scripts\python.exe" -m llm.retain_local
pause
