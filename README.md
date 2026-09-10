# Beauty Clinic ERP 💉✨

Local, dual-user (Admin + Receptionist) desktop ERP for a beauty clinic
(botox, fillers, laser). Django REST Framework backend (function-based views +
custom serializers), React (Vite) SPA frontend, PostgreSQL hosted on the
Admin PC and shared over the LAN, WhatsApp notifications through a bundled
Node/Baileys gateway (no Docker required).

## Key business rules

- **Dual currency, parallel ledgers** — every payment/expense stores USD and
  SYP separately. The system never converts between them; all reports show
  both aggregates side by side.
- **Doctor commission** = `max(0, paid − material cost) × commission%`,
  computed per currency. Commission follows the cash, not the invoice: the
  centre is paid first and recovers the materials it bought, and only the
  surplus is shared. An unpaid case accrues nothing; a partly-paid one
  accrues only on what has come in. Whatever has accrued but not yet been
  paid out shows on the doctor's account as **owed** (Doctors → Owed), so
  the clinic never owes a doctor money it has not itself received.
- **Clinic local time** — `TIME_ZONE` (default `Asia/Damascus`, override
  with `CLINIC_TIMEZONE`) is what every human-facing date and time is
  rendered in: the appointment time inside a WhatsApp reminder, the
  dashboard's "today", and the outbox's quiet hours. Timestamps are still
  stored in UTC.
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
  evolution/      docker-compose.yml for the alternative WhatsApp gateway
  scripts/        DB init + weekly backup Task Scheduler scripts
whatsapp-service/ Node/Baileys WhatsApp gateway (bundled into the .exe)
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
3. Run the server: `python backend\run_server.py` (or the packaged `ClinicERP.exe`).
   It migrates automatically, starts the WhatsApp gateway, and serves API + SPA
   on `http://0.0.0.0:8000`.
4. Link WhatsApp: sign in as admin → **WhatsApp** → *Get pairing code* (or
   *Get QR code*) and follow the on-screen steps on the clinic's phone.
5. Receptionist PC: open `http://<admin-ip>:8000` in a browser (or configure a
   direct DB connection per LAN_SETUP.md).


## WhatsApp notifications

Messages are **queued, never sent inline**. Anything the app wants to send
becomes a `WhatsAppMessage` row first; a background worker drains the queue.
A gateway that is down, restarting or mid-relink therefore *delays* delivery
instead of losing it, and the desk sees an honest queue rather than a wall of
failures.

```
enqueue ──▶ QUEUED ──▶ SENT ──▶ DELIVERED ──▶ READ
               ▲          │
               └─ retry ──┘   (backoff; FAILED once attempts run out)
```

`SENT` means the gateway accepted the message. Only a delivery receipt from
WhatsApp promotes it to `DELIVERED` — the distinction matters, because a
gateway will happily accept a message for a number that isn't on WhatsApp.

### Anti-ban pacing

The clinic sends from an ordinary number through an unofficial gateway, so
the worker paces itself deliberately: one message at a time, a jittered gap
between sends, an hourly cap, and a daytime-only send window. Tune via
`CLINIC_OUTBOX_*` (see `backend/core/settings.py`) — but raising these is the
fastest way to get the clinic's number flagged.

### The manual fallback

Every message also carries a `wa.me` click-to-chat link. **Open in WhatsApp**
launches WhatsApp with the text pre-filled for the receptionist to send by
hand. It needs no gateway, no linked session and carries no ban risk, so the
desk is never blocked — even with WhatsApp completely unlinked.

### Choosing a gateway

`CLINIC_WHATSAPP_PROVIDER` selects the backend:

| Value | What it uses |
|---|---|
| `baileys` (default) | The bundled Node service. No Docker. |
| `evolution` | A self-hosted Evolution API container (`deployment/evolution/`). |
| `console` | Logs messages instead of sending. Tests and dry runs. |

Switching providers changes nothing about queueing, retries or pacing — those
live in the outbox, not the gateway.

## Packaging

```powershell
cd frontend && npm run build
cd ..\whatsapp-service && npm install    # must run before packaging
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
| `/api/whatsapp/send/` | POST | care plan / invoice / reminder / custom — **queues**, returns 202 |
| `/api/whatsapp/compose/` | POST | builds the same message as a `wa.me` link, without queueing |
| `/api/whatsapp/logs/` | GET | recent messages, `?status=` |
| `/api/whatsapp/queue/` | GET | queue depth, hourly budget, send window |
| `/api/whatsapp/queue/flush/` | POST | admin only — drain the queue now |
| `/api/whatsapp/messages/<id>/retry/`, `/cancel/` | POST | requeue a failed message / drop a queued one |
| `/api/whatsapp/link-status/`, `/link/`, `/unlink/` | GET, POST | admin only — link via QR or pairing code |
| `/api/whatsapp/webhook/` | POST | delivery receipts from the gateway (token auth, not JWT) |
| `/api/backup/run/` | POST | admin only — pg_dump now |

Default logins after `init_users`: `admin` / `admin12345` and
`reception` / `reception12345` — **change both immediately**.
