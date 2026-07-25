"""Builds the (phone, message_type, body) tuple for each notification kind."""

from rest_framework import serializers

from patients.models import Patient


def build_message(data) -> tuple[str, str, str]:
    """Resolve the recipient phone and message body from a validated payload."""
    message_type = data["message_type"]

    if message_type == "INVOICE":
        return _invoice_message(data["invoice_id"])

    patient = _get_patient(data["patient_id"])

    if message_type == "CARE_PLAN":
        body = (
            f"Hello {patient.full_name}, here is your post-treatment care plan:\n\n"
            f"{data.get('care_plan', '').strip()}"
        )
    elif message_type == "REMINDER":
        when = data.get("when", "")
        service = data.get("service_name") or "your appointment"
        body = (
            f"Hello {patient.full_name}, this is a reminder for {service} "
            f"on {when}. We look forward to seeing you."
        )
    else:  # CUSTOM
        body = data.get("text", "").strip()

    if not body:
        raise serializers.ValidationError({"detail": "Message body cannot be empty."})

    return patient.phone, message_type, body


def _get_patient(patient_id) -> Patient:
    try:
        return Patient.objects.get(pk=patient_id)
    except Patient.DoesNotExist:
        raise serializers.ValidationError({"patient_id": "Patient does not exist."})


def _invoice_message(invoice_id) -> tuple[str, str, str]:
    from invoices.models import Invoice

    try:
        invoice = Invoice.objects.select_related("patient").get(pk=invoice_id)
    except Invoice.DoesNotExist:
        raise serializers.ValidationError({"invoice_id": "Invoice does not exist."})

    patient = invoice.patient
    body = (
        f"Hello {patient.full_name}, here is your invoice #{invoice.id}.\n"
        f"Paid: {invoice.paid_usd} USD / {invoice.paid_syp} SYP.\n"
        f"Status: {invoice.get_payment_status_display()}.\n"
        f"Thank you for visiting our clinic."
    )
    return patient.phone, "INVOICE", body
