"""Patient records: phone numbers must be reachable before they are stored."""

import pytest
from rest_framework.test import APIClient

pytestmark = pytest.mark.django_db


@pytest.fixture
def admin_client(django_user_model):
    user = django_user_model.objects.create_user("admin", password="pw", role="ADMIN")
    client = APIClient()
    client.force_authenticate(user)
    return client


def test_rejects_a_phone_number_whatsapp_could_never_reach(admin_client):
    """A bad number must fail at the desk, not silently as an undelivered
    reminder hours later when nobody knows which record is wrong."""
    response = admin_client.post(
        "/api/patients/", {"full_name": "Bad Number", "phone": "n/a"}, format="json"
    )
    assert response.status_code == 400
    assert "phone" in response.data


def test_rejects_a_blank_phone_number(admin_client):
    response = admin_client.post(
        "/api/patients/", {"full_name": "No Number", "phone": "   "}, format="json"
    )
    assert response.status_code == 400


def test_accepts_a_nationally_written_number(admin_client):
    """Receptionists type local numbers; they must not be rejected."""
    response = admin_client.post(
        "/api/patients/", {"full_name": "Local", "phone": "0980549953"}, format="json"
    )
    assert response.status_code == 201
    # Stored as typed — normalisation happens on the way out to WhatsApp.
    assert response.data["phone"] == "0980549953"


def test_accepts_an_international_number(admin_client):
    response = admin_client.post(
        "/api/patients/",
        {"full_name": "International", "phone": "+963 980 549 953"},
        format="json",
    )
    assert response.status_code == 201
