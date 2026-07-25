from django.contrib import admin

from .models import Invoice, InvoiceMaterial, InvoiceService


class InvoiceServiceInline(admin.TabularInline):
    model = InvoiceService
    extra = 0


class InvoiceMaterialInline(admin.TabularInline):
    model = InvoiceMaterial
    extra = 0


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ["id", "patient", "doctor", "payment_status", "paid_usd", "paid_syp", "created_at"]
    list_filter = ["payment_status", "created_at"]
    inlines = [InvoiceServiceInline, InvoiceMaterialInline]
