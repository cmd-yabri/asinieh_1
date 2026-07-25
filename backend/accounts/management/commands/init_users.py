"""Seed the two default logins used during development.

    admin / admin12345           (ADMIN)
    reception / reception12345   (RECEPTIONIST)

Change both passwords immediately in any real deployment.
"""

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

User = get_user_model()

DEFAULTS = [
    ("admin", "admin12345", "ADMIN", True),
    ("reception", "reception12345", "RECEPTIONIST", False),
]


class Command(BaseCommand):
    help = "Create the default admin and receptionist accounts if they do not exist."

    def handle(self, *args, **options):
        for username, password, role, is_super in DEFAULTS:
            user, created = User.objects.get_or_create(
                username=username,
                defaults={
                    "role": role,
                    "is_staff": is_super,
                    "is_superuser": is_super,
                },
            )
            if created:
                user.set_password(password)
                user.save()
                self.stdout.write(self.style.SUCCESS(f"Created {role} user '{username}'."))
            else:
                self.stdout.write(f"User '{username}' already exists — skipped.")
