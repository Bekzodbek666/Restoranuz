@echo off
setlocal
set "restoranus_page=%~dp0index.html"
if not exist "%restoranus_page%" (
    echo index.html is missing. Keep this launcher in the Restoranus folder.
    pause
    exit /b 1
)
set "restoranus_browser=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%restoranus_browser%" set "restoranus_browser=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if /i "%~1"=="--check" (
    echo Found "%restoranus_page%"
    if exist "%restoranus_browser%" echo Found "%restoranus_browser%"
    exit /b 0
)
if exist "%restoranus_browser%" (
    start "" "%restoranus_browser%" "%restoranus_page%"
) else (
    start "" "%restoranus_page%"
)
