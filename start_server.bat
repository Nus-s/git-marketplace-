@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Starting Mock Payment Gateway on http://localhost:8001 ...
start "Payment Mock (:8001)" /min cmd /c "cd /d %~dp0mock_payment && C:\Users\777\AppData\Local\Programs\Python\Python312\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8001"
echo Starting NovaMarket Web UI & API on http://localhost:8000 ...
set PAYMENT_MOCK_URL=http://localhost:8001
timeout /t 2 /nobreak >nul
start "" "http://localhost:8000"
"C:\Users\777\AppData\Local\Programs\Python\Python312\python.exe" -m uvicorn app.main:app --host 0.0.0.0 --port 8000
pause
