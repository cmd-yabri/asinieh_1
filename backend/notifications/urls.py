from django.urls import path

from . import views

urlpatterns = [
    path("whatsapp/send/", views.send_whatsapp_notification, name="whatsapp-send"),
    path("whatsapp/compose/", views.compose_whatsapp_message, name="whatsapp-compose"),
    path("whatsapp/logs/", views.whatsapp_logs, name="whatsapp-logs"),
    path("whatsapp/queue/", views.whatsapp_queue, name="whatsapp-queue"),
    path("whatsapp/queue/flush/", views.flush_whatsapp_queue, name="whatsapp-queue-flush"),
    path("whatsapp/messages/<int:pk>/retry/", views.retry_whatsapp_message, name="whatsapp-retry"),
    path("whatsapp/messages/<int:pk>/cancel/", views.cancel_whatsapp_message, name="whatsapp-cancel"),
    path("whatsapp/link-status/", views.whatsapp_link_status, name="whatsapp-link-status"),
    path("whatsapp/link/", views.whatsapp_link, name="whatsapp-link"),
    path("whatsapp/unlink/", views.whatsapp_unlink, name="whatsapp-unlink"),
    path("whatsapp/webhook/", views.whatsapp_webhook, name="whatsapp-webhook"),
]
