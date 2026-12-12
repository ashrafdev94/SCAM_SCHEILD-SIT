from __future__ import annotations


def test_phone_otp_auth_and_bearer_token(client):
    req = client.post("/api/v1/auth/phone/request-otp", json={"phone_number": "+919876543210"})
    assert req.status_code == 200, req.text
    dev_otp = req.json().get("dev_otp")
    assert dev_otp

    ver = client.post(
        "/api/v1/auth/phone/verify-otp",
        json={"phone_number": "+919876543210", "otp_code": dev_otp, "full_name": "Mobile Tester"},
    )
    assert ver.status_code == 200, ver.text
    data = ver.json()
    assert data["access_token"]
    assert data["user"]["phone_verified"] is True

    # Native Android Bearer token works without cookies
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {data['access_token']}"})
    assert me.status_code == 200
    assert me.json()["phone_number"] == "+919876543210"


def test_device_registration_permissions_and_isolation(user_factory):
    user_a = user_factory()
    user_b = user_factory()

    reg = user_a["client"].post(
        "/api/v1/devices/register",
        headers=user_a["headers"],
        json={
            "device_name": "Pixel 8 Test",
            "device_model": "Pixel 8",
            "os_version": "Android 15",
            "app_version": "1.0.0",
            "platform": "android",
            "device_fingerprint": "fp-pixel8-test-001",
            "capabilities": {"sms": True, "call_screening": True},
        },
    )
    assert reg.status_code == 201, reg.text
    dev_id = reg.json()["public_id"]
    assert len(reg.json()["permissions"]) >= 3

    # User B cannot access or disconnect User A's device
    assert user_b["client"].get(f"/api/v1/devices/{dev_id}").status_code == 404
    assert user_b["client"].delete(f"/api/v1/devices/{dev_id}", headers=user_b["headers"]).status_code == 404

    upd = user_a["client"].patch(
        f"/api/v1/devices/{dev_id}/permissions",
        headers=user_a["headers"],
        json=[{"permission_key": "sms_monitoring", "status": "granted"}],
    )
    assert upd.status_code == 200
    sms_perm = next(p for p in upd.json()["permissions"] if p["permission_key"] == "sms_monitoring")
    assert sms_perm["status"] == "granted"

    disc = user_a["client"].delete(f"/api/v1/devices/{dev_id}", headers=user_a["headers"])
    assert disc.status_code == 200


def test_mobile_events_dedup_call_screening_and_benign(user_factory):
    ctx = user_factory()
    c = ctx["client"]
    h = ctx["headers"]

    # Suspicious SMS
    sms = c.post(
        "/api/v1/mobile/events",
        headers=h,
        json={
            "client_event_id": "dedup-sms-001",
            "event_type": "SMS_RECEIVED",
            "source_app": "SMS",
            "sender": "+919800001111",
            "content": "URGENT: Your KYC is suspended. Share OTP 123456 at http://sbi-kyc.top/login",
        },
    )
    assert sms.status_code == 201, sms.text
    assert sms.json()["risk_level"] in {"HIGH", "CRITICAL"}
    assert "123456" not in sms.json()["content_preview"]  # Redacted

    # Deduplication returns same public_id
    sms_dup = c.post(
        "/api/v1/mobile/events",
        headers=h,
        json={
            "client_event_id": "dedup-sms-001",
            "event_type": "SMS_RECEIVED",
            "content": "duplicate",
        },
    )
    assert sms_dup.status_code == 201
    assert sms_dup.json()["public_id"] == sms.json()["public_id"]

    # Call screening
    call_ev = c.post(
        "/api/v1/mobile/events",
        headers=h,
        json={
            "event_type": "CALL_SCREENED",
            "source_app": "Phone",
            "sender": "+18005550199",
            "content": "Suspected spam robocall indicator",
        },
    )
    assert call_ev.status_code == 201
    assert call_ev.json()["classification"] == "KNOWN SPAM INDICATORS"

    # Benign SMS must not be CRITICAL
    benign = c.post(
        "/api/v1/mobile/events",
        headers=h,
        json={
            "event_type": "SMS_RECEIVED",
            "content": "Hey, are we still meeting for coffee at 5pm?",
        },
    )
    assert benign.status_code == 201
    assert benign.json()["risk_level"] == "LOW"


def test_integrations_push_version_and_demo_replay(user_factory):
    ctx = user_factory()
    c = ctx["client"]
    h = ctx["headers"]

    gm = c.post(
        "/api/v1/integrations/gmail/connect",
        headers=h,
        json={"email_address": "user@gmail.com"},
    )
    assert gm.status_code == 201
    assert gm.json()["provider"] == "gmail"

    ol = c.post(
        "/api/v1/integrations/outlook/connect",
        headers=h,
        json={"email_address": "user@outlook.com"},
    )
    assert ol.status_code == 201

    assert len(c.get("/api/v1/integrations").json()) == 2
    assert c.delete(f"/api/v1/integrations/{gm.json()['public_id']}", headers=h).status_code == 200

    push = c.post(
        "/api/v1/push/register",
        headers=h,
        json={"platform": "web_push", "endpoint_or_token": "https://fcm.googleapis.com/fcm/send/test-token-12345"},
    )
    assert push.status_code == 201

    ver = c.get("/api/v1/app/version")
    assert ver.status_code == 200
    assert "pwa" in ver.json()["versions"]
    assert "android" in ver.json()["versions"]

    demo = c.post("/api/v1/demo/replay", headers=h, json={"scenario": "full_suite"})
    assert demo.status_code == 200
    assert "DEMONSTRATION DATA" in demo.json()["banner"]
    assert all(ev["is_demo"] is True for ev in demo.json()["events"])


def test_phone_otp_attempts_linking_and_privacy_controls(user_factory):
    user_a = user_factory()
    c = user_a["client"]
    h = user_a["headers"]

    # Request OTP for linking
    req = c.post("/api/v1/auth/phone/request-otp", json={"phone_number": "+919811112222"})
    assert req.status_code == 200
    otp = req.json()["dev_otp"]

    # 5 failed attempts lock the challenge
    for _ in range(5):
        bad = c.post(
            "/api/v1/auth/phone/link",
            headers=h,
            json={"phone_number": "+919811112222", "otp_code": "000000"},
        )
        assert bad.status_code == 400
    locked = c.post(
        "/api/v1/auth/phone/link",
        headers=h,
        json={"phone_number": "+919811112222", "otp_code": otp},
    )
    assert locked.status_code == 400

    # Fresh OTP succeeds for linking
    otp2 = c.post("/api/v1/auth/phone/request-otp", json={"phone_number": "+919811112222"}).json()["dev_otp"]
    linked = c.post(
        "/api/v1/auth/phone/link",
        headers=h,
        json={"phone_number": "+919811112222", "otp_code": otp2},
    )
    assert linked.status_code == 200
    assert linked.json()["phone_number"] == "+919811112222"
    assert linked.json()["phone_verified"] is True

    # Communication sources & privacy export/delete
    src = c.get("/api/v1/communication/sources")
    assert src.status_code == 200
    assert src.json()["phone_verified"] is True

    c.post("/api/v1/mobile/events", headers=h, json={"event_type": "SMS_RECEIVED", "content": "Hello test"})
    exp = c.get("/api/v1/privacy/export")
    assert exp.status_code == 200
    assert exp.json()["total_events"] >= 1

    dele = c.delete("/api/v1/privacy/data", headers=h)
    assert dele.status_code == 200
    assert c.get("/api/v1/privacy/export").json()["total_events"] == 0


def test_firebase_phone_auth_requires_server_verification(client):
    res = client.post(
        "/api/v1/auth/firebase-phone",
        json={"id_token": "fake-firebase-id-token-0123456789"},
    )
    assert res.status_code == 503
