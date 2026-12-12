"""Manual smoke test: registers a user, analyzes text/URL, reads history."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ.setdefault("DATABASE_URL", "sqlite:///./data/smoke.db")
os.environ.setdefault("DEBUG", "true")

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


def main() -> None:
    with TestClient(app) as client:
        print("health", client.get("/api/v1/health").json())
        r = client.get("/api/v1/auth/csrf")
        print("csrf", r.status_code)
        r = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Smoke Tester",
                "email": f"smoke{os.getpid()}@example.com",
                "password": "Str0ng-Pass-2026",
                "confirm_password": "Str0ng-Pass-2026",
                "accept_terms": True,
            },
        )
        print("register", r.status_code)
        assert r.status_code == 201, r.text
        csrf = r.json()["csrf_token"]
        headers = {"X-CSRF-Token": csrf}
        text = (
            "Dear customer, your SBI account will be blocked today. Complete KYC "
            "immediately: http://sbi-kyc-verify.top/update"
        )
        r = client.post("/api/v1/analyze/text", json={"text": text}, headers=headers)
        print("analyze text", r.status_code, r.json().get("risk_level"), r.json().get("risk_score"))
        assert r.status_code == 200, r.text
        analysis = r.json()
        print("indicators", [(i["rule_id"], i["evidence"]) for i in analysis["indicators"]][:4])
        r = client.post(
            "/api/v1/analyze/url",
            json={"url": "http://sbi-kyc-verify.top/update"},
            headers=headers,
        )
        print("analyze url", r.status_code, r.json().get("risk_level"))
        r = client.get("/api/v1/dashboard/stats")
        print("stats", r.status_code, r.json()["totals"])
        r = client.get("/api/v1/history")
        print("history", r.status_code, r.json()["total"])
        r = client.get(f"/api/v1/history/{analysis['public_id']}/report.pdf")
        print("report", r.status_code, len(r.content), r.headers.get("content-type"))
        r = client.delete("/api/v1/analyze/text", headers=headers)
        print("csrf enforced (delete wrong path)", r.status_code)


if __name__ == "__main__":
    main()
