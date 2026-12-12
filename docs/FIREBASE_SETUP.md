# Firebase Phone Authentication & FCM Setup

## Backend Token Verification
`POST /api/v1/auth/firebase-phone` verifies Firebase ID tokens server-side using `firebase-admin`.
Never trust a raw phone number from the client without verifying the Firebase ID token.

### Required Server Configuration
1. Install `firebase-admin` in `backend/`.
2. Download your Firebase service account JSON and set:
   ```env
   FIREBASE_CREDENTIALS_PATH=/path/to/firebase-service-account.json
   ```
3. When `FIREBASE_CREDENTIALS_PATH` is not set, `/api/v1/auth/firebase-phone` returns `503` and clients can use `/api/v1/auth/phone/request-otp` in `DEBUG=true` sandbox mode.

## React Native Mobile Setup
1. Place `google-services.json` in `mobile/android/app/google-services.json`.
2. Enable **Phone** sign-in in Firebase Console.
3. Register FCM tokens via `POST /api/v1/push/register` (`platform: "fcm"`).
