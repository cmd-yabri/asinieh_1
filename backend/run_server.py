"""Production entrypoint for the Clinic ERP backend.

Used by both export paths:
  - Local server (LAN, Postgres): `python run_server.py` from a normal
    checkout, with CLINIC_DB_ENGINE=postgres and the other CLINIC_DB_* vars set.
  - Single-machine .exe (SQLite): this script is PyInstaller's entrypoint;
    frozen detection in settings.py redirects the DB/backups to LOCALAPPDATA.

Runs migrations on every startup (idempotent) so a fresh machine
self-initializes, then serves the app with Waitress and opens a browser tab.
"""

import os
import sys
import threading
import webbrowser

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")


def load_local_env():
    """Read simple KEY=VALUE lines from clinic.env next to the exe (or this
    script, when not frozen), applying only vars not already set in the real
    environment. Lets an installer (InnoSetup) configure CLINIC_DB_ENGINE and
    friends for a packaged .exe without a Start Menu shortcut having to pass
    command-line flags. Missing file is fine — sqlite-default env vars apply.
    """
    base = os.path.dirname(sys.executable) if getattr(sys, "frozen", False) else os.path.dirname(os.path.abspath(__file__))
    config_path = os.path.join(base, "clinic.env")
    if not os.path.exists(config_path):
        return
    with open(config_path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, value = line.partition("=")
            os.environ.setdefault(key.strip(), value.strip())


load_local_env()

HOST = "0.0.0.0"
PORT = int(os.environ.get("CLINIC_PORT", "8000"))


def main():
    import django

    django.setup()

    from django.core.management import call_command

    call_command("migrate", interactive=False, verbosity=1)

    from waitress import serve

    from core.wsgi import application

    threading.Timer(1.5, lambda: webbrowser.open(f"http://127.0.0.1:{PORT}/")).start()

    print(f"Clinic ERP is running — open http://127.0.0.1:{PORT}/ in a browser.")
    print("Leave this window open while the app is in use. Close it to stop the server.")
    serve(application, host=HOST, port=PORT)


if __name__ == "__main__":
    main()
