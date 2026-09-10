from django.contrib import admin

from .models import Case, CaseItem, CaseMaterial, Payment


class CaseItemInline(admin.TabularInline):
    model = CaseItem
    extra = 0


class CaseMaterialInline(admin.TabularInline):
    model = CaseMaterial
    extra = 0


class PaymentInline(admin.TabularInline):
    model = Payment
    extra = 0


@admin.register(Case)
class CaseAdmin(admin.ModelAdmin):
    list_display = ["id", "patient", "doctor", "title", "status", "total_usd", "total_syp", "created_at"]
    list_filter = ["status", "created_at"]
    search_fields = ["title", "patient__full_name"]
    inlines = [CaseItemInline, CaseMaterialInline, PaymentInline]
