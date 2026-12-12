package ai.scamshield.mobile

import ai.scamshield.mobile.core.network.MobileEventCreate
import org.junit.Assert.assertEquals
import org.junit.Test

class ScamShieldUnitTest {
    @Test
    fun mobileEventPayloadPreservesFields() {
        val ev = MobileEventCreate(
            clientEventId = "evt-1",
            devicePublicId = "dev-1",
            eventType = "SMS_RECEIVED",
            sourceApp = "SMS",
            sender = "+919800001234",
            content = "Test message"
        )
        assertEquals("SMS_RECEIVED", ev.eventType)
        assertEquals("evt-1", ev.clientEventId)
    }
}
