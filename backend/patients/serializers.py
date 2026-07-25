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
        if not value.strip():
            raise serializers.ValidationError("Phone number is required.")
        return value.strip()
