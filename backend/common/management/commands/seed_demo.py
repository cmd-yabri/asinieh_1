"""Populate the database with realistic demo data for the case-based model.

Creates doctors, patients, inventory, treatments (cost + selling), cash-box
opening balances, treatment cases with dated payments, appointments linked to
cases, doctor payouts (which post as expenses), general expenses, and message
logs — all through the real serializers so every number reconciles.

    python manage.py seed_demo            # add demo data
    python manage.py seed_demo --reset    # wipe demo tables first, then add
"""

import random
from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from accounts.models import Doctor, DoctorPayout
from accounts.payouts import PayDoctorSerializer, doctor_payout_summary
from appointments.models import Appointment
from cases.models import Case, CaseItem, CaseMaterial, Payment
from cases.serializers import AddPaymentSerializer, CaseCreateSerializer
from expenses.models import Expense
from inventory.models import InventoryItem
from notifications.models import WhatsAppMessage
from notifications.phone import normalise as normalise_phone
from patients.models import Patient
from services.models import Service, ServiceMaterial
from treasury.models import CashBox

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
    ("Botox 100u vial", 60, "VIALS", 120, 480000, 8),
    ("Juvederm Filler 1ml", 50, "ML", 90, 360000, 8),
    ("Restylane 1ml", 40, "ML", 85, 340000, 8),
    ("Hyaluronidase", 60, "UNITS", 15, 60000, 10),
    ("Numbing cream tube", 120, "PIECES", 8, 32000, 15),
    ("Mesotherapy serum", 30, "ML", 55, 220000, 8),
    ("Laser tips", 90, "PIECES", 12, 48000, 15),
    ("Sterile needles", 400, "PIECES", 1, 4000, 60),
]

# name, base_cost_usd, base_cost_syp, selling_usd, selling_syp, [(item, qty)]
SERVICES = [
    ("Botox 1 Area", 20, 80000, 250, 1_000_000, [("Botox 100u vial", 1), ("Numbing cream tube", 1), ("Sterile needles", 2)]),
    ("Botox 3 Areas", 40, 160000, 600, 2_400_000, [("Botox 100u vial", 2), ("Numbing cream tube", 1), ("Sterile needles", 4)]),
    ("Filler 1ml (Juvederm)", 30, 120000, 400, 1_600_000, [("Juvederm Filler 1ml", 1), ("Numbing cream tube", 1), ("Sterile needles", 2)]),
    ("Filler 1ml (Restylane)", 30, 120000, 380, 1_520_000, [("Restylane 1ml", 1), ("Numbing cream tube", 1), ("Sterile needles", 2)]),
    ("Filler Dissolve", 15, 60000, 150, 600_000, [("Hyaluronidase", 2), ("Sterile needles", 1)]),
    ("Laser Session (Face)", 10, 40000, 120, 480_000, [("Laser tips", 1)]),
    ("Mesotherapy", 20, 80000, 200, 800_000, [("Mesotherapy serum", 1), ("Sterile needles", 3)]),
    ("Consultation", 5, 20000, 30, 120_000, []),
]

EXPENSE_ROWS = [
    ("RENT", 1500, 6_000_000, "Monthly clinic rent"),
    ("UTILITIES", 200, 800_000, "Electricity and water"),
    ("SALARY", 900, 3_600_000, "Receptionist salary"),
    ("MATERIALS", 1200, 4_800_000, "Botox restock order"),
    ("UTILITIES", 60, 240_000, "Internet"),
    ("OTHER", 150, 600_000, "Cleaning supplies"),
]


class Command(BaseCommand):
    help = "Populate the database with case-based demo data."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete existing demo data first.")

    def handle(self, *args, **options):
        random.seed(42)
        if options["reset"]:
            self._reset()

        self._cash_boxes()
        doctors = self._doctors()
        patients = self._patients()
        items = self._inventory()
        services = self._services(items)
        self._expenses()
        self._cases(doctors, patients, services)
        self._appointments(doctors, patients)
        self._payouts(doctors)
        self._whatsapp_logs(patients)

        self.stdout.write(self.style.SUCCESS("\nDemo data seeded:"))
        for model in (Doctor, Patient, InventoryItem, Service, Case, Payment, Appointment, Expense, DoctorPayout, WhatsAppMessage):
            self.stdout.write(f"  {model.__name__:15} {model.objects.count()}")

    # --- steps ----------------------------------------------------------

    def _reset(self):
        for model in (
            WhatsAppMessage, DoctorPayout, Payment, CaseMaterial, CaseItem, Appointment, Case,
            Expense, ServiceMaterial, Service, InventoryItem, Patient, Doctor,
        ):
            model.objects.all().delete()
        self.stdout.write("Cleared existing demo data.")

    def _cash_boxes(self):
        CashBox.objects.update_or_create(currency="USD", defaults={"opening_balance": 8000})
        CashBox.objects.update_or_create(currency="SYP", defaults={"opening_balance": 30_000_000})

    def _doctors(self):
        return [
            Doctor.objects.get_or_create(name=name, defaults={"commission_percent": pct})[0]
            for name, pct in DOCTORS
        ]

    def _patients(self):
        patients = []
        for full_name, phone, history, allergy in PATIENTS:
            patient, _ = Patient.objects.get_or_create(
                phone=phone,
                defaults={"full_name": full_name, "medical_history": history, "allergy_warnings": allergy},
            )
            patients.append(patient)
        return patients

    def _inventory(self):
        items = {}
        for name, stock, unit, usd, syp, threshold in INVENTORY:
            item, _ = InventoryItem.objects.get_or_create(
                name=name,
                defaults={
                    "stock_quantity": stock, "unit": unit,
                    "cost_price_usd": usd, "cost_price_syp": syp, "minimum_threshold": threshold,
                },
            )
            items[name] = item
        return items

    def _services(self, items):
        services = []
        for name, bc_usd, bc_syp, sell_usd, sell_syp, recipe in SERVICES:
            service, created = Service.objects.get_or_create(
                name=name,
                defaults={
                    "base_cost_usd": bc_usd, "base_cost_syp": bc_syp,
                    "selling_price_usd": sell_usd, "selling_price_syp": sell_syp,
                },
            )
            if created:
                for item_name, qty in recipe:
                    ServiceMaterial.objects.create(service=service, inventory_item=items[item_name], quantity_used=qty)
            services.append(service)
        return services

    def _expenses(self):
        today = timezone.localdate()
        for offset, (category, usd, syp, desc) in enumerate(EXPENSE_ROWS):
            Expense.objects.get_or_create(
                category=category, description=desc, date=today - timedelta(days=offset * 4),
                defaults={"amount_usd": usd, "amount_syp": syp},
            )

    def _cases(self, doctors, patients, services):
        scenarios = ["PAID", "PAID", "PAID", "PARTIAL", "PARTIAL", "UNPAID"]
        created = 0
        for _ in range(24):
            patient = random.choice(patients)
            doctor = random.choice(doctors)
            chosen = random.sample(services, k=random.randint(1, 2))
            item_lines = [{"service_id": s.id, "quantity": 1} for s in chosen]

            # A case is billed in ONE currency (the two prices are alternatives).
            currency = random.choice(["USD", "SYP"])
            list_usd = sum(Decimal(s.selling_price_usd) for s in chosen)
            list_syp = sum(Decimal(s.selling_price_syp) for s in chosen)
            if currency == "USD":
                total_usd, total_syp = list_usd, Decimal("0")
                discount_usd, discount_syp = Decimal(random.choice([0, 0, 0, 20, 50])), Decimal("0")
            else:
                total_usd, total_syp = Decimal("0"), list_syp
                discount_usd, discount_syp = Decimal("0"), Decimal(random.choice([0, 0, 0, 100000, 250000]))

            serializer = CaseCreateSerializer(data={
                "patient_id": patient.id,
                "doctor_id": doctor.id,
                "items": item_lines,
                "total_usd": str(total_usd),
                "total_syp": str(total_syp),
                "discount_usd": str(discount_usd),
                "discount_syp": str(discount_syp),
                "notes": "Demo case.",
            })
            if not serializer.is_valid():
                continue
            try:
                case = serializer.save()
            except ValidationError:
                continue

            days_ago = random.randint(0, 80)
            opened = timezone.now() - timedelta(days=days_ago)
            Case.objects.filter(pk=case.pk).update(created_at=opened)

            # Post dated payments according to the scenario.
            scenario = random.choice(scenarios)
            net_usd = case.net_total_usd
            net_syp = case.net_total_syp
            if scenario == "PAID":
                self._pay(case, net_usd, net_syp, opened)
            elif scenario == "PARTIAL":
                self._pay(case, (net_usd / 2).quantize(Decimal("0.01")), (net_syp / 2).quantize(Decimal("0.01")), opened)
            # UNPAID -> no payment
            created += 1
        self.stdout.write(f"Opened {created} demo cases.")

    def _pay(self, case, amount_usd, amount_syp, when):
        serializer = AddPaymentSerializer(data={
            "amount_usd": str(amount_usd), "amount_syp": str(amount_syp),
            "paid_on": when.date().isoformat(), "note": "Demo payment.",
        })
        if serializer.is_valid():
            serializer.save(case)

    def _appointments(self, doctors, patients):
        now = timezone.now()
        base = now.replace(hour=9, minute=0, second=0, microsecond=0)
        cases = list(Case.objects.all())
        for _ in range(14):
            day_offset = random.randint(-2, 5)
            slot = base + timedelta(days=day_offset, hours=random.randint(0, 8), minutes=random.choice([0, 30]))
            status = "SCHEDULED"
            if day_offset < 0:
                status = random.choice(["COMPLETED", "CANCELLED"])
            case = random.choice(cases) if cases and random.random() < 0.6 else None
            Appointment.objects.create(
                patient=case.patient if case else random.choice(patients),
                doctor=(case.doctor if case and case.doctor else random.choice(doctors)),
                service=None,
                case=case,
                scheduled_at=slot,
                status=status,
                notes="Demo appointment.",
            )

    def _payouts(self, doctors):
        # Pay each doctor roughly half of what they've accrued.
        summary = {row["doctor_id"]: row for row in doctor_payout_summary()}
        for doctor in doctors:
            row = summary.get(doctor.id)
            if not row:
                continue
            pay_usd = (row["owed_usd"] / 2).quantize(Decimal("0.01"))
            pay_syp = (row["owed_syp"] / 2).quantize(Decimal("0.01"))
            if pay_usd <= 0 and pay_syp <= 0:
                continue
            serializer = PayDoctorSerializer(data={
                "amount_usd": str(pay_usd), "amount_syp": str(pay_syp),
                "paid_on": timezone.localdate().isoformat(), "note": "Demo payout.",
            })
            if serializer.is_valid():
                serializer.save(doctor)

    def _whatsapp_logs(self, patients):
        types = ["CARE_PLAN", "INVOICE", "REMINDER", "CUSTOM"]
        # Spread demo rows across the outbox states so the WhatsApp page's
        # queue panel has something realistic to render.
        states = ["DELIVERED", "DELIVERED", "SENT", "READ", "QUEUED", "FAILED"]
        for _ in range(10):
            patient = random.choice(patients)
            status = random.choice(states)
            WhatsAppMessage.objects.create(
                phone=normalise_phone(patient.phone),
                message_type=random.choice(types),
                body="Demo message body.",
                status=status,
                response_detail="Demo log entry.",
                last_error="Demo failure." if status == "FAILED" else "",
                sent_at=timezone.now() if status != "QUEUED" else None,
            )
