from django.urls import path

from . import views

urlpatterns = [
    path("invoices/checkout/", views.checkout, name="invoice-checkout"),
    path("invoices/", views.invoice_list, name="invoice-list"),
]
