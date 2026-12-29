@echo off
rem Double-click to preview the site with the blog at http://localhost:8080, unpublished notes included.
rem The page refreshes by itself when a note in _blog/writing is saved.
rem Close this window (or press Ctrl+C) to stop the server.
cd /d "%~dp0_blog"
if not exist node_modules call npm ci
start "" cmd /c "timeout /t 4 /nobreak >nul & start http://localhost:8080/blog/"
call npm run write
pause
