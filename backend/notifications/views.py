"""WhatsApp API: queueing messages, linking the line, and delivery receipts."""

from django.conf import settings
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from common.permissions import IsAdmin

from . import outbox
from .messages import build_message
from .models import WhatsAppMessage
from .phone import InvalidPhoneNumber, wa_me_url
from .providers import get_provider
from .serializers import SendMessageSerializer, WhatsAppMessageSerializer


@api_view(["POST"])
def send_whatsapp_notification(request):
    """Queue a WhatsApp notification and return the queued row.

    This returns 202, not 200: the message is now durably queued, but it
    has not been delivered yet and saying otherwise is how the old version
    ended up showing "Delivered" for messages that never arrived. The
    response carries a `wa_me_url` so the desk can send it by hand right
    away if they don't want to wait for the queue.
    """
    serializer = SendMessageSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    phone, message_type, body = build_message(serializer.validated_data)
    message = outbox.enqueue(phone=phone, message_type=message_type, body=body)

    payload = WhatsAppMessageSerializer(message).data
    if message.status == WhatsAppMessage.Status.FAILED:
        payload["detail"] = message.last_error
        return Response(payload, status=status.HTTP_400_BAD_REQUEST)

    return Response(payload, status=status.HTTP_202_ACCEPTED)


@api_view(["POST"])
def compose_whatsapp_message(request):
    """Build a message and return its click-to-chat link without queueing.

    The zero-infrastructure delivery path: the browser opens the returned
    URL, WhatsApp launches with the text pre-filled, and the receptionist
    presses send. No gateway, no session, no ban risk — which is exactly
    what makes it the right fallback when the gateway is down.
    """
    serializer = SendMessageSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    phone, message_type, body = build_message(serializer.validated_data)
    try:
        url = wa_me_url(phone, body)
    except InvalidPhoneNumber as exc:
        return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    return Response({"phone": phone, "message_type": message_type, "body": body, "wa_me_url": url})


@api_view(["GET"])
def whatsapp_logs(request):
    """Recent messages, newest first, optionally filtered by status."""
    messages = WhatsAppMessage.objects.all()
    state = request.query_params.get("status")
    if state:
        messages = messages.filter(status=state.upper())
    return Response(WhatsAppMessageSerializer(messages[:100], many=True).data)


@api_view(["GET"])
def whatsapp_queue(request):
    """Queue health: depth by state, pacing budget, and the send window."""
    return Response(outbox.queue_stats())


@api_view(["POST"])
def retry_whatsapp_message(request, pk):
    """Put one failed message back on the queue."""
    message = get_object_or_404(WhatsAppMessage, pk=pk)
    if message.status != WhatsAppMessage.Status.FAILED:
        return Response(
            {"detail": "Only failed messages can be retried."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    outbox.retry(message)
    return Response(WhatsAppMessageSerializer(message).data)


@api_view(["POST"])
def cancel_whatsapp_message(request, pk):
    """Drop a message that hasn't gone out yet."""
    message = get_object_or_404(WhatsAppMessage, pk=pk)
    if message.status != WhatsAppMessage.Status.QUEUED:
        return Response(
            {"detail": "Only queued messages can be cancelled."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    message.status = WhatsAppMessage.Status.CANCELLED
    message.save()
    return Response(WhatsAppMessageSerializer(message).data)


@api_view(["POST"])
@permission_classes([IsAdmin])
def flush_whatsapp_queue(request):
    """Drain the queue now instead of waiting for the next poll.

    Runs unpaced: the admin pressed the button and is watching, and the
    hourly cap still applies, so the anti-ban protection that matters is
    intact without making them sit through the jitter gaps.
    """
    limit = int(request.data.get("limit") or 25)
    return Response(outbox.drain(limit=limit, pace=False))


@api_view(["GET"])
@permission_classes([IsAdmin])
def whatsapp_link_status(request):
    """Report whether the gateway is connected to the clinic's WhatsApp."""
    state = get_provider().status()
    return Response(
        {
            "connected": state.connected,
            "state": state.state,
            "detail": state.detail,
            "qr": state.qr,
            "pairing_code": state.pairing_code,
            "provider": settings.WHATSAPP_PROVIDER,
            "raw": state.raw,
        }
    )


@api_view(["POST"])
@permission_classes([IsAdmin])
def whatsapp_link(request):
    """Start linking the clinic's WhatsApp line.

    Send a `phone` to get a pairing code to type into WhatsApp; send
    nothing to get a QR code to scan. Both routes exist because WhatsApp
    intermittently refuses one or the other, and being stuck with only the
    broken one is what makes linking feel unreliable.
    """
    phone = str(request.data.get("phone", "")).strip()
    result = get_provider().start_link(phone)

    if result.state in ("error", "offline"):
        return Response({"detail": result.detail}, status=status.HTTP_502_BAD_GATEWAY)

    return Response(
        {
            "connected": result.connected,
            "state": result.state,
            "detail": result.detail,
            "qr": result.qr,
            "pairing_code": result.pairing_code,
            # Echoed back so the UI can label which method it got.
            "method": "pairing_code" if phone else "qr",
        }
    )


@api_view(["POST"])
@permission_classes([IsAdmin])
def whatsapp_unlink(request):
    """Unlink the current session, e.g. before connecting a new number."""
    result = get_provider().logout()
    if not result.ok:
        return Response({"detail": result.detail}, status=status.HTTP_502_BAD_GATEWAY)
    return Response({"detail": result.detail})


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def whatsapp_webhook(request):
    """Delivery receipts from the gateway.

    This is what turns "the gateway accepted it" into "the patient's phone
    actually received it". Without it the log can only ever report that a
    message was handed over, which is why every send used to look
    successful even when nothing arrived.

    Authenticated by the shared sidecar token rather than a JWT, because
    the caller is a local process, not a logged-in user.
    """
    token = request.headers.get("X-Auth-Token", "")
    if not token or token != settings.BAILEYS_TOKEN:
        return Response({"detail": "Invalid token."}, status=status.HTTP_403_FORBIDDEN)

    message_id = str(request.data.get("id") or "").strip()
    receipt = str(request.data.get("status") or "").upper()
    if not message_id:
        return Response({"detail": "Missing message id."}, status=status.HTTP_400_BAD_REQUEST)

    mapping = {
        "DELIVERED": WhatsAppMessage.Status.DELIVERED,
        "READ": WhatsAppMessage.Status.READ,
        "PLAYED": WhatsAppMessage.Status.READ,
        "FAILED": WhatsAppMessage.Status.FAILED,
        "ERROR": WhatsAppMessage.Status.FAILED,
    }
    new_status = mapping.get(receipt)
    if new_status is None:
        return Response({"detail": f"Ignored status '{receipt}'."})

    message = WhatsAppMessage.objects.filter(provider_message_id=message_id).first()
    if message is None:
        # Not an error: WhatsApp reports status for everything on the
        # account, and receipts can outlive a gateway restart. A 404 here
        # just filled the server log with "Not Found" for normal traffic.
        return Response({"detail": "No queued message matches this id; ignored."})

    # Never walk a receipt backwards: WhatsApp can deliver a "delivered"
    # callback after a "read" one, and a read message is not less delivered.
    rank = {
        WhatsAppMessage.Status.SENT: 1,
        WhatsAppMessage.Status.DELIVERED: 2,
        WhatsAppMessage.Status.READ: 3,
    }
    if rank.get(new_status, 0) and rank.get(new_status, 0) <= rank.get(message.status, 0):
        return Response({"detail": "Already at or past this status."})

    message.status = new_status
    if new_status == WhatsAppMessage.Status.FAILED:
        message.last_error = str(request.data.get("detail") or "Rejected by WhatsApp.")
    message.save()
    return Response({"detail": "Recorded."})
