"""Supervisor for the bundled Node WhatsApp service.

The backend owns the sidecar's lifetime so the clinic has exactly one
thing to start. `supervise()` runs in a daemon thread: it launches the
service, waits on it, and restarts it if it dies — with a backoff, so a
service that cannot start (missing Node, corrupt session) doesn't spin.

Everything here is best-effort. If the sidecar genuinely cannot run, the
backend keeps working: messages pile up in the outbox as QUEUED and the
click-to-chat fallback still lets the desk send by hand.
"""

import logging
import os
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

from django.conf import settings

logger = logging.getLogger(__name__)

#: Restart backoff in seconds, then the last value repeats.
_BACKOFF = [2, 5, 15, 30, 60]

_process: subprocess.Popen | None = None
_lock = threading.Lock()


def service_dir() -> Path:
    """Where the Node service lives, in dev and in the frozen build."""
    if getattr(sys, "frozen", False):
        # PyInstaller unpacks bundled data next to the executable.
        return Path(sys._MEIPASS) / "whatsapp-service"
    return Path(settings.BASE_DIR).parent / "whatsapp-service"


def node_binary() -> str | None:
    """Prefer a Node shipped with the app, else fall back to the system one."""
    bundled = service_dir() / ("node.exe" if os.name == "nt" else "node")
    if bundled.exists():
        return str(bundled)
    return shutil.which("node")


def _environment() -> dict:
    env = os.environ.copy()
    port = settings.BAILEYS_URL.rsplit(":", 1)[-1].strip("/")
    env.update(
        {
            "WA_PORT": port,
            "WA_TOKEN": settings.BAILEYS_TOKEN,
            "WA_SESSION_DIR": settings.BAILEYS_SESSION_DIR,
            # Where to post delivery receipts back to.
            "WA_WEBHOOK_URL": f"http://127.0.0.1:{_backend_port()}/api/whatsapp/webhook/",
        }
    )
    return env


def _backend_port() -> str:
    """Best guess at the port Django is serving on, for the receipt webhook."""
    for index, arg in enumerate(sys.argv):
        if arg == "runserver" and index + 1 < len(sys.argv):
            candidate = sys.argv[index + 1]
            if ":" in candidate:
                return candidate.rsplit(":", 1)[-1]
            if candidate.isdigit():
                return candidate
    return os.environ.get("CLINIC_PORT", "8000")


def start() -> subprocess.Popen | None:
    """Launch the sidecar once. Returns None if it cannot be started."""
    global _process

    directory = service_dir()
    entry = directory / "server.js"
    if not entry.exists():
        logger.warning("WhatsApp service not found at %s — skipping.", entry)
        return None

    node = node_binary()
    if not node:
        logger.warning("Node.js not found; the WhatsApp service cannot start.")
        return None

    if not (directory / "node_modules").exists():
        logger.warning(
            "WhatsApp service dependencies are missing — run 'npm install' in %s.", directory
        )
        return None

    Path(settings.BAILEYS_SESSION_DIR).mkdir(parents=True, exist_ok=True)

    creation_flags = 0
    if os.name == "nt":
        # Keep the packaged app from flashing a console window.
        creation_flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)

    with _lock:
        _process = subprocess.Popen(
            [node, str(entry)],
            cwd=str(directory),
            env=_environment(),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            creationflags=creation_flags,
            text=True,
            # Decode the sidecar's output as UTF-8, not the Windows locale
            # codepage. cp1252 cannot represent Arabic, so a log line
            # echoing an Arabic message body would blow up this pipe — and
            # once the reader thread dies the pipe buffer fills and the
            # gateway blocks on its own stdout. `errors="replace"` means a
            # stray byte can never take the WhatsApp service down.
            encoding="utf-8",
            errors="replace",
        )
    logger.info("WhatsApp service started (pid %s).", _process.pid)
    threading.Thread(target=_pump_output, args=(_process,), daemon=True).start()
    return _process


def _pump_output(process: subprocess.Popen) -> None:
    """Forward the sidecar's output into Django's log.

    Anything that looks like a failure is raised to WARNING so it survives
    Django's default logging config, which drops INFO from non-Django
    loggers. That default is why the gateway could crash and restart with
    nothing but a one-line "exited with code 1" to show for it — the actual
    reason went to a log level nobody was listening on.
    """
    if process.stdout is None:
        return

    failure_words = ("error", "exception", "unhandled", "uncaught", "failed", "traceback")
    for line in process.stdout:
        line = line.rstrip()
        if not line:
            continue
        if any(word in line.lower() for word in failure_words):
            logger.warning("[whatsapp-service] %s", line)
        else:
            logger.info("[whatsapp-service] %s", line)


def stop() -> None:
    """Shut the sidecar down, politely then firmly."""
    global _process
    with _lock:
        process, _process = _process, None
    if process is None or process.poll() is not None:
        return
    process.terminate()
    try:
        process.wait(timeout=10)
    except subprocess.TimeoutExpired:
        process.kill()


def supervise() -> None:
    """Keep the sidecar alive for as long as the backend is running."""
    import atexit

    atexit.register(stop)

    failures = 0
    while True:
        process = start()
        if process is None:
            # Unstartable (no Node, no deps). Retry slowly in case the
            # situation is fixed while the app is running, but don't spin.
            time.sleep(_BACKOFF[-1])
            continue

        code = process.wait()
        if _process is None:
            return  # stop() was called — a deliberate shutdown

        failures += 1
        delay = _BACKOFF[min(failures - 1, len(_BACKOFF) - 1)]
        logger.warning(
            "WhatsApp service exited with code %s; restarting in %ss.", code, delay
        )
        time.sleep(delay)
