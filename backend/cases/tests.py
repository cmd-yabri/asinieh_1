"""Cover the case-based billing core: pricing, stock, payments, treasury, payouts."""

from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from accounts.models import Doctor
from cases.models import Case
from expenses.models import Expense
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
    # base cost 20, selling 300, uses 2 vials -> material cost 10 USD.
    service = Service.objects.create(
        name="Botox 1 Area", base_cost_usd=20, base_cost_syp=80000,
        selling_price_usd=300, selling_price_syp=1_500_000,
    )
    ServiceMaterial.objects.create(service=service, inventory_item=item, quantity_used=2)
    return doctor, patient, item, service


def _open_case(client, patient, doctor, service, **overrides):
    payload = {
        "patient_id": patient.id,
        "doctor_id": doctor.id,
        "items": [{"service_id": service.id, "quantity": 1}],
    }
    payload.update(overrides)
    return client.post("/api/cases/", payload, format="json")


# --- treatment pricing --------------------------------------------------

def test_service_margin_and_cost(admin_client, catalog):
    doctor, patient, item, service = catalog
    data = admin_client.get(f"/api/services/").data[0]
    assert data["material_cost_usd"] == "10.00"       # 2 vials * 5
    assert data["total_cost_usd"] == "30.00"          # base 20 + material 10
    assert data["margin_usd"] == "270.00"             # selling 300 - cost 30


# --- case creation: pricing + stock deduction ---------------------------

def test_open_case_deducts_stock_and_defaults_total(admin_client, catalog):
    doctor, patient, item, service = catalog
    resp = _open_case(admin_client, patient, doctor, service)
    assert resp.status_code == 201, resp.content
    case = resp.data
    assert case["total_usd"] == "300.00"              # defaults to selling price
    assert case["material_cost_usd"] == "10.00"
    assert case["balance_usd"] == "300.00"
    assert case["payment_status"] == "UNPAID"
    item.refresh_from_db()
    assert item.stock_quantity == 8                   # 10 - 2


def test_discount_reduces_net_total(admin_client, catalog):
    doctor, patient, item, service = catalog
    resp = _open_case(admin_client, patient, doctor, service, discount_usd="50")
    assert resp.data["net_total_usd"] == "250.00"     # 300 - 50 discount
    assert resp.data["balance_usd"] == "250.00"


def test_case_rejects_insufficient_stock(admin_client, catalog):
    doctor, patient, item, service = catalog
    resp = _open_case(admin_client, patient, doctor, service, items=[{"service_id": service.id, "quantity": 6}])
    assert resp.status_code == 400
    item.refresh_from_db()
    assert item.stock_quantity == 10                  # rolled back


# --- payments: balance, status, extra payments --------------------------

def test_payments_settle_balance_and_track_status(admin_client, catalog):
    doctor, patient, item, service = catalog
    # Charge this case in USD only (a case is billed in one currency).
    case_id = _open_case(admin_client, patient, doctor, service,
                         total_usd="300", total_syp="0").data["id"]

    r1 = admin_client.post(f"/api/cases/{case_id}/payment/",
                           {"amount_usd": "100", "paid_on": "2026-01-10"}, format="json")
    assert r1.status_code == 201
    assert r1.data["payment_status"] == "PARTIAL"
    assert r1.data["balance_usd"] == "200.00"

    r2 = admin_client.post(f"/api/cases/{case_id}/payment/",
                           {"amount_usd": "200", "paid_on": "2026-01-20"}, format="json")
    assert r2.data["payment_status"] == "PAID"
    assert r2.data["balance_usd"] == "0.00"
    assert len(r2.data["payments"]) == 2              # both dated payments kept

    patient.refresh_from_db()
    assert patient.total_paid_usd == 300              # VIP spend follows cash in


def test_commission_follows_cash_received_not_the_invoice(admin_client, catalog):
    """The centre is paid first and recovers its materials; only the surplus
    is the doctor's. An unpaid case must therefore accrue nothing, or the
    clinic ends up owing money it has not itself received."""
    doctor, patient, item, service = catalog
    resp = _open_case(admin_client, patient, doctor, service)
    case_id = resp.data["id"]
    assert resp.data["commission_usd"] == "0.00"  # nothing paid yet

    # First $10 only covers the material cost — still nothing for the doctor.
    admin_client.post(f"/api/cases/{case_id}/payment/", {"amount_usd": "10"}, format="json")
    case = admin_client.get(f"/api/cases/{case_id}/").data
    assert case["commission_usd"] == "0.00"

    # Paid in full: (300 received - 10 material) * 40% = 116
    admin_client.post(f"/api/cases/{case_id}/payment/", {"amount_usd": "290"}, format="json")
    case = admin_client.get(f"/api/cases/{case_id}/").data
    assert case["commission_usd"] == "116.00"


def test_commission_accrues_proportionally_as_the_patient_pays(admin_client, catalog):
    doctor, patient, item, service = catalog
    case_id = _open_case(admin_client, patient, doctor, service).data["id"]

    admin_client.post(f"/api/cases/{case_id}/payment/", {"amount_usd": "110"}, format="json")
    case = admin_client.get(f"/api/cases/{case_id}/").data
    # (110 received - 10 material) * 40% = 40
    assert case["commission_usd"] == "40.00"

    summary = {r["doctor_id"]: r for r in admin_client.get("/api/doctors/payouts/").data}
    # Accrued but not yet paid out — it sits on the doctor's account as owed.
    assert Decimal(summary[doctor.id]["owed_usd"]) == Decimal("40.00")


# --- treasury -----------------------------------------------------------

def test_treasury_reflects_payments_and_expenses(admin_client, catalog):
    doctor, patient, item, service = catalog
    case_id = _open_case(admin_client, patient, doctor, service).data["id"]
    admin_client.post(f"/api/cases/{case_id}/payment/", {"amount_usd": "300"}, format="json")
    Expense.objects.create(category="RENT", amount_usd=100, amount_syp=0, date="2026-01-01")

    boxes = {b["currency"]: b for b in admin_client.get("/api/treasury/").data["boxes"]}
    usd = boxes["USD"]
    # opening 0 (none set) + 300 in - 100 out = 200
    assert Decimal(usd["received"]) == Decimal("300")
    assert Decimal(usd["paid_out"]) == Decimal("100")
    assert Decimal(usd["balance"]) == Decimal("200")


# --- doctor payouts -----------------------------------------------------

def test_pay_doctor_creates_expense_and_reduces_owed(admin_client, catalog):
    doctor, patient, item, service = catalog
    case_id = _open_case(admin_client, patient, doctor, service).data["id"]
    # Commission only exists once the centre has been paid.
    admin_client.post(f"/api/cases/{case_id}/payment/", {"amount_usd": "300"}, format="json")

    summary = {r["doctor_id"]: r for r in admin_client.get("/api/doctors/payouts/").data}
    assert Decimal(summary[doctor.id]["owed_usd"]) == Decimal("116.00")

    pay = admin_client.post(f"/api/doctors/{doctor.id}/pay/", {"amount_usd": "116"}, format="json")
    assert pay.status_code == 201
    after = {r["doctor_id"]: r for r in pay.data}
    assert Decimal(after[doctor.id]["owed_usd"]) == Decimal("0.00")
    assert Decimal(after[doctor.id]["paid_usd"]) == Decimal("116.00")

    # A DOCTOR_PAYOUT expense was created (so it hits the cash box too).
    assert Expense.objects.filter(category="DOCTOR_PAYOUT", amount_usd=116).exists()


# --- filters ------------------------------------------------------------

def test_case_outstanding_filter(admin_client, catalog):
    doctor, patient, item, service = catalog
    paid_id = _open_case(admin_client, patient, doctor, service,
                        total_usd="300", total_syp="0").data["id"]
    admin_client.post(f"/api/cases/{paid_id}/payment/", {"amount_usd": "300"}, format="json")
    _open_case(admin_client, patient, doctor, service)   # second case, unpaid

    outstanding = admin_client.get("/api/cases/", {"outstanding": 1}).data
    assert all(float(c["balance_usd"]) > 0 or float(c["balance_syp"]) > 0 for c in outstanding)
    assert len(outstanding) == 1


# --- cancelling a case must return its materials to stock ---------------


def test_cancelling_a_case_returns_its_materials(admin_client, catalog):
    """A cancelled treatment never happened, so its stock is still on the
    shelf. Leaving it deducted drifts the system count away from the
    physical one and fires re-order alerts on stock the clinic still has."""
    doctor, patient, item, service = catalog
    response = admin_client.post(
        "/api/cases/",
        {"patient_id": patient.id, "doctor_id": doctor.id,
         "items": [{"service_id": service.id, "quantity": 1}]},
        format="json",
    )
    case_id = response.data["id"]
    item.refresh_from_db()
    assert item.stock_quantity == Decimal("8.00")  # 10 - 2

    admin_client.delete(f"/api/cases/{case_id}/")
    item.refresh_from_db()
    assert item.stock_quantity == Decimal("10.00")  # returned


def test_cancelling_twice_does_not_double_credit_stock(admin_client, catalog):
    doctor, patient, item, service = catalog
    response = admin_client.post(
        "/api/cases/",
        {"patient_id": patient.id, "items": [{"service_id": service.id, "quantity": 1}]},
        format="json",
    )
    case_id = response.data["id"]

    admin_client.delete(f"/api/cases/{case_id}/")
    admin_client.delete(f"/api/cases/{case_id}/")
    admin_client.put(f"/api/cases/{case_id}/", {"status": "CANCELLED"}, format="json")

    item.refresh_from_db()
    assert item.stock_quantity == Decimal("10.00")  # credited exactly once


def test_reopening_a_cancelled_case_takes_stock_back_out(admin_client, catalog):
    doctor, patient, item, service = catalog
    response = admin_client.post(
        "/api/cases/",
        {"patient_id": patient.id, "items": [{"service_id": service.id, "quantity": 1}]},
        format="json",
    )
    case_id = response.data["id"]
    admin_client.delete(f"/api/cases/{case_id}/")

    reopened = admin_client.put(f"/api/cases/{case_id}/", {"status": "OPEN"}, format="json")
    assert reopened.status_code == 200
    item.refresh_from_db()
    assert item.stock_quantity == Decimal("8.00")


def test_reopening_is_refused_and_rolled_back_when_stock_is_gone(admin_client, catalog):
    """The status change and the stock movement must commit together — a
    case that reopens without its materials being deducted is worse than
    one that stays cancelled."""
    doctor, patient, item, service = catalog
    response = admin_client.post(
        "/api/cases/",
        {"patient_id": patient.id, "items": [{"service_id": service.id, "quantity": 1}]},
        format="json",
    )
    case_id = response.data["id"]
    admin_client.delete(f"/api/cases/{case_id}/")

    # Somebody else consumed the stock in the meantime.
    InventoryItem.objects.filter(pk=item.pk).update(stock_quantity=Decimal("0"))

    refused = admin_client.put(f"/api/cases/{case_id}/", {"status": "OPEN"}, format="json")
    assert refused.status_code == 400

    case = Case.objects.get(pk=case_id)
    assert case.status == Case.Status.CANCELLED  # rolled back, not half-applied
    item.refresh_from_db()
    assert item.stock_quantity == Decimal("0.00")  # untouched
