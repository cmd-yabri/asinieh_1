"""The contract every WhatsApp gateway implements.

Providers are intentionally dumb: one message in, an outcome out. All the
judgement — retrying, pacing, giving up — lives in the outbox, so swapping
gateways can never change delivery guarantees.
"""

from dataclasses import dataclass, field


@dataclass
class SendResult:
    """What became of a single send attempt."""

    ok: bool
    detail: str = ""
    #: The gateway's id for the message, used to match delivery receipts.
    message_id: str = ""
    #: False when retrying cannot possibly help — an unregistered number, a
    #: malformed request. The outbox fails these immediately rather than
    #: burning six attempts on a certainty.
    retryable: bool = True


@dataclass
class LinkStatus:
    """The gateway's current relationship with the clinic's WhatsApp line."""

    connected: bool
    state: str = "unknown"
    detail: str = ""
    #: Present while the gateway is waiting to be linked.
    qr: str = ""
    pairing_code: str = ""
    raw: dict = field(default_factory=dict)


class WhatsAppProvider:
    """Base class; every method has a safe, non-raising default."""

    name = "base"

    def send_text(self, phone: str, body: str) -> SendResult:
        raise NotImplementedError

    def status(self) -> LinkStatus:
        raise NotImplementedError

    def start_link(self, phone: str = "") -> LinkStatus:
        """Begin linking. With `phone`, ask for a pairing code; without it,
        fall back to a QR code — some WhatsApp builds refuse one or the
        other, so the UI needs both routes available."""
        raise NotImplementedError

    def logout(self) -> SendResult:
        raise NotImplementedError
