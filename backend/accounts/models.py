from django.contrib.auth.models import AbstractUser
from django.db import models


class CustomUser(AbstractUser):
    """Application user with a coarse ADMIN / RECEPTIONIST role."""

    class Role(models.TextChoices):
        ADMIN = "ADMIN", "Admin"
        RECEPTIONIST = "RECEPTIONIST", "Receptionist"

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.RECEPTIONIST,
    )

    def __str__(self):
        return f"{self.username} ({self.role})"


class Doctor(models.Model):
    """A clinician who performs treatments and earns a profit-based commission."""

    name = models.CharField(max_length=120)
    commission_percent = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=0,
        help_text="Percentage of profit (revenue − material cost) paid to the doctor.",
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class DoctorPayout(models.Model):
    """A commission payment made to a doctor.

    Each payout also creates a DOCTOR_PAYOUT expense, so it flows out of the
    matching cash box automatically. 'Owed' is the doctor's accrued case
    commission minus everything already paid out here.
    """

    doctor = models.ForeignKey(Doctor, related_name="payouts", on_delete=models.PROTECT)
    amount_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    amount_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)
    paid_on = models.DateField()
    expense = models.ForeignKey(
        "expenses.Expense", null=True, blank=True, on_delete=models.SET_NULL, related_name="doctor_payout"
    )
    note = models.CharField(max_length=255, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-paid_on", "-created_at"]

    def __str__(self):
        return f"Payout to {self.doctor.name} on {self.paid_on}"
