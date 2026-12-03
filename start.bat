@echo off
rem COSMOS site launcher: serves this folder at http://localhost:8765 and opens Chrome.
rem Needed because Chrome blocks reading data/quiz.csv from a double-clicked file.
cd /d "%~dp0"
start "" chrome "http://localhost:8765/index.html"
echo Server running at http://localhost:8765  (close this window to stop)
python -m http.server 8765 --bind 127.0.0.1
