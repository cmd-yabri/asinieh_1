from rest_framework import serializers

from .models import Patient


class PatientSerializer(serializers.ModelSerializer):
    vip_tier = serializers.CharField(read_only=True)

    class Meta:
        model = Patient
        fields = [
            "id",
            "full_name",
            "phone",
            "medical_history",
            "allergy_warnings",
            "total_paid_usd",
            "total_paid_syp",
            "vip_tier",
            "created_at",
        ]
        # Lifetime spend is derived from checkout, never set directly by the client.
        read_only_fields = ["total_paid_usd", "total_paid_syp", "created_at"]

    def validate_full_name(self, value):
        if not value.strip():
            raise serializers.ValidationError("Patient name cannot be blank.")
        return value.strip()

    def validate_phone(self, value):
        """Reject numbers WhatsApp could never reach.

        Validated here, at the desk, rather than only when a message is
        sent: a number that cannot be dialled internationally fails
        silently hours later as an undelivered reminder, and by then the
        patient has left and nobody knows which record is wrong. The
        receptionist is the only person who can actually fix it, so the
        error belongs in front of them while they still have the patient.

        The stored text is left as typed — normalisation to WhatsApp's
        bare-digits form happens on the way out (notifications/phone.py),
        so records keep the familiar `+963…` shape staff recognise.
        """
        from notifications.phone import InvalidPhoneNumber, normalise

        value = value.strip()
        if not value:
            raise serializers.ValidationError("Phone number is required.")

        try:
            normalise(value)
        except InvalidPhoneNumber as exc:
            raise serializers.ValidationError(str(exc))

        return value
