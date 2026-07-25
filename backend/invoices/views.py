from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import Invoice
from .serializers import CheckoutSerializer, InvoiceSerializer


@api_view(["POST"])
def checkout(request):
    """Atomically create an invoice: price snapshot, stock deduction,
    material costing, doctor commission, and VIP-tier spend update."""
    serializer = CheckoutSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    invoice = serializer.save()
    return Response(InvoiceSerializer(invoice).data, status=status.HTTP_201_CREATED)


@api_view(["GET"])
def invoice_list(request):
    """List invoices, filterable by patient and/or checkout date."""
    invoices = Invoice.objects.select_related("patient", "doctor").prefetch_related(
        "services", "materials"
    )

    patient = request.query_params.get("patient")
    if patient:
        invoices = invoices.filter(patient_id=patient)

    date = request.query_params.get("date")
    if date:
        invoices = invoices.filter(created_at__date=date)

    return Response(InvoiceSerializer(invoices, many=True).data)
