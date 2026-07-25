from collections import OrderedDict

from django.db import transaction
from rest_framework import serializers

from accounts.models import Doctor
from common.money import ZERO, commission, to_money
from inventory.models import InventoryItem
from patients.models import Patient
from services.models import Service


# --- Read serializers ---------------------------------------------------

class InvoiceServiceSerializer(serializers.ModelSerializer):
    class Meta:
        from .models import InvoiceService

        model = InvoiceService
        fields = ["service", "service_name", "quantity", "unit_price_usd", "unit_price_syp"]


class InvoiceMaterialSerializer(serializers.ModelSerializer):
    class Meta:
        from .models import InvoiceMaterial

        model = InvoiceMaterial
        fields = ["inventory_item", "item_name", "quantity_used"]


class InvoiceSerializer(serializers.ModelSerializer):
    """Full invoice representation used by the ledger and checkout result."""

    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    doctor_name = serializers.CharField(source="doctor.name", read_only=True)
    services = InvoiceServiceSerializer(many=True, read_only=True)
    materials = InvoiceMaterialSerializer(many=True, read_only=True)

    class Meta:
        from .models import Invoice

        model = Invoice
        fields = [
            "id",
            "created_at",
            "patient",
            "patient_name",
            "doctor",
            "doctor_name",
            "paid_usd",
            "paid_syp",
            "material_cost_usd",
            "material_cost_syp",
            "doctor_commission_usd",
            "doctor_commission_syp",
            "payment_status",
            "notes",
            "services",
            "materials",
        ]


# --- Checkout (write) serializer ---------------------------------------

class CheckoutLineSerializer(serializers.Serializer):
    service_id = serializers.IntegerField()
    quantity = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)


class CheckoutSerializer(serializers.Serializer):
    """Validates and atomically executes an invoice checkout.

    Responsibilities inside one `transaction.atomic` block:
      1. Snapshot each treatment line's price.
      2. Aggregate default materials, lock inventory rows, deduct stock.
      3. Compute per-currency material cost.
      4. Compute per-currency doctor commission from profit.
      5. Update the patient's cached lifetime spend (drives VIP tier).
    """

    patient_id = serializers.IntegerField()
    doctor_id = serializers.IntegerField()
    services = CheckoutLineSerializer(many=True)
    paid_usd = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0, default=0)
    paid_syp = serializers.DecimalField(max_digits=16, decimal_places=2, min_value=0, default=0)
    payment_status = serializers.ChoiceField(
        choices=["PAID", "PARTIAL", "UNPAID"], default="PAID"
    )
    notes = serializers.CharField(required=False, allow_blank=True, default="")

    def validate_patient_id(self, value):
        if not Patient.objects.filter(pk=value).exists():
            raise serializers.ValidationError("Patient does not exist.")
        return value

    def validate_doctor_id(self, value):
        if not Doctor.objects.filter(pk=value).exists():
            raise serializers.ValidationError("Doctor does not exist.")
        return value

    def validate_services(self, value):
        if not value:
            raise serializers.ValidationError("At least one treatment line is required.")
        ids = [line["service_id"] for line in value]
        found = set(Service.objects.filter(pk__in=ids).values_list("pk", flat=True))
        missing = [sid for sid in ids if sid not in found]
        if missing:
            raise serializers.ValidationError(f"Unknown service id(s): {missing}.")
        return value

    @transaction.atomic
    def create(self, validated_data):
        from .models import Invoice, InvoiceMaterial, InvoiceService

        # Lock the patient row so concurrent checkouts don't clobber lifetime spend.
        patient = Patient.objects.select_for_update().get(pk=validated_data["patient_id"])
        doctor = Doctor.objects.get(pk=validated_data["doctor_id"])

        paid_usd = to_money(validated_data.get("paid_usd"))
        paid_syp = to_money(validated_data.get("paid_syp"))

        services = {
            s.pk: s
            for s in Service.objects.filter(
                pk__in=[l["service_id"] for l in validated_data["services"]]
            ).prefetch_related("service_materials__inventory_item")
        }

        # Aggregate required material quantities across every treatment line.
        required = OrderedDict()  # inventory_item_id -> total quantity
        line_snapshots = []
        for line in validated_data["services"]:
            service = services[line["service_id"]]
            qty = to_money(line["quantity"])
            line_snapshots.append((service, qty))
            for link in service.service_materials.all():
                required[link.inventory_item_id] = (
                    required.get(link.inventory_item_id, ZERO) + link.quantity_used * qty
                )

        # Lock the inventory rows in a stable order, verify and deduct stock.
        items = {
            item.pk: item
            for item in InventoryItem.objects.select_for_update()
            .filter(pk__in=required.keys())
            .order_by("pk")
        }

        material_cost_usd = ZERO
        material_cost_syp = ZERO
        material_records = []
        for item_id, needed in required.items():
            item = items[item_id]
            if item.stock_quantity < needed:
                raise serializers.ValidationError(
                    {
                        "services": (
                            f"Insufficient stock for '{item.name}': "
                            f"need {needed}, have {item.stock_quantity}."
                        )
                    }
                )
            item.stock_quantity = item.stock_quantity - needed
            item.save(update_fields=["stock_quantity"])
            material_cost_usd += to_money(item.cost_price_usd) * needed
            material_cost_syp += to_money(item.cost_price_syp) * needed
            material_records.append((item, needed))

        material_cost_usd = to_money(material_cost_usd)
        material_cost_syp = to_money(material_cost_syp)

        # Profit-based commission, per currency, never negative.
        commission_usd = commission(paid_usd, material_cost_usd, doctor.commission_percent)
        commission_syp = commission(paid_syp, material_cost_syp, doctor.commission_percent)

        invoice = Invoice.objects.create(
            patient=patient,
            doctor=doctor,
            paid_usd=paid_usd,
            paid_syp=paid_syp,
            material_cost_usd=material_cost_usd,
            material_cost_syp=material_cost_syp,
            doctor_commission_usd=commission_usd,
            doctor_commission_syp=commission_syp,
            payment_status=validated_data.get("payment_status", "PAID"),
            notes=validated_data.get("notes", ""),
        )

        InvoiceService.objects.bulk_create(
            [
                InvoiceService(
                    invoice=invoice,
                    service=service,
                    service_name=service.name,
                    quantity=qty,
                    unit_price_usd=to_money(service.base_price_usd),
                    unit_price_syp=to_money(service.base_price_syp),
                )
                for service, qty in line_snapshots
            ]
        )

        InvoiceMaterial.objects.bulk_create(
            [
                InvoiceMaterial(
                    invoice=invoice,
                    inventory_item=item,
                    item_name=item.name,
                    quantity_used=needed,
                )
                for item, needed in material_records
            ]
        )

        # Update cached lifetime spend — this drives the VIP tier property.
        patient.total_paid_usd = to_money(patient.total_paid_usd) + paid_usd
        patient.total_paid_syp = to_money(patient.total_paid_syp) + paid_syp
        patient.save(update_fields=["total_paid_usd", "total_paid_syp"])

        return invoice
