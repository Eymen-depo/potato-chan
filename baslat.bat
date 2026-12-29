@echo off
chcp 65001 >nul
title Nobetci AFK
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22 veya uzeri kurulu degil. https://nodejs.org adresinden kurup tekrar deneyin.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Ilk kurulum yapiliyor, luften bekleyin...
  call npm install
  if errorlevel 1 (
    echo Kurulum tamamlanamadi. Internet baglantinizi kontrol edip tekrar deneyin.
    pause
    exit /b 1
  )
)

start "" "http://localhost:3000"
node server.js
pause
