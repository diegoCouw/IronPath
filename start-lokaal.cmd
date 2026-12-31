@echo off
rem Start IronPath lokaal in je browser. Vereist Node.js 22 of nieuwer (https://nodejs.org).
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is niet gevonden. Installeer het via https://nodejs.org en probeer opnieuw. & pause & exit /b 1)
if not exist node_modules call npm install || (pause & exit /b 1)
call npm run build || (pause & exit /b 1)
call npm run preview -- --open
pause
