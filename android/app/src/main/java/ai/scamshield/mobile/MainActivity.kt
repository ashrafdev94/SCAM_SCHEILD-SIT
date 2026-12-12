package ai.scamshield.mobile

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import ai.scamshield.mobile.ui.ScamShieldApp
import ai.scamshield.mobile.ui.theme.ScamShieldTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            ScamShieldTheme {
                ScamShieldApp()
            }
        }
    }
}
