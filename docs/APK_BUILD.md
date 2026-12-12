# Android APK Build & Release Signing

## Prerequisites
- **JDK 17** (`JAVA_HOME` configured)
- **Android SDK** (compileSdk 35, build-tools 35.0.0) with `ANDROID_HOME` set
- **Gradle Wrapper** or Gradle 8.9+

> **Host Environment Note**: The current development host does not have JDK 17, Android SDK, or Gradle installed, so the `.apk` binary has not been compiled on this machine. Follow the steps below in Android Studio or a CI runner with Android SDK installed.

## Build Commands
```bash
cd android
# Debug APK
./gradlew assembleDebug        # Windows: gradlew.bat assembleDebug
# Output: android/app/build/outputs/apk/debug/app-debug.apk

# Release APK
./gradlew assembleRelease      # Windows: gradlew.bat assembleRelease
# Output: android/app/build/outputs/apk/release/app-release.apk
```

## Release Signing Configuration
Create `android/keystore.properties` (never commit this file):
```properties
storeFile=/path/to/scamshield-release.jks
storePassword=YOUR_STORE_PASSWORD
keyAlias=scamshield
keyPassword=YOUR_KEY_PASSWORD
```
`android/app/build.gradle.kts` automatically loads `keystore.properties` when present.

## Verification
```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
# Compute SHA-256 checksum for /api/v1/app/version:
certutil -hashfile app/build/outputs/apk/release/app-release.apk SHA256
```
