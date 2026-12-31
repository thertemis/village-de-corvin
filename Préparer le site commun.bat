@echo off
chcp 65001 >nul
title Preparer le site commun
cd /d "%~dp0"
node preparer-site-commun.js
pause
