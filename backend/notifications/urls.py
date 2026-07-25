from django.urls import path

from . import views

urlpatterns = [
    path("whatsapp/send/", views.send_whatsapp_notification, name="whatsapp-send"),
    path("whatsapp/logs/", views.whatsapp_logs, name="whatsapp-logs"),
]
