# Testing & Verification Guide

## Backend Automated Tests (58 Tests)
```bash
cd backend
python -m pytest tests -q
```
Covers:
- Auth, CSRF, Argon2id, Phone OTP, Bearer token auth (`test_auth.py`, `test_mobile_pwa_ecosystem.py`)
- Text ML + rules + risk engine (`test_ml_rules_risk.py`, `test_analysis.py`)
- Audio validation (`test_audio.py`)
- Email, Document, QR, Universal, Language detection, Privacy redaction, Incidents, Notifications, CSV export (`test_enterprise_upgrades.py`)
- Devices, permissions, cross-user isolation, mobile event dedup, call screening, Gmail/Outlook integrations, push registration, version & demo replay (`test_mobile_pwa_ecosystem.py`)

## Frontend Typecheck & Production Build
```bash
cd frontend
npx tsc --noEmit
npm run build
```

## Android Unit Tests
```bash
cd android
./gradlew testDebugUnitTest
```
