from django.contrib import admin

from .models import Expense


@admin.register(Expense)
class ExpenseAdmin(admin.ModelAdmin):
    list_display = ["date", "category", "amount_usd", "amount_syp", "description"]
    list_filter = ["category", "date"]
