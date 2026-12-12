from __future__ import annotations

import io
from PIL import Image

from app.core.security import redact_sensitive_text
from app.services.language_service import detect_language
from app.services.qr_scanner import analyze_qr_payload


def test_language_detection_and_redaction():
    assert detect_language("Please verify your bank account.").code == "en"
    assert detect_language("कृपया अपना ओटीपी बताएं वरना खाता बंद हो जाएगा").code == "hi"
    assert detect_language("ನಿಮ್ಮ ಖಾತೆ ಬಂದ್ ಆಗುತ್ತದೆ ಓಟಿपी ಹೇಳಿ").code == "kn"
    assert detect_language("براہ کرم اپنا او ٹی پی بتائیں").code == "ur"

    redacted = redact_sensitive_text("Your OTP is 482910 and PIN: 1234. Never share.")
    assert "482910" not in redacted
    assert "1234" not in redacted
    assert "[REDACTED]" in redacted


def test_email_security_scanner_detects_spoof_and_allows_legit(user_factory):
    ctx = user_factory()
    c = ctx["client"]
    h = ctx["headers"]

    phish = c.post(
        "/api/v1/analyze/email",
        headers=h,
        json={
            "display_name": "HDFC Bank Security",
            "sender": "alerts@gmail.com",
            "reply_to": "scammer@hdfc-kyc.top",
            "subject": "Urgent KYC suspended",
            "body": "Click http://hdfc-kyc.top/login and share your OTP immediately.",
            "raw_headers": "Authentication-Results: spf=fail dkim=fail",
        },
    )
    assert phish.status_code == 200, phish.text
    pdata = phish.json()
    assert pdata["analysis_type"] == "email"
    assert pdata["risk_level"] in {"HIGH", "CRITICAL"}
    assert pdata["risk_score"] >= 50

    legit = c.post(
        "/api/v1/analyze/email",
        headers=h,
        json={
            "display_name": "Team Updates",
            "sender": "colleague@company.com",
            "subject": "Weekly sync notes",
            "body": "Hi team, attached are the notes from today's architecture meeting. See you tomorrow.",
        },
    )
    assert legit.status_code == 200, legit.text
    assert legit.json()["risk_level"] == "LOW"


def test_document_scanner_and_validation(user_factory):
    ctx = user_factory()
    c = ctx["client"]
    h = ctx["headers"]

    txt_res = c.post(
        "/api/v1/analyze/document",
        headers=h,
        files={"file": ("notice.txt", b"Your KYC is expired. Share OTP 998877 at http://sbi-kyc.top/verify", "text/plain")},
    )
    assert txt_res.status_code == 200, txt_res.text
    assert txt_res.json()["analysis_type"] == "document"
    assert txt_res.json()["risk_score"] >= 50

    bad_pdf = c.post(
        "/api/v1/analyze/document",
        headers=h,
        files={"file": ("fake.pdf", b"not-actually-a-pdf", "application/pdf")},
    )
    assert bad_pdf.status_code == 415


def test_qr_payload_and_image_validation(user_factory):
    ctx = user_factory()
    c = ctx["client"]
    h = ctx["headers"]

    qr_upi = analyze_qr_payload("upi://pay?pa=fraud@okaxis&pn=RefundDesk&am=5000&cu=INR")
    assert qr_upi.payload_type == "upi"
    assert qr_upi.upi_details["pa"] == "fraud@okaxis"
    assert len(qr_upi.qr_evidence) >= 2

    img = Image.new("RGB", (64, 64), color="white")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    res = c.post(
        "/api/v1/analyze/qr",
        headers=h,
        files={"file": ("blank.png", buf.getvalue(), "image/png")},
    )
    assert res.status_code == 422  # No QR code present


def test_universal_batch_and_csv_export(user_factory):
    ctx = user_factory()
    c = ctx["client"]
    h = ctx["headers"]

    u_url = c.post(
        "/api/v1/analyze/universal",
        headers=h,
        json={"content": "http://sbi-kyc-verify.top/login", "input_type": "auto"},
    )
    assert u_url.status_code == 200
    assert u_url.json()["analysis_type"] == "url"

    batch = c.post(
        "/api/v1/analyze/batch-text",
        headers=h,
        json={"messages": ["Hello, how are you?", "Urgent! Share your OTP to avoid account block."]},
    )
    assert batch.status_code == 200
    assert len(batch.json()) == 2

    csv_resp = c.get("/api/v1/history/export.csv")
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    assert "public_id,created_at,analysis_type" in csv_resp.text


def test_incidents_notifications_and_isolation(user_factory):
    user_a = user_factory()
    user_b = user_factory()

    # High-risk scan by User A should generate a notification
    scan = user_a["client"].post(
        "/api/v1/analyze/text",
        headers=user_a["headers"],
        json={"text": "URGENT: Your bank account is suspended. Share your OTP 123456 now."},
    )
    assert scan.status_code == 200
    scan_id = scan.json()["public_id"]

    notifs = user_a["client"].get("/api/v1/notifications")
    assert notifs.status_code == 200
    assert notifs.json()["unread_count"] >= 1

    mark_all = user_a["client"].post("/api/v1/notifications/read-all", headers=user_a["headers"])
    assert mark_all.status_code == 200
    assert user_a["client"].get("/api/v1/notifications").json()["unread_count"] == 0

    inc = user_a["client"].post(
        "/api/v1/incidents",
        headers=user_a["headers"],
        json={
            "title": "OTP Phishing Investigation",
            "severity": "HIGH",
            "analysis_public_id": scan_id,
        },
    )
    assert inc.status_code == 201, inc.text
    inc_id = inc.json()["public_id"]

    # User B cannot access User A's incident
    forbidden = user_b["client"].get(f"/api/v1/incidents/{inc_id}")
    assert forbidden.status_code == 403

    # User A can update status and add note
    upd = user_a["client"].patch(
        f"/api/v1/incidents/{inc_id}",
        headers=user_a["headers"],
        json={"status": "CONFIRMED", "note": "Verified phishing indicators."},
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "CONFIRMED"
    assert len(upd.json()["notes"]) >= 3
