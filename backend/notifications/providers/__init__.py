"""Provider registry — resolves CLINIC_WHATSAPP_PROVIDER to a client."""

from functools import lru_cache

from django.conf import settings

from .base import LinkStatus, SendResult, WhatsAppProvider
from .baileys import BaileysProvider
from .console import ConsoleProvider
from .evolution import EvolutionProvider

PROVIDERS = {
    "baileys": BaileysProvider,
    "evolution": EvolutionProvider,
    "console": ConsoleProvider,
}

__all__ = ["LinkStatus", "SendResult", "WhatsAppProvider", "PROVIDERS", "get_provider"]


@lru_cache(maxsize=None)
def _cached(name: str):
    return PROVIDERS[name]()


def get_provider(name: str | None = None):
    """Return the configured provider, falling back to the sidecar."""
    name = (name or settings.WHATSAPP_PROVIDER or "baileys").lower()
    if name not in PROVIDERS:
        raise ValueError(
            f"Unknown WhatsApp provider '{name}'. Choose one of: {', '.join(PROVIDERS)}."
        )
    return _cached(name)
