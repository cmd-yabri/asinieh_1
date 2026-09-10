from django.db import transaction
from rest_framework import serializers

from .models import Service, ServiceMaterial


class ServiceMaterialSerializer(serializers.ModelSerializer):
    inventory_item_name = serializers.CharField(source="inventory_item.name", read_only=True)

    class Meta:
        model = ServiceMaterial
        fields = ["inventory_item", "inventory_item_name", "quantity_used"]


class ServiceSerializer(serializers.ModelSerializer):
    service_materials = ServiceMaterialSerializer(many=True, required=False)
    # Auto-computed costs and margin (read-only), shown live in the UI.
    material_cost_usd = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    material_cost_syp = serializers.DecimalField(max_digits=16, decimal_places=2, read_only=True)
    total_cost_usd = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    total_cost_syp = serializers.DecimalField(max_digits=16, decimal_places=2, read_only=True)
    margin_usd = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    margin_syp = serializers.DecimalField(max_digits=16, decimal_places=2, read_only=True)

    class Meta:
        model = Service
        fields = [
            "id",
            "name",
            "base_cost_usd",
            "base_cost_syp",
            "selling_price_usd",
            "selling_price_syp",
            "material_cost_usd",
            "material_cost_syp",
            "total_cost_usd",
            "total_cost_syp",
            "margin_usd",
            "margin_syp",
            "service_materials",
        ]

    def validate_name(self, value):
        if not value.strip():
            raise serializers.ValidationError("Treatment name is required.")
        return value.strip()

    def _write_materials(self, service, materials):
        """Replace a service's material recipe with the supplied list."""
        service.service_materials.all().delete()
        for material in materials:
            ServiceMaterial.objects.create(
                service=service,
                inventory_item=material["inventory_item"],
                quantity_used=material.get("quantity_used", 0),
            )

    @transaction.atomic
    def create(self, validated_data):
        materials = validated_data.pop("service_materials", [])
        service = Service.objects.create(**validated_data)
        self._write_materials(service, materials)
        return service

    @transaction.atomic
    def update(self, instance, validated_data):
        materials = validated_data.pop("service_materials", None)
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()
        if materials is not None:
            self._write_materials(instance, materials)
        return instance
