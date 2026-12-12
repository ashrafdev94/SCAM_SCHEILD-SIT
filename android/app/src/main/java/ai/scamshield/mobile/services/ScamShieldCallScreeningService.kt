package ai.scamshield.mobile.services

import android.telecom.Call
import android.telecom.CallScreeningService
import ai.scamshield.mobile.data.local.LocalEventEntity
import ai.scamshield.mobile.data.local.ScamShieldDatabase
import ai.scamshield.mobile.security.TokenStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.util.UUID

/**
 * Screens incoming caller metadata only (never records call audio).
 */
class ScamShieldCallScreeningService : CallScreeningService() {
    override fun onScreenCall(callDetails: Call.Details) {
        val tokenStore = TokenStore(applicationContext)
        val number = callDetails.handle?.schemeSpecificPart ?: "Unknown"

        if (tokenStore.callScreeningEnabled && !tokenStore.accessToken.isNullOrBlank()) {
            CoroutineScope(Dispatchers.IO).launch {
                val dao = ScamShieldDatabase.get(applicationContext).localEventDao()
                dao.insert(
                    LocalEventEntity(
                        clientEventId = UUID.randomUUID().toString(),
                        eventType = "CALL_SCREENED",
                        sourceApp = "Phone",
                        sender = number,
                        content = "Incoming call metadata screening for $number"
                    )
                )
                ScamShieldSyncWorker.enqueue(applicationContext)
            }
        }

        // Allow call by default; never silently reject calls without explicit user policy.
        respondToCall(callDetails, CallResponse.Builder().build())
    }
}
