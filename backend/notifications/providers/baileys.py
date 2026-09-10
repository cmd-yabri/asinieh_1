"""Client for the bundled Node/Baileys sidecar (whatsapp-service/).

The sidecar speaks WhatsApp's own multi-device protocol directly, which
means no Docker, no Postgres and no second thing for the clinic to start —
it ships inside the same install as the backend and is supervised by it.

This client only speaks HTTP to loopback. Anything about *how* WhatsApp
works lives on the Node side; anything about retries lives in the outbox.
"""

import httpx
from django.conf import settings

from .base import LinkStatus, SendResult

#: Sidecar replies that mean "this will never work" — no amount of retrying
#: turns a number that is not on WhatsApp into one that is.
PERMANENT_ERRORS = ("not_on_whatsapp", "invalid_number", "bad_request")


class BaileysProvider:
    name = "baileys"

    def _url(self, path: str) -> str:
        return f"{settings.BAILEYS_URL.rstrip('/')}{path}"

    def _headers(self) -> dict:
        return {
            "Content-Type": "application/json",
            "X-Auth-Token": settings.BAILEYS_TOKEN,
        }

    def _request(self, method: str, path: str, timeout: float = 20.0, **kw):
        return httpx.request(
            method, self._url(path), headers=self._headers(), timeout=timeout, **kw
        )

    def send_text(self, phone: str, body: str) -> SendResult:
        try:
            response = self._request("POST", "/send", json={"phone": phone, "text": body}, timeout=30.0)
        except httpx.HTTPError as exc:
            # The sidecar being unreachable is the textbook retryable case:
            # it is usually mid-restart and will be back in seconds.
            return SendResult(ok=False, detail=f"WhatsApp service unreachable: {exc}", retryable=True)

        if response.status_code == 200:
            data = response.json()
            return SendResult(ok=True, detail="Accepted by WhatsApp.", message_id=data.get("id", ""))

        detail, code = _error_of(response)
        return SendResult(
            ok=False,
            detail=detail,
            retryable=code not in PERMANENT_ERRORS,
        )

    def status(self) -> LinkStatus:
        try:
            response = self._request("GET", "/status", timeout=10.0)
        except httpx.HTTPError as exc:
            return LinkStatus(connected=False, state="offline", detail=f"WhatsApp service unreachable: {exc}")

        if response.status_code != 200:
            return LinkStatus(connected=False, state="error", detail=_error_of(response)[0])

        data = response.json()
        return LinkStatus(
            connected=data.get("state") == "open",
            state=data.get("state", "unknown"),
            detail=data.get("detail", ""),
            qr=data.get("qr", "") or "",
            pairing_code=data.get("pairingCode", "") or "",
            raw=data,
        )

    def start_link(self, phone: str = "") -> LinkStatus:
        payload = {"phone": phone} if phone else {}
        try:
            response = self._request("POST", "/link", json=payload, timeout=45.0)
        except httpx.HTTPError as exc:
            return LinkStatus(connected=False, state="offline", detail=f"WhatsApp service unreachable: {exc}")

        if response.status_code != 200:
            return LinkStatus(connected=False, state="error", detail=_error_of(response)[0])

        data = response.json()
        return LinkStatus(
            connected=data.get("state") == "open",
            state=data.get("state", "connecting"),
            detail=data.get("detail", ""),
            qr=data.get("qr", "") or "",
            pairing_code=data.get("pairingCode", "") or "",
            raw=data,
        )

    def logout(self) -> SendResult:
        try:
            response = self._request("POST", "/logout", json={}, timeout=20.0)
        except httpx.HTTPError as exc:
            return SendResult(ok=False, detail=f"WhatsApp service unreachable: {exc}")

        if response.status_code == 200:
            return SendResult(ok=True, detail="Session unlinked.")
        return SendResult(ok=False, detail=_error_of(response)[0])


def _error_of(response) -> tuple[str, str]:
    """Pull (human message, machine code) out of a sidecar error response."""
    try:
        data = response.json()
        return data.get("detail") or data.get("error") or response.text[:200], data.get("error", "")
    except ValueError:
        return f"WhatsApp service returned {response.status_code}: {response.text[:200]}", ""
