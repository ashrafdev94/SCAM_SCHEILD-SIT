"""End-to-end check of the authenticated audio upload endpoint."""
import os
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))
os.environ.setdefault("DATABASE_URL", "sqlite:///./data/audio_api_test.db")
os.environ.setdefault("DEBUG", "true")

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

DEMO = BACKEND.parent / "frontend" / "public" / "demo" / "scam-call-demo.wav"


def main() -> None:
    if not DEMO.exists():
        raise SystemExit(f"Demo audio missing: {DEMO}")
    with TestClient(app) as client:
        register = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Audio Tester",
                "email": "audio-api-test@example.com",
                "password": "Str0ng-Pass-2026",
                "confirm_password": "Str0ng-Pass-2026",
                "accept_terms": True,
            },
        )
        if register.status_code == 409:
            login = client.post(
                "/api/v1/auth/login",
                json={"email": "audio-api-test@example.com", "password": "Str0ng-Pass-2026"},
            )
            assert login.status_code == 200, login.text
            csrf = login.json()["csrf_token"]
        else:
            assert register.status_code == 201, register.text
            csrf = register.json()["csrf_token"]

        with open(DEMO, "rb") as handle:
            response = client.post(
                "/api/v1/analyze/audio",
                files={"file": ("scam-call-demo.wav", handle, "audio/wav")},
                data={"consent": "true", "is_demo": "true"},
                headers={"X-CSRF-Token": csrf},
            )
        print("status", response.status_code)
        body = response.json()
        if response.status_code != 200:
            print(body)
            raise SystemExit(1)
        print("type", body["analysis_type"], "risk", body["risk_level"], body["risk_score"])
        print("language", body["meta"].get("language"), "demo", body["meta"].get("demo_data"))
        print("transcript", (body["transcript"] or "")[:220])
        print("indicators", [(i["rule_id"], i["evidence"][:40]) for i in body["indicators"]])
        assert body["analysis_type"] == "audio"
        assert body["transcript"]
        assert body["risk_level"] in {"MEDIUM", "HIGH", "CRITICAL"}
        print("AUDIO_API_OK")


if __name__ == "__main__":
    main()
