"""Wipe all business data, keeping user accounts (CustomUser) intact.

Use this to reset the clinic to a blank slate before going live — logins,
roles, and passwords survive; every patient, case, appointment, treatment,
inventory item, expense, and cash-box balance is removed.

    python manage.py clear_data
"""

from django.core.management.base import BaseCommand

from accounts.models import Doctor, DoctorPayout
from appointments.models import Appointment
from cases.models import Case, CaseItem, CaseMaterial, Payment
from expenses.models import Expense
from inventory.models import InventoryItem
from notifications.models import WhatsAppMessage
from patients.models import Patient
from services.models import Service, ServiceMaterial
from treasury.models import CashBox


class Command(BaseCommand):
    help = "Delete all business data but keep user accounts. Irreversible."

    def add_arguments(self, parser):
        parser.add_argument(
            "--yes", action="store_true", help="Skip the confirmation prompt."
        )

    def handle(self, *args, **options):
        if not options["yes"]:
            confirm = input(
                "This will permanently delete all patients, cases, appointments, "
                "inventory, treatments, expenses, and payouts (user accounts are kept). "
                "Type 'yes' to continue: "
            )
            if confirm.strip().lower() != "yes":
                self.stdout.write("Aborted.")
                return

        models_in_order = [
            WhatsAppMessage,
            DoctorPayout,
            Payment,
            CaseMaterial,
            CaseItem,
            Appointment,
            Case,
            Expense,
            ServiceMaterial,
            Service,
            InventoryItem,
            Patient,
            Doctor,
        ]
        for model in models_in_order:
            count, _ = model.objects.all().delete()
            self.stdout.write(f"  {model.__name__:15} deleted {count}")

        # Cash boxes reset to zero rather than deleted (currency rows always exist).
        CashBox.objects.update(opening_balance=0)

        self.stdout.write(self.style.SUCCESS("\nAll business data cleared. User accounts kept."))
