package ai.scamshield.mobile.services

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import ai.scamshield.mobile.data.local.LocalEventEntity
import ai.scamshield.mobile.data.local.ScamShieldDatabase
import ai.scamshield.mobile.security.TokenStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.util.UUID

class ScamShieldSmsReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val tokenStore = TokenStore(context)
        if (!tokenStore.smsMonitoringEnabled || tokenStore.accessToken.isNullOrBlank()) return

        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
        if (messages.isNullOrEmpty()) return

        val sender = messages.firstOrNull()?.originatingAddress ?: "Unknown"
        val body = messages.joinToString(separator = "") { it.messageBody ?: "" }.trim()
        if (body.length < 3) return

        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val dao = ScamShieldDatabase.get(context).localEventDao()
                dao.insert(
                    LocalEventEntity(
                        clientEventId = UUID.randomUUID().toString(),
                        eventType = "SMS_RECEIVED",
                        sourceApp = "SMS",
                        sender = sender,
                        content = body
                    )
                )
                ScamShieldSyncWorker.enqueue(context)
            } finally {
                pendingResult.finish()
            }
        }
    }
}
