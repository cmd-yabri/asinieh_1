# PostgreSQL LAN Setup (Admin PC hosts the database)

The database lives on the **Admin PC**. The Receptionist PC connects to it
over the local network via the Admin PC's LAN IP (example used throughout:
`192.168.1.100`).

> Tip: give the Admin PC a **static IP / DHCP reservation** in the router so
> the address never changes.

## 1. Bind PostgreSQL to the network — `postgresql.conf`

File (default install): `C:\Program Files\PostgreSQL\16\data\postgresql.conf`

```conf
# Listen on all interfaces (LAN-only machine behind the clinic router)
listen_addresses = '0.0.0.0'      # was: 'localhost'
port = 5432
```

If you prefer to be stricter, list the interfaces explicitly:

```conf
listen_addresses = 'localhost,192.168.1.100'
```

## 2. Authorize the Receptionist PC — `pg_hba.conf`

File: `C:\Program Files\PostgreSQL\16\data\pg_hba.conf` — append:

```conf
# TYPE  DATABASE    USER    ADDRESS            METHOD
# Receptionist PC (fixed IP recommended)
host    clinic_erp  clinic  192.168.1.101/32   scram-sha-256

# — or allow the whole clinic subnet:
# host  clinic_erp  clinic  192.168.1.0/24     scram-sha-256
```

Use `scram-sha-256` (never `trust`) — the receptionist PC authenticates with
the `clinic` role's password.

## 3. Restart PostgreSQL

```powershell
Restart-Service postgresql-x64-16     # or: net stop / net start
```

## 4. Windows Firewall on the Admin PC

```powershell
netsh advfirewall firewall add rule name="Clinic ERP PostgreSQL" dir=in action=allow protocol=TCP localport=5432
```

(The InnoSetup installer adds this rule automatically.)

## 5. Create the role and database

```powershell
psql -U postgres -f deployment\scripts\create_db.sql
```

## 6. Verify from the Receptionist PC

```powershell
psql "host=192.168.1.100 port=5432 dbname=clinic_erp user=clinic" -c "SELECT 1;"
```

## 7. Point the app at the database

On the **Admin PC** (server host) nothing is needed — defaults are localhost.
Set the password if you changed it:

```powershell
setx CLINIC_DB_PASSWORD "your-strong-password"
```

If the **Receptionist PC** runs its own copy of the backend (instead of using
the browser against the Admin PC — browser is the recommended mode):

```powershell
setx CLINIC_DB_HOST "192.168.1.100"
setx CLINIC_DB_PASSWORD "your-strong-password"
```

## Recommended topology

The simplest, most robust setup is **one server** on the Admin PC
(`ClinicERP.exe` serves API + React SPA on port 8000) and the Receptionist PC
just opens `http://192.168.1.100:8000` in a browser. Direct DB-over-LAN is
fully supported (steps above) but only needed if the receptionist runs a
local backend instance.
