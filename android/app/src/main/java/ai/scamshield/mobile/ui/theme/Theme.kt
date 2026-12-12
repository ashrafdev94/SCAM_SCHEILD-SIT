package ai.scamshield.mobile.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val CyberNavy = Color(0xFF050B18)
val CyberCard = Color(0xFF0C162D)
val ElectricBlue = Color(0xFF3B82F6)
val CyberCyan = Color(0xFF22D3EE)
val ThreatRed = Color(0xFFEF4444)
val SafeEmerald = Color(0xFF10B981)
val WarnAmber = Color(0xFFF59E0B)

private val CyberDarkScheme = darkColorScheme(
    primary = ElectricBlue,
    secondary = CyberCyan,
    background = CyberNavy,
    surface = CyberCard,
    error = ThreatRed,
    onPrimary = Color.White,
    onBackground = Color(0xFFE2E8F0),
    onSurface = Color(0xFFE2E8F0)
)

@Composable
fun ScamShieldTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = CyberDarkScheme,
        content = content
    )
}
