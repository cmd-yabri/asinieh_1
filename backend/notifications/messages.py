"""Builds the (phone, message_type, body) tuple for each notification kind.

Keeping composition separate from delivery is what lets the same text go
out through the gateway *or* through a click-to-chat link — the fallback
path produces exactly the message the automatic one would have sent.
"""

from rest_framework import serializers

from patients.models import Patient


def build_message(data) -> tuple[str, str, str]:
    """Resolve the recipient phone and message body from a validated payload."""
    message_type = data["message_type"]

    if message_type == "INVOICE":
        return _case_message(data["invoice_id"])

    patient = _get_patient(data["patient_id"])

    if message_type == "CARE_PLAN":
        care_plan = (data.get("care_plan") or "").strip()
        if not care_plan:
            raise serializers.ValidationError(
                {"care_plan": "Add the care plan instructions before sending."}
            )
        body = (
            f"Hello {patient.full_name}, here is your post-treatment care plan:\n\n"
            f"{care_plan}"
        )
    elif message_type == "REMINDER":
        when = data.get("when", "")
        service = data.get("service_name") or "your appointment"
        body = (
            f"Hello {patient.full_name}, this is a reminder for {service} "
            f"on {when}. We look forward to seeing you."
        )
    else:  # CUSTOM
        body = (data.get("text") or "").strip()

    if not body.strip():
        raise serializers.ValidationError({"detail": "Message body cannot be empty."})

    return patient.phone, message_type, body


def _get_patient(patient_id) -> Patient:
    try:
        return Patient.objects.get(pk=patient_id)
    except Patient.DoesNotExist:
        raise serializers.ValidationError({"patient_id": "Patient does not exist."})


def _case_message(case_id) -> tuple[str, str, str]:
    from cases.models import Case

    try:
        case = Case.objects.select_related("patient").get(pk=case_id)
    except Case.DoesNotExist:
        raise serializers.ValidationError({"invoice_id": "Case does not exist."})

    patient = case.patient
    body = (
        f"Hello {patient.full_name}, here is a summary of your treatment '{case.title}'.\n"
        f"Total: {case.net_total_usd} USD / {case.net_total_syp} SYP.\n"
        f"Paid: {case.paid_usd} USD / {case.paid_syp} SYP.\n"
        f"Balance: {case.balance_usd} USD / {case.balance_syp} SYP.\n"
        f"Thank you for visiting our clinic."
    )
    return patient.phone, "INVOICE", body
