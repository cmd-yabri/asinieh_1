from datetime import timedelta

from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from appointments.models import Appointment
from appointments.serializers import AppointmentSerializer
from common.permissions import IsAdmin
from inventory.models import InventoryItem
from invoices.models import Invoice

from .analytics import financial_summary
from .backup import run_backup


@api_view(["GET"])
@permission_classes([IsAdmin])
def analytics(request):
    """Admin dashboard: today's schedule, low-stock alerts, and USD/SYP
    financial rollups for the day, week, and quarter."""
    today = timezone.localdate()

    appointments_today = Appointment.objects.select_related(
        "patient", "doctor", "service"
    ).filter(scheduled_at__date=today)

    low_stock_items = [item for item in InventoryItem.objects.all() if item.is_low_stock]

    invoices_today = Invoice.objects.filter(created_at__date=today).count()

    return Response(
        {
            "today": today,
            "invoices_today": invoices_today,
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
            "financials": {
                "daily": financial_summary(today, today),
                "weekly": financial_summary(today - timedelta(days=6), today),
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
