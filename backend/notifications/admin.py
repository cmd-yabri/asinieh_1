from django.contrib import admin

from .models import WhatsAppLog


@admin.register(WhatsAppLog)
class WhatsAppLogAdmin(admin.ModelAdmin):
    list_display = ["created_at", "phone", "message_type", "success"]
    list_filter = ["message_type", "success"]
