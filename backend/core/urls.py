"""Root URL configuration.

Each app owns its own `urls.py`; this file just mounts them all under `/api/`.
"""

from django.contrib import admin
from django.urls import include, path, re_path

from .views import spa_index

api_patterns = [
    path("", include("accounts.urls")),
    path("", include("patients.urls")),
    path("", include("inventory.urls")),
    path("", include("services.urls")),
    path("", include("cases.urls")),
    path("", include("treasury.urls")),
    path("", include("appointments.urls")),
    path("", include("expenses.urls")),
    path("", include("dashboard.urls")),
    path("", include("notifications.urls")),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include(api_patterns)),
    # SPA fallback: anything else is a React Router client-side route. Must
    # stay last, and excludes api/admin/static/assets so those keep being
    # served by WhiteNoise/DRF instead of getting swallowed as HTML here —
    # "assets/" is where Vite's hashed JS/CSS bundle lives (STATICFILES_DIRS).
    re_path(r"^(?!api/|admin/|static/|assets/).*$", spa_index),
]
