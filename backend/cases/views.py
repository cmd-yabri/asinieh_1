from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import Case
from .serializers import (
    AddPaymentSerializer,
    CaseCreateSerializer,
    CaseSerializer,
    CaseUpdateSerializer,
)
from .stock import sync_for_status


def _case_queryset():
    return Case.objects.select_related("patient", "doctor").prefetch_related(
        "items", "materials", "payments"
    )


@api_view(["GET", "POST"])
def case_list(request):
    """List/search cases or open a new case."""
    if request.method == "GET":
        cases = _case_queryset()

        patient = request.query_params.get("patient")
        if patient:
            cases = cases.filter(patient_id=patient)

        state = request.query_params.get("status")
        if state:
            cases = cases.filter(status=state.upper())

        search = request.query_params.get("search")
        if search:
            cases = cases.filter(
                Q(title__icontains=search)
                | Q(patient__full_name__icontains=search)
                | Q(patient__phone__icontains=search)
            )

        data = CaseSerializer(cases, many=True).data
        # Balance is a computed property, so filter "still owed" in Python.
        if request.query_params.get("outstanding") in ("1", "true", "True"):
            data = [c for c in data if float(c["balance_usd"]) > 0 or float(c["balance_syp"]) > 0]
        return Response(data)

    serializer = CaseCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    case = serializer.save()
    return Response(CaseSerializer(case).data, status=status.HTTP_201_CREATED)


@api_view(["GET", "PUT", "DELETE"])
def case_detail(request, pk):
    case = get_object_or_404(_case_queryset(), pk=pk)

    if request.method == "GET":
        return Response(CaseSerializer(case).data)

    if request.method == "DELETE":
        # Status change and stock movement commit together: reopening a case
        # can fail on insufficient stock, and a half-applied change would
        # leave the case in a state its inventory doesn't back.
        with transaction.atomic():
            previous_status = case.status
            case.status = Case.Status.CANCELLED
            case.save(update_fields=["status"])
            # The treatment never happened, so its materials go back on the shelf.
            sync_for_status(case, previous_status)
        return Response(CaseSerializer(get_object_or_404(_case_queryset(), pk=pk)).data)

    with transaction.atomic():
        previous_status = case.status
        serializer = CaseUpdateSerializer(case, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        # Status can also be cancelled (or reopened) through a plain edit.
        sync_for_status(case, previous_status)
    return Response(CaseSerializer(get_object_or_404(_case_queryset(), pk=pk)).data)


@api_view(["POST"])
def case_payment(request, pk):
    """Record a dated payment against a case."""
    case = get_object_or_404(Case, pk=pk)
    serializer = AddPaymentSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save(case)
    return Response(CaseSerializer(get_object_or_404(_case_queryset(), pk=pk)).data, status=status.HTTP_201_CREATED)
