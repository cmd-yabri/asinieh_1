; ---------------------------------------------------------------------------
; InnoSetup script — Beauty Clinic ERP (Admin PC installer)
;
; Prerequisites before compiling:
;   1. Build the React SPA:        cd frontend && npm run build
;   2. Build the backend exe:      cd backend && pyinstaller ..\deployment\pyinstaller\clinic_backend.spec
;   3. (Optional) put the PostgreSQL 16 windows-x64 installer at
;      deployment\innosetup\prereq\postgresql-installer.exe
;
; Compile with:  ISCC.exe clinic_setup.iss
;
; The Receptionist PC needs NO install — it opens http://<admin-ip>:8000
; in a browser. (Optionally re-run this installer there with the
; "Receptionist" type, which only creates a browser shortcut.)
; ---------------------------------------------------------------------------

#define AppName "Beauty Clinic ERP"
#define AppVersion "1.0.0"
#define Publisher "Asinieh Clinic"

[Setup]
AppId={{7B9E2C41-5A83-4F1D-9C6E-CLINIC-ERP01}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#Publisher}
DefaultDirName={autopf}\ClinicERP
DefaultGroupName={#AppName}
OutputBaseFilename=ClinicERP-Setup-{#AppVersion}
Compression=lzma2
SolidCompression=yes
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=admin
WizardStyle=modern

[Types]
Name: "admin"; Description: "Admin PC (server + database + app)"
Name: "receptionist"; Description: "Receptionist PC (browser shortcut only)"

[Components]
Name: "server"; Description: "ERP server (Django backend + React frontend)"; Types: admin; Flags: fixed
Name: "pgsetup"; Description: "Initialize local PostgreSQL database"; Types: admin
Name: "shortcut"; Description: "Desktop shortcut"; Types: admin receptionist

[Files]
; PyInstaller one-dir output (includes frontend_dist inside it)
Source: "..\..\backend\dist\ClinicERP\*"; DestDir: "{app}\server"; \
  Components: server; Flags: recursesubdirs createallsubdirs
; Standalone copy of the React build (served by the exe via CLINIC_FRONTEND_DIST)
Source: "..\..\frontend\dist\*"; DestDir: "{app}\server\frontend_dist"; \
  Components: server; Flags: recursesubdirs createallsubdirs
; Helper scripts: DB init, weekly backup registration
Source: "..\scripts\init_postgres.bat"; DestDir: "{app}\scripts"; Components: pgsetup
Source: "..\scripts\create_db.sql"; DestDir: "{app}\scripts"; Components: pgsetup
Source: "..\scripts\register_weekly_backup.bat"; DestDir: "{app}\scripts"; Components: server
Source: "..\scripts\weekly_backup.bat"; DestDir: "{app}\scripts"; Components: server
; Optional bundled PostgreSQL installer (comment out if not bundling)
; Source: "prereq\postgresql-installer.exe"; DestDir: "{tmp}"; Components: pgsetup; Flags: deleteafterinstall

[Dirs]
; users-modify: the pg_dump-based weekly backup task needs write access here
; even when it runs as a non-admin user later.
Name: "{app}\backups"; Components: server; Permissions: users-modify

[Icons]
Name: "{group}\{#AppName} Server"; Filename: "{app}\server\ClinicERP.exe"; Components: server
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\server\ClinicERP.exe"; Components: server and shortcut
; Receptionist PC: shortcut straight to the Admin PC's server.
; ⚠ Change 192.168.1.100 to the Admin PC's actual LAN IP before compiling.
Name: "{autodesktop}\{#AppName}"; Filename: "http://192.168.1.100:8000"; \
  Components: shortcut; Check: not WizardIsComponentSelected('server')

[Code]
procedure WriteClinicEnv();
var
  Lines: TArrayOfString;
  EnvPath: String;
begin
  EnvPath := ExpandConstant('{app}\server\clinic.env');
  SetArrayLength(Lines, 0);
  if WizardIsComponentSelected('pgsetup') then
  begin
    SetArrayLength(Lines, 6);
    // Must match the role/db created by scripts\create_db.sql (role "clinic",
    // password "clinic", db "clinic_erp") — not the postgres superuser
    // password ("clinicpg") used only by init_postgres.bat to run that script.
    Lines[0] := 'CLINIC_DB_ENGINE=postgres';
    Lines[1] := 'CLINIC_DB_NAME=clinic_erp';
    Lines[2] := 'CLINIC_DB_USER=clinic';
    Lines[3] := 'CLINIC_DB_PASSWORD=clinic';
    Lines[4] := 'CLINIC_DB_HOST=localhost';
    Lines[5] := 'CLINIC_DB_PORT=5432';
  end;
  // Otherwise leave DB vars unset — run_server.py defaults to SQLite,
  // stored under %LOCALAPPDATA%\ClinicERP (single-machine, no Postgres).
  // Always point at the standalone frontend_dist copy (not the one bundled
  // inside the exe), so a frontend-only update can be dropped in place here
  // without rebuilding ClinicERP.exe.
  SetArrayLength(Lines, GetArrayLength(Lines) + 1);
  Lines[GetArrayLength(Lines) - 1] := 'CLINIC_FRONTEND_DIST=' + ExpandConstant('{app}\server\frontend_dist');
  SaveStringsToFile(EnvPath, Lines, False);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if (CurStep = ssPostInstall) and WizardIsComponentSelected('server') then
    WriteClinicEnv();
end;

[Run]
; Silent local PostgreSQL install (uncomment if bundling the installer):
; Filename: "{tmp}\postgresql-installer.exe"; Parameters: "--mode unattended --superpassword clinicpg --serverport 5432"; \
;   Components: pgsetup; StatusMsg: "Installing PostgreSQL…"; Flags: waituntilterminated
; Create the clinic database and role
Filename: "{app}\scripts\init_postgres.bat"; Components: pgsetup; \
  StatusMsg: "Initializing clinic database…"; Flags: runhidden waituntilterminated
; Open the API + SPA port for the receptionist PC
Filename: "netsh"; Parameters: "advfirewall firewall add rule name=""Clinic ERP HTTP"" dir=in action=allow protocol=TCP localport=8000"; \
  Components: server; Flags: runhidden
; Open PostgreSQL for the receptionist PC (only needed for direct DB access)
Filename: "netsh"; Parameters: "advfirewall firewall add rule name=""Clinic ERP PostgreSQL"" dir=in action=allow protocol=TCP localport=5432"; \
  Components: pgsetup; Flags: runhidden
; Register the weekly pg_dump backup task
Filename: "{app}\scripts\register_weekly_backup.bat"; Parameters: """{app}"""; \
  Components: server; Flags: runhidden waituntilterminated
; Launch the server after install
Filename: "{app}\server\ClinicERP.exe"; Description: "Start {#AppName} now"; \
  Components: server; Flags: postinstall nowait skipifsilent

[UninstallRun]
Filename: "schtasks"; Parameters: "/Delete /TN ""ClinicERP Weekly Backup"" /F"; \
  RunOnceId: "DelBackupTask"; Flags: runhidden
Filename: "netsh"; Parameters: "advfirewall firewall delete rule name=""Clinic ERP HTTP"""; \
  RunOnceId: "DelFwHttp"; Flags: runhidden
Filename: "netsh"; Parameters: "advfirewall firewall delete rule name=""Clinic ERP PostgreSQL"""; \
  RunOnceId: "DelFwPg"; Flags: runhidden
