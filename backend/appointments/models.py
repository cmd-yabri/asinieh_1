from django.db import models

from accounts.models import Doctor
from patients.models import Patient
from services.models import Service


class Appointment(models.Model):
    class Status(models.TextChoices):
        SCHEDULED = "SCHEDULED", "Scheduled"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"

    patient = models.ForeignKey(Patient, related_name="appointments", on_delete=models.CASCADE)
    doctor = models.ForeignKey(Doctor, related_name="appointments", on_delete=models.PROTECT)
    service = models.ForeignKey(
        Service, null=True, blank=True, on_delete=models.SET_NULL, related_name="appointments"
    )
    scheduled_at = models.DateTimeField()
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.SCHEDULED)
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["scheduled_at"]

    def __str__(self):
        return f"{self.patient.full_name} @ {self.scheduled_at:%Y-%m-%d %H:%M}"
