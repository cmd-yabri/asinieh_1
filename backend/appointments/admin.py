from django.contrib import admin

from .models import Appointment


@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ["patient", "doctor", "service", "scheduled_at", "status"]
    list_filter = ["status", "scheduled_at"]
