package ai.scamshield.mobile.security

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import java.util.UUID

class TokenStore(context: Context) {
    private val prefs: SharedPreferences = try {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            "scamshield_secure_prefs",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    } catch (_: Exception) {
        context.getSharedPreferences("scamshield_prefs_fallback", Context.MODE_PRIVATE)
    }

    var accessToken: String?
        get() = prefs.getString("access_token", null)
        set(value) = prefs.edit().putString("access_token", value).apply()

    var userEmail: String?
        get() = prefs.getString("user_email", null)
        set(value) = prefs.edit().putString("user_email", value).apply()

    var devicePublicId: String?
        get() = prefs.getString("device_public_id", null)
        set(value) = prefs.edit().putString("device_public_id", value).apply()

    var onboardingComplete: Boolean
        get() = prefs.getBoolean("onboarding_complete", false)
        set(value) = prefs.edit().putBoolean("onboarding_complete", value).apply()

    // Explicit opt-in privacy toggles (never enabled silently on login)
    var smsMonitoringEnabled: Boolean
        get() = prefs.getBoolean("sms_monitoring_enabled", false)
        set(value) = prefs.edit().putBoolean("sms_monitoring_enabled", value).apply()

    var notificationMonitoringEnabled: Boolean
        get() = prefs.getBoolean("notification_monitoring_enabled", false)
        set(value) = prefs.edit().putBoolean("notification_monitoring_enabled", value).apply()

    var callScreeningEnabled: Boolean
        get() = prefs.getBoolean("call_screening_enabled", false)
        set(value) = prefs.edit().putBoolean("call_screening_enabled", value).apply()

    fun getOrCreateFingerprint(): String {
        val existing = prefs.getString("device_fingerprint", null)
        if (existing != null) return existing
        val created = UUID.randomUUID().toString()
        prefs.edit().putString("device_fingerprint", created).apply()
        return created
    }

    fun clearSession() {
        prefs.edit()
            .remove("access_token")
            .remove("user_email")
            .remove("device_public_id")
            .apply()
    }
}
