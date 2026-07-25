from django.db import models


class WhatsAppLog(models.Model):
    """A record of every WhatsApp message the backend attempted to send."""

    class MessageType(models.TextChoices):
        CARE_PLAN = "CARE_PLAN", "Care Plan"
        INVOICE = "INVOICE", "Invoice"
        REMINDER = "REMINDER", "Reminder"
        CUSTOM = "CUSTOM", "Custom"

    phone = models.CharField(max_length=30)
    message_type = models.CharField(max_length=20, choices=MessageType.choices)
    body = models.TextField(blank=True, default="")
    success = models.BooleanField(default=False)
    response_detail = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        state = "ok" if self.success else "failed"
        return f"{self.message_type} → {self.phone} ({state})"
