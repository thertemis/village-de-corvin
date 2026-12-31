@echo off
chcp 65001 >nul
title Le village de Corvin
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est necessaire. Installez-le depuis https://nodejs.org puis relancez ce fichier.
  pause
  exit /b 1
)
node serveur.js
pause
