"""Cash boxes: only real currencies, only real amounts."""

import pytest
from rest_framework.test import APIClient

from .models import CashBox

pytestmark = pytest.mark.django_db


@pytest.fixture
def admin_client(django_user_model):
    user = django_user_model.objects.create_user("admin", password="pw", role="ADMIN")
    client = APIClient()
    client.force_authenticate(user)
    return client


def test_sets_an_opening_balance(admin_client):
    response = admin_client.put(
        "/api/treasury/USD/opening/", {"opening_balance": "1500.50"}, format="json"
    )
    assert response.status_code == 200
    assert CashBox.objects.get(currency="USD").opening_balance == pytest.approx(1500.50)


def test_rejects_a_non_numeric_opening_balance(admin_client):
    """This used to reach the database as-is and surface as a 500."""
    response = admin_client.put(
        "/api/treasury/USD/opening/", {"opening_balance": "not-a-number"}, format="json"
    )
    assert response.status_code == 400


def test_rejects_an_unknown_currency(admin_client):
    """A typo'd currency used to silently create a third cash box that the
    balances endpoint never reports — money that vanished from every screen."""
    response = admin_client.put(
        "/api/treasury/EUR/opening/", {"opening_balance": "999"}, format="json"
    )
    assert response.status_code == 400
    assert not CashBox.objects.filter(currency="EUR").exists()


def test_treasury_requires_admin(django_user_model):
    user = django_user_model.objects.create_user("reception", password="pw", role="RECEPTIONIST")
    client = APIClient()
    client.force_authenticate(user)
    assert client.get("/api/treasury/").status_code == 403
    assert client.put(
        "/api/treasury/USD/opening/", {"opening_balance": "1"}, format="json"
    ).status_code == 403
