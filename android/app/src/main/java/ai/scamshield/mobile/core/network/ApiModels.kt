package ai.scamshield.mobile.core.network

import com.google.gson.annotations.SerializedName

data class LoginRequest(val email: String, val password: String)

data class RegisterRequest(
    @SerializedName("full_name") val fullName: String,
    val email: String,
    val password: String,
    @SerializedName("confirm_password") val confirmPassword: String,
    @SerializedName("accept_terms") val acceptTerms: Boolean = true
)

data class PhoneOtpRequest(@SerializedName("phone_number") val phoneNumber: String)

data class PhoneOtpVerifyRequest(
    @SerializedName("phone_number") val phoneNumber: String,
    @SerializedName("otp_code") val otpCode: String,
    @SerializedName("full_name") val fullName: String? = null
)

data class UserDto(
    val id: Int,
    @SerializedName("full_name") val fullName: String,
    val email: String,
    val role: String,
    @SerializedName("phone_number") val phoneNumber: String?
)

data class AuthResponse(
    val user: UserDto,
    @SerializedName("csrf_token") val csrfToken: String,
    @SerializedName("access_token") val accessToken: String?,
    val message: String
)

data class TextAnalyzeRequest(val text: String, @SerializedName("is_demo") val isDemo: Boolean = false)
data class UrlAnalyzeRequest(val url: String, @SerializedName("is_demo") val isDemo: Boolean = false)

data class IndicatorDto(
    @SerializedName("rule_id") val ruleId: String,
    val severity: String,
    val explanation: String,
    val evidence: String
)

data class AnalysisDto(
    @SerializedName("public_id") val publicId: String,
    @SerializedName("analysis_type") val analysisType: String,
    val classification: String,
    @SerializedName("risk_level") val riskLevel: String,
    @SerializedName("risk_score") val riskScore: Double,
    @SerializedName("model_confidence") val modelConfidence: Double?,
    val category: String?,
    val explanation: String,
    val recommendations: List<String>,
    val indicators: List<IndicatorDto> = emptyList()
)

data class DeviceRegisterRequest(
    @SerializedName("device_name") val deviceName: String,
    @SerializedName("device_model") val deviceModel: String,
    @SerializedName("os_version") val osVersion: String,
    @SerializedName("app_version") val appVersion: String,
    val platform: String = "android",
    @SerializedName("device_fingerprint") val deviceFingerprint: String,
    val capabilities: Map<String, Any> = emptyMap()
)

data class DevicePermissionDto(
    @SerializedName("permission_key") val permissionKey: String,
    val status: String,
    val purpose: String
)

data class DeviceDto(
    @SerializedName("public_id") val publicId: String,
    @SerializedName("device_name") val deviceName: String,
    @SerializedName("device_model") val deviceModel: String,
    val platform: String,
    val permissions: List<DevicePermissionDto> = emptyList()
)

data class MobileEventCreate(
    @SerializedName("client_event_id") val clientEventId: String,
    @SerializedName("device_public_id") val devicePublicId: String?,
    @SerializedName("event_type") val eventType: String,
    @SerializedName("source_app") val sourceApp: String?,
    val sender: String?,
    val content: String,
    @SerializedName("is_demo") val isDemo: Boolean = false
)

data class MobileEventDto(
    @SerializedName("public_id") val publicId: String,
    @SerializedName("event_type") val eventType: String,
    @SerializedName("source_app") val sourceApp: String?,
    val sender: String?,
    @SerializedName("content_preview") val contentPreview: String,
    val classification: String,
    @SerializedName("risk_level") val riskLevel: String,
    @SerializedName("risk_score") val riskScore: Double,
    @SerializedName("recommended_action") val recommendedAction: String,
    @SerializedName("is_demo") val isDemo: Boolean,
    @SerializedName("event_timestamp") val eventTimestamp: String
)

data class DashboardTotals(
    val analyses: Int,
    val threats: Int,
    val suspicious: Int
)

data class DashboardStatsDto(
    val totals: DashboardTotals
)
