# React Native Mobile App (`mobile/`)

## Architecture
- `mobile/src/api/client.ts` — Authenticated `fetch` client using `react-native-encrypted-storage` and `Authorization: Bearer <token>`.
- `mobile/src/native/ScamShieldProtection.ts` — JS bridge to `ScamShieldProtectionModule.kt`.
- `mobile/android/app/src/main/java/ai/scamshield/rn/` — Native Kotlin module for:
  - `RECEIVE_SMS` permission status
  - `NotificationListenerService` settings
  - `RoleManager.ROLE_CALL_SCREENING` role request
- `mobile/src/screens/PhoneAuthScreen.tsx` — `+91` default country code selector, OTP verification, and 30s resend cooldown.

## Google Play Policy Notes
- SMS and Call Log permissions are restricted on Google Play; only request them if the app's Play Console declaration qualifies under the anti-smishing or default handler policy.
- Otherwise, use manual message sharing, `CallScreeningService`, and `NotificationListenerService` (opt-in).
