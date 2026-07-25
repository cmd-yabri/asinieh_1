from django.urls import path

from . import views

urlpatterns = [
    path("inventory/", views.inventory_list, name="inventory-list"),
    path("inventory/<int:pk>/", views.inventory_detail, name="inventory-detail"),
]
