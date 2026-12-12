import uuid

from fastapi.testclient import TestClient

from tests.conftest import register

SCAM_TEXT = (
    "Dear customer, your SBI account will be blocked today. Complete KYC immediately: "
    "http://sbi-kyc-verify.top/update. Call 9876543210 now."
)
LEGIT_TEXT = (
    "Dear customer, Rs 5,000.00 has been debited from A/c XX1234 on 10-12-25 to UPI/Rahul. "
    "Available balance Rs 12,300. -SBI"
)


def analyze_text(session, text, headers=None):
    return session["client"].post(
        "/api/v1/analyze/text",
        json={"text": text},
        headers=headers or session["headers"],
    )


def test_scam_message_is_flagged(user_factory):
    session = user_factory()
    response = analyze_text(session, SCAM_TEXT)
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["risk_level"] in {"HIGH", "CRITICAL"}
    assert data["classification"] == "scam"
    assert data["indicators"]
    rule_ids = {indicator["rule_id"] for indicator in data["indicators"]}
    assert "BANK-KYC-003" in rule_ids
    assert "BANK-SUSPEND-004" in rule_ids
    assert data["public_id"]


def test_legitimate_bank_alert_is_not_a_scam(user_factory):
    session = user_factory()
    response = analyze_text(session, LEGIT_TEXT)
    assert response.status_code == 200
    data = response.json()
    assert data["risk_level"] == "LOW"
    assert data["classification"] == "likely_legit"


def test_informational_otp_is_not_flagged(user_factory):
    session = user_factory()
    response = analyze_text(
        session, "Your OTP for login is 482913. Do not share it with anyone. -HDFC Bank"
    )
    assert response.status_code == 200
    data = response.json()
    rule_ids = {indicator["rule_id"] for indicator in data["indicators"]}
    assert "OTP-SHARE-001" not in rule_ids
    assert data["risk_level"] == "LOW"


def test_input_validation(user_factory):
    session = user_factory()
    assert analyze_text(session, "").status_code == 422
    assert analyze_text(session, "x" * 5001).status_code == 422


def test_url_analysis_and_invalid_input(user_factory):
    session = user_factory()
    response = session["client"].post(
        "/api/v1/analyze/url",
        json={"url": "http://sbi-kyc-verify.top/update"},
        headers=session["headers"],
    )
    assert response.status_code == 200
    data = response.json()
    assert data["analysis_type"] == "url"
    assert data["risk_level"] in {"HIGH", "CRITICAL"}
    assert data["meta"]["url_valid"] is True

    legit = session["client"].post(
        "/api/v1/analyze/url",
        json={"url": "https://www.onlinesbi.sbi/"},
        headers=session["headers"],
    )
    assert legit.status_code == 200
    assert legit.json()["risk_level"] in {"LOW", "MEDIUM"}

    invalid = session["client"].post(
        "/api/v1/analyze/url", json={"url": "not a url at all"}, headers=session["headers"]
    )
    assert invalid.status_code == 200
    assert invalid.json()["meta"]["url_valid"] is False


def test_history_isolation_and_crud(user_factory):
    owner = user_factory()
    other = user_factory()
    created = analyze_text(owner, SCAM_TEXT).json()

    response = other["client"].get(f"/api/v1/history/{created['public_id']}")
    assert response.status_code in {403, 404}

    response = owner["client"].get(f"/api/v1/history/{created['public_id']}")
    assert response.status_code == 200
    assert response.json()["public_id"] == created["public_id"]

    listing = owner["client"].get("/api/v1/history?page=1&page_size=5")
    assert listing.status_code == 200
    assert listing.json()["total"] >= 1

    search = owner["client"].get("/api/v1/history?q=KYC")
    assert search.json()["total"] >= 1
    empty = owner["client"].get("/api/v1/history?q=zzzz-no-match")
    assert empty.json()["total"] == 0

    report = owner["client"].get(f"/api/v1/history/{created['public_id']}/report.pdf")
    assert report.status_code == 200
    assert report.headers["content-type"] == "application/pdf"
    assert report.content.startswith(b"%PDF")

    denied = other["client"].get(f"/api/v1/history/{created['public_id']}/report.pdf")
    assert denied.status_code in {403, 404}

    deleted = owner["client"].delete(
        f"/api/v1/history/{created['public_id']}", headers=owner["headers"]
    )
    assert deleted.status_code == 200
    assert owner["client"].get(f"/api/v1/history/{created['public_id']}").status_code == 404


def test_bulk_delete(user_factory):
    session = user_factory()
    ids = [analyze_text(session, SCAM_TEXT).json()["public_id"] for _ in range(2)]
    response = session["client"].post(
        "/api/v1/history/bulk-delete", json={"ids": ids}, headers=session["headers"]
    )
    assert response.status_code == 200
    assert "Deleted 2" in response.json()["message"]


def test_dashboard_stats_use_real_records(user_factory):
    session = user_factory()
    initial = session["client"].get("/api/v1/dashboard/stats?range=all").json()
    assert initial["totals"]["analyses"] == 0
    analyze_text(session, SCAM_TEXT)
    analyze_text(session, LEGIT_TEXT)
    stats = session["client"].get("/api/v1/dashboard/stats?range=all").json()
    assert stats["totals"]["analyses"] == 2
    assert stats["totals"]["threats"] == 1
    assert stats["totals"]["text"] == 2


def test_admin_authorization(admin_factory, user_factory):
    user = user_factory()
    assert user["client"].get("/api/v1/admin/stats").status_code == 403
    admin = admin_factory()
    assert admin["client"].get("/api/v1/admin/stats").status_code == 200
    users = admin["client"].get("/api/v1/admin/users?page_size=5")
    assert users.status_code == 200
    assert users.json()["total"] >= 1

    rules = admin["client"].get("/api/v1/admin/rules")
    assert rules.status_code == 200
    assert rules.json()["total"] >= 20

    health = admin["client"].get("/api/v1/admin/system-health")
    assert health.status_code == 200
    assert health.json()["database"]["status"] == "ok"

    self_demote = admin["client"].patch(
        f"/api/v1/admin/users/{admin['user']['id']}",
        json={"role": "USER"},
        headers=admin["headers"],
    )
    assert self_demote.status_code == 400


def test_admin_rule_update_is_audited(admin_factory):
    admin = admin_factory()
    response = admin["client"].patch(
        "/api/v1/admin/rules/OTP-SHARE-001",
        json={"weight": 36},
        headers=admin["headers"],
    )
    assert response.status_code == 200
    assert response.json()["weight"] == 36
    logs = admin["client"].get("/api/v1/admin/audit-logs?page_size=10").json()
    assert any(log["action"] == "admin.rule_updated" for log in logs["items"])
    # Restore the default.
    admin["client"].patch(
        "/api/v1/admin/rules/OTP-SHARE-001", json={"weight": 34}, headers=admin["headers"]
    )


def test_admin_invalidation_of_session_after_disable(admin_factory, user_factory):
    target = user_factory()
    admin = admin_factory()
    disable = admin["client"].patch(
        f"/api/v1/admin/users/{target['user']['id']}",
        json={"is_active": False},
        headers=admin["headers"],
    )
    assert disable.status_code == 200
    assert target["client"].get("/api/v1/auth/me").status_code == 403
    enable = admin["client"].patch(
        f"/api/v1/admin/users/{target['user']['id']}",
        json={"is_active": True},
        headers=admin["headers"],
    )
    assert enable.status_code == 200
