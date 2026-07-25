from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import Appointment
from .serializers import AppointmentSerializer


@api_view(["GET", "POST"])
def appointment_list(request):
    """List appointments (optionally for a single date) or book a new one."""
    if request.method == "GET":
        appointments = Appointment.objects.select_related("patient", "doctor", "service")
        date = request.query_params.get("date")
        if date:
            appointments = appointments.filter(scheduled_at__date=date)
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
