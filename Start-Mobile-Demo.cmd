@echo off
setlocal
where node >nul 2>&1
if errorlevel 1 (
    echo Node.js is needed to share the demo on your Wi-Fi network.
    pause
    exit /b 1
)
node "%~dp0serve-mobile.cjs" --open
if errorlevel 1 pause
