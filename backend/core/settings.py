"""
Django settings for the Beauty Clinic ERP backend.

The project is deliberately split into small, single-responsibility Django
apps (accounts, patients, inventory, services, invoices, appointments,
expenses, dashboard, notifications) plus a `common` app for shared helpers.
Every API endpoint is a DRF function-based view with an explicit serializer.
"""

import os
import sys
from datetime import timedelta
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


# --- Core ---------------------------------------------------------------

SECRET_KEY = os.environ.get(
    "CLINIC_SECRET_KEY",
    "django-insecure-4$#8_tl3fwqqd#4631$z9__=!-0-wp8f(y+j*q*1wei35%x8(=",
)

DEBUG = os.environ.get("CLINIC_DEBUG", "1") == "1"

ALLOWED_HOSTS = os.environ.get("CLINIC_ALLOWED_HOSTS", "*").split(",")


# --- Applications -------------------------------------------------------

DJANGO_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
]

THIRD_PARTY_APPS = [
    "rest_framework",
    "corsheaders",
]

# Local apps — one bounded context per app, never a single monolithic app.
LOCAL_APPS = [
    "common",
    "accounts",
    "patients",
    "inventory",
    "services",
    "cases",
    "treasury",
    "appointments",
    "expenses",
    "dashboard",
    "notifications",
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "core.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "core.wsgi.application"


# --- Database -----------------------------------------------------------
# Defaults to a local sqlite file (dev, and the single-machine .exe export).
# Set CLINIC_DB_ENGINE=postgres for the multi-device LAN server export, which
# reads the CLINIC_DB_* connection settings below.

# Frozen (PyInstaller) builds must not write next to the executable — that's
# typically read-only under Program Files — so the sqlite file and backups
# live under the current user's LOCALAPPDATA instead. Set once here; the
# .exe entrypoint (run_server.py) relies on this too for the backups dir.
if getattr(sys, "frozen", False):
    APP_DATA_DIR = Path(os.environ["LOCALAPPDATA"]) / "ClinicERP"
    APP_DATA_DIR.mkdir(parents=True, exist_ok=True)
else:
    APP_DATA_DIR = BASE_DIR

if os.environ.get("CLINIC_DB_ENGINE", "sqlite") == "postgres":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.environ.get("CLINIC_DB_NAME", "clinic_erp"),
            "USER": os.environ.get("CLINIC_DB_USER", "clinic"),
            "PASSWORD": os.environ.get("CLINIC_DB_PASSWORD", "clinic"),
            "HOST": os.environ.get("CLINIC_DB_HOST", "localhost"),
            "PORT": os.environ.get("CLINIC_DB_PORT", "5432"),
        }
    }
else:
    # CLINIC_DB_PATH points sqlite at a different file. Useful for smoke
    # testing a full clinic workflow against a throwaway database without
    # going anywhere near the real one.
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": Path(os.environ.get("CLINIC_DB_PATH") or (APP_DATA_DIR / "db.sqlite3")),
        }
    }


# --- Auth ---------------------------------------------------------------

AUTH_USER_MODEL = "accounts.CustomUser"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]


# --- DRF / JWT ----------------------------------------------------------

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(hours=12),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
}


# --- CORS ---------------------------------------------------------------
# Only needed in dev, where the Vite dev server (a different origin/port)
# talks to Django. Production serves the built SPA and the API from the same
# origin (see the catch-all route in urls.py), so no cross-origin requests
# happen there — CORS_ALLOW_ALL_ORIGINS tracks DEBUG instead of always-on.

CORS_ALLOW_ALL_ORIGINS = DEBUG


# --- i18n / tz ----------------------------------------------------------

LANGUAGE_CODE = "en-us"

# The clinic's wall clock. Timestamps are stored in UTC (USE_TZ), but every
# figure a human reads is rendered in this zone, so it must match the room
# the staff are standing in — not the server's idea of time.
#
# This was "UTC" and the consequences were not cosmetic: on a UTC+3 clinic
# a 10:00 appointment told the patient "07:00" in its WhatsApp reminder,
# the dashboard's "today" stayed on yesterday until 03:00 each morning, and
# the outbox's 09:00–21:00 quiet-hours window actually ran 12:00–midnight.
#
# Requires the `tzdata` package on Windows, where the OS ships no zoneinfo
# database — it is pinned in requirements.txt and bundled into the .exe.
TIME_ZONE = os.environ.get("CLINIC_TIMEZONE", "Asia/Damascus")
USE_I18N = True
USE_TZ = True


# --- Static / built frontend ---------------------------------------------
# In production, Django (via WhiteNoise) serves both its own static files
# (STATIC_URL, Django admin's CSS etc.) and the built React SPA. Vite emits
# asset URLs at the root (e.g. "/assets/index-xxx.js", not "/static/..."), so
# the SPA's own files are served via WHITENOISE_ROOT (root-relative, ignores
# STATIC_URL) rather than STATICFILES_DIRS/collectstatic — that only handles
# STATIC_URL-prefixed files. `npm run build` must run before starting.

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

# In a frozen .exe build, the PyInstaller spec bundles the frontend build at
# <bundle_root>/frontend_dist (see deployment/pyinstaller/clinic_backend.spec)
# rather than the source tree's ../frontend/dist, which won't exist there.
# CLINIC_FRONTEND_DIST overrides both, so an installed app can get a frontend
# update dropped in place without rebuilding the .exe.
if os.environ.get("CLINIC_FRONTEND_DIST"):
    FRONTEND_DIST = Path(os.environ["CLINIC_FRONTEND_DIST"])
elif getattr(sys, "frozen", False):
    FRONTEND_DIST = BASE_DIR / "frontend_dist"
else:
    FRONTEND_DIST = BASE_DIR.parent / "frontend" / "dist"

if FRONTEND_DIST.exists():
    WHITENOISE_ROOT = FRONTEND_DIST

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"


# --- Backups ------------------------------------------------------------

_default_backup_dir = (APP_DATA_DIR / "backups") if getattr(sys, "frozen", False) else (BASE_DIR.parent / "backups")
BACKUP_DIR = Path(os.environ.get("CLINIC_BACKUP_DIR", _default_backup_dir))


# --- WhatsApp gateway ---------------------------------------------------
# Outbound WhatsApp goes through a pluggable provider so the delivery
# mechanism can change without touching any calling code:
#
#   baileys    the bundled Node sidecar (default) — no Docker required
#   evolution  the self-hosted Evolution API container
#   console    writes messages to the log; used by tests and dry runs
#
# Whichever provider is active, nothing sends directly: callers enqueue
# into the WhatsAppMessage outbox and a worker drains it (see
# notifications/outbox.py), so a gateway that is down delays delivery
# instead of losing it.
WHATSAPP_PROVIDER = os.environ.get("CLINIC_WHATSAPP_PROVIDER", "baileys")

# Country code used to expand nationally-written patient numbers
# (0980549953 -> 963980549953). Syria by default.
WHATSAPP_DEFAULT_COUNTRY_CODE = os.environ.get("CLINIC_WHATSAPP_COUNTRY_CODE", "963")

# --- Baileys sidecar ---
# The Node service in whatsapp-service/, supervised by the backend and
# reachable only on loopback. The shared token is what stops anything else
# on the machine from driving the clinic's WhatsApp line.
BAILEYS_URL = os.environ.get("CLINIC_BAILEYS_URL", "http://127.0.0.1:8090")
BAILEYS_TOKEN = os.environ.get("CLINIC_BAILEYS_TOKEN", SECRET_KEY[:32])
# Let the backend start and stop the sidecar itself, so the clinic has one
# process to launch rather than two. Disable when running it by hand.
BAILEYS_AUTOSTART = os.environ.get("CLINIC_BAILEYS_AUTOSTART", "1") == "1"
BAILEYS_SESSION_DIR = os.environ.get(
    "CLINIC_BAILEYS_SESSION_DIR", str(APP_DATA_DIR / "whatsapp-session")
)

# --- Evolution API (alternative provider) ---
EVOLUTION_API_URL = os.environ.get("EVOLUTION_API_URL", "http://localhost:8080")
EVOLUTION_API_KEY = os.environ.get("EVOLUTION_API_KEY", "")
EVOLUTION_INSTANCE = os.environ.get("EVOLUTION_INSTANCE", "clinic")

# --- Outbox worker ------------------------------------------------------
# Drains queued messages at a deliberately human pace. These numbers are
# the main defence against the clinic's number being flagged: an unofficial
# gateway that fires bursts of identical messages is what gets banned, so
# sends are spaced, jittered, capped per hour and confined to daytime.
OUTBOX_POLL_SECONDS = int(os.environ.get("CLINIC_OUTBOX_POLL_SECONDS", "20"))
OUTBOX_MIN_GAP_SECONDS = float(os.environ.get("CLINIC_OUTBOX_MIN_GAP", "8"))
OUTBOX_JITTER_SECONDS = float(os.environ.get("CLINIC_OUTBOX_JITTER", "7"))
OUTBOX_MAX_PER_HOUR = int(os.environ.get("CLINIC_OUTBOX_MAX_PER_HOUR", "60"))
OUTBOX_MAX_ATTEMPTS = int(os.environ.get("CLINIC_OUTBOX_MAX_ATTEMPTS", "6"))
# Retry backoff in seconds per attempt, then the last value repeats.
OUTBOX_BACKOFF_SECONDS = [30, 120, 600, 1800, 3600]
# Quiet hours: messages queued outside this window wait for it. Patients
# do not want a 3am reminder, and night-time bursts look like spam.
OUTBOX_SEND_WINDOW_START = int(os.environ.get("CLINIC_OUTBOX_WINDOW_START", "9"))
OUTBOX_SEND_WINDOW_END = int(os.environ.get("CLINIC_OUTBOX_WINDOW_END", "21"))

# --- Logging ------------------------------------------------------------
# Django's default config only surfaces WARNING and above from non-Django
# loggers, which meant the WhatsApp gateway could crash, restart, and lose
# messages while the console showed nothing but request lines. The clinic's
# own apps log at INFO so the operator can see what the background workers
# are actually doing. CLINIC_LOG_LEVEL=DEBUG when diagnosing.
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "clinic": {"format": "[{asctime}] {levelname} {name}: {message}", "style": "{"},
    },
    "handlers": {
        "console": {"class": "logging.StreamHandler", "formatter": "clinic"},
    },
    "loggers": {
        app: {
            "handlers": ["console"],
            "level": os.environ.get("CLINIC_LOG_LEVEL", "INFO"),
            "propagate": False,
        }
        for app in ("notifications", "cases", "accounts", "dashboard", "common")
    },
}


# --- Appointment reminders ------------------------------------------------
# A background thread (started in notifications/apps.py) wakes up every
# REMINDER_POLL_SECONDS and queues a WhatsApp reminder for any SCHEDULED
# appointment landing within REMINDER_HOURS_BEFORE hours that hasn't been
# reminded yet. Set REMINDER_POLL_SECONDS=0 to disable the background poller
# (e.g. in tests) while keeping the manual "Send due reminders" action.
REMINDER_HOURS_BEFORE = float(os.environ.get("CLINIC_REMINDER_HOURS_BEFORE", "24"))
REMINDER_POLL_SECONDS = int(os.environ.get("CLINIC_REMINDER_POLL_SECONDS", "300"))
