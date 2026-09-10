"""Keeping inventory in step with a case's status.

Opening a case deducts the materials its treatments consume. Cancelling it
has to give them back — the treatment never happened, so the stock is still
on the shelf. Without this, every cancelled case permanently ate its
materials: the physical count and the system's count drifted apart with no
record of why, and re-order thresholds fired on stock the clinic still had.

Both directions are guarded by `Case.materials_returned`, so the operations
are idempotent — cancelling twice, or saving a cancelled case again, moves
stock exactly once.
"""

from django.db import transaction
from rest_framework import serializers

from inventory.models import InventoryItem


@transaction.atomic
def return_materials(case) -> bool:
    """Put a cancelled case's materials back into stock. Idempotent."""
    if case.materials_returned:
        return False

    materials = list(case.materials.all())
    if materials:
        items = {
            item.pk: item
            for item in InventoryItem.objects.select_for_update()
            .filter(pk__in=[m.inventory_item_id for m in materials])
            .order_by("pk")
        }
        for material in materials:
            item = items.get(material.inventory_item_id)
            if item is None:
                continue  # item deleted since; nothing to credit back
            item.stock_quantity = item.stock_quantity + material.quantity_used
            item.save(update_fields=["stock_quantity"])

    case.materials_returned = True
    case.save(update_fields=["materials_returned"])
    return True


@transaction.atomic
def reserve_materials(case) -> bool:
    """Take the materials back out of stock when a case is un-cancelled.

    Reopening a cancelled case means the treatment is happening after all,
    so the stock has to come off the shelf again — and it can legitimately
    fail, if the items were used elsewhere in the meantime. Failing loudly
    is right: silently reopening a case the clinic cannot supply would put
    the stock count back into exactly the drift this module exists to stop.
    """
    if not case.materials_returned:
        return False

    materials = list(case.materials.all())
    if materials:
        items = {
            item.pk: item
            for item in InventoryItem.objects.select_for_update()
            .filter(pk__in=[m.inventory_item_id for m in materials])
            .order_by("pk")
        }
        for material in materials:
            item = items.get(material.inventory_item_id)
            if item is None:
                continue
            if item.stock_quantity < material.quantity_used:
                raise serializers.ValidationError(
                    {
                        "status": (
                            f"Cannot reopen this case: '{item.name}' is short "
                            f"{material.quantity_used - item.stock_quantity}. "
                            "Restock it first."
                        )
                    }
                )
        for material in materials:
            item = items.get(material.inventory_item_id)
            if item is None:
                continue
            item.stock_quantity = item.stock_quantity - material.quantity_used
            item.save(update_fields=["stock_quantity"])

    case.materials_returned = False
    case.save(update_fields=["materials_returned"])
    return True


def sync_for_status(case, previous_status: str) -> None:
    """Move stock to match a status change, in whichever direction it went."""
    from .models import Case

    became_cancelled = (
        case.status == Case.Status.CANCELLED and previous_status != Case.Status.CANCELLED
    )
    was_uncancelled = (
        previous_status == Case.Status.CANCELLED and case.status != Case.Status.CANCELLED
    )

    if became_cancelled:
        return_materials(case)
    elif was_uncancelled:
        reserve_materials(case)
