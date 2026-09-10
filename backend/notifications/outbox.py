"""Queueing and draining of outbound WhatsApp messages.

Two entry points:

  `enqueue()`   turns an intent to message someone into a durable row.
  `drain()`     hands queued rows to the gateway, one at a time, slowly.

The slowness is deliberate. The clinic sends from an ordinary WhatsApp
number through an unofficial gateway, and the thing that gets such numbers
banned is machine-gun behaviour: dozens of near-identical messages fired
back to back, at any hour. So the worker sends one message at a time with
a jittered gap, caps the hourly total, and holds everything outside the
clinic's daytime window until morning.
"""

import logging
import random
import threading
import time
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.db.models import Count
from django.utils import timezone

from .models import WhatsAppMessage
from .phone import InvalidPhoneNumber, normalise
from .providers import get_provider

logger = logging.getLogger(__name__)

#: Serialises sends within this process so the pacing gap is actually
#: observed when the poller and a manual "send now" overlap.
_send_lock = threading.Lock()


def enqueue(
    phone: str,
    message_type: str,
    body: str,
    appointment=None,
    send_after=None,
) -> WhatsAppMessage:
    """Queue a message for delivery. Never raises on a bad number.

    An unusable number is stored as an immediately-FAILED row rather than
    an exception, because the caller is usually a bulk sweep: one patient
    with a mistyped phone must not abort everyone else's reminder.
    """
    try:
        number = normalise(phone)
        invalid = ""
    except InvalidPhoneNumber as exc:
        number, invalid = str(phone or "").strip(), str(exc)

    message = WhatsAppMessage(
        phone=number,
        message_type=message_type,
        body=body,
        appointment=appointment,
        provider=settings.WHATSAPP_PROVIDER,
        next_attempt_at=send_after or timezone.now(),
    )

    if invalid:
        message.status = WhatsAppMessage.Status.FAILED
        message.last_error = invalid
        message.response_detail = invalid
    elif not body.strip():
        message.status = WhatsAppMessage.Status.FAILED
        message.last_error = "Message body is empty."
        message.response_detail = message.last_error

    message.save()
    return message


def _within_send_window(when=None) -> bool:
    """True if `when` falls inside the clinic's configured daytime window."""
    start = settings.OUTBOX_SEND_WINDOW_START
    end = settings.OUTBOX_SEND_WINDOW_END
    if start == end:
        return True  # window disabled — send around the clock
    hour = timezone.localtime(when or timezone.now()).hour
    if start < end:
        return start <= hour < end
    return hour >= start or hour < end  # window wraps past midnight


def _next_window_open(when=None):
    """The next moment the send window is open, for holding messages back."""
    now = timezone.localtime(when or timezone.now())
    candidate = now.replace(
        hour=settings.OUTBOX_SEND_WINDOW_START, minute=0, second=0, microsecond=0
    )
    if candidate <= now:
        candidate += timedelta(days=1)
    return candidate


def _hourly_quota_left() -> int:
    """How many more messages may go out in the trailing hour."""
    since = timezone.now() - timedelta(hours=1)
    used = WhatsAppMessage.objects.filter(
        sent_at__gte=since, status__in=WhatsAppMessage.ACCEPTED_STATUSES
    ).count()
    return max(0, settings.OUTBOX_MAX_PER_HOUR - used)


def _claim_next() -> WhatsAppMessage | None:
    """Atomically take the oldest due message off the queue.

    The row is flipped out of QUEUED inside a transaction before any
    network call, so two workers — or the poller racing a manual trigger —
    can never send the same message twice.
    """
    with transaction.atomic():
        message = (
            WhatsAppMessage.objects.select_for_update(skip_locked=True)
            .filter(
                status__in=WhatsAppMessage.PENDING_STATUSES,
                next_attempt_at__lte=timezone.now(),
            )
            .order_by("next_attempt_at", "id")
            .first()
        )
        if message is None:
            return None
        message.attempts += 1
        # Park it far enough out that a crash mid-send leaves it recoverable
        # rather than instantly re-claimed by the next poll.
        message.next_attempt_at = timezone.now() + timedelta(seconds=60)
        message.save(update_fields=["attempts", "next_attempt_at", "success"])
        return message


def _deliver(message: WhatsAppMessage) -> bool:
    """Attempt one send and record the outcome. Returns True if accepted."""
    provider = get_provider()
    message.provider = provider.name
    result = provider.send_text(message.phone, message.body)

    if result.ok:
        message.status = WhatsAppMessage.Status.SENT
        message.sent_at = timezone.now()
        message.provider_message_id = result.message_id
        message.response_detail = result.detail
        message.last_error = ""
        message.save()
        return True

    message.last_error = result.detail
    message.response_detail = result.detail
    if not result.retryable:
        # Nothing to be gained by trying again — fail it now so the desk
        # sees an actionable row instead of one that churns for an hour.
        message.status = WhatsAppMessage.Status.FAILED
    else:
        message.schedule_retry()
    message.save()
    return False


def drain(limit: int | None = None, pace: bool = True) -> dict:
    """Send queued messages, respecting pacing and the send window.

    Returns a small summary so both the poller and the manual trigger can
    report what actually happened.
    """
    summary = {"sent": 0, "failed": 0, "skipped": 0, "reason": ""}

    if not _within_send_window():
        # Push everything due to the start of the next window, so the
        # morning's queue is ready rather than trickling out overnight.
        held = WhatsAppMessage.objects.filter(
            status__in=WhatsAppMessage.PENDING_STATUSES,
            next_attempt_at__lte=timezone.now(),
        ).update(next_attempt_at=_next_window_open())
        summary["skipped"] = held
        summary["reason"] = "outside_send_window"
        return summary

    quota = _hourly_quota_left()
    if quota <= 0:
        summary["reason"] = "hourly_limit_reached"
        return summary

    budget = min(quota, limit) if limit else quota

    for index in range(budget):
        if not _send_lock.acquire(blocking=False):
            summary["reason"] = "another_drain_in_progress"
            break
        try:
            message = _claim_next()
            if message is None:
                break
            if _deliver(message):
                summary["sent"] += 1
            elif message.status == WhatsAppMessage.Status.FAILED:
                summary["failed"] += 1
            # Space out everything except the last send of this pass.
            if pace and index < budget - 1:
                _pace()
        finally:
            _send_lock.release()

    return summary


def _pace() -> None:
    """Wait a jittered gap so the send cadence never looks mechanical."""
    gap = settings.OUTBOX_MIN_GAP_SECONDS + random.uniform(0, settings.OUTBOX_JITTER_SECONDS)
    time.sleep(gap)


def queue_stats() -> dict:
    """Queue depth by state, for the WhatsApp page's health panel."""
    counts = dict(
        WhatsAppMessage.objects.values_list("status")
        .annotate(total=Count("id"))
        .values_list("status", "total")
    )
    return {
        "queued": counts.get(WhatsAppMessage.Status.QUEUED, 0),
        "sent": counts.get(WhatsAppMessage.Status.SENT, 0),
        "delivered": counts.get(WhatsAppMessage.Status.DELIVERED, 0)
        + counts.get(WhatsAppMessage.Status.READ, 0),
        "failed": counts.get(WhatsAppMessage.Status.FAILED, 0),
        "within_send_window": _within_send_window(),
        "hourly_quota_left": _hourly_quota_left(),
    }


def retry(message: WhatsAppMessage) -> WhatsAppMessage:
    """Put a failed message back on the queue, attempts reset."""
    message.status = WhatsAppMessage.Status.QUEUED
    message.attempts = 0
    message.next_attempt_at = timezone.now()
    message.last_error = ""
    message.save()
    return message
