@echo off
REM Registers a Windows Task Scheduler job: weekly DB backup, Sundays 20:00.
REM %1 = install dir
setlocal
set "APPDIR=%~1"
if "%APPDIR%"=="" set "APPDIR=C:\Program Files\ClinicERP"

schtasks /Create /F /TN "ClinicERP Weekly Backup" /SC WEEKLY /D SUN /ST 20:00 ^
  /TR "\"%APPDIR%\scripts\weekly_backup.bat\" \"%APPDIR%\"" /RL HIGHEST
endlocal
