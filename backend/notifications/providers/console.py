"""A provider that logs instead of sending.

Used by the test suite and by `CLINIC_WHATSAPP_PROVIDER=console` for dry
runs, so the full enqueue → drain → receipt path can be exercised on a
machine with no gateway and no linked phone.
"""

import logging

from .base import LinkStatus, SendResult

logger = logging.getLogger(__name__)


class ConsoleProvider:
    name = "console"

    def send_text(self, phone: str, body: str) -> SendResult:
        logger.info("[whatsapp:console] → %s: %s", phone, body.replace("\n", " | ")[:200])
        return SendResult(ok=True, detail="Logged to console (no gateway).", message_id="")

    def status(self) -> LinkStatus:
        return LinkStatus(connected=True, state="open", detail="Console provider — always available.")

    def start_link(self, phone: str = "") -> LinkStatus:
        return LinkStatus(connected=True, state="open", detail="Console provider needs no linking.")

    def logout(self) -> SendResult:
        return SendResult(ok=True, detail="Console provider has no session.")
