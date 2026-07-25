from django.db import models

from accounts.models import Doctor
from inventory.models import InventoryItem
from patients.models import Patient
from services.models import Service


class Invoice(models.Model):
    """A completed visit/checkout. USD and SYP stay on parallel ledgers."""

    class PaymentStatus(models.TextChoices):
        PAID = "PAID", "Paid"
        PARTIAL = "PARTIAL", "Partial"
        UNPAID = "UNPAID", "Unpaid"

    patient = models.ForeignKey(Patient, related_name="invoices", on_delete=models.PROTECT)
    doctor = models.ForeignKey(Doctor, related_name="invoices", on_delete=models.PROTECT)

    created_at = models.DateTimeField(auto_now_add=True)

    paid_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    paid_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)

    material_cost_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    material_cost_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)

    doctor_commission_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    doctor_commission_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)

    payment_status = models.CharField(
        max_length=10,
        choices=PaymentStatus.choices,
        default=PaymentStatus.PAID,
    )
    notes = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Invoice #{self.pk} — {self.patient.full_name}"


class InvoiceService(models.Model):
    """A treatment line on an invoice, with prices snapshotted at checkout."""

    invoice = models.ForeignKey(Invoice, related_name="services", on_delete=models.CASCADE)
    service = models.ForeignKey(Service, on_delete=models.PROTECT)
    service_name = models.CharField(max_length=150)
    quantity = models.DecimalField(max_digits=10, decimal_places=2, default=1)
    unit_price_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    unit_price_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)

    def __str__(self):
        return f"{self.quantity} × {self.service_name}"


class InvoiceMaterial(models.Model):
    """An inventory item consumed by an invoice, deducted from stock at checkout."""

    invoice = models.ForeignKey(Invoice, related_name="materials", on_delete=models.CASCADE)
    inventory_item = models.ForeignKey(InventoryItem, on_delete=models.PROTECT)
    item_name = models.CharField(max_length=150)
    quantity_used = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    def __str__(self):
        return f"{self.quantity_used} × {self.item_name}"
