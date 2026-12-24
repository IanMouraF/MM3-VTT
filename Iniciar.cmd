@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js 22.13 ou mais recente.
  pause
  exit /b 1
)
set "PORT=4784"
node server.mjs --abrir
if errorlevel 1 pause
