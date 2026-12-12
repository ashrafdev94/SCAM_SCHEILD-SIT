"""Create or promote an administrator account.

Usage (from backend/):
    python -m scripts.seed_admin --email admin@example.com --password 'Strong-Pass-2026'

Requires an already initialised database. Never hard-code these credentials.
"""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database.init_db import init_db  # noqa: E402
from app.seed import seed_admin  # noqa: E402
from app.services.auth_service import password_problems  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed a ScamShield administrator")
    parser.add_argument("--email", required=True)
    parser.add_argument("--password", required=True)
    parser.add_argument("--name", default="ScamShield Admin")
    args = parser.parse_args()

    problems = password_problems(args.password)
    if problems:
        print("Password rejected: " + " ".join(problems))
        raise SystemExit(1)

    init_db()
    user = seed_admin(args.email, args.password, args.name)
    print(f"Admin ready: {user.email} (id={user.id}, role={user.role.value})")


if __name__ == "__main__":
    main()
