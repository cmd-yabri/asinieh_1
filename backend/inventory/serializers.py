from rest_framework import serializers

from .models import InventoryItem


class InventoryItemSerializer(serializers.ModelSerializer):
    is_low_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = InventoryItem
        fields = [
            "id",
            "name",
            "stock_quantity",
            "unit",
            "cost_price_usd",
            "cost_price_syp",
            "minimum_threshold",
            "is_low_stock",
        ]

    def validate_name(self, value):
        if not value.strip():
            raise serializers.ValidationError("Item name is required.")
        return value.strip()
