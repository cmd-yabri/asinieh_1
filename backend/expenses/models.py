from django.db import models


class Expense(models.Model):
    class Category(models.TextChoices):
        RENT = "RENT", "Rent"
        UTILITIES = "UTILITIES", "Utilities"
        SALARY = "SALARY", "Salary"
        MATERIALS = "MATERIALS", "Material Purchases"
        DOCTOR_PAYOUT = "DOCTOR_PAYOUT", "Doctor Payout"
        OTHER = "OTHER", "Others"

    category = models.CharField(max_length=20, choices=Category.choices, default=Category.OTHER)
    amount_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    amount_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)
    description = models.CharField(max_length=255, blank=True, default="")
    date = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-created_at"]

    def __str__(self):
        return f"{self.get_category_display()} — {self.date}"
