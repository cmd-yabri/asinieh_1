"""Checkout is the most business-critical path — cover its core guarantees."""

import pytest
from rest_framework.test import APIClient

from accounts.models import Doctor
from inventory.models import InventoryItem
from patients.models import Patient
from services.models import Service, ServiceMaterial

pytestmark = pytest.mark.django_db


@pytest.fixture
def admin_client(django_user_model):
    user = django_user_model.objects.create_user("admin", password="pw", role="ADMIN")
    client = APIClient()
    client.force_authenticate(user)
    return client


@pytest.fixture
def catalog():
    doctor = Doctor.objects.create(name="Dr. Lina", commission_percent=40)
    patient = Patient.objects.create(full_name="Sara", phone="+963111")
    item = InventoryItem.objects.create(
        name="Botox vial", stock_quantity=10, unit="VIALS",
        cost_price_usd=5, cost_price_syp=20000, minimum_threshold=3,
    )
    service = Service.objects.create(name="Botox 1 Area", base_price_usd=300, base_price_syp=1_500_000)
    ServiceMaterial.objects.create(service=service, inventory_item=item, quantity_used=2)
    return doctor, patient, item, service


def test_checkout_deducts_stock_and_computes_commission(admin_client, catalog):
    doctor, patient, item, service = catalog
    resp = admin_client.post(
        "/api/invoices/checkout/",
        {
            "patient_id": patient.id,
            "doctor_id": doctor.id,
            "services": [{"service_id": service.id, "quantity": 1}],
            "paid_usd": "300",
            "paid_syp": "1500000",
            "payment_status": "PAID",
        },
        format="json",
    )
    assert resp.status_code == 201, resp.content
    data = resp.data
    # material cost = 2 vials * cost
    assert data["material_cost_usd"] == "10.00"
    assert data["material_cost_syp"] == "40000.00"
    # commission = (paid - material) * 40%
    assert data["doctor_commission_usd"] == "116.00"
    assert data["doctor_commission_syp"] == "584000.00"

    item.refresh_from_db()
    assert item.stock_quantity == 8  # 10 - 2

    patient.refresh_from_db()
    assert patient.total_paid_usd == 300


def test_commission_never_negative_when_paid_below_material_cost(admin_client, catalog):
    doctor, patient, item, service = catalog
    resp = admin_client.post(
        "/api/invoices/checkout/",
        {
            "patient_id": patient.id,
            "doctor_id": doctor.id,
            "services": [{"service_id": service.id, "quantity": 1}],
            "paid_usd": "5",  # below the 10.00 material cost
        },
        format="json",
    )
    assert resp.status_code == 201, resp.content
    assert resp.data["doctor_commission_usd"] == "0.00"


def test_checkout_rejects_insufficient_stock(admin_client, catalog):
    doctor, patient, item, service = catalog
    resp = admin_client.post(
        "/api/invoices/checkout/",
        {
            "patient_id": patient.id,
            "doctor_id": doctor.id,
            "services": [{"service_id": service.id, "quantity": 6}],  # needs 12 vials, have 10
        },
        format="json",
    )
    assert resp.status_code == 400
    item.refresh_from_db()
    assert item.stock_quantity == 10  # rolled back, nothing deducted


def test_vip_tier_promotes_on_lifetime_spend(admin_client, catalog):
    doctor, patient, item, service = catalog
    # Spend > $500 lifetime should reach SILVER.
    for _ in range(2):
        admin_client.post(
            "/api/invoices/checkout/",
            {
                "patient_id": patient.id,
                "doctor_id": doctor.id,
                "services": [{"service_id": service.id, "quantity": 1}],
                "paid_usd": "300",
            },
            format="json",
        )
    patient.refresh_from_db()
    assert patient.total_paid_usd == 600
    assert patient.vip_tier == "SILVER"
