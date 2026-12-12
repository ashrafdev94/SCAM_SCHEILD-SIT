# Android Application Setup & Architecture

## Technology Stack
- **Language**: Kotlin 2.0.21
- **UI**: Jetpack Compose + Material 3 (Cyber Dark theme matching web dashboard)
- **Networking**: Retrofit 2.11 + OkHttp 4.12 (`Authorization: Bearer <token>`)
- **Local Storage**: Room (`ScamShieldDatabase`) + `EncryptedSharedPreferences` (`TokenStore`)
- **Background Sync**: WorkManager (`ScamShieldSyncWorker`)

## Project Layout (`android/`)
- `app/src/main/java/ai/scamshield/mobile/core/network/` — `ScamShieldApi`, `ApiClient`, `ApiModels`
- `app/src/main/java/ai/scamshield/mobile/data/local/` — Room `LocalEventEntity`, `LocalEventDao`, `ScamShieldDatabase`
- `app/src/main/java/ai/scamshield/mobile/security/` — `TokenStore` (encrypted token & opt-in privacy toggles)
- `app/src/main/java/ai/scamshield/mobile/services/`:
  - `ScamShieldSmsReceiver` (`SMS_RECEIVED` broadcast, strictly opt-in)
  - `ScamShieldCallScreeningService` (`CallScreeningService`, caller metadata only, never records calls)
  - `ScamShieldNotificationListener` (`NotificationListenerService`, opt-in)
  - `ScamShieldSyncWorker` (WorkManager background upload & high-risk local alerts)
- `app/src/main/java/ai/scamshield/mobile/ui/` — Splash, Onboarding Permission Wizard, Email/Register/Phone OTP Auth, Overview, Scanners, Events, Settings

## Backend Connectivity
Default emulator base URL in `android/gradle.properties`:
`SCAMSHIELD_API_BASE_URL=http://10.0.2.2:8000/api/v1/`

For a physical device on the same LAN, override via `-PSCAMSHIELD_API_BASE_URL=http://<LAN_IP>:8000/api/v1/` or configure HTTPS for production.

## Permissions & Limitations
- Login never silently enables SMS, Call Screening, or Notification monitoring.
- `RECEIVE_SMS` / `READ_SMS` are restricted permissions on Android; if unavailable, use manual message sharing or the in-app scanner.
- `CallScreeningService` inspects caller metadata only; it does not record phone conversations.
