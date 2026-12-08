@echo off
cd /d "%~dp0"
echo Starting LUDUS SANGUINIS on http://127.0.0.1:8421 ...
python serve.py
pause
