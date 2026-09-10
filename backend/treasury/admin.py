from django.contrib import admin

from .models import CashBox


@admin.register(CashBox)
class CashBoxAdmin(admin.ModelAdmin):
    list_display = ["currency", "opening_balance"]
