from rest_framework import serializers

from .models import Appointment


class AppointmentSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    doctor_name = serializers.CharField(source="doctor.name", read_only=True)
    service_name = serializers.CharField(source="service.name", read_only=True, default=None)
    case_title = serializers.CharField(source="case.title", read_only=True, default=None)
    case_status = serializers.CharField(source="case.status", read_only=True, default=None)
    # Payment status of the linked case, so the desk can see "did they pay?".
    case_payment_status = serializers.SerializerMethodField()
    case_balance_usd = serializers.SerializerMethodField()
    case_balance_syp = serializers.SerializerMethodField()

    class Meta:
        model = Appointment
        fields = [
            "id",
            "patient",
            "patient_name",
            "doctor",
            "doctor_name",
            "service",
            "service_name",
            "case",
            "case_title",
            "case_status",
            "case_payment_status",
            "case_balance_usd",
            "case_balance_syp",
            "scheduled_at",
            "status",
            "notes",
            "reminder_sent_at",
        ]
        read_only_fields = ["reminder_sent_at"]

    def get_case_payment_status(self, obj):
        return obj.case.payment_status if obj.case else None

    def get_case_balance_usd(self, obj):
        return obj.case.balance_usd if obj.case else None

    def get_case_balance_syp(self, obj):
        return obj.case.balance_syp if obj.case else None
