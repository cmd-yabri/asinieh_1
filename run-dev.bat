@echo off
REM ---------------------------------------------------------------------
REM Start the Clinic ERP locally for hands-on testing.
REM
REM Serves the API, the built SPA and the WhatsApp gateway on one port:
REM     http://localhost:8000     (admin / admin12345)
REM
REM Run `cd frontend && npm run build` first if you changed the frontend.
REM Stop with Ctrl+C. The WhatsApp gateway stops with it.
REM ---------------------------------------------------------------------
setlocal

REM --- WhatsApp gateway: the bundled Node sidecar, started automatically.
set "CLINIC_WHATSAPP_PROVIDER=baileys"
set "CLINIC_BAILEYS_AUTOSTART=1"

REM --- TESTING OVERRIDES -----------------------------------------------
REM Quiet hours disabled (start=end) so a message queued at any hour sends
REM immediately instead of waiting for the 09:00-21:00 window. The gap and
REM jitter are shortened so a test send is not spaced out like real traffic.
REM
REM DELETE THIS BLOCK before the clinic goes live: the window and the pacing
REM are what keep the clinic's number from looking automated to WhatsApp.
set "CLINIC_OUTBOX_WINDOW_START=0"
set "CLINIC_OUTBOX_WINDOW_END=0"
set "CLINIC_OUTBOX_MIN_GAP=2"
set "CLINIC_OUTBOX_JITTER=1"
REM ---------------------------------------------------------------------

REM Drain the queue every 5s so a send lands while you are watching.
set "CLINIC_OUTBOX_POLL_SECONDS=5"
set "CLINIC_REMINDER_POLL_SECONDS=120"

cd /d "%~dp0backend"
echo.
echo   Clinic ERP  ->  http://localhost:8000
echo   WhatsApp gateway starts automatically; watch this window for its log.
echo.
python manage.py runserver 0.0.0.0:8000 --noreload
