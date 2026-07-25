from rest_framework import serializers

from .models import WhatsAppLog


class WhatsAppLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = WhatsAppLog
        fields = ["id", "phone", "message_type", "body", "success", "created_at"]


class SendMessageSerializer(serializers.Serializer):
    """Validates the flexible send payload used across the SPA.

    The exact fields required depend on `message_type`:
      CARE_PLAN → patient_id + care_plan
      CUSTOM    → patient_id + text
      REMINDER  → patient_id + when (+ optional service_name)
      INVOICE   → invoice_id
    """

    message_type = serializers.ChoiceField(
        choices=["CARE_PLAN", "INVOICE", "REMINDER", "CUSTOM"]
    )
    patient_id = serializers.IntegerField(required=False)
    invoice_id = serializers.IntegerField(required=False)
    care_plan = serializers.CharField(required=False, allow_blank=True)
    text = serializers.CharField(required=False, allow_blank=True)
    when = serializers.CharField(required=False, allow_blank=True)
    service_name = serializers.CharField(required=False, allow_blank=True, allow_null=True)

    def validate(self, attrs):
        message_type = attrs["message_type"]
        if message_type == "INVOICE":
            if not attrs.get("invoice_id"):
                raise serializers.ValidationError({"invoice_id": "This field is required."})
        elif not attrs.get("patient_id"):
            raise serializers.ValidationError({"patient_id": "This field is required."})
        return attrs
