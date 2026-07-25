from django.db import models


class InventoryItem(models.Model):
    class Unit(models.TextChoices):
        VIALS = "VIALS", "Vials"
        ML = "ML", "ml"
        UNITS = "UNITS", "Units"
        PIECES = "PIECES", "Pieces"

    name = models.CharField(max_length=150)
    stock_quantity = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    unit = models.CharField(max_length=10, choices=Unit.choices, default=Unit.UNITS)
    cost_price_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    cost_price_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)
    minimum_threshold = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name

    @property
    def is_low_stock(self) -> bool:
        return self.minimum_threshold > 0 and self.stock_quantity <= self.minimum_threshold
