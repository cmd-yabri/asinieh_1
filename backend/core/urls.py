"""Root URL configuration.

Each app owns its own `urls.py`; this file just mounts them all under `/api/`.
"""

from django.contrib import admin
from django.urls import include, path

api_patterns = [
    path("", include("accounts.urls")),
    path("", include("patients.urls")),
    path("", include("inventory.urls")),
    path("", include("services.urls")),
    path("", include("invoices.urls")),
    path("", include("appointments.urls")),
    path("", include("expenses.urls")),
    path("", include("dashboard.urls")),
    path("", include("notifications.urls")),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include(api_patterns)),
]
