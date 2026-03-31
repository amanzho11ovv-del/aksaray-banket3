@echo off
chcp 65001 >nul
title Aksaray — Сервер галереи
color 0A

echo.
echo  ╔══════════════════════════════════════════╗
echo  ║        AKSARAY — Банкет-галерея          ║
echo  ╠══════════════════════════════════════════╣
echo  ║  Запускаем сервер...                     ║
echo  ╚══════════════════════════════════════════╝
echo.

:: Проверить наличие Node.js
where node >nul 2>&1
if errorlevel 1 (
    echo  ❌ Node.js не установлен!
    echo.
    echo  Скачайте Node.js по ссылке:
    echo  https://nodejs.org/
    echo.
    pause
    exit /b 1
)

:: Показать версию
for /f "tokens=*" %%v in ('node --version') do (
    echo  Node.js: %%v
)
echo.

:: Запустить сервер в фоне и открыть браузер
start "" /min node "%~dp0server.js"
timeout /t 2 /nobreak >nul
start "" "http://localhost:3000"

echo  ✅ Сервер запущен!
echo  🌐 Сайт открыт: http://localhost:3000
echo.
echo  📁 Добавляйте фото в папку /images
echo      и обновляйте страницу (F5)
echo.
echo  ⚠️  Не закрывайте это окно — это остановит сервер
echo  ℹ️  Чтобы остановить: закройте это окно или Ctrl+C
echo.
echo ──────────────────────────────────────────────────

:: Показываем лог сервера (ожидаем)
node "%~dp0server.js"

echo.
echo  Сервер остановлен.
pause
