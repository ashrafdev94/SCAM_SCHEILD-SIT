#!/usr/bin/env python3
"""Test API endpoints directly."""
import sys
sys.path.insert(0, '.')
import os

# Set test environment
os.environ["DATABASE_URL"] = "sqlite:///./data/test_api.db"
os.environ["DEBUG"] = "true"
os.environ["WHISPER_ENABLED"] = "false"

from app.database.init_db import init_db
init_db()

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

# Register a test user
print("1. Registering test user...")
response = client.post(
    "/api/v1/auth/register",
    json={
        "full_name": "Test User",
        "email": "test@example.com",
        "password": "Str0ng-Pass-2026",
        "confirm_password": "Str0ng-Pass-2026",
        "accept_terms": True,
    },
)
print("  Status:", response.status_code)
if response.status_code == 201:
    data = response.json()
    csrf_token = data.get("csrf_token")
    headers = {"X-CSRF-Token": csrf_token}
    print("  CSRF token:", csrf_token)

    # Test health endpoint
    print("\n2. Testing /health endpoint...")
    health = client.get("/api/v1/health")
    print("  Status:", health.status_code)
    print("  Data:", health.json())

    # Test scam detection
    print("\n3. Testing text scam detection...")
    scam_text = "Dear customer, your SBI account will be blocked today. Complete KYC immediately: http://sbi-kyc-verify.top/update. Call 9876543210 now."

    response = client.post(
        "/api/v1/analyze/text",
        json={"text": scam_text},
        headers=headers
    )
    print("  Status:", response.status_code)
    if response.status_code == 200:
        data = response.json()
        print("  Classification:", data.get("classification"))
        print("  Risk level:", data.get("risk_level"))
        print("  Risk score:", data.get("risk_score"))
        print("  Indicators:", len(data.get("indicators", [])))
        for ind in data.get("indicators", [])[:3]:
            print("    - " + ind.get("rule_id") + ": " + ind.get("evidence", "")[:50])
    else:
        print("  Error:", response.text[:200])

    # Test legitimate text
    print("\n4. Testing legitimate text...")
    legit_text = "Rs 5,000.00 has been debited from A/c XX1234 on 10-12-25 to UPI/Rahul. Available balance Rs 12,300. -SBI"

    response = client.post(
        "/api/v1/analyze/text",
        json={"text": legit_text},
        headers=headers
    )
    print("  Status:", response.status_code)
    if response.status_code == 200:
        data = response.json()
        print("  Classification:", data.get("classification"))
        print("  Risk level:", data.get("risk_level"))
        print("  Risk score:", data.get("risk_score"))

    # Test URL analysis
    print("\n5. Testing URL analysis...")
    response = client.post(
        "/api/v1/analyze/url",
        json={"url": "http://sbi-kyc-verify.top/update"},
        headers=headers
    )
    print("  Status:", response.status_code)
    if response.status_code == 200:
        data = response.json()
        print("  Analysis type:", data.get("analysis_type"))
        print("  Risk level:", data.get("risk_level"))
        print("  Risk score:", data.get("risk_score"))
else:
    print("  Failed to register:", response.text[:200])

print("\nDone!")