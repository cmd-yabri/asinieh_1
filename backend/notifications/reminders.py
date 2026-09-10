"""Automatic WhatsApp appointment reminders.

`queue_due_reminders()` finds every SCHEDULED appointment landing within
the next `REMINDER_HOURS_BEFORE` hours that hasn't been reminded yet and
puts a reminder on the outbox. It is called both by a background poller
(see notifications/apps.py) and by the manual "Send due reminders" action,
so it must be safe to call repeatedly without double-sending.

Note what changed here, because it was losing reminders: the sweep used to
mark an appointment as reminded and *then* try to send it, so any send that
failed — gateway restarting, session relinking — left the appointment
permanently flagged and the reminder never went out. Now the claim and the
queue row are written in one transaction, and delivery is the outbox's
problem. Claiming still happens up front (so a second sweep can't duplicate
it), but the claim now means "a reminder exists for this appointment"
rather than "a reminder definitely reached the patient", and the outbox
keeps retrying until it does.
"""

from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from appointments.models import Appointment

from .models import WhatsAppMessage
from .outbox import enqueue


def _reminder_body(appointment) -> str:
    patient = appointment.patient
    when = timezone.localtime(appointment.scheduled_at).strftime("%A %d %B at %H:%M")
    if appointment.case:
        treatment = appointment.case.title
    elif appointment.service:
        treatment = appointment.service.name
    else:
        treatment = "your appointment"
    return (
        f"Hello {patient.full_name}, this is a reminder for {treatment} "
        f"on {when}. We look forward to seeing you."
    )


def queue_due_reminders(hours_before: float | None = None) -> int:
    """Queue a reminder for every due, not-yet-reminded appointment.

    Returns how many reminders were queued. Delivery happens later, in the
    outbox worker, at a paced rate.
    """
    hours_before = settings.REMINDER_HOURS_BEFORE if hours_before is None else hours_before
    now = timezone.now()
    window_end = now + timedelta(hours=hours_before)

    due = Appointment.objects.filter(
        status=Appointment.Status.SCHEDULED,
        reminder_sent_at__isnull=True,
        scheduled_at__gt=now,
        scheduled_at__lte=window_end,
    ).select_related("patient", "service", "case")

    queued = 0
    for appointment in due:
        with transaction.atomic():
            # Atomic claim: only the caller that flips NULL -> now proceeds,
            # and the queue row it creates commits with the claim, so the
            # two can never disagree about whether a reminder exists.
            claimed = Appointment.objects.filter(
                pk=appointment.pk, reminder_sent_at__isnull=True
            ).update(reminder_sent_at=now)
            if not claimed:
                continue

            enqueue(
                phone=appointment.patient.phone,
                message_type=WhatsAppMessage.MessageType.REMINDER,
                body=_reminder_body(appointment),
                appointment=appointment,
            )
            queued += 1

    return queued


def release_abandoned_claims() -> int:
    """Un-claim appointments whose reminder ultimately failed to send.

    A permanently-failed reminder should not leave the appointment looking
    reminded — the desk needs it to reappear so somebody can chase it (or
    fix the patient's number and let the next sweep pick it up).
    """
    failed = WhatsAppMessage.objects.filter(
        status=WhatsAppMessage.Status.FAILED,
        appointment__isnull=False,
        appointment__reminder_sent_at__isnull=False,
        appointment__status=Appointment.Status.SCHEDULED,
        appointment__scheduled_at__gt=timezone.now(),
    ).select_related("appointment")

    released = 0
    for message in failed:
        # Only release when no other attempt for this appointment is still
        # in flight, or we would queue a duplicate alongside a live message.
        others_live = (
            WhatsAppMessage.objects.filter(appointment_id=message.appointment_id)
            .exclude(pk=message.pk)
            .exclude(status=WhatsAppMessage.Status.FAILED)
            .exists()
        )
        if others_live:
            continue
        Appointment.objects.filter(pk=message.appointment_id).update(reminder_sent_at=None)
        # Detach so this row can't release the same claim on every sweep.
        WhatsAppMessage.objects.filter(pk=message.pk).update(appointment=None)
        released += 1

    return released


def send_due_reminders(hours_before: float | None = None) -> int:
    """Backwards-compatible alias for `queue_due_reminders()`."""
    return queue_due_reminders(hours_before)
