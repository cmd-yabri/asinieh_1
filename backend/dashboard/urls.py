from django.urls import path

from . import views

urlpatterns = [
    path("dashboard/analytics/", views.analytics, name="dashboard-analytics"),
    path("backup/run/", views.run_backup_view, name="backup-run"),
]
