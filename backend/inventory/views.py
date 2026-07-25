from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import InventoryItem
from .serializers import InventoryItemSerializer


@api_view(["GET", "POST"])
def inventory_list(request):
    """List inventory (optionally only low-stock) or create a new item."""
    if request.method == "GET":
        items = InventoryItem.objects.all()
        if request.query_params.get("low_stock") in ("1", "true", "True"):
            items = [item for item in items if item.is_low_stock]
        return Response(InventoryItemSerializer(items, many=True).data)

    serializer = InventoryItemSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(["GET", "PUT", "DELETE"])
def inventory_detail(request, pk):
    item = get_object_or_404(InventoryItem, pk=pk)

    if request.method == "GET":
        return Response(InventoryItemSerializer(item).data)

    if request.method == "DELETE":
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = InventoryItemSerializer(item, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)
