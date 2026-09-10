import logging
import os
import sys
import threading
import time

from django.apps import AppConfig

logger = logging.getLogger(__name__)


class NotificationsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "notifications"

    def ready(self):
        if not self._should_start_background_work():
            return
        self._start_sidecar()
        self._start_scheduler()

    def _should_start_background_work(self) -> bool:
        from django.conf import settings

        if settings.REMINDER_POLL_SECONDS <= 0:
            return False
        if "pytest" in sys.modules:
            return False  # never poll or spawn processes during the test suite

        argv = sys.argv
        is_dev_server = len(argv) > 1 and argv[1] == "runserver"
        is_other_command = len(argv) > 1 and not is_dev_server
        if is_other_command:
            return False  # migrate/shell/seed_demo/etc. — one-shot, no poller

        if is_dev_server and "--noreload" not in argv and os.environ.get("RUN_MAIN") != "true":
            # This is the autoreloader's outer watcher process; the actual
            # reloaded child (RUN_MAIN=true) will start the real poller.
            return False

        return True

    def _start_sidecar(self):
        """Bring up the bundled WhatsApp service alongside the backend.

        The clinic launches one program, not two. Supervising the sidecar
        from here also means a crashed WhatsApp service comes back on its
        own instead of quietly staying dead until someone notices that no
        reminders went out.
        """
        from django.conf import settings

        if settings.WHATSAPP_PROVIDER != "baileys" or not settings.BAILEYS_AUTOSTART:
            return

        from .sidecar import supervise

        thread = threading.Thread(target=supervise, name="whatsapp-sidecar", daemon=True)
        thread.start()

    def _start_scheduler(self):
        def loop():
            from django.conf import settings

            from .outbox import drain
            from .reminders import queue_due_reminders, release_abandoned_claims

            outbox_poll = max(5, settings.OUTBOX_POLL_SECONDS)
            reminder_poll = settings.REMINDER_POLL_SECONDS
            last_reminder_sweep = 0.0

            while True:
                now = time.monotonic()
                try:
                    # The reminder sweep only needs to run every few minutes;
                    # the outbox is polled far more often so a message queued
                    # by hand goes out promptly rather than on the slow cycle.
                    if now - last_reminder_sweep >= reminder_poll:
                        last_reminder_sweep = now
                        queued = queue_due_reminders()
                        if queued:
                            logger.info("Queued %d appointment reminder(s).", queued)
                        released = release_abandoned_claims()
                        if released:
                            logger.warning(
                                "Released %d appointment(s) whose reminder could not be delivered.",
                                released,
                            )

                    result = drain()
                    if result["sent"] or result["failed"]:
                        logger.info(
                            "WhatsApp outbox: %d sent, %d failed.",
                            result["sent"],
                            result["failed"],
                        )
                except Exception:
                    logger.exception("WhatsApp background poll failed.")
                time.sleep(outbox_poll)

        thread = threading.Thread(target=loop, name="whatsapp-outbox-poller", daemon=True)
        thread.start()
