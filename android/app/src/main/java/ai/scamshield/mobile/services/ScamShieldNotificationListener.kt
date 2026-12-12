package ai.scamshield.mobile.services

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import ai.scamshield.mobile.data.local.LocalEventEntity
import ai.scamshield.mobile.data.local.ScamShieldDatabase
import ai.scamshield.mobile.security.TokenStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.util.UUID

class ScamShieldNotificationListener : NotificationListenerService() {
    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null || sbn.packageName == packageName) return
        val tokenStore = TokenStore(applicationContext)
        if (!tokenStore.notificationMonitoringEnabled || tokenStore.accessToken.isNullOrBlank()) return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        val combined = "$title: $text".trim(' ', ':')
        if (combined.length < 6) return

        CoroutineScope(Dispatchers.IO).launch {
            val dao = ScamShieldDatabase.get(applicationContext).localEventDao()
            dao.insert(
                LocalEventEntity(
                    clientEventId = UUID.randomUUID().toString(),
                    eventType = "NOTIFICATION_RECEIVED",
                    sourceApp = sbn.packageName,
                    sender = title.ifBlank { sbn.packageName },
                    content = combined
                )
            )
            ScamShieldSyncWorker.enqueue(applicationContext)
        }
    }
}
