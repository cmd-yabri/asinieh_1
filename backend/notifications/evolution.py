"""Thin client for the self-hosted Evolution API WhatsApp gateway.

Kept deliberately small: it POSTs a text message to the local Evolution
container and reports success/failure. Network errors never raise out of
here — the caller logs the attempt regardless of delivery.
"""

import httpx
from django.conf import settings


def send_text(phone: str, message: str) -> tuple[bool, str]:
    """Send a plain-text WhatsApp message. Returns (success, detail)."""
    url = f"{settings.EVOLUTION_API_URL.rstrip('/')}/message/sendText/{settings.EVOLUTION_INSTANCE}"
    headers = {"Content-Type": "application/json"}
    if settings.EVOLUTION_API_KEY:
        headers["apikey"] = settings.EVOLUTION_API_KEY

    payload = {"number": phone, "text": message}

    try:
        response = httpx.post(url, json=payload, headers=headers, timeout=10.0)
    except httpx.HTTPError as exc:
        return False, f"Evolution API unreachable: {exc}"

    if response.status_code in (200, 201):
        return True, "Message accepted by Evolution API."
    return False, f"Evolution API returned {response.status_code}: {response.text[:200]}"
