@echo off
cd /d "%~dp0"
curl.exe -fsS --max-time 2 http://127.0.0.1:5186/ 2>nul | findstr /c:"Tidehold" >nul
if not errorlevel 1 (
  start "" "http://127.0.0.1:5186/"
  exit /b 0
)
if not exist node_modules\vite\bin\vite.js (
  call npm.cmd ci || exit /b 1
)
call npm.cmd run dev -- --host 127.0.0.1 --port 5186 --strictPort --open
if errorlevel 1 pause
