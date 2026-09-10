# Clinic WhatsApp service

A small Node process that speaks WhatsApp's multi-device protocol directly
(via [Baileys](https://github.com/WhiskeySockets/Baileys)). It replaces the
Docker + Evolution API stack: no container runtime, no second Postgres, and
nothing extra for the clinic to start in the morning — the Django backend
launches and supervises it.

## How it fits together

```
Django backend ──enqueue──▶ WhatsApp outbox (DB)
                                  │  paced, retried, rate-limited
                                  ▼
                          this service (127.0.0.1:8090)
                                  │
                                  ▼
                             WhatsApp
                                  │  delivery receipt
                                  ▼
                   POST /api/whatsapp/webhook/ ──▶ message marked DELIVERED
```

The service is deliberately thin. It sends, reports link state, and
forwards receipts. Retrying, pacing and giving up all live in the backend's
outbox, so those guarantees don't change if the gateway is ever swapped.

## Running it

Normally you don't — the backend starts it. To run it by hand:

```powershell
cd whatsapp-service
npm install
$env:WA_TOKEN = "<same value as the backend's BAILEYS_TOKEN>"
$env:WA_PORT = "8090"
$env:WA_SESSION_DIR = "$env:LOCALAPPDATA\ClinicERP\whatsapp-session"
$env:WA_WEBHOOK_URL = "http://127.0.0.1:8000/api/whatsapp/webhook/"
npm start
```

Then set `CLINIC_BAILEYS_AUTOSTART=0` so the backend doesn't start a second
copy.

| Variable | Purpose |
|---|---|
| `WA_TOKEN` | Shared secret. Every request must send it as `X-Auth-Token`. |
| `WA_PORT` | Loopback port to listen on (default `8090`). |
| `WA_SESSION_DIR` | Where WhatsApp credentials are stored. Back this up. |
| `WA_WEBHOOK_URL` | Where delivery receipts are POSTed. |
| `WA_LOG_LEVEL` | `warn` by default; `debug` when diagnosing. |

## Linking the clinic's number

From the app: **WhatsApp → Link WhatsApp number**, then either

- **Get pairing code** — enter the clinic's number, then type the 8-character
  code into WhatsApp → Settings → Linked Devices → *Link with phone number*; or
- **Get QR code** — scan it from the same screen.

Both routes exist because WhatsApp intermittently refuses one or the other.

## Security

The service binds to `127.0.0.1` only and rejects any request without the
token. **Do not expose it to the LAN** — anything that can reach this port
can send messages as the clinic. The receptionist PC talks to Django, not
to this service.

## Operational notes

- **Session files are the credential.** Copying `WA_SESSION_DIR` to another
  machine moves the linked session. Losing it means re-linking, not data loss.
- **WhatsApp can unlink you** — if the phone is offline for a long stretch,
  or someone clears Linked Devices. The service detects this, stops
  reconnecting, and the WhatsApp page shows a disconnected banner. Messages
  keep queueing safely meanwhile.
- **This is an unofficial gateway.** WhatsApp does not support it, and a
  number that behaves like a bot can be banned. The backend's pacing,
  hourly cap and quiet hours are the defence; don't raise them casually.
- **Numbers are verified before sending** (`onWhatsApp`), so messages to
  landlines or typo'd numbers fail loudly instead of vanishing.
