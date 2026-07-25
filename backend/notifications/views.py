from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .evolution import send_text
from .messages import build_message
from .models import WhatsAppLog
from .serializers import SendMessageSerializer, WhatsAppLogSerializer


@api_view(["POST"])
def send_whatsapp_notification(request):
    """Build, dispatch, and log a WhatsApp notification via the Evolution API.

    Delivery failure is not a request error: we always persist a log entry so
    the UI can show a Delivered/Failed history, and return the log itself.
    """
    serializer = SendMessageSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    phone, message_type, body = build_message(serializer.validated_data)
    success, detail = send_text(phone, body)

    log = WhatsAppLog.objects.create(
        phone=phone,
        message_type=message_type,
        body=body,
        success=success,
        response_detail=detail,
    )
    return Response(
        WhatsAppLogSerializer(log).data,
        status=status.HTTP_200_OK if success else status.HTTP_502_BAD_GATEWAY,
    )


@api_view(["GET"])
def whatsapp_logs(request):
    """Return the most recent WhatsApp message log entries."""
    logs = WhatsAppLog.objects.all()[:100]
    return Response(WhatsAppLogSerializer(logs, many=True).data)
