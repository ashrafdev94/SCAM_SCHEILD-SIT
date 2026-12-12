package ai.scamshield.mobile

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build

class ScamShieldApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                THREAT_CHANNEL_ID,
                "ScamShield Threat Alerts",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "High-risk SMS, call, notification, and phishing alerts"
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager?.createNotificationChannel(channel)
        }
    }

    companion object {
        const val THREAT_CHANNEL_ID = "scamshield_threats"
    }
}
