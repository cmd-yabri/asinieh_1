from django.db import models

from inventory.models import InventoryItem


class Service(models.Model):
    """A treatment offered by the clinic (e.g. Botox 1 Area, Filler 1ml)."""

    name = models.CharField(max_length=150)
    base_price_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    base_price_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class ServiceMaterial(models.Model):
    """Junction: how much of an inventory item a service consumes by default."""

    service = models.ForeignKey(
        Service,
        related_name="service_materials",
        on_delete=models.CASCADE,
    )
    inventory_item = models.ForeignKey(
        InventoryItem,
        related_name="service_links",
        on_delete=models.PROTECT,
    )
    quantity_used = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    class Meta:
        unique_together = ["service", "inventory_item"]

    def __str__(self):
        return f"{self.quantity_used} × {self.inventory_item.name} for {self.service.name}"
