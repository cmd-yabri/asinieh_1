"""
Django settings for the Beauty Clinic ERP backend.

The project is deliberately split into small, single-responsibility Django
apps (accounts, patients, inventory, services, invoices, appointments,
expenses, dashboard, notifications) plus a `common` app for shared helpers.
Every API endpoint is a DRF function-based view with an explicit serializer.
"""

import os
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
    "invoices",
    "appointments",
    "expenses",
    "dashboard",
    "notifications",
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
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
# DB provisioning is intentionally out of scope for now: default to the
# local sqlite file so the API can be developed and tested without Postgres.

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "db.sqlite3",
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
# The Vite dev server proxies /api, but allow all origins in dev for the
# receptionist PC on the LAN. Lock this down in production if needed.

CORS_ALLOW_ALL_ORIGINS = True


# --- i18n / tz ----------------------------------------------------------

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True


# --- Static -------------------------------------------------------------

STATIC_URL = "static/"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"


# --- Backups ------------------------------------------------------------

BACKUP_DIR = Path(os.environ.get("CLINIC_BACKUP_DIR", BASE_DIR.parent / "backups"))


# --- WhatsApp / Evolution API ------------------------------------------

EVOLUTION_API_URL = os.environ.get("EVOLUTION_API_URL", "http://localhost:8080")
EVOLUTION_API_KEY = os.environ.get("EVOLUTION_API_KEY", "")
EVOLUTION_INSTANCE = os.environ.get("EVOLUTION_INSTANCE", "clinic")
