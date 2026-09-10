from django.urls import path

from . import views

urlpatterns = [
    path("treasury/", views.treasury, name="treasury"),
    path("treasury/<str:currency>/opening/", views.set_opening_balance, name="treasury-opening"),
]
