from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.mobile import AppVersion, DemoSession
from app.models.user import User
from app.schemas.mobile import AppVersionRead, DemoReplayRequest, MobileEventRead
from app.services import mobile_event_service

router = APIRouter(tags=["app-version-and-demo"])

REPO_ROOT = Path(__file__).resolve().parents[5]
APK_DEBUG_PATH = REPO_ROOT / "android" / "app" / "build" / "outputs" / "apk" / "debug" / "app-debug.apk"
APK_RELEASE_PATH = REPO_ROOT / "android" / "app" / "build" / "outputs" / "apk" / "release" / "app-release.apk"

DEMO_SCENARIOS = [
    {
        "id": "sms_kyc_phish",
        "event_type": "SMS_RECEIVED",
        "source_app": "SMS",
        "sender": "+919800001234",
        "content": "DEMONSTRATION DATA: Dear customer, your SBI KYC is suspended. Update immediately at http://sbi-kyc-verify.top/login and share your OTP 482910.",
    },
    {
        "id": "call_spam_screen",
        "event_type": "CALL_SCREENED",
        "source_app": "Phone",
        "sender": "+18005550199",
        "content": "Synthetic spam caller indicator test: suspected robocall / bank impersonation.",
    },
    {
        "id": "upi_notification_scam",
        "event_type": "NOTIFICATION_RECEIVED",
        "source_app": "UPI Alert",
        "sender": "reward-claim@upi",
        "content": "DEMONSTRATION DATA: You won Rs 25,000 cashback! Enter your UPI PIN to receive money now.",
    },
    {
        "id": "benign_sms_control",
        "event_type": "SMS_RECEIVED",
        "source_app": "SMS",
        "sender": "HDFCBK",
        "content": "DEMONSTRATION DATA: Your A/c XX1234 is debited for Rs 450.00. Available balance Rs 18,400. Never share your OTP with anyone.",
    },
]


@router.get("/app/version")
def get_app_version(
    platform: str = Query(default="all"),
    db: Session = Depends(get_db),
) -> dict:
    versions = db.query(AppVersion).filter(AppVersion.is_latest.is_(True)).all()
    by_platform = {v.platform: AppVersionRead.model_validate(v).model_dump() for v in versions}
    apk_built = APK_RELEASE_PATH.exists() or APK_DEBUG_PATH.exists()
    if "android" in by_platform:
        by_platform["android"]["apk_built"] = apk_built
    if platform in {"pwa", "android"}:
        return by_platform.get(platform, {})
    return {"versions": by_platform, "apk_built": apk_built}


@router.get("/demo/scenarios")
def list_demo_scenarios() -> dict:
    return {
        "banner": "DEMONSTRATION DATA — NOT A LIVE MOBILE EVENT",
        "scenarios": DEMO_SCENARIOS,
    }


@router.post("/demo/replay")
def replay_demo_scenario(
    payload: DemoReplayRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    chosen = (
        DEMO_SCENARIOS
        if payload.scenario == "full_suite"
        else [s for s in DEMO_SCENARIOS if s["id"] == payload.scenario]
    )
    if not chosen:
        chosen = DEMO_SCENARIOS[:1]

    created: list[MobileEventRead] = []
    for item in chosen:
        ev = mobile_event_service.process_mobile_event(
            db,
            user,
            event_type=item["event_type"],
            content=item["content"],
            sender=item["sender"],
            source_app=item["source_app"],
            is_demo=True,
        )
        created.append(MobileEventRead.model_validate(ev))

    session_row = DemoSession(
        user_id=user.id,
        scenario_name=payload.scenario,
        events_generated=len(created),
        status="completed",
    )
    db.add(session_row)
    db.commit()
    return {
        "banner": "DEMONSTRATION DATA — NOT A LIVE MOBILE EVENT",
        "session_id": session_row.public_id,
        "events": created,
    }
