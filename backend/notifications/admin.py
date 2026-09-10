from django.contrib import admin

from .models import WhatsAppMessage


@admin.register(WhatsAppMessage)
class WhatsAppMessageAdmin(admin.ModelAdmin):
    list_display = ["created_at", "phone", "message_type", "status", "attempts", "sent_at"]
    list_filter = ["message_type", "status"]
    search_fields = ["phone", "body", "provider_message_id"]
    readonly_fields = ["created_at", "sent_at", "provider_message_id"]
