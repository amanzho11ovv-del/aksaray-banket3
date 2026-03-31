@echo off
chcp 65001 >nul 2>nul
title Aksaray - Generator

cd /d "%~dp0"

echo.
echo  ========================================
echo    AKSARAY - Generating images.json
echo  ========================================
echo.

where node >nul 2>&1
if errorlevel 1 (
    echo  ERROR: Node.js is not installed!
    echo  Download it: https://nodejs.org/
    echo.
    pause
    exit /b 1
)

node "%~dp0generate-images-json.js"

echo.
echo  ========================================
echo    DONE! Now upload the folder to
echo    Cloudflare Pages to update the site.
echo  ========================================
echo.
pause
