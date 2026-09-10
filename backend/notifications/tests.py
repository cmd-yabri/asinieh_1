"""WhatsApp delivery: phone handling, the outbox, reminders, and receipts."""

from datetime import timedelta
from unittest.mock import patch

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Doctor
from appointments.models import Appointment
from patients.models import Patient

from . import outbox
from .models import WhatsAppMessage
from .phone import InvalidPhoneNumber, normalise, wa_me_url
from .providers.base import SendResult
from .reminders import queue_due_reminders, release_abandoned_claims

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def console_provider(settings):
    """Never touch a real gateway, and never pace, inside the suite."""
    settings.WHATSAPP_PROVIDER = "console"
    settings.OUTBOX_MIN_GAP_SECONDS = 0
    settings.OUTBOX_JITTER_SECONDS = 0
    # Disable the quiet-hours window so tests don't depend on wall-clock time.
    settings.OUTBOX_SEND_WINDOW_START = 0
    settings.OUTBOX_SEND_WINDOW_END = 0
    return settings


@pytest.fixture
def admin_client(django_user_model):
    user = django_user_model.objects.create_user("admin", password="pw", role="ADMIN")
    client = APIClient()
    client.force_authenticate(user)
    return client


@pytest.fixture
def reception_client(django_user_model):
    user = django_user_model.objects.create_user("reception", password="pw", role="RECEPTIONIST")
    client = APIClient()
    client.force_authenticate(user)
    return client


@pytest.fixture
def patient():
    return Patient.objects.create(full_name="Sara", phone="+963911234567")


@pytest.fixture
def doctor():
    return Doctor.objects.create(name="Dr. Lina", commission_percent=40)


def _appointment(patient, doctor, hours_from_now, status="SCHEDULED"):
    return Appointment.objects.create(
        patient=patient,
        doctor=doctor,
        scheduled_at=timezone.now() + timedelta(hours=hours_from_now),
        status=status,
    )


# --- Phone normalisation -------------------------------------------------


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("+963911234567", "963911234567"),
        ("00963911234567", "963911234567"),
        ("963911234567", "963911234567"),
        ("0911234567", "963911234567"),  # national trunk zero
        ("+963 911 234 567", "963911234567"),
        ("+963-911-234-567", "963911234567"),
        ("911234567", "963911234567"),  # bare local
    ],
)
def test_normalise_accepts_every_shape_receptionists_type(raw, expected):
    assert normalise(raw) == expected


@pytest.mark.parametrize("raw", ["", "   ", "abc", "12", None])
def test_normalise_rejects_unusable_numbers(raw):
    with pytest.raises(InvalidPhoneNumber):
        normalise(raw)


def test_wa_me_url_encodes_the_message_body():
    url = wa_me_url("0911234567", "Hello Sara & co")
    assert url.startswith("https://wa.me/963911234567?text=")
    assert "%26" in url  # the ampersand is escaped, not left to break the link


# --- Outbox --------------------------------------------------------------


def test_enqueue_normalises_the_stored_number(patient):
    message = outbox.enqueue(patient.phone, "CUSTOM", "hi")
    assert message.phone == "963911234567"
    assert message.status == WhatsAppMessage.Status.QUEUED


def test_enqueue_fails_a_bad_number_without_raising():
    message = outbox.enqueue("nonsense", "CUSTOM", "hi")
    assert message.status == WhatsAppMessage.Status.FAILED
    assert message.last_error


def test_enqueue_rejects_an_empty_body(patient):
    message = outbox.enqueue(patient.phone, "CUSTOM", "   ")
    assert message.status == WhatsAppMessage.Status.FAILED


def test_drain_sends_queued_messages(patient):
    outbox.enqueue(patient.phone, "CUSTOM", "hi")
    result = outbox.drain()
    assert result["sent"] == 1
    assert WhatsAppMessage.objects.get().status == WhatsAppMessage.Status.SENT


def test_drain_is_idempotent(patient):
    outbox.enqueue(patient.phone, "CUSTOM", "hi")
    assert outbox.drain()["sent"] == 1
    assert outbox.drain()["sent"] == 0  # nothing left to send


def test_a_failed_send_is_retried_not_lost(patient):
    outbox.enqueue(patient.phone, "CUSTOM", "hi")
    with patch.object(
        outbox, "get_provider", **{"return_value.name": "console"}
    ) as provider:
        provider.return_value.send_text.return_value = SendResult(
            ok=False, detail="gateway down", retryable=True
        )
        outbox.drain()

    message = WhatsAppMessage.objects.get()
    assert message.status == WhatsAppMessage.Status.QUEUED  # still queued
    assert message.attempts == 1
    assert message.next_attempt_at > timezone.now()  # backed off


def test_a_permanent_rejection_is_not_retried(patient):
    outbox.enqueue(patient.phone, "CUSTOM", "hi")
    with patch.object(outbox, "get_provider", **{"return_value.name": "console"}) as provider:
        provider.return_value.send_text.return_value = SendResult(
            ok=False, detail="not on WhatsApp", retryable=False
        )
        outbox.drain()

    assert WhatsAppMessage.objects.get().status == WhatsAppMessage.Status.FAILED


def test_retries_are_eventually_given_up_on(patient, settings):
    settings.OUTBOX_MAX_ATTEMPTS = 2
    message = outbox.enqueue(patient.phone, "CUSTOM", "hi")

    with patch.object(outbox, "get_provider", **{"return_value.name": "console"}) as provider:
        provider.return_value.send_text.return_value = SendResult(
            ok=False, detail="gateway down", retryable=True
        )
        for _ in range(3):
            WhatsAppMessage.objects.filter(pk=message.pk).update(next_attempt_at=timezone.now())
            outbox.drain()

    assert WhatsAppMessage.objects.get().status == WhatsAppMessage.Status.FAILED


def test_hourly_cap_stops_sending(patient, settings):
    settings.OUTBOX_MAX_PER_HOUR = 2
    for _ in range(4):
        outbox.enqueue(patient.phone, "CUSTOM", "hi")

    assert outbox.drain()["sent"] == 2
    result = outbox.drain()
    assert result["sent"] == 0
    assert result["reason"] == "hourly_limit_reached"


def test_messages_wait_for_the_send_window(patient, settings):
    # A window that cannot contain "now": start at the current hour + 2,
    # ending an hour later.
    now_hour = timezone.localtime().hour
    settings.OUTBOX_SEND_WINDOW_START = (now_hour + 2) % 24
    settings.OUTBOX_SEND_WINDOW_END = (now_hour + 3) % 24

    outbox.enqueue(patient.phone, "CUSTOM", "hi")
    result = outbox.drain()

    assert result["sent"] == 0
    assert result["reason"] == "outside_send_window"
    message = WhatsAppMessage.objects.get()
    assert message.status == WhatsAppMessage.Status.QUEUED  # held, not dropped
    assert message.next_attempt_at > timezone.now()


def test_retry_puts_a_failed_message_back(patient):
    message = outbox.enqueue("nonsense", "CUSTOM", "hi")
    assert message.status == WhatsAppMessage.Status.FAILED
    outbox.retry(message)
    assert message.status == WhatsAppMessage.Status.QUEUED
    assert message.attempts == 0


# --- Reminders -----------------------------------------------------------


def test_queues_reminder_within_window(patient, doctor):
    appt = _appointment(patient, doctor, hours_from_now=5)
    assert queue_due_reminders() == 1
    appt.refresh_from_db()
    assert appt.reminder_sent_at is not None
    assert WhatsAppMessage.objects.filter(message_type="REMINDER").exists()


def test_skips_appointment_outside_window(patient, doctor):
    _appointment(patient, doctor, hours_from_now=48)
    assert queue_due_reminders() == 0
    assert not WhatsAppMessage.objects.exists()


def test_skips_past_and_non_scheduled_appointments(patient, doctor):
    _appointment(patient, doctor, hours_from_now=-1)
    _appointment(patient, doctor, hours_from_now=2, status="CANCELLED")
    assert queue_due_reminders() == 0


def test_never_double_queues(patient, doctor):
    _appointment(patient, doctor, hours_from_now=3)
    assert queue_due_reminders() == 1
    assert queue_due_reminders() == 0
    assert WhatsAppMessage.objects.count() == 1


def test_failed_reminder_is_retried_rather_than_lost(patient, doctor):
    """The old behaviour marked the appointment reminded before sending, so
    a gateway outage silently burned the reminder. It must now survive."""
    appt = _appointment(patient, doctor, hours_from_now=3)
    queue_due_reminders()

    with patch.object(outbox, "get_provider", **{"return_value.name": "console"}) as provider:
        provider.return_value.send_text.return_value = SendResult(
            ok=False, detail="gateway down", retryable=True
        )
        outbox.drain()

    message = WhatsAppMessage.objects.get()
    assert message.status == WhatsAppMessage.Status.QUEUED  # will try again

    # Once the gateway recovers, the same queued row goes out — no second
    # sweep needed, and the patient gets exactly one reminder.
    WhatsAppMessage.objects.filter(pk=message.pk).update(next_attempt_at=timezone.now())
    assert outbox.drain()["sent"] == 1
    appt.refresh_from_db()
    assert appt.reminder_sent_at is not None


def test_permanently_failed_reminder_releases_its_appointment(patient, doctor):
    """A reminder that can never be delivered must not leave the
    appointment looking reminded, or the desk never learns to chase it."""
    appt = _appointment(patient, doctor, hours_from_now=6)
    queue_due_reminders()
    WhatsAppMessage.objects.update(status=WhatsAppMessage.Status.FAILED)

    assert release_abandoned_claims() == 1
    appt.refresh_from_db()
    assert appt.reminder_sent_at is None  # visible to the next sweep again


def test_a_patient_with_an_unusable_number_does_not_block_the_sweep(doctor):
    good = Patient.objects.create(full_name="Good", phone="+963911234567")
    bad = Patient.objects.create(full_name="Bad", phone="n/a")
    _appointment(bad, doctor, hours_from_now=2)
    _appointment(good, doctor, hours_from_now=2)

    assert queue_due_reminders() == 2
    assert outbox.drain()["sent"] == 1  # the good one still goes out
    assert WhatsAppMessage.objects.filter(status="FAILED").count() == 1


# --- API -----------------------------------------------------------------


def test_send_endpoint_queues_rather_than_claiming_delivery(admin_client, patient):
    response = admin_client.post(
        "/api/whatsapp/send/",
        {"message_type": "CUSTOM", "patient_id": patient.id, "text": "hello"},
        format="json",
    )
    assert response.status_code == 202  # accepted, not "delivered"
    assert response.data["status"] == "QUEUED"
    assert response.data["wa_me_url"].startswith("https://wa.me/963911234567")


def test_send_endpoint_rejects_an_empty_care_plan(admin_client, patient):
    response = admin_client.post(
        "/api/whatsapp/send/",
        {"message_type": "CARE_PLAN", "patient_id": patient.id, "care_plan": "   "},
        format="json",
    )
    assert response.status_code == 400
    assert not WhatsAppMessage.objects.exists()


def test_compose_endpoint_returns_a_link_without_queueing(admin_client, patient):
    response = admin_client.post(
        "/api/whatsapp/compose/",
        {"message_type": "CUSTOM", "patient_id": patient.id, "text": "hello"},
        format="json",
    )
    assert response.status_code == 200
    assert response.data["wa_me_url"].startswith("https://wa.me/963911234567")
    assert not WhatsAppMessage.objects.exists()  # nothing queued


def test_queue_endpoint_reports_depth(admin_client, patient):
    outbox.enqueue(patient.phone, "CUSTOM", "hi")
    response = admin_client.get("/api/whatsapp/queue/")
    assert response.status_code == 200
    assert response.data["queued"] == 1


def test_retry_endpoint_requeues_a_failed_message(admin_client, patient):
    message = outbox.enqueue("nonsense", "CUSTOM", "hi")
    response = admin_client.post(f"/api/whatsapp/messages/{message.id}/retry/")
    assert response.status_code == 200
    assert response.data["status"] == "QUEUED"


def test_retry_endpoint_rejects_a_message_that_did_not_fail(admin_client, patient):
    message = outbox.enqueue(patient.phone, "CUSTOM", "hi")
    response = admin_client.post(f"/api/whatsapp/messages/{message.id}/retry/")
    assert response.status_code == 400


def test_link_endpoints_require_admin(reception_client):
    assert reception_client.get("/api/whatsapp/link-status/").status_code == 403
    assert reception_client.post("/api/whatsapp/link/").status_code == 403
    assert reception_client.post("/api/whatsapp/unlink/").status_code == 403


def test_manual_reminder_trigger_requires_admin(admin_client, reception_client, patient, doctor):
    _appointment(patient, doctor, hours_from_now=1)
    assert reception_client.post("/api/appointments/reminders/run/").status_code == 403

    ok = admin_client.post("/api/appointments/reminders/run/")
    assert ok.status_code == 200
    assert ok.data["queued"] == 1
    assert ok.data["sent"] == 1


# --- Delivery receipts ---------------------------------------------------


def test_webhook_promotes_sent_to_delivered(admin_client, patient, settings):
    message = outbox.enqueue(patient.phone, "CUSTOM", "hi")
    message.status = WhatsAppMessage.Status.SENT
    message.provider_message_id = "ABC123"
    message.save()

    client = APIClient()
    response = client.post(
        "/api/whatsapp/webhook/",
        {"id": "ABC123", "status": "DELIVERED"},
        format="json",
        headers={"X-Auth-Token": settings.BAILEYS_TOKEN},
    )
    assert response.status_code == 200
    message.refresh_from_db()
    assert message.status == WhatsAppMessage.Status.DELIVERED


def test_webhook_never_walks_a_status_backwards(patient, settings):
    message = outbox.enqueue(patient.phone, "CUSTOM", "hi")
    message.status = WhatsAppMessage.Status.READ
    message.provider_message_id = "ABC123"
    message.save()

    client = APIClient()
    client.post(
        "/api/whatsapp/webhook/",
        {"id": "ABC123", "status": "DELIVERED"},
        format="json",
        headers={"X-Auth-Token": settings.BAILEYS_TOKEN},
    )
    message.refresh_from_db()
    assert message.status == WhatsAppMessage.Status.READ  # still read


def test_webhook_rejects_a_bad_token(patient):
    client = APIClient()
    response = client.post(
        "/api/whatsapp/webhook/",
        {"id": "ABC123", "status": "DELIVERED"},
        format="json",
        headers={"X-Auth-Token": "wrong"},
    )
    assert response.status_code == 403


# --- the clinic's clock --------------------------------------------------


def test_reminder_states_the_appointment_time_in_clinic_local_time(patient, doctor, settings):
    """The reminder text is what the patient plans their day around. With
    TIME_ZONE left on UTC, a 10:00 appointment at a UTC+3 clinic told the
    patient "07:00" — three hours early, every single time."""
    import datetime

    from .reminders import _reminder_body

    settings.TIME_ZONE = "Asia/Damascus"
    damascus = datetime.timezone(datetime.timedelta(hours=3))
    appointment = Appointment.objects.create(
        patient=patient,
        doctor=doctor,
        scheduled_at=datetime.datetime(2026, 9, 1, 10, 0, tzinfo=damascus),
        status="SCHEDULED",
    )

    assert "at 10:00" in _reminder_body(appointment)


def test_send_window_is_measured_in_clinic_local_time(settings):
    """The quiet-hours window has to mean the clinic's hours. On UTC it
    silently shifted, so a 09:00-21:00 window ran 12:00-midnight locally
    and messages could go out at midnight."""
    import datetime

    from .outbox import _within_send_window

    settings.TIME_ZONE = "Asia/Damascus"
    settings.OUTBOX_SEND_WINDOW_START = 9
    settings.OUTBOX_SEND_WINDOW_END = 21

    damascus = datetime.timezone(datetime.timedelta(hours=3))
    # 23:00 in Damascus is 20:00 UTC — inside the window only if measured wrong.
    assert not _within_send_window(datetime.datetime(2026, 9, 1, 23, 0, tzinfo=damascus))
    # 10:00 local is squarely inside it.
    assert _within_send_window(datetime.datetime(2026, 9, 1, 10, 0, tzinfo=damascus))
