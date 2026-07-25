"""Database backup helper.

For PostgreSQL it shells out to `pg_dump` and gzips the result. For the
sqlite dev database it simply gzips the file. Output lands in
`settings.BACKUP_DIR` as a timestamped `.sql.gz` / `.sqlite3.gz`.
"""

import gzip
import shutil
import subprocess
from datetime import datetime
from pathlib import Path

from django.conf import settings


def run_backup() -> str:
    """Create a compressed backup and return the resulting file name."""
    backup_dir: Path = Path(settings.BACKUP_DIR)
    backup_dir.mkdir(parents=True, exist_ok=True)

    db = settings.DATABASES["default"]
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")

    if "postgresql" in db["ENGINE"]:
        target = backup_dir / f"clinic_{timestamp}.sql.gz"
        _pg_dump(db, target)
    else:
        target = backup_dir / f"clinic_{timestamp}.sqlite3.gz"
        _gzip_file(Path(db["NAME"]), target)

    return target.name


def _pg_dump(db, target: Path) -> None:
    env_password = db.get("PASSWORD", "")
    command = [
        "pg_dump",
        "-h", db.get("HOST", "localhost"),
        "-p", str(db.get("PORT", "5432")),
        "-U", db.get("USER", "postgres"),
        "-d", db.get("NAME", "postgres"),
    ]
    import os

    env = {**os.environ, "PGPASSWORD": env_password}
    dump = subprocess.run(command, capture_output=True, check=True, env=env)
    with gzip.open(target, "wb") as handle:
        handle.write(dump.stdout)


def _gzip_file(source: Path, target: Path) -> None:
    with open(source, "rb") as src, gzip.open(target, "wb") as dst:
        shutil.copyfileobj(src, dst)
