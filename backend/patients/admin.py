from django.contrib import admin

from .models import Patient


@admin.register(Patient)
class PatientAdmin(admin.ModelAdmin):
    list_display = ["full_name", "phone", "vip_tier", "total_paid_usd", "total_paid_syp"]
    search_fields = ["full_name", "phone"]
