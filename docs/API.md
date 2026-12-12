# ScamShield AI API Reference

Base path: `/api/v1` (Interactive OpenAPI docs at `/docs`)

## Authentication
Supports both HTTP-only session cookies (`scamshield_session` + `X-CSRF-Token`) for web/PWA and `Authorization: Bearer <access_token>` for native Android.
- `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- `POST /auth/phone/request-otp`, `POST /auth/phone/verify-otp`
- `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/change-password`, `DELETE /auth/account`

## Scanners
- `POST /analyze/text`, `POST /analyze/audio`, `POST /analyze/url`
- `POST /analyze/email`, `POST /analyze/email-file`, `POST /analyze/document`, `POST /analyze/qr`
- `POST /analyze/batch-text`, `POST /analyze/bulk-url`, `POST /analyze/universal`

## Devices, Mobile Events & Sync
- `POST /devices/register`, `GET /devices`, `GET /devices/{id}`, `PATCH /devices/{id}/permissions`, `DELETE /devices/{id}`
- `POST /mobile/events`, `POST /mobile/events/batch`, `GET /mobile/sync`, `GET /mobile/permissions`, `GET /mobile/stream` (SSE)

## Integrations, Push, Version & Demo
- `GET /integrations`, `POST /integrations/gmail/connect`, `POST /integrations/outlook/connect`, `DELETE /integrations/{id}`
- `POST /push/register`, `DELETE /push/unregister`
- `GET /app/version`, `GET /demo/scenarios`, `POST /demo/replay`

## History, Incidents, Notifications & Admin
- `GET /history`, `GET /history/export.csv`, `GET /history/{id}`, `DELETE /history/{id}`, `POST /history/bulk-delete`, `GET /history/{id}/report.pdf`
- `GET /incidents`, `POST /incidents`, `GET /incidents/{id}`, `PATCH /incidents/{id}`, `POST /incidents/{id}/notes`
- `GET /notifications`, `PATCH /notifications/{id}/read`, `POST /notifications/read-all`
- `GET /admin/stats`, `GET /admin/users`, `PATCH /admin/users/{id}`, `GET /admin/system-health`, `GET /admin/rules`, `PATCH /admin/rules/{id}`, `GET /admin/audit-logs`
