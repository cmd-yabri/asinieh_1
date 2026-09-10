from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from common.permissions import IsAdmin
from notifications.outbox import drain as drain_outbox
from notifications.reminders import queue_due_reminders

from .models import Appointment
from .serializers import AppointmentSerializer


@api_view(["GET", "POST"])
def appointment_list(request):
    """List appointments (optionally for a single date) or book a new one."""
    if request.method == "GET":
        appointments = Appointment.objects.select_related("patient", "doctor", "service", "case")
        date = request.query_params.get("date")
        if date:
            appointments = appointments.filter(scheduled_at__date=date)
        case = request.query_params.get("case")
        if case:
            appointments = appointments.filter(case_id=case)
        search = request.query_params.get("search")
        if search:
            appointments = appointments.filter(patient__full_name__icontains=search)
        return Response(AppointmentSerializer(appointments, many=True).data)

    serializer = AppointmentSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(["GET", "PUT", "DELETE"])
def appointment_detail(request, pk):
    """Retrieve, update (e.g. status change), or delete an appointment."""
    appointment = get_object_or_404(Appointment, pk=pk)

    if request.method == "GET":
        return Response(AppointmentSerializer(appointment).data)

    if request.method == "DELETE":
        appointment.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = AppointmentSerializer(appointment, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


@api_view(["POST"])
@permission_classes([IsAdmin])
def run_reminders(request):
    """Manually trigger the same reminder sweep the background poller runs.

    Queues the due reminders, then drains what it can straight away so the
    admin sees a result rather than a number that only means "accepted for
    later". `queued` and `sent` are reported separately because the outbox
    paces delivery — a large sweep legitimately finishes over minutes.
    """
    queued = queue_due_reminders()
    result = drain_outbox(limit=queued or None, pace=False)
    return Response(
        {
            "queued": queued,
            "sent": result["sent"],
            "failed": result["failed"],
            "reason": result["reason"],
        }
    )
