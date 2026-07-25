"""Financial reporting helpers.

Every figure is reported per currency; USD and SYP are never blended. Net
profit for a window is revenue minus material costs, expenses, and doctor
payouts, computed independently for each ledger.
"""

from decimal import Decimal

from django.db.models import Sum

from expenses.models import Expense
from invoices.models import Invoice

ZERO = Decimal("0.00")


def _sum(queryset, field) -> Decimal:
    return queryset.aggregate(total=Sum(field))["total"] or ZERO


def financial_summary(start_date, end_date) -> dict:
    """Aggregate revenue, costs, expenses, payouts, and net profit for a window.

    `start_date` and `end_date` are inclusive `date` objects.
    """
    invoices = Invoice.objects.filter(created_at__date__gte=start_date, created_at__date__lte=end_date)
    expenses = Expense.objects.filter(date__gte=start_date, date__lte=end_date)

    revenue_usd = _sum(invoices, "paid_usd")
    revenue_syp = _sum(invoices, "paid_syp")
    material_cost_usd = _sum(invoices, "material_cost_usd")
    material_cost_syp = _sum(invoices, "material_cost_syp")
    doctor_payouts_usd = _sum(invoices, "doctor_commission_usd")
    doctor_payouts_syp = _sum(invoices, "doctor_commission_syp")
    expenses_usd = _sum(expenses, "amount_usd")
    expenses_syp = _sum(expenses, "amount_syp")

    return {
        "start": start_date,
        "end": end_date,
        "revenue_usd": revenue_usd,
        "revenue_syp": revenue_syp,
        "material_cost_usd": material_cost_usd,
        "material_cost_syp": material_cost_syp,
        "expenses_usd": expenses_usd,
        "expenses_syp": expenses_syp,
        "doctor_payouts_usd": doctor_payouts_usd,
        "doctor_payouts_syp": doctor_payouts_syp,
        "net_profit_usd": revenue_usd - material_cost_usd - expenses_usd - doctor_payouts_usd,
        "net_profit_syp": revenue_syp - material_cost_syp - expenses_syp - doctor_payouts_syp,
    }
