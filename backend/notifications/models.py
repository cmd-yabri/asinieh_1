"""The WhatsApp outbox.

Every outbound message is a row here before it is a network call. Nothing
in the app sends synchronously: views and the reminder sweep enqueue, and
a worker thread drains the queue (see `outbox.py`). That indirection is
the whole point — a gateway that is down, restarting or mid-relink delays
delivery rather than destroying it, and the desk gets an honest queue to
look at instead of a wall of red "failed" rows nobody can act on.

`WhatsAppMessage` keeps the old `WhatsAppLog` table name and its
`success` column so existing history and the log view survive the move to
a queue; `success` is now derived from `status` on save.
"""

from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone


class WhatsAppMessage(models.Model):
    """One outbound WhatsApp message and everything that happened to it."""

    class MessageType(models.TextChoices):
        CARE_PLAN = "CARE_PLAN", "Care Plan"
        INVOICE = "INVOICE", "Invoice"
        REMINDER = "REMINDER", "Reminder"
        CUSTOM = "CUSTOM", "Custom"

    class Status(models.TextChoices):
        # Waiting for the worker (or for its retry backoff to elapse).
        QUEUED = "QUEUED", "Queued"
        # Handed to the gateway, which accepted it. Not proof of arrival:
        # only a delivery receipt moves a message past this point.
        SENT = "SENT", "Sent"
        DELIVERED = "DELIVERED", "Delivered"
        READ = "READ", "Read"
        # Retries exhausted, or rejected in a way retrying cannot fix.
        FAILED = "FAILED", "Failed"
        CANCELLED = "CANCELLED", "Cancelled"

    #: Statuses the worker will still pick up.
    PENDING_STATUSES = (Status.QUEUED,)
    #: Statuses that mean the gateway took responsibility for the message.
    ACCEPTED_STATUSES = (Status.SENT, Status.DELIVERED, Status.READ)

    phone = models.CharField(max_length=30, help_text="Bare international digits.")
    message_type = models.CharField(max_length=20, choices=MessageType.choices)
    body = models.TextField(blank=True, default="")

    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.QUEUED, db_index=True
    )
    # Kept so the existing log UI and any older rows keep working: true once
    # the gateway has accepted the message. Maintained in save().
    success = models.BooleanField(default=False)
    response_detail = models.TextField(blank=True, default="")

    attempts = models.PositiveIntegerField(default=0)
    # When the worker may next try. Also used to hold a message back until
    # the send window opens, so "not yet" and "retry later" are one concept.
    next_attempt_at = models.DateTimeField(default=timezone.now, db_index=True)
    last_error = models.TextField(blank=True, default="")

    # The gateway's own id, which is how an asynchronous delivery receipt
    # finds its way back to this row.
    provider_message_id = models.CharField(max_length=128, blank=True, default="", db_index=True)
    provider = models.CharField(max_length=20, blank=True, default="")

    # Set when a message is queued on an appointment's behalf, so a failed
    # reminder can release its claim and be picked up again next sweep.
    appointment = models.ForeignKey(
        "appointments.Appointment",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="whatsapp_messages",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    sent_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "notifications_whatsapplog"
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["status", "next_attempt_at"])]

    def __str__(self):
        return f"{self.message_type} → {self.phone} ({self.status})"

    def save(self, *args, **kwargs):
        self.success = self.status in self.ACCEPTED_STATUSES
        super().save(*args, **kwargs)

    @property
    def is_terminal(self) -> bool:
        """True once no further automatic action will be taken on this row."""
        return self.status in (
            self.Status.DELIVERED,
            self.Status.READ,
            self.Status.FAILED,
            self.Status.CANCELLED,
        )

    @property
    def wa_me_url(self) -> str:
        """Click-to-chat fallback link, or "" if the number is unusable."""
        from .phone import InvalidPhoneNumber, wa_me_url

        try:
            return wa_me_url(self.phone, self.body)
        except InvalidPhoneNumber:
            return ""

    def schedule_retry(self) -> bool:
        """Back off and requeue. Returns False once attempts are exhausted.

        Backoff is stepped rather than immediate because the failures worth
        retrying are almost always "the gateway is restarting" or "the
        session is being relinked" — minutes-scale problems where hammering
        the sidecar helps nobody.
        """
        backoff = settings.OUTBOX_BACKOFF_SECONDS
        if self.attempts >= settings.OUTBOX_MAX_ATTEMPTS:
            self.status = self.Status.FAILED
            return False

        delay = backoff[min(self.attempts - 1, len(backoff) - 1)] if self.attempts else backoff[0]
        self.status = self.Status.QUEUED
        self.next_attempt_at = timezone.now() + timedelta(seconds=delay)
        return True


# The historical name, kept so older imports and the admin keep resolving.
WhatsAppLog = WhatsAppMessage
