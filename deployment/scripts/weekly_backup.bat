@echo off
REM Runs the pg_dump backup through the packaged app (or manage.py in dev).
REM %1 = install dir (e.g. C:\Program Files\ClinicERP)
setlocal
set "APPDIR=%~1"
if "%APPDIR%"=="" set "APPDIR=C:\Program Files\ClinicERP"

REM The packaged exe exposes manage.py-style commands when run with CLINIC_CMD.
REM Simplest reliable path: call pg_dump directly.
set "PGBIN=C:\Program Files\PostgreSQL\16\bin"
set "PGPASSWORD=clinic"
set "STAMP=%date:~-4%%date:~4,2%%date:~7,2%_%time:~0,2%%time:~3,2%"
set "STAMP=%STAMP: =0%"

if not exist "%APPDIR%\backups" mkdir "%APPDIR%\backups"
"%PGBIN%\pg_dump.exe" -h localhost -U clinic -d clinic_erp > "%APPDIR%\backups\clinic_%STAMP%.sql"
endlocal
