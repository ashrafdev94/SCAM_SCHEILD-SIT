import os
import sys
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

TEST_DB = BACKEND_DIR / "data" / "test_scamshield.db"
TEST_DB.parent.mkdir(parents=True, exist_ok=True)
if TEST_DB.exists():
    TEST_DB.unlink()

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
os.environ["DEBUG"] = "true"
os.environ["WHISPER_ENABLED"] = "false"
os.environ["RATE_LIMIT_AUTH_PER_MINUTE"] = "1000"
os.environ["RATE_LIMIT_ANALYZE_PER_MINUTE"] = "1000"
os.environ["RATE_LIMIT_UPLOAD_PER_MINUTE"] = "1000"
os.environ.pop("ADMIN_EMAIL", None)
os.environ.pop("ADMIN_PASSWORD", None)

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def client():
    with TestClient(app) as test_client:
        yield test_client


def register(client: TestClient, email: str, password: str = "Str0ng-Pass-2026", name: str = "Test User"):
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": name,
            "email": email,
            "password": password,
            "confirm_password": password,
            "accept_terms": True,
        },
    )
    assert response.status_code == 201, response.text
    data = response.json()
    return {
        "client": client,
        "user": data["user"],
        "csrf": data["csrf_token"],
        "headers": {"X-CSRF-Token": data["csrf_token"]},
        "password": password,
    }


@pytest.fixture
def user_factory():
    created = 0
    clients: list[TestClient] = []

    def factory(email: str | None = None):
        nonlocal created
        created += 1
        new_client = TestClient(app)
        clients.append(new_client)
        import uuid

        return register(new_client, email or f"user-{uuid.uuid4().hex[:10]}@example.com")

    yield factory


@pytest.fixture(scope="session")
def admin_factory(client):
    from app.core.security import hash_password
    from app.database.session import SessionLocal
    from app.models.user import User, UserRole

    def factory(email: str = "admin@example.com"):
        db = SessionLocal()
        try:
            user = db.query(User).filter(User.email == email).first()
            if not user:
                user = User(
                    full_name="Test Admin",
                    email=email,
                    password_hash=hash_password("Admin-Str0ng-2026"),
                    role=UserRole.ADMIN,
                    is_verified=True,
                )
                db.add(user)
                db.commit()
                db.refresh(user)
        finally:
            db.close()
        admin_client = TestClient(app)
        response = admin_client.post(
            "/api/v1/auth/login", json={"email": email, "password": "Admin-Str0ng-2026"}
        )
        assert response.status_code == 200, response.text
        return {
            "client": admin_client,
            "user": response.json()["user"],
            "headers": {"X-CSRF-Token": response.json()["csrf_token"]},
        }

    return factory
