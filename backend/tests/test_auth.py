import uuid

from fastapi.testclient import TestClient

from tests.conftest import TEST_DB, register


def unique_email() -> str:
    return f"auth-{uuid.uuid4().hex[:10]}@example.com"


def test_register_login_logout_flow(client):
    email = unique_email()
    user = register(client, email, name="Asha Verma")
    assert user["user"]["email"] == email
    assert user["user"]["role"] == "USER"
    assert "scamshield_session" in user["client"].cookies
    assert user["csrf"]

    me = client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == email

    logout = client.post("/api/v1/auth/logout", headers=user["headers"])
    assert logout.status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 401


def test_duplicate_email_is_rejected(client):
    email = unique_email()
    first = TestClient(client.app)
    register(first, email)
    second = TestClient(client.app)
    response = second.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Second",
            "email": email.upper(),
            "password": "Str0ng-Pass-2026",
            "confirm_password": "Str0ng-Pass-2026",
            "accept_terms": True,
        },
    )
    assert response.status_code == 409


def test_weak_password_and_mismatch_are_rejected(client):
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Weak User",
            "email": unique_email(),
            "password": "password123",
            "confirm_password": "password123",
            "accept_terms": True,
        },
    )
    assert response.status_code == 422

    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Mismatch",
            "email": unique_email(),
            "password": "Str0ng-Pass-2026",
            "confirm_password": "Different-Pass-2026",
            "accept_terms": True,
        },
    )
    assert response.status_code == 422


def test_terms_are_required(client):
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "No Terms",
            "email": unique_email(),
            "password": "Str0ng-Pass-2026",
            "confirm_password": "Str0ng-Pass-2026",
            "accept_terms": False,
        },
    )
    assert response.status_code == 422


def test_wrong_password_is_rejected(client):
    email = unique_email()
    register(TestClient(client.app), email)
    fresh = TestClient(client.app)
    response = fresh.post("/api/v1/auth/login", json={"email": email, "password": "Wrong-Pass-2026"})
    assert response.status_code == 401


def test_protected_endpoint_requires_session(client):
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/dashboard/stats").status_code == 401
    assert client.post("/api/v1/analyze/text", json={"text": "hello"}).status_code == 401


def test_csrf_is_enforced(user_factory):
    session = user_factory()
    response = session["client"].post("/api/v1/analyze/text", json={"text": "Please share your OTP now."})
    assert response.status_code == 403
    response = session["client"].post(
        "/api/v1/analyze/text",
        json={"text": "Please share your OTP now."},
        headers={"X-CSRF-Token": "wrong-token"},
    )
    assert response.status_code == 403


def test_password_reset_flow(user_factory):
    session = user_factory()
    email = session["user"]["email"]
    client = TestClient(session["client"].app)
    forgot = client.post("/api/v1/auth/forgot-password", json={"email": email})
    assert forgot.status_code == 200
    token = forgot.json().get("dev_reset_token")
    assert token
    reset = client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "New-Str0ng-2027", "confirm_password": "New-Str0ng-2027"},
    )
    assert reset.status_code == 200
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "New-Str0ng-2027"})
    assert login.status_code == 200
    reuse = client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "Another-Str0ng-2028", "confirm_password": "Another-Str0ng-2028"},
    )
    assert reuse.status_code == 400


def test_forgot_password_does_not_reveal_accounts(client):
    response = client.post("/api/v1/auth/forgot-password", json={"email": "nobody@example.com"})
    assert response.status_code == 200
    assert "dev_reset_token" not in response.json()


def test_account_deletion_removes_user(user_factory):
    session = user_factory()
    response = session["client"].request(
        "DELETE",
        "/api/v1/auth/account",
        json={"password": session["password"]},
        headers=session["headers"],
    )
    assert response.status_code == 200
    assert session["client"].get("/api/v1/auth/me").status_code == 401
