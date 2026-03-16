@echo off
echo server PWA start...
start http://localhost:8000/index.html
python -m http.server 8000
pause