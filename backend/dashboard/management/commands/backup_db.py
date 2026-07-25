"""`manage.py backup_db` — create a compressed database backup.

Schedule this weekly (Windows Task Scheduler / cron) or trigger it from the
admin dashboard's "Run backup" button, which calls the same helper.
"""

from django.core.management.base import BaseCommand

from dashboard.backup import run_backup


class Command(BaseCommand):
    help = "Create a compressed backup of the database in the backups/ folder."

    def handle(self, *args, **options):
        filename = run_backup()
        self.stdout.write(self.style.SUCCESS(f"Backup written: {filename}"))
