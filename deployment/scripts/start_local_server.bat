@echo off
REM Starts the Clinic ERP as a multi-device LAN server on the Admin PC.
REM Other clinic computers open http://<this-pc-ip>:8000 in a browser.
REM
REM Prerequisites (one-time):
REM   1. PostgreSQL installed and running (see deployment\postgres\LAN_SETUP.md)
REM   2. deployment\scripts\init_postgres.bat has been run once
REM   3. cd frontend && npm run build
REM   4. cd backend && pip install -r ..\requirements.txt
setlocal
set "CLINIC_DEBUG=0"
set "CLINIC_DB_ENGINE=postgres"
set "CLINIC_DB_NAME=clinic_erp"
set "CLINIC_DB_USER=clinic"
set "CLINIC_DB_PASSWORD=clinic"
set "CLINIC_DB_HOST=localhost"
set "CLINIC_DB_PORT=5432"

cd /d "%~dp0..\..\backend"
python manage.py collectstatic --noinput
python run_server.py
endlocal
