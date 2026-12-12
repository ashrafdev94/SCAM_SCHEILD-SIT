package ai.scamshield.mobile.services

import android.app.NotificationManager
import android.content.Context
import androidx.core.app.NotificationCompat
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import ai.scamshield.mobile.ScamShieldApplication
import ai.scamshield.mobile.core.network.ApiClient
import ai.scamshield.mobile.core.network.MobileEventCreate
import ai.scamshield.mobile.data.local.ScamShieldDatabase
import ai.scamshield.mobile.security.TokenStore

class ScamShieldSyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val tokenStore = TokenStore(applicationContext)
        if (tokenStore.accessToken.isNullOrBlank()) {
            return Result.success()
        }

        val dao = ScamShieldDatabase.get(applicationContext).localEventDao()
        val pending = dao.getPending()
        if (pending.isEmpty()) return Result.success()

        val api = ApiClient.create(tokenStore)
        var retryNeeded = false

        for (ev in pending) {
            try {
                val res = api.submitMobileEvent(
                    MobileEventCreate(
                        clientEventId = ev.clientEventId,
                        devicePublicId = tokenStore.devicePublicId,
                        eventType = ev.eventType,
                        sourceApp = ev.sourceApp,
                        sender = ev.sender,
                        content = ev.content
                    )
                )
                dao.markSynced(ev.clientEventId, res.riskLevel, res.riskScore, res.recommendedAction)
                if (res.riskLevel in setOf("HIGH", "CRITICAL")) {
                    showThreatNotification(res.eventType, res.riskLevel, res.riskScore, res.recommendedAction)
                }
            } catch (_: Exception) {
                retryNeeded = true
            }
        }
        return if (retryNeeded) Result.retry() else Result.success()
    }

    private fun showThreatNotification(eventType: String, level: String, score: Double, action: String) {
        val manager = applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            ?: return
        val notif = NotificationCompat.Builder(applicationContext, ScamShieldApplication.THREAT_CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_warning)
            .setContentTitle("ScamShield $level Alert (${score.toInt()}/100)")
            .setContentText("$eventType: $action")
            .setStyle(NotificationCompat.BigTextStyle().bigText("$eventType: $action"))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .build()
        manager.notify((System.currentTimeMillis() % 100000).toInt(), notif)
    }

    companion object {
        fun enqueue(context: Context) {
            val req = OneTimeWorkRequestBuilder<ScamShieldSyncWorker>()
                .setConstraints(
                    Constraints.Builder()
                        .setRequiredNetworkType(NetworkType.CONNECTED)
                        .build()
                )
                .build()
            WorkManager.getInstance(context).enqueueUniqueWork(
                "scamshield_event_sync",
                ExistingWorkPolicy.APPEND_OR_REPLACE,
                req
            )
        }
    }
}
