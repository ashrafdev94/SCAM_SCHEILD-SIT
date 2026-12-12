package ai.scamshield.mobile.core.network

import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

interface ScamShieldApi {
    @POST("auth/login")
    suspend fun login(@Body req: LoginRequest): AuthResponse

    @POST("auth/register")
    suspend fun register(@Body req: RegisterRequest): AuthResponse

    @POST("auth/phone/request-otp")
    suspend fun requestPhoneOtp(@Body req: PhoneOtpRequest): Map<String, Any>

    @POST("auth/phone/verify-otp")
    suspend fun verifyPhoneOtp(@Body req: PhoneOtpVerifyRequest): AuthResponse

    @POST("auth/logout")
    suspend fun logout(): Map<String, String>

    @GET("dashboard/stats")
    suspend fun dashboardStats(@Query("range") range: String = "30d"): DashboardStatsDto

    @POST("analyze/text")
    suspend fun analyzeText(@Body req: TextAnalyzeRequest): AnalysisDto

    @POST("analyze/url")
    suspend fun analyzeUrl(@Body req: UrlAnalyzeRequest): AnalysisDto

    @POST("devices/register")
    suspend fun registerDevice(@Body req: DeviceRegisterRequest): DeviceDto

    @GET("devices")
    suspend fun listDevices(): List<DeviceDto>

    @PATCH("devices/{id}/permissions")
    suspend fun updateDevicePermissions(
        @Path("id") publicId: String,
        @Body perms: List<Map<String, String>>
    ): DeviceDto

    @DELETE("devices/{id}")
    suspend fun disconnectDevice(@Path("id") publicId: String): Map<String, String>

    @POST("mobile/events")
    suspend fun submitMobileEvent(@Body req: MobileEventCreate): MobileEventDto

    @GET("mobile/sync")
    suspend fun syncMobileEvents(@Query("limit") limit: Int = 50): List<MobileEventDto>

    @GET("app/version")
    suspend fun getAppVersion(@Query("platform") platform: String = "android"): Map<String, Any>
}
