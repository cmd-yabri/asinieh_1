"""Phone-number normalisation for WhatsApp delivery.

WhatsApp addresses a contact by a bare international number with no `+`,
no spaces and no leading zero (``963980549953``). Patients, though, get
typed into the desk software however the receptionist happens to write
them — ``+963 980 549 953``, ``0980549953``, ``00963980549953``. Sending
any of those verbatim resolves to the wrong JID or to nothing at all, and
because the gateway still returns "queued" the failure is invisible.

`normalise()` is therefore the single funnel every outbound number passes
through, and it is deliberately strict: a number it cannot confidently
turn into an international one raises rather than guessing, so the problem
surfaces at enqueue time instead of as a message that silently never lands.
"""

import re

from django.conf import settings


class InvalidPhoneNumber(ValueError):
    """Raised when a number cannot be resolved to an international form."""


def normalise(raw: str) -> str:
    """Return `raw` as bare international digits, e.g. ``963980549953``.

    Accepts the four shapes that actually turn up in clinic records:
    already-international (``+963…`` / ``00963…`` / ``963…``), and national
    with a trunk zero (``0980…``), which is expanded using
    ``WHATSAPP_DEFAULT_COUNTRY_CODE``.
    """
    if raw is None:
        raise InvalidPhoneNumber("No phone number provided.")

    # Keep a leading "+" as an explicit "this is already international"
    # marker, then reduce everything else to digits.
    text = str(raw).strip()
    had_plus = text.startswith("+")
    digits = re.sub(r"\D", "", text)

    if not digits:
        raise InvalidPhoneNumber(f"'{raw}' contains no digits.")

    country = re.sub(r"\D", "", str(settings.WHATSAPP_DEFAULT_COUNTRY_CODE))

    if had_plus:
        pass  # already international; digits are final
    elif digits.startswith("00"):
        digits = digits[2:]  # international access prefix
    elif digits.startswith("0"):
        # National format with a trunk zero — swap it for the country code.
        digits = country + digits.lstrip("0")
    elif country and digits.startswith(country):
        pass  # written internationally but without any prefix
    else:
        # A bare local number with no trunk zero. Only safe to expand when
        # it is too short to be international in its own right.
        if len(digits) <= 10:
            digits = country + digits

    if not 8 <= len(digits) <= 15:  # E.164 allows at most 15 digits
        raise InvalidPhoneNumber(
            f"'{raw}' does not look like a valid international number."
        )

    return digits


def is_valid(raw: str) -> bool:
    """Non-raising companion to `normalise()`, for serializer validation."""
    try:
        normalise(raw)
    except InvalidPhoneNumber:
        return False
    return True


def wa_me_url(raw: str, body: str = "") -> str:
    """Build a click-to-chat link that opens WhatsApp with `body` pre-filled.

    This is the zero-infrastructure delivery path: it needs no gateway, no
    linked session and carries no ban risk, so it stays available as a
    manual fallback whenever the gateway is down.
    """
    from urllib.parse import quote

    url = f"https://wa.me/{normalise(raw)}"
    if body:
        url += f"?text={quote(body)}"
    return url
