from django.db import models

# Dual-currency VIP thresholds. Either currency qualifying is enough to
# promote a patient to the tier (spend is measured on parallel ledgers).
VIP_THRESHOLDS = [
    ("ELITE", 5000, 75_000_000),
    ("GOLD", 2000, 30_000_000),
    ("SILVER", 500, 7_500_000),
]


class Patient(models.Model):
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=30, help_text="Include the country code, e.g. +963...")
    medical_history = models.TextField(blank=True, default="")
    allergy_warnings = models.TextField(blank=True, default="")

    # Cached lifetime spend, updated inside the atomic checkout transaction.
    total_paid_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total_paid_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["full_name"]

    def __str__(self):
        return self.full_name

    @property
    def vip_tier(self) -> str:
        """Derive the VIP tier from cumulative spend across either currency."""
        for tier, usd_min, syp_min in VIP_THRESHOLDS:
            if self.total_paid_usd > usd_min or self.total_paid_syp > syp_min:
                return tier
        return "BRONZE"
