from collections import OrderedDict

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from accounts.models import Doctor
from common.money import ZERO, to_money
from inventory.models import InventoryItem
from patients.models import Patient
from services.models import Service

from .models import Case, CaseItem, CaseMaterial, Payment


# --- read serializers ---------------------------------------------------

class CaseItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = CaseItem
        fields = [
            "service",
            "service_name",
            "quantity",
            "unit_selling_usd",
            "unit_selling_syp",
            "cost_usd",
            "cost_syp",
        ]


class CaseMaterialSerializer(serializers.ModelSerializer):
    class Meta:
        model = CaseMaterial
        fields = ["inventory_item", "item_name", "quantity_used"]


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = ["id", "amount_usd", "amount_syp", "paid_on", "note", "created_at"]


class CaseSerializer(serializers.ModelSerializer):
    """Full case view used by the list and the case detail page."""

    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    doctor_name = serializers.CharField(source="doctor.name", read_only=True, default=None)
    net_total_usd = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    net_total_syp = serializers.DecimalField(max_digits=16, decimal_places=2, read_only=True)
    paid_usd = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    paid_syp = serializers.DecimalField(max_digits=16, decimal_places=2, read_only=True)
    balance_usd = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    balance_syp = serializers.DecimalField(max_digits=16, decimal_places=2, read_only=True)
    commission_usd = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    commission_syp = serializers.DecimalField(max_digits=16, decimal_places=2, read_only=True)
    payment_status = serializers.CharField(read_only=True)
    items = CaseItemSerializer(many=True, read_only=True)
    materials = CaseMaterialSerializer(many=True, read_only=True)
    payments = PaymentSerializer(many=True, read_only=True)

    class Meta:
        model = Case
        fields = [
            "id",
            "patient",
            "patient_name",
            "doctor",
            "doctor_name",
            "title",
            "status",
            "total_usd",
            "total_syp",
            "discount_usd",
            "discount_syp",
            "net_total_usd",
            "net_total_syp",
            "paid_usd",
            "paid_syp",
            "balance_usd",
            "balance_syp",
            "material_cost_usd",
            "material_cost_syp",
            "commission_usd",
            "commission_syp",
            "payment_status",
            "notes",
            "created_at",
            "items",
            "materials",
            "payments",
        ]


# --- write serializers --------------------------------------------------

class CaseItemInputSerializer(serializers.Serializer):
    service_id = serializers.IntegerField()
    quantity = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0, default=1)


class CaseCreateSerializer(serializers.Serializer):
    """Creates a case: snapshots pricing, deducts stock, sets the agreed total."""

    patient_id = serializers.IntegerField()
    doctor_id = serializers.IntegerField(required=False, allow_null=True)
    title = serializers.CharField(required=False, allow_blank=True, default="")
    items = CaseItemInputSerializer(many=True)
    total_usd = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=0, required=False, allow_null=True
    )
    total_syp = serializers.DecimalField(
        max_digits=16, decimal_places=2, min_value=0, required=False, allow_null=True
    )
    discount_usd = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0, default=0)
    discount_syp = serializers.DecimalField(max_digits=16, decimal_places=2, min_value=0, default=0)
    notes = serializers.CharField(required=False, allow_blank=True, default="")

    def validate_patient_id(self, value):
        if not Patient.objects.filter(pk=value).exists():
            raise serializers.ValidationError("Patient does not exist.")
        return value

    def validate_doctor_id(self, value):
        if value and not Doctor.objects.filter(pk=value).exists():
            raise serializers.ValidationError("Doctor does not exist.")
        return value

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError("Add at least one treatment to the case.")
        ids = [line["service_id"] for line in value]
        found = set(Service.objects.filter(pk__in=ids).values_list("pk", flat=True))
        missing = [sid for sid in ids if sid not in found]
        if missing:
            raise serializers.ValidationError(f"Unknown treatment id(s): {missing}.")
        return value

    @transaction.atomic
    def create(self, validated_data):
        patient = Patient.objects.get(pk=validated_data["patient_id"])
        doctor = None
        if validated_data.get("doctor_id"):
            doctor = Doctor.objects.get(pk=validated_data["doctor_id"])

        services = {
            s.pk: s
            for s in Service.objects.filter(
                pk__in=[l["service_id"] for l in validated_data["items"]]
            ).prefetch_related("service_materials__inventory_item")
        }

        # Per-item pricing + material needs; accumulate global stock requirement.
        required = OrderedDict()  # inventory_item_id -> total qty
        item_calcs = []  # (service, qty, mat_usd, mat_syp)
        list_usd = ZERO
        list_syp = ZERO
        for line in validated_data["items"]:
            service = services[line["service_id"]]
            qty = to_money(line["quantity"])
            mat_usd = ZERO
            mat_syp = ZERO
            for link in service.service_materials.all():
                need = link.quantity_used * qty
                required[link.inventory_item_id] = required.get(link.inventory_item_id, ZERO) + need
                mat_usd += to_money(link.inventory_item.cost_price_usd) * need
                mat_syp += to_money(link.inventory_item.cost_price_syp) * need
            item_calcs.append((service, qty, to_money(mat_usd), to_money(mat_syp)))
            list_usd += to_money(service.selling_price_usd) * qty
            list_syp += to_money(service.selling_price_syp) * qty

        # Lock and deduct stock in a stable order.
        items = {
            item.pk: item
            for item in InventoryItem.objects.select_for_update()
            .filter(pk__in=required.keys())
            .order_by("pk")
        }
        material_records = []
        for item_id, needed in required.items():
            item = items[item_id]
            if item.stock_quantity < needed:
                raise serializers.ValidationError(
                    {"items": f"Insufficient stock for '{item.name}': need {needed}, have {item.stock_quantity}."}
                )
            item.stock_quantity = item.stock_quantity - needed
            item.save(update_fields=["stock_quantity"])
            material_records.append((item, needed))

        material_cost_usd = to_money(sum((c[2] for c in item_calcs), ZERO))
        material_cost_syp = to_money(sum((c[3] for c in item_calcs), ZERO))

        # Agreed total defaults to the summed selling price, then is editable.
        provided_usd = validated_data.get("total_usd")
        provided_syp = validated_data.get("total_syp")
        total_usd = to_money(provided_usd) if provided_usd is not None else to_money(list_usd)
        total_syp = to_money(provided_syp) if provided_syp is not None else to_money(list_syp)

        title = validated_data.get("title") or ", ".join(s.name for s, *_ in item_calcs)[:150]

        case = Case.objects.create(
            patient=patient,
            doctor=doctor,
            title=title,
            total_usd=total_usd,
            total_syp=total_syp,
            discount_usd=to_money(validated_data.get("discount_usd")),
            discount_syp=to_money(validated_data.get("discount_syp")),
            material_cost_usd=material_cost_usd,
            material_cost_syp=material_cost_syp,
            notes=validated_data.get("notes", ""),
        )

        CaseItem.objects.bulk_create(
            [
                CaseItem(
                    case=case,
                    service=service,
                    service_name=service.name,
                    quantity=qty,
                    unit_selling_usd=to_money(service.selling_price_usd),
                    unit_selling_syp=to_money(service.selling_price_syp),
                    cost_usd=to_money(to_money(service.base_cost_usd) * qty + mat_usd),
                    cost_syp=to_money(to_money(service.base_cost_syp) * qty + mat_syp),
                )
                for service, qty, mat_usd, mat_syp in item_calcs
            ]
        )
        CaseMaterial.objects.bulk_create(
            [
                CaseMaterial(case=case, inventory_item=item, item_name=item.name, quantity_used=needed)
                for item, needed in material_records
            ]
        )
        return case


class CaseUpdateSerializer(serializers.ModelSerializer):
    """Edit the money/status side of a case (not its treatment items)."""

    class Meta:
        model = Case
        fields = ["title", "doctor", "status", "total_usd", "total_syp", "discount_usd", "discount_syp", "notes"]
        extra_kwargs = {field: {"required": False} for field in fields}


class AddPaymentSerializer(serializers.Serializer):
    """Records a dated payment against a case (extra/installment payments allowed)."""

    amount_usd = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0, default=0)
    amount_syp = serializers.DecimalField(max_digits=16, decimal_places=2, min_value=0, default=0)
    paid_on = serializers.DateField(required=False)
    note = serializers.CharField(required=False, allow_blank=True, default="")

    def validate(self, attrs):
        if to_money(attrs.get("amount_usd")) <= ZERO and to_money(attrs.get("amount_syp")) <= ZERO:
            raise serializers.ValidationError("Enter a payment amount in at least one currency.")
        return attrs

    @transaction.atomic
    def save(self, case):
        add_usd = to_money(self.validated_data.get("amount_usd"))
        add_syp = to_money(self.validated_data.get("amount_syp"))

        payment = Payment.objects.create(
            case=case,
            amount_usd=add_usd,
            amount_syp=add_syp,
            # The clinic's date, not the server's — they differ either side
            # of local midnight, and the dashboard counts "today" in local time.
            paid_on=self.validated_data.get("paid_on") or timezone.localdate(),
            note=self.validated_data.get("note", ""),
        )

        # Keep the patient's lifetime spend (VIP tier) in step with cash received.
        patient = Patient.objects.select_for_update().get(pk=case.patient_id)
        patient.total_paid_usd = to_money(patient.total_paid_usd) + add_usd
        patient.total_paid_syp = to_money(patient.total_paid_syp) + add_syp
        patient.save(update_fields=["total_paid_usd", "total_paid_syp"])
        return payment
