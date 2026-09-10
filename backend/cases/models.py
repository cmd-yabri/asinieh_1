from django.db import models

from accounts.models import Doctor
from common.money import ZERO, commission
from patients.models import Patient
from services.models import Service


class Case(models.Model):
    """A treatment case: the unit patients are billed on.

    A case groups the treatments (items), appointments, and payments for one
    course of treatment. It carries ONE agreed total (defaulted from the
    treatments' selling prices, editable) minus a flat discount. Payments post
    against it over time; the balance is what the patient still owes.
    """

    class Status(models.TextChoices):
        OPEN = "OPEN", "Open"
        CLOSED = "CLOSED", "Closed"
        CANCELLED = "CANCELLED", "Cancelled"

    patient = models.ForeignKey(Patient, related_name="cases", on_delete=models.PROTECT)
    doctor = models.ForeignKey(
        Doctor, related_name="cases", null=True, blank=True, on_delete=models.PROTECT
    )
    title = models.CharField(max_length=150)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN)

    # Agreed price (defaults from item selling prices, then editable) and a flat
    # discount expressed as an absolute amount per currency — never a percentage.
    total_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)
    discount_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    discount_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)

    # Snapshot of material cost consumed by this case (drives profit/commission).
    material_cost_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    material_cost_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)

    notes = models.TextField(blank=True, default="")
    # True once this case's materials have been put back on the shelf. Opening
    # a case deducts stock; cancelling it must give that stock back, because
    # the treatment never happened. The flag makes the return idempotent, so
    # cancelling twice (or re-saving a cancelled case) can't inflate stock.
    materials_returned = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Case #{self.pk} — {self.patient.full_name}: {self.title}"

    # --- money (per currency, never blended) ---------------------------

    @property
    def net_total_usd(self):
        return max(self.total_usd - self.discount_usd, ZERO)

    @property
    def net_total_syp(self):
        return max(self.total_syp - self.discount_syp, ZERO)

    def _paid(self, field):
        return self.payments.aggregate(total=models.Sum(field))["total"] or ZERO

    @property
    def paid_usd(self):
        return self._paid("amount_usd")

    @property
    def paid_syp(self):
        return self._paid("amount_syp")

    @property
    def balance_usd(self):
        return max(self.net_total_usd - self.paid_usd, ZERO)

    @property
    def balance_syp(self):
        return max(self.net_total_syp - self.paid_syp, ZERO)

    @property
    def payment_status(self) -> str:
        fully_paid = self.paid_usd >= self.net_total_usd and self.paid_syp >= self.net_total_syp
        nothing_paid = self.paid_usd <= ZERO and self.paid_syp <= ZERO
        if fully_paid:
            return "PAID"
        if nothing_paid:
            return "UNPAID"
        return "PARTIAL"

    # --- doctor commission (per currency) ------------------------------
    #
    # Commission follows the cash, not the invoice: the centre is paid
    # first, recovers the materials it bought, and only the surplus is
    # shared with the doctor. So a case the patient has not paid for
    # accrues nothing, and a partly-paid case accrues only on what has
    # actually come in. Whatever has accrued but not yet been paid out
    # shows on the doctor's account as owed (see accounts/payouts.py).
    #
    # The practical effect is that the clinic never owes a doctor money it
    # has not itself received — which is what stops a payout run from
    # draining a cash box against invoices that are still outstanding.

    @property
    def commission_usd(self):
        percent = self.doctor.commission_percent if self.doctor else 0
        return commission(self.paid_usd, self.material_cost_usd, percent)

    @property
    def commission_syp(self):
        percent = self.doctor.commission_percent if self.doctor else 0
        return commission(self.paid_syp, self.material_cost_syp, percent)


class CaseItem(models.Model):
    """A treatment line on a case, with cost/selling snapshotted when added."""

    case = models.ForeignKey(Case, related_name="items", on_delete=models.CASCADE)
    service = models.ForeignKey(Service, on_delete=models.PROTECT)
    service_name = models.CharField(max_length=150)
    quantity = models.DecimalField(max_digits=10, decimal_places=2, default=1)

    unit_selling_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    unit_selling_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)
    # Snapshot of cost (base + material) for this whole line.
    cost_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    cost_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)

    def __str__(self):
        return f"{self.quantity} × {self.service_name}"


class CaseMaterial(models.Model):
    """An inventory item deducted from stock for a case, snapshotted at add time."""

    case = models.ForeignKey(Case, related_name="materials", on_delete=models.CASCADE)
    inventory_item = models.ForeignKey("inventory.InventoryItem", on_delete=models.PROTECT)
    item_name = models.CharField(max_length=150)
    quantity_used = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    def __str__(self):
        return f"{self.quantity_used} × {self.item_name}"


class Payment(models.Model):
    """A dated payment posted against a case. Feeds the cash boxes and VIP spend."""

    case = models.ForeignKey(Case, related_name="payments", on_delete=models.CASCADE)
    amount_usd = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    amount_syp = models.DecimalField(max_digits=16, decimal_places=2, default=0)
    paid_on = models.DateField(help_text="The day the money was actually received.")
    note = models.CharField(max_length=255, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-paid_on", "-created_at"]

    def __str__(self):
        return f"Payment on {self.paid_on} for case #{self.case_id}"
