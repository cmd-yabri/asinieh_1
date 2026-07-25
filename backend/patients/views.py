from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import Patient
from .serializers import PatientSerializer


@api_view(["GET", "POST"])
def patient_list(request):
    """GET a (searchable) patient directory or POST a new patient record."""
    if request.method == "GET":
        patients = Patient.objects.all()
        search = request.query_params.get("search")
        if search:
            patients = patients.filter(Q(full_name__icontains=search) | Q(phone__icontains=search))
        return Response(PatientSerializer(patients, many=True).data)

    serializer = PatientSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(["GET", "PUT"])
def patient_detail(request, pk):
    """Retrieve or update a single patient."""
    patient = get_object_or_404(Patient, pk=pk)

    if request.method == "GET":
        return Response(PatientSerializer(patient).data)

    serializer = PatientSerializer(patient, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)
