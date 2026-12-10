# RetroLab OS + SpinCade — Avvio rapido ambiente di sviluppo Windows
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "==============================================" -ForegroundColor Cyan
Write-Host "  RetroLab OS + SpinCade — Dev Environment" -ForegroundColor Cyan
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host "  SpinCade Frontend : http://localhost:5173" -ForegroundColor Green
Write-Host "  Web Companion     : http://127.0.0.1:8080" -ForegroundColor Yellow
Write-Host "==============================================" -ForegroundColor Cyan

Start-Process pwsh -ArgumentList "-NoExit", "-Command", "cd '$root\services\retrolab-backend'; .\.venv\Scripts\uvicorn.exe main:app --host 0.0.0.0 --port 8080"
Start-Process pwsh -ArgumentList "-NoExit", "-Command", "cd '$root\apps\spincade'; npm run dev -- --host"
