@echo off
REM Initializes the clinic database on a locally installed PostgreSQL.
REM Adjust PGBIN if PostgreSQL is installed elsewhere / another version.
setlocal
set "PGBIN=C:\Program Files\PostgreSQL\16\bin"
set "PGPASSWORD=clinicpg"

"%PGBIN%\psql.exe" -U postgres -h localhost -f "%~dp0create_db.sql"
if errorlevel 1 (
  echo Failed to initialize the clinic database. Run create_db.sql manually with psql.
  exit /b 1
)
echo Clinic database ready.
endlocal
