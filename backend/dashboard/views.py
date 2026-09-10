from datetime import datetime, timedelta

from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from appointments.models import Appointment
from appointments.serializers import AppointmentSerializer
from cases.models import Case, Payment
from common.permissions import IsAdmin
from inventory.models import InventoryItem

from .analytics import financial_summary
from .backup import run_backup


def _parse_date(value, fallback):
    """Parse a YYYY-MM-DD query param, falling back on any parse failure."""
    if not value:
        return fallback
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except (ValueError, TypeError):
        return fallback


@api_view(["GET"])
@permission_classes([IsAdmin])
def analytics(request):
    """Admin dashboard KPIs: today's schedule, low stock, cash-in, receivables."""
    today = timezone.localdate()

    appointments_today = Appointment.objects.select_related(
        "patient", "doctor", "service", "case"
    ).filter(scheduled_at__date=today)

    low_stock_items = [item for item in InventoryItem.objects.all() if item.is_low_stock]

    daily = financial_summary(today, today)
    payments_today = Payment.objects.filter(paid_on=today).count()

    # Outstanding receivables across all open cases.
    outstanding_usd = 0
    outstanding_syp = 0
    open_cases = Case.objects.filter(status=Case.Status.OPEN).prefetch_related("payments")
    for case in open_cases:
        outstanding_usd += case.balance_usd
        outstanding_syp += case.balance_syp

    return Response(
        {
            "today": today,
            "payments_today": payments_today,
            "open_cases": open_cases.count(),
            "revenue_today_usd": daily["revenue_usd"],
            "revenue_today_syp": daily["revenue_syp"],
            "outstanding_usd": outstanding_usd,
            "outstanding_syp": outstanding_syp,
            "appointments_today": AppointmentSerializer(appointments_today, many=True).data,
            "low_stock_items": [
                {
                    "id": item.id,
                    "name": item.name,
                    "stock_quantity": item.stock_quantity,
                    "unit": item.unit,
                    "minimum_threshold": item.minimum_threshold,
                }
                for item in low_stock_items
            ],
        }
    )


@api_view(["GET"])
@permission_classes([IsAdmin])
def report(request):
    """Detailed financial report for a custom range plus standard presets."""
    today = timezone.localdate()
    start = _parse_date(request.query_params.get("start"), today - timedelta(days=29))
    end = _parse_date(request.query_params.get("end"), today)

    return Response(
        {
            "custom": financial_summary(start, end),
            "presets": {
                "daily": financial_summary(today, today),
                "weekly": financial_summary(today - timedelta(days=6), today),
                "monthly": financial_summary(today - timedelta(days=29), today),
                "quarterly": financial_summary(today - timedelta(days=89), today),
            },
        }
    )


@api_view(["POST"])
@permission_classes([IsAdmin])
def run_backup_view(request):
    """Trigger an immediate database backup (admin only)."""
    filename = run_backup()
    return Response({"detail": "Backup completed.", "file": filename})
