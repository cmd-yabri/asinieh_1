from django.db import models

from inventory.models import InventoryItem


class Service(models.Model):
    """A treatment offered by the clinic (e.g. Botox 1 Area, Filler 1ml).

    Pricing has three parts, per currency:
      * material cost  — auto-summed from the linked inventory items (see below)
      * base cost      — manual labour/overhead the clinic spends per treatment
      * selling price  — what the patient is charged
    Total cost = material + base; margin = selling − total cost.
    """

    name = models.CharField(max_length=150)

    # Manual cost the clinic incurs beyond materials (labour, overhead).
    base_cost_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    base_cost_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)

    # What the patient pays for this treatment.
    selling_price_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    selling_price_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name

    @property
    def material_cost_usd(self):
        return sum(
            (link.quantity_used * link.inventory_item.cost_price_usd for link in self.service_materials.all()),
            0,
        )

    @property
    def material_cost_syp(self):
        return sum(
            (link.quantity_used * link.inventory_item.cost_price_syp for link in self.service_materials.all()),
            0,
        )

    @property
    def total_cost_usd(self):
        return self.base_cost_usd + self.material_cost_usd

    @property
    def total_cost_syp(self):
        return self.base_cost_syp + self.material_cost_syp

    @property
    def margin_usd(self):
        return self.selling_price_usd - self.total_cost_usd

    @property
    def margin_syp(self):
        return self.selling_price_syp - self.total_cost_syp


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
