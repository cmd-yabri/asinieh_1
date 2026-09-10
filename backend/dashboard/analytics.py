"""Financial reporting helpers (cash-based, dual-currency).

Every figure is per currency; USD and SYP are never blended. The report is
built from real cash movements:

  * revenue     = payments actually received (by payment date)
  * expenses    = everything paid out, including material purchases and the
                  DOCTOR_PAYOUT expenses created when doctors are paid
  * net profit  = revenue − expenses   (cash-based; no double counting)

Alongside those, informational accrual metrics are provided for margin
analysis: material cost of cases opened in the window, discounts given, and
doctor commission accrued.
"""

from decimal import Decimal

from django.db.models import Sum

from accounts.models import DoctorPayout
from cases.models import Case, Payment
from expenses.models import Expense

ZERO = Decimal("0.00")


def _sum(queryset, field) -> Decimal:
    return queryset.aggregate(total=Sum(field))["total"] or ZERO


def financial_summary(start_date, end_date) -> dict:
    """Aggregate the dual-currency P&L for an inclusive date window."""
    payments = Payment.objects.filter(paid_on__gte=start_date, paid_on__lte=end_date)
    expenses = Expense.objects.filter(date__gte=start_date, date__lte=end_date)
    payouts = DoctorPayout.objects.filter(paid_on__gte=start_date, paid_on__lte=end_date)
    cases = Case.objects.filter(created_at__date__gte=start_date, created_at__date__lte=end_date)

    revenue_usd = _sum(payments, "amount_usd")
    revenue_syp = _sum(payments, "amount_syp")
    expenses_usd = _sum(expenses, "amount_usd")
    expenses_syp = _sum(expenses, "amount_syp")
    payouts_usd = _sum(payouts, "amount_usd")
    payouts_syp = _sum(payouts, "amount_syp")
    material_cost_usd = _sum(cases, "material_cost_usd")
    material_cost_syp = _sum(cases, "material_cost_syp")
    discount_usd = _sum(cases, "discount_usd")
    discount_syp = _sum(cases, "discount_syp")

    return {
        "start": start_date,
        "end": end_date,
        "revenue_usd": revenue_usd,
        "revenue_syp": revenue_syp,
        "expenses_usd": expenses_usd,
        "expenses_syp": expenses_syp,
        "doctor_payouts_usd": payouts_usd,
        "doctor_payouts_syp": payouts_syp,
        "material_cost_usd": material_cost_usd,
        "material_cost_syp": material_cost_syp,
        "discount_usd": discount_usd,
        "discount_syp": discount_syp,
        # Cash-based bottom line: money in minus money out.
        "net_profit_usd": revenue_usd - expenses_usd,
        "net_profit_syp": revenue_syp - expenses_syp,
        # Informational margin: revenue minus cost of materials consumed.
        "gross_margin_usd": revenue_usd - material_cost_usd,
        "gross_margin_syp": revenue_syp - material_cost_syp,
    }
