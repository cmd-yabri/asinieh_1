# Beauty Clinic ERP 💉✨

Local, dual-user (Admin + Receptionist) desktop ERP for a beauty clinic
(botox, fillers, laser). Django REST Framework backend (function-based views +
custom serializers), React (Vite) SPA frontend, PostgreSQL hosted on the
Admin PC and shared over the LAN, WhatsApp notifications through a
self-hosted Evolution API container.

## Key business rules

- **Dual currency, parallel ledgers** — every payment/expense stores USD and
  SYP separately. The system never converts between them; all reports show
  both aggregates side by side.
- **Doctor commission** = `max(0, paid − material cost) × commission%`,
  computed per currency inside the atomic checkout transaction.
- **VIP tiers** (lifetime spend, either currency qualifies):
  Silver > $500 / 7.5M SYP · Gold > $2,000 / 30M SYP · Elite > $5,000 / 75M SYP.
- **Checkout is atomic** — invoice, price snapshots, stock deduction (with
  row locks), material costing, commission, and VIP refresh commit together
  or not at all.
- **Weekly backups** — `pg_dump` → compressed `.sql.gz` in `backups/`, via a
  dashboard button or a scheduled `manage.py backup_db`.

## Repo layout

```
backend/          Django project (clinic_erp) + app (core)
frontend/         React (Vite) SPA
deployment/
  postgres/       LAN setup for postgresql.conf / pg_hba.conf
  pyinstaller/    clinic_backend.spec → ClinicERP.exe (one-dir)
  innosetup/      clinic_setup.iss → Windows installer
  evolution/      docker-compose.yml for the WhatsApp gateway
  scripts/        DB init + weekly backup Task Scheduler scripts
backups/          pg_dump output (created automatically)
```

## Development quick start

```powershell
# Backend (sqlite — no PostgreSQL needed for dev)
.venv\Scripts\activate
pip install -r requirements.txt
cd backend
$env:CLINIC_DB = "sqlite"
python manage.py migrate
python manage.py init_users          # admin/admin12345, reception/reception12345 — change them!
python manage.py runserver

# Frontend (second terminal)
cd frontend
npm install
npm run dev                          # http://localhost:5173 (proxies /api to :8000)

# Tests
cd backend
python -m pytest
```

## Production (Admin PC)

1. Install PostgreSQL 16, run `deployment\scripts\create_db.sql`, then follow
   `deployment\postgres\LAN_SETUP.md` (listen_addresses, pg_hba.conf, firewall).
2. Set environment variables (at minimum `CLINIC_DB_PASSWORD`, `CLINIC_SECRET_KEY`).
3. Start the WhatsApp gateway: `docker compose -f deployment\evolution\docker-compose.yml up -d`,
   create the `clinic` instance and scan the QR code.
4. Run the server: `python backend\run_server.py` (or the packaged `ClinicERP.exe`).
   It migrates automatically and serves API + SPA on `http://0.0.0.0:8000`.
5. Receptionist PC: open `http://<admin-ip>:8000` in a browser (or configure a
   direct DB connection per LAN_SETUP.md).

## Packaging

```powershell
cd frontend && npm run build
cd ..\backend && pyinstaller ..\deployment\pyinstaller\clinic_backend.spec
# → backend\dist\ClinicERP\ClinicERP.exe
# Then compile deployment\innosetup\clinic_setup.iss with InnoSetup (ISCC.exe)
```

## API overview (JWT auth: `POST /api/auth/login/`)

| Endpoint | Methods | Notes |
|---|---|---|
| `/api/patients/`, `/api/patients/<id>/` | GET, POST, PUT | search, VIP tier |
| `/api/doctors/` | GET, POST | commission % (admin) |
| `/api/inventory/`, `/api/inventory/<id>/` | GET, POST, PUT, DELETE | `?low_stock=1` |
| `/api/services/`, `/api/services/<id>/` | GET, POST, PUT | material recipes |
| `/api/invoices/checkout/` | POST | atomic checkout |
| `/api/invoices/` | GET | `?patient=` `?date=` |
| `/api/appointments/` | GET, POST, PUT, DELETE | `?date=` |
| `/api/expenses/` | GET, POST, DELETE | admin only |
| `/api/dashboard/analytics/` | GET | admin only — daily/weekly/quarterly USD & SYP |
| `/api/whatsapp/send/` | POST | care plan / invoice / reminder / custom |
| `/api/backup/run/` | POST | admin only — pg_dump now |

Default logins after `init_users`: `admin` / `admin12345` and
`reception` / `reception12345` — **change both immediately**.
