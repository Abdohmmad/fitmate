@echo off
rem Starts FitMate. The first run installs what it needs (internet needed once).
rem   start.bat            on this computer
rem   start.bat --phone    on your phone too, over the same Wi-Fi
setlocal
cd /d "%~dp0"
set "PY=py -3"
%PY% -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>&1
if errorlevel 1 set "PY=python"
%PY% -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>&1
if errorlevel 1 (
  echo FitMate needs Python 3.10 or newer: https://www.python.org/downloads/
  echo In the installer, tick "Add python.exe to PATH".
  pause
  exit /b 1
)
if not exist .venv\Scripts\python.exe %PY% -m venv .venv
fc /b requirements.txt .venv\installed.txt >nul 2>&1
if errorlevel 1 (
  echo Installing, one minute...
  .venv\Scripts\python.exe -m pip install --disable-pip-version-check -q -r requirements.txt
  if errorlevel 1 (
    echo The install did not finish. Check the internet and try again.
    pause
    exit /b 1
  )
  copy /y requirements.txt .venv\installed.txt >nul
)
if "%~1"=="" start "" cmd /c "timeout /t 4 /nobreak >nul & start http://localhost:8000"
.venv\Scripts\python.exe run.py %*
pause
