package ai.scamshield.rn

import android.Manifest
import android.app.role.RoleManager
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class ScamShieldProtectionModule(
    private val reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "ScamShieldProtection"

    @ReactMethod
    fun getPermissionStatus(promise: Promise) {
        val smsGranted = ContextCompat.checkSelfPermission(
            reactContext,
            Manifest.permission.RECEIVE_SMS
        ) == PackageManager.PERMISSION_GRANTED

        val flat = Settings.Secure.getString(
            reactContext.contentResolver,
            "enabled_notification_listeners"
        ).orEmpty()
        val notifEnabled = flat.contains(reactContext.packageName)

        val callScreeningSupported = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q

        val map = Arguments.createMap().apply {
            putBoolean("smsGranted", smsGranted)
            putBoolean("notificationListenerEnabled", notifEnabled)
            putBoolean("callScreeningSupported", callScreeningSupported)
        }
        promise.resolve(map)
    }

    @ReactMethod
    fun openNotificationListenerSettings() {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactContext.startActivity(intent)
    }

    @ReactMethod
    fun requestCallScreeningRole() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val rm = reactContext.getSystemService(RoleManager::class.java)
            if (rm != null && rm.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING)) {
                val intent = rm.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING)
                currentActivity?.startActivityForResult(intent, 4001)
            }
        }
    }
}
