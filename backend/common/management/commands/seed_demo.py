"""Populate the database with realistic demo data.

Creates doctors, patients, inventory, services (with material recipes),
appointments, expenses, and runs a batch of real checkouts through the
checkout serializer so invoices, stock deduction, commissions, and VIP
tiers are all consistent with the business logic.

    python manage.py seed_demo            # add demo data
    python manage.py seed_demo --reset    # wipe demo tables first, then add

Idempotent-ish: use --reset to start clean. Never touches user accounts.
"""

import random
from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from accounts.models import Doctor
from appointments.models import Appointment
from expenses.models import Expense
from inventory.models import InventoryItem
from invoices.models import Invoice
from invoices.serializers import CheckoutSerializer
from notifications.models import WhatsAppLog
from patients.models import Patient
from services.models import Service, ServiceMaterial

DOCTORS = [
    ("Dr. Lina Haddad", 40),
    ("Dr. Omar Kassab", 35),
    ("Dr. Rana Nasser", 45),
    ("Dr. Sami Aziz", 30),
]

PATIENTS = [
    ("Sara Khoury", "+963931000001", "Mild hypertension, monitored.", "Lidocaine sensitivity"),
    ("Maya Fares", "+963931000002", "", ""),
    ("Nour Haddad", "+963931000003", "Prior filler 2023.", ""),
    ("Lara Suleiman", "+963931000004", "", "Penicillin allergy"),
    ("Yara Ibrahim", "+963931000005", "Migraines.", ""),
    ("Dana Aziz", "+963931000006", "", ""),
    ("Rima Saleh", "+963931000007", "Thyroid, stable.", "Latex allergy"),
    ("Hala Mansour", "+963931000008", "", ""),
    ("Tala Yousef", "+963931000009", "Prior botox 6 months ago.", ""),
    ("Farah Deeb", "+963931000010", "", "Aspirin sensitivity"),
    ("Salma Karam", "+963931000011", "", ""),
    ("Joud Rahal", "+963931000012", "Anemia, treated.", ""),
]

# name, stock, unit, cost_usd, cost_syp, threshold
INVENTORY = [
    ("Botox 100u vial", 25, "VIALS", 120, 480000, 5),
    ("Juvederm Filler 1ml", 30, "ML", 90, 360000, 6),
    ("Restylane 1ml", 18, "ML", 85, 340000, 6),
    ("Hyaluronidase", 40, "UNITS", 15, 60000, 8),
    ("Numbing cream tube", 60, "PIECES", 8, 32000, 10),
    ("Mesotherapy serum", 4, "ML", 55, 220000, 6),  # intentionally low stock
    ("Laser tips", 50, "PIECES", 12, 48000, 12),
    ("Sterile needles", 200, "PIECES", 1, 4000, 40),
]

# name, price_usd, price_syp, [(item_name, qty), ...]
SERVICES = [
    ("Botox 1 Area", 250, 1_000_000, [("Botox 100u vial", 1), ("Numbing cream tube", 1), ("Sterile needles", 2)]),
    ("Botox 3 Areas", 600, 2_400_000, [("Botox 100u vial", 2), ("Numbing cream tube", 1), ("Sterile needles", 4)]),
    ("Filler 1ml (Juvederm)", 400, 1_600_000, [("Juvederm Filler 1ml", 1), ("Numbing cream tube", 1), ("Sterile needles", 2)]),
    ("Filler 1ml (Restylane)", 380, 1_520_000, [("Restylane 1ml", 1), ("Numbing cream tube", 1), ("Sterile needles", 2)]),
    ("Filler Dissolve", 150, 600_000, [("Hyaluronidase", 2), ("Sterile needles", 1)]),
    ("Laser Session (Face)", 120, 480_000, [("Laser tips", 1)]),
    ("Mesotherapy", 200, 800_000, [("Mesotherapy serum", 1), ("Sterile needles", 3)]),
    ("Consultation", 30, 120_000, []),
]

EXPENSE_ROWS = [
    ("RENT", 1500, 6_000_000, "Monthly clinic rent"),
    ("UTILITIES", 200, 800_000, "Electricity and water"),
    ("SALARY", 900, 3_600_000, "Receptionist salary"),
    ("MATERIALS", 1200, 4_800_000, "Botox restock order"),
    ("UTILITIES", 60, 240_000, "Internet"),
    ("OTHER", 150, 600_000, "Cleaning supplies"),
    ("MATERIALS", 700, 2_800_000, "Filler restock"),
]


class Command(BaseCommand):
    help = "Populate the database with demo data (doctors, patients, catalog, invoices, etc.)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete existing demo data (not user accounts) before seeding.",
        )

    def handle(self, *args, **options):
        random.seed(42)

        if options["reset"]:
            self._reset()

        doctors = self._doctors()
        patients = self._patients()
        items = self._inventory()
        services = self._services(items)
        self._expenses()
        self._checkouts(doctors, patients, services)
        self._appointments(doctors, patients, services)
        self._whatsapp_logs(patients)

        self.stdout.write(self.style.SUCCESS("\nDemo data seeded:"))
        for model in (Doctor, Patient, InventoryItem, Service, Invoice, Appointment, Expense, WhatsAppLog):
            self.stdout.write(f"  {model.__name__:15} {model.objects.count()}")

    # --- steps ----------------------------------------------------------

    def _reset(self):
        for model in (WhatsAppLog, Appointment, Invoice, Expense, ServiceMaterial, Service, InventoryItem, Patient, Doctor):
            model.objects.all().delete()
        self.stdout.write("Cleared existing demo data.")

    def _doctors(self):
        doctors = []
        for name, pct in DOCTORS:
            doctor, _ = Doctor.objects.get_or_create(name=name, defaults={"commission_percent": pct})
            doctors.append(doctor)
        return doctors

    def _patients(self):
        patients = []
        for full_name, phone, history, allergy in PATIENTS:
            patient, _ = Patient.objects.get_or_create(
                phone=phone,
                defaults={
                    "full_name": full_name,
                    "medical_history": history,
                    "allergy_warnings": allergy,
                },
            )
            patients.append(patient)
        return patients

    def _inventory(self):
        items = {}
        for name, stock, unit, usd, syp, threshold in INVENTORY:
            item, _ = InventoryItem.objects.get_or_create(
                name=name,
                defaults={
                    "stock_quantity": stock,
                    "unit": unit,
                    "cost_price_usd": usd,
                    "cost_price_syp": syp,
                    "minimum_threshold": threshold,
                },
            )
            items[name] = item
        return items

    def _services(self, items):
        services = []
        for name, usd, syp, recipe in SERVICES:
            service, created = Service.objects.get_or_create(
                name=name,
                defaults={"base_price_usd": usd, "base_price_syp": syp},
            )
            if created:
                for item_name, qty in recipe:
                    ServiceMaterial.objects.create(
                        service=service, inventory_item=items[item_name], quantity_used=qty
                    )
            services.append(service)
        return services

    def _expenses(self):
        today = timezone.localdate()
        for offset, (category, usd, syp, desc) in enumerate(EXPENSE_ROWS):
            Expense.objects.get_or_create(
                category=category,
                description=desc,
                date=today - timedelta(days=offset * 4),
                defaults={"amount_usd": usd, "amount_syp": syp},
            )

    def _checkouts(self, doctors, patients, services):
        """Run real checkouts spread across the last ~80 days."""
        statuses = ["PAID", "PAID", "PAID", "PARTIAL", "UNPAID"]
        created = 0
        for _ in range(35):
            patient = random.choice(patients)
            doctor = random.choice(doctors)
            chosen = random.sample(services, k=random.randint(1, 3))
            lines = [{"service_id": s.id, "quantity": random.randint(1, 2)} for s in chosen]

            list_usd = sum(Decimal(s.base_price_usd) * l["quantity"] for s, l in zip(chosen, lines))
            list_syp = sum(Decimal(s.base_price_syp) * l["quantity"] for s, l in zip(chosen, lines))
            status = random.choice(statuses)
            factor = {"PAID": Decimal("1"), "PARTIAL": Decimal("0.5"), "UNPAID": Decimal("0")}[status]

            serializer = CheckoutSerializer(
                data={
                    "patient_id": patient.id,
                    "doctor_id": doctor.id,
                    "services": lines,
                    "paid_usd": str((list_usd * factor).quantize(Decimal("0.01"))),
                    "paid_syp": str((list_syp * factor).quantize(Decimal("0.01"))),
                    "payment_status": status,
                    "notes": "Demo checkout.",
                }
            )
            if not serializer.is_valid():
                continue
            try:
                # Stock sufficiency is enforced inside save(); skip oversells.
                invoice = serializer.save()
            except ValidationError:
                continue
            # Backdate the invoice for spread-out reporting.
            days_ago = random.randint(0, 80)
            Invoice.objects.filter(pk=invoice.pk).update(
                created_at=timezone.now() - timedelta(days=days_ago, hours=random.randint(0, 8))
            )
            created += 1
        self.stdout.write(f"Ran {created} demo checkouts.")

    def _appointments(self, doctors, patients, services):
        now = timezone.now()
        base = now.replace(hour=9, minute=0, second=0, microsecond=0)
        for i in range(14):
            day_offset = random.randint(-2, 5)
            slot = base + timedelta(days=day_offset, hours=random.randint(0, 8), minutes=random.choice([0, 30]))
            status = "SCHEDULED"
            if day_offset < 0:
                status = random.choice(["COMPLETED", "CANCELLED"])
            Appointment.objects.create(
                patient=random.choice(patients),
                doctor=random.choice(doctors),
                service=random.choice(services),
                scheduled_at=slot,
                status=status,
                notes="Demo appointment.",
            )

    def _whatsapp_logs(self, patients):
        types = ["CARE_PLAN", "INVOICE", "REMINDER", "CUSTOM"]
        for i in range(10):
            patient = random.choice(patients)
            WhatsAppLog.objects.create(
                phone=patient.phone,
                message_type=random.choice(types),
                body="Demo message body.",
                success=random.random() > 0.2,
                response_detail="Demo log entry.",
            )
