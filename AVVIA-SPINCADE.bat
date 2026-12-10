@echo off
title RetroLab OS + SpinCade Launcher
cd /d "%~dp0"

echo ========================================================
echo   RetroLab OS / SpinCade v0.3.0 - Avvio su Desktop
echo ========================================================
echo   SpinCade Frontend : http://localhost:5173
echo   Web Companion     : http://127.0.0.1:8080
echo ========================================================
echo.

:: Chiude eventuali vecchie istanze rimaste attive
taskkill /FI "WINDOWTITLE eq RetroLab Backend (8080)*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq SpinCade Frontend (5173)*" /T /F >nul 2>&1
taskkill /IM retroarch.exe /F >nul 2>&1
timeout /t 1 /nobreak >nul

:: Avvia RetroLab Backend (porta 8080) con auto-reload
start "RetroLab Backend (8080)" /min cmd /k "cd /d "%~dp0services\retrolab-backend" && .venv\Scripts\uvicorn.exe main:app --host 0.0.0.0 --port 8080 --reload"

:: Avvia SpinCade Frontend (porta 5173)
start "SpinCade Frontend (5173)" /min cmd /k "cd /d "%~dp0apps\spincade" && npm run dev -- --host"

:: Attende 3 secondi e apre SpinCade nel browser
timeout /t 3 /nobreak >nul
start "" "http://localhost:5173"
