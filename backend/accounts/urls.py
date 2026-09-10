from django.urls import path

from . import views

urlpatterns = [
    path("auth/login/", views.login, name="login"),
    path("doctors/", views.doctors, name="doctors"),
    path("doctors/payouts/", views.doctor_payouts, name="doctor-payouts"),
    path("doctors/<int:pk>/", views.doctor_detail, name="doctor-detail"),
    path("doctors/<int:pk>/pay/", views.pay_doctor, name="doctor-pay"),
]
