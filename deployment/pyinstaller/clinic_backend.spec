# -*- mode: python ; coding: utf-8 -*-
"""
PyInstaller spec for the Beauty Clinic ERP backend.

Build (from the repo root, venv active):
    cd backend
    pyinstaller ..\\deployment\\pyinstaller\\clinic_backend.spec

Produces backend/dist/ClinicERP/ (one-dir build — recommended for Django:
faster startup and easier debugging than one-file). The React build is
copied in as frontend_dist/ so the exe serves the SPA itself.
"""
import os
from pathlib import Path

from PyInstaller.utils.hooks import collect_all, collect_submodules

SPEC_DIR = Path(SPECPATH).resolve()
REPO_ROOT = SPEC_DIR.parent.parent
BACKEND = REPO_ROOT / "backend"
FRONTEND_DIST = REPO_ROOT / "frontend" / "dist"

datas = []
binaries = []
hiddenimports = []

# Django + DRF ship templates/locale data PyInstaller can't see statically.
for pkg in ("django", "rest_framework", "rest_framework_simplejwt", "corsheaders", "whitenoise"):
    d, b, h = collect_all(pkg)
    datas += d
    binaries += b
    hiddenimports += h

# The IANA timezone database. Windows has no system zoneinfo, so without
# this the frozen app cannot resolve TIME_ZONE and refuses to start.
for pkg in ("tzdata",):
    d, b, h = collect_all(pkg)
    datas += d
    binaries += b
    hiddenimports += h

# psycopg 3 binary backend (libpq DLLs live in psycopg_binary).
for pkg in ("psycopg", "psycopg_binary"):
    d, b, h = collect_all(pkg)
    datas += d
    binaries += b
    hiddenimports += h

# The clinic apps themselves: source, migrations, and the built SPA.
CLINIC_APPS = (
    "core", "common", "accounts", "patients", "inventory", "services",
    "cases", "treasury", "appointments", "expenses", "dashboard", "notifications",
)
datas += [(str(BACKEND / app), app) for app in CLINIC_APPS]
if FRONTEND_DIST.exists():
    datas += [(str(FRONTEND_DIST), "frontend_dist")]

# The Node WhatsApp sidecar, bundled so the clinic PC needs no Docker and
# no separate install step. node_modules must already be installed (npm
# install in whatsapp-service/) before building — the spec copies the tree
# as-is rather than trying to resolve dependencies itself.
#
# Drop a portable node.exe into whatsapp-service/ to remove the dependency
# on a system-wide Node too; sidecar.py prefers a bundled binary over PATH.
WHATSAPP_SERVICE = REPO_ROOT / "whatsapp-service"
if (WHATSAPP_SERVICE / "node_modules").exists():
    datas += [(str(WHATSAPP_SERVICE), "whatsapp-service")]
else:
    print(
        "WARNING: whatsapp-service/node_modules is missing — the WhatsApp "
        "gateway will not be bundled. Run 'npm install' in whatsapp-service/ "
        "and rebuild."
    )

for app in CLINIC_APPS:
    hiddenimports += collect_submodules(app)
hiddenimports += [
    "waitress",
    "dashboard.management.commands.backup_db",
    "accounts.management.commands.init_users",
    "common.management.commands.seed_demo",
    "common.management.commands.clear_data",
    "notifications.sidecar",
]

a = Analysis(
    [str(BACKEND / "run_server.py")],
    pathex=[str(BACKEND)],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    runtime_hooks=[],
    excludes=["tkinter", "matplotlib", "PIL"],
    noarchive=False,
)

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="ClinicERP",
    debug=False,
    console=True,          # keep the console window: shows server log + errors
    icon=None,
)

coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=False,
    name="ClinicERP",
)
