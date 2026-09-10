"""Client for a self-hosted Evolution API container.

Retained as an alternative to the bundled sidecar for anyone already
running the container. Note the deliberate change from the original
implementation: `start_link` no longer logs the instance out when a
pairing code fails to appear. That "self-healing" retry could not tell
"stuck half-linked" apart from "already linked and working", and in the
latter case it unlinked the clinic's live WhatsApp line.
"""

import httpx
from django.conf import settings

from .base import LinkStatus, SendResult


class EvolutionProvider:
    name = "evolution"

    def _url(self, path: str) -> str:
        return f"{settings.EVOLUTION_API_URL.rstrip('/')}{path}"

    def _headers(self) -> dict:
        headers = {"Content-Type": "application/json"}
        if settings.EVOLUTION_API_KEY:
            headers["apikey"] = settings.EVOLUTION_API_KEY
        return headers

    @property
    def _instance(self) -> str:
        return settings.EVOLUTION_INSTANCE

    def send_text(self, phone: str, body: str) -> SendResult:
        try:
            response = httpx.post(
                self._url(f"/message/sendText/{self._instance}"),
                json={"number": phone, "text": body},
                headers=self._headers(),
                timeout=30.0,
            )
        except httpx.HTTPError as exc:
            return SendResult(ok=False, detail=f"Evolution API unreachable: {exc}")

        if response.status_code in (200, 201):
            message_id = ""
            try:
                message_id = (response.json().get("key") or {}).get("id", "")
            except ValueError:
                pass
            return SendResult(ok=True, detail="Accepted by Evolution API.", message_id=message_id)

        # 400 here is nearly always an unreachable/invalid number rather
        # than a transient fault, so don't spend retries on it.
        return SendResult(
            ok=False,
            detail=f"Evolution API returned {response.status_code}: {response.text[:200]}",
            retryable=response.status_code != 400,
        )

    def status(self) -> LinkStatus:
        try:
            response = httpx.get(
                self._url(f"/instance/connectionState/{self._instance}"),
                headers=self._headers(),
                timeout=10.0,
            )
        except httpx.HTTPError as exc:
            return LinkStatus(connected=False, state="offline", detail=f"Evolution API unreachable: {exc}")

        if response.status_code == 404:
            return LinkStatus(
                connected=False,
                state="missing",
                detail=f"Instance '{self._instance}' does not exist yet — create it before linking.",
            )
        if response.status_code != 200:
            return LinkStatus(
                connected=False,
                state="error",
                detail=f"Evolution API returned {response.status_code}: {response.text[:200]}",
            )

        data = response.json()
        state = (data.get("instance") or {}).get("state") or data.get("state") or "unknown"
        return LinkStatus(connected=state == "open", state=state, raw=data)

    def ensure_instance(self) -> SendResult:
        """Create the instance if it is missing.

        The original setup left this to a hand-run curl command from the
        compose file's header comment; skipping it made every call 404 with
        no hint as to why.
        """
        if self.status().state != "missing":
            return SendResult(ok=True, detail="Instance already exists.")

        try:
            response = httpx.post(
                self._url("/instance/create"),
                json={
                    "instanceName": self._instance,
                    "qrcode": True,
                    "integration": "WHATSAPP-BAILEYS",
                },
                headers=self._headers(),
                timeout=30.0,
            )
        except httpx.HTTPError as exc:
            return SendResult(ok=False, detail=f"Evolution API unreachable: {exc}")

        if response.status_code in (200, 201):
            return SendResult(ok=True, detail="Instance created.")
        return SendResult(
            ok=False, detail=f"Could not create instance: {response.text[:200]}"
        )

    def start_link(self, phone: str = "") -> LinkStatus:
        created = self.ensure_instance()
        if not created.ok:
            return LinkStatus(connected=False, state="error", detail=created.detail)

        params = {"number": phone} if phone else {}
        try:
            response = httpx.get(
                self._url(f"/instance/connect/{self._instance}"),
                params=params,
                headers=self._headers(),
                timeout=45.0,
            )
        except httpx.HTTPError as exc:
            return LinkStatus(connected=False, state="offline", detail=f"Evolution API unreachable: {exc}")

        if response.status_code != 200:
            return LinkStatus(
                connected=False,
                state="error",
                detail=f"Evolution API returned {response.status_code}: {response.text[:200]}",
            )

        data = response.json()
        pairing_code = data.get("pairingCode") or ""
        qr = data.get("code") or data.get("base64") or ""

        if not pairing_code and not qr:
            # Almost always means the instance is already linked. Say so,
            # rather than resetting a session that is working fine.
            current = self.status()
            if current.connected:
                return LinkStatus(
                    connected=True,
                    state="open",
                    detail="Already linked. Unlink first if you want to connect a different number.",
                )
            return LinkStatus(
                connected=False, state="error", detail="Evolution API returned no pairing code or QR."
            )

        return LinkStatus(
            connected=False, state="connecting", pairing_code=pairing_code, qr=qr, raw=data
        )

    def logout(self) -> SendResult:
        try:
            response = httpx.delete(
                self._url(f"/instance/logout/{self._instance}"),
                headers=self._headers(),
                timeout=20.0,
            )
        except httpx.HTTPError as exc:
            return SendResult(ok=False, detail=f"Evolution API unreachable: {exc}")

        if response.status_code == 200:
            return SendResult(ok=True, detail="Instance logged out.")
        return SendResult(ok=False, detail=f"Evolution API returned {response.status_code}.")
