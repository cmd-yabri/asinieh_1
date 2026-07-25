from django.contrib import admin

from .models import InventoryItem


@admin.register(InventoryItem)
class InventoryItemAdmin(admin.ModelAdmin):
    list_display = ["name", "stock_quantity", "unit", "minimum_threshold", "is_low_stock"]
    search_fields = ["name"]
