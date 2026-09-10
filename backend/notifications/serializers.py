from rest_framework import serializers

from .models import WhatsAppMessage


class WhatsAppMessageSerializer(serializers.ModelSerializer):
    #: The click-to-chat fallback for this exact message, so the desk can
    #: always send it by hand when the gateway is unavailable.
    wa_me_url = serializers.CharField(read_only=True)

    class Meta:
        model = WhatsAppMessage
        fields = [
            "id",
            "phone",
            "message_type",
            "body",
            "status",
            "success",
            "attempts",
            "last_error",
            "wa_me_url",
            "created_at",
            "sent_at",
        ]


#: Historical name, kept for existing imports.
WhatsAppLogSerializer = WhatsAppMessageSerializer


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
