from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from common.permissions import IsAdmin

from .ledger import box_balances, recent_movements
from .models import CashBox
from .serializers import CashBoxSerializer


@api_view(["GET"])
@permission_classes([IsAdmin])
def treasury(request):
    """Both cash boxes with live balances and recent movements (admin only)."""
    boxes = box_balances()
    return Response(
        {
            "boxes": boxes,
            "movements_usd": recent_movements("USD"),
            "movements_syp": recent_movements("SYP"),
        }
    )


@api_view(["PUT"])
@permission_classes([IsAdmin])
def set_opening_balance(request, currency):
    """Set a cash box's opening balance (admin only).

    Both the currency and the amount are checked before anything is written.
    Previously neither was: a typo'd currency silently created a third cash
    box that `box_balances()` never reports (so the money simply vanished
    from every screen), and a non-numeric amount reached the database as-is
    and surfaced as a 500.
    """
    currency = currency.upper()
    if currency not in CashBox.Currency.values:
        return Response(
            {"detail": f"Unknown currency '{currency}'. Expected one of: "
                       f"{', '.join(CashBox.Currency.values)}."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    box, _ = CashBox.objects.get_or_create(currency=currency)
    serializer = CashBoxSerializer(box, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(box_balances())
