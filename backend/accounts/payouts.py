"""Doctor commission accrual vs. payout tracking."""

from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from .models import Doctor, DoctorPayout

ZERO = Decimal("0.00")


def doctor_payout_summary() -> list:
    """Per-doctor accrued commission, amount paid out, and remaining owed."""
    from cases.models import Case

    rows = []
    for doctor in Doctor.objects.all():
        accrued_usd = ZERO
        accrued_syp = ZERO
        for case in doctor.cases.select_related("doctor").prefetch_related("payments"):
            if case.status == Case.Status.CANCELLED:
                continue
            accrued_usd += case.commission_usd
            accrued_syp += case.commission_syp

        paid_usd = ZERO
        paid_syp = ZERO
        for payout in doctor.payouts.all():
            paid_usd += payout.amount_usd
            paid_syp += payout.amount_syp

        rows.append(
            {
                "doctor_id": doctor.id,
                "doctor_name": doctor.name,
                "is_active": doctor.is_active,
                "accrued_usd": accrued_usd,
                "accrued_syp": accrued_syp,
                "paid_usd": paid_usd,
                "paid_syp": paid_syp,
                "owed_usd": max(accrued_usd - paid_usd, ZERO),
                "owed_syp": max(accrued_syp - paid_syp, ZERO),
            }
        )
    return rows


class PayDoctorSerializer(serializers.Serializer):
    """Pays a doctor: creates a DOCTOR_PAYOUT expense and a payout record."""

    amount_usd = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0, default=0)
    amount_syp = serializers.DecimalField(max_digits=16, decimal_places=2, min_value=0, default=0)
    paid_on = serializers.DateField(required=False)
    note = serializers.CharField(required=False, allow_blank=True, default="")

    def validate(self, attrs):
        if Decimal(attrs.get("amount_usd") or 0) <= 0 and Decimal(attrs.get("amount_syp") or 0) <= 0:
            raise serializers.ValidationError("Enter a payout amount in at least one currency.")
        return attrs

    @transaction.atomic
    def save(self, doctor):
        from expenses.models import Expense

        # The clinic's date, so a payout lands in the same day the dashboard
        # and reports count it in.
        when = self.validated_data.get("paid_on") or timezone.localdate()
        amount_usd = self.validated_data.get("amount_usd") or ZERO
        amount_syp = self.validated_data.get("amount_syp") or ZERO
        note = self.validated_data.get("note", "")

        expense = Expense.objects.create(
            category=Expense.Category.DOCTOR_PAYOUT,
            amount_usd=amount_usd,
            amount_syp=amount_syp,
            description=note or f"Payout to {doctor.name}",
            date=when,
        )
        return DoctorPayout.objects.create(
            doctor=doctor,
            amount_usd=amount_usd,
            amount_syp=amount_syp,
            paid_on=when,
            expense=expense,
            note=note,
        )
