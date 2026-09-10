"""Cash-box balance + movement helpers.

Each currency box: balance = opening + Σ payments in − Σ expenses out.
Doctor payouts are recorded as expenses, so they are already counted in the
expense total (no double subtraction).
"""

from decimal import Decimal

from django.db.models import Sum

from cases.models import Payment
from expenses.models import Expense

from .models import CashBox

ZERO = Decimal("0.00")

# Which model field holds each currency's amount.
_PAYMENT_FIELD = {"USD": "amount_usd", "SYP": "amount_syp"}
_EXPENSE_FIELD = {"USD": "amount_usd", "SYP": "amount_syp"}


def _sum(queryset, field):
    return queryset.aggregate(total=Sum(field))["total"] or ZERO


def box_balances() -> list:
    """Return both boxes with opening, in, out, and current balance."""
    result = []
    for currency in ("USD", "SYP"):
        box, _ = CashBox.objects.get_or_create(currency=currency)
        received = _sum(Payment.objects.all(), _PAYMENT_FIELD[currency])
        paid_out = _sum(Expense.objects.all(), _EXPENSE_FIELD[currency])
        result.append(
            {
                "currency": currency,
                "opening_balance": box.opening_balance,
                "received": received,
                "paid_out": paid_out,
                "balance": box.opening_balance + received - paid_out,
            }
        )
    return result


def recent_movements(currency: str, limit: int = 25) -> list:
    """Merge payments (in) and expenses (out) for one currency, newest first."""
    field_pay = _PAYMENT_FIELD[currency]
    field_exp = _EXPENSE_FIELD[currency]

    movements = []
    for payment in Payment.objects.select_related("case__patient").order_by("-paid_on", "-id")[:limit]:
        amount = getattr(payment, field_pay)
        if amount and amount > 0:
            movements.append(
                {
                    "date": payment.paid_on,
                    "direction": "IN",
                    "amount": amount,
                    "label": f"Payment — {payment.case.patient.full_name}",
                }
            )
    for expense in Expense.objects.order_by("-date", "-id")[:limit]:
        amount = getattr(expense, field_exp)
        if amount and amount > 0:
            movements.append(
                {
                    "date": expense.date,
                    "direction": "OUT",
                    "amount": amount,
                    "label": f"{expense.get_category_display()} — {expense.description or 'expense'}",
                }
            )
    movements.sort(key=lambda m: str(m["date"]), reverse=True)
    return movements[:limit]
