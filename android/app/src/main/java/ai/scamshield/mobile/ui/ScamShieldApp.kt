package ai.scamshield.mobile.ui

import android.Manifest
import android.content.Intent
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import ai.scamshield.mobile.BuildConfig
import ai.scamshield.mobile.core.network.*
import ai.scamshield.mobile.data.local.ScamShieldDatabase
import ai.scamshield.mobile.security.TokenStore
import ai.scamshield.mobile.ui.theme.*
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun ScamShieldApp() {
    val context = LocalContext.current
    val tokenStore = remember { TokenStore(context) }
    val api = remember { ApiClient.create(tokenStore) }
    val scope = rememberCoroutineScope()

    var screen by remember { mutableStateOf("splash") }

    LaunchedEffect(Unit) {
        delay(900)
        screen = when {
            tokenStore.accessToken.isNullOrBlank() -> if (tokenStore.onboardingComplete) "auth" else "onboarding"
            else -> "home"
        }
    }

    Surface(modifier = Modifier.fillMaxSize(), color = CyberNavy) {
        when (screen) {
            "splash" -> SplashScreen()
            "onboarding" -> OnboardingScreen(
                onContinue = {
                    tokenStore.onboardingComplete = true
                    screen = "auth"
                }
            )
            "auth" -> AuthScreen(
                api = api,
                tokenStore = tokenStore,
                onAuthenticated = {
                    scope.launch {
                        runCatching {
                            val dev = api.registerDevice(
                                DeviceRegisterRequest(
                                    deviceName = "${Build.MANUFACTURER} ${Build.MODEL}",
                                    deviceModel = Build.MODEL,
                                    osVersion = "Android ${Build.VERSION.RELEASE}",
                                    appVersion = BuildConfig.VERSION_NAME,
                                    deviceFingerprint = tokenStore.getOrCreateFingerprint(),
                                    capabilities = mapOf("sms" to true, "call_screening" to true, "notifications" to true)
                                )
                            )
                            tokenStore.devicePublicId = dev.publicId
                        }
                        screen = "home"
                    }
                }
            )
            "home" -> MainDashboardShell(
                api = api,
                tokenStore = tokenStore,
                onLogout = {
                    scope.launch {
                        runCatching { api.logout() }
                        tokenStore.clearSession()
                        screen = "auth"
                    }
                }
            )
        }
    }
}

@Composable
private fun SplashScreen() {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Icon(Icons.Default.Shield, contentDescription = null, tint = ElectricBlue, modifier = Modifier.size(64.dp))
            Text("ScamShield AI", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
            Text("Mobile Cybersecurity Intelligence", style = MaterialTheme.typography.bodySmall, color = CyberCyan)
        }
    }
}

@Composable
private fun OnboardingScreen(onContinue: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Spacer(Modifier.height(16.dp))
            Text("Privacy-First Permissions", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Text(
                "Logging in never silently grants access to SMS, notifications, or calls. Every integration is opt-in and can be disabled anytime.",
                style = MaterialTheme.typography.bodyMedium
            )
            PermissionExplainerCard("SMS Monitoring", "Analyzes incoming SMS for OTP theft and phishing links when authorized.")
            PermissionExplainerCard("Call Screening", "Screens caller metadata via Android CallScreeningService. Never records calls.")
            PermissionExplainerCard("Notification Monitor", "Inspects permitted app notifications for payment or phishing alerts.")
        }
        Button(onClick = onContinue, modifier = Modifier.fillMaxWidth()) {
            Text("Continue to Sign In")
        }
    }
}

@Composable
private fun PermissionExplainerCard(title: String, desc: String) {
    Card(colors = CardDefaults.cardColors(containerColor = CyberCard)) {
        Column(modifier = Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(title, fontWeight = FontWeight.SemiBold, color = CyberCyan)
            Text(desc, style = MaterialTheme.typography.bodySmall)
        }
    }
}

@Composable
private fun AuthScreen(api: ScamShieldApi, tokenStore: TokenStore, onAuthenticated: () -> Unit) {
    var mode by remember { mutableStateOf("login") } // login | register | otp
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var fullName by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var otpCode by remember { mutableStateOf("") }
    var otpSent by remember { mutableStateOf(false) }
    var statusMsg by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Column(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.Center
    ) {
        Text("ScamShield AI", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(selected = mode == "login", onClick = { mode = "login" }, label = { Text("Email") })
            FilterChip(selected = mode == "register", onClick = { mode = "register" }, label = { Text("Register") })
            FilterChip(selected = mode == "otp", onClick = { mode = "otp" }, label = { Text("Phone OTP") })
        }
        Spacer(Modifier.height(16.dp))

        if (mode == "otp") {
            OutlinedTextField(value = phone, onValueChange = { phone = it }, label = { Text("Phone (+91...)") }, modifier = Modifier.fillMaxWidth())
            if (otpSent) {
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(value = otpCode, onValueChange = { otpCode = it }, label = { Text("6-digit OTP") }, modifier = Modifier.fillMaxWidth())
            }
            Spacer(Modifier.height(14.dp))
            Button(
                enabled = !busy,
                modifier = Modifier.fillMaxWidth(),
                onClick = {
                    scope.launch {
                        busy = true
                        statusMsg = null
                        runCatching {
                            if (!otpSent) {
                                val res = api.requestPhoneOtp(PhoneOtpRequest(phone))
                                otpSent = true
                                statusMsg = "OTP sent. ${res["dev_otp"]?.let { "Dev OTP: $it" } ?: ""}"
                            } else {
                                val auth = api.verifyPhoneOtp(PhoneOtpVerifyRequest(phone, otpCode))
                                tokenStore.accessToken = auth.accessToken ?: auth.csrfToken
                                tokenStore.userEmail = auth.user.email
                                onAuthenticated()
                            }
                        }.onFailure { statusMsg = it.message ?: "OTP error" }
                        busy = false
                    }
                }
            ) {
                Text(if (otpSent) "Verify OTP" else "Request OTP")
            }
        } else {
            if (mode == "register") {
                OutlinedTextField(value = fullName, onValueChange = { fullName = it }, label = { Text("Full Name") }, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
            }
            OutlinedTextField(value = email, onValueChange = { email = it }, label = { Text("Email") }, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(
                value = password,
                onValueChange = { password = it },
                label = { Text("Password") },
                visualTransformation = PasswordVisualTransformation(),
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(Modifier.height(14.dp))
            Button(
                enabled = !busy,
                modifier = Modifier.fillMaxWidth(),
                onClick = {
                    scope.launch {
                        busy = true
                        statusMsg = null
                        runCatching {
                            val auth = if (mode == "register") {
                                api.register(RegisterRequest(fullName, email, password, password, true))
                            } else {
                                api.login(LoginRequest(email, password))
                            }
                            tokenStore.accessToken = auth.accessToken ?: auth.csrfToken
                            tokenStore.userEmail = auth.user.email
                            onAuthenticated()
                        }.onFailure { statusMsg = it.message ?: "Authentication failed" }
                        busy = false
                    }
                }
            ) {
                Text(if (mode == "register") "Create Account" else "Sign In")
            }
        }

        statusMsg?.let {
            Spacer(Modifier.height(12.dp))
            Text(it, color = WarnAmber, style = MaterialTheme.typography.bodySmall)
        }
    }
}

@Composable
private fun MainDashboardShell(api: ScamShieldApi, tokenStore: TokenStore, onLogout: () -> Unit) {
    var tab by remember { mutableIntStateOf(0) }

    Scaffold(
        containerColor = CyberNavy,
        bottomBar = {
            NavigationBar(containerColor = CyberCard) {
                NavigationBarItem(selected = tab == 0, onClick = { tab = 0 }, icon = { Icon(Icons.Default.Home, null) }, label = { Text("Overview") })
                NavigationBarItem(selected = tab == 1, onClick = { tab = 1 }, icon = { Icon(Icons.Default.Search, null) }, label = { Text("Scan") })
                NavigationBarItem(selected = tab == 2, onClick = { tab = 2 }, icon = { Icon(Icons.Default.Notifications, null) }, label = { Text("Events") })
                NavigationBarItem(selected = tab == 3, onClick = { tab = 3 }, icon = { Icon(Icons.Default.Settings, null) }, label = { Text("Security") })
            }
        }
    ) { padding ->
        Box(modifier = Modifier.padding(padding).fillMaxSize()) {
            when (tab) {
                0 -> OverviewTab(api, tokenStore)
                1 -> ScannerTab(api)
                2 -> EventsTab(api)
                3 -> SettingsTab(api, tokenStore, onLogout)
            }
        }
    }
}

@Composable
private fun OverviewTab(api: ScamShieldApi, tokenStore: TokenStore) {
    var stats by remember { mutableStateOf<DashboardStatsDto?>(null) }
    LaunchedEffect(Unit) { runCatching { stats = api.dashboardStats() } }

    Column(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Security Command", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Text("Signed in: ${tokenStore.userEmail ?: "User"}", style = MaterialTheme.typography.bodySmall, color = CyberCyan)
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            StatCard("Total Scans", "${stats?.totals?.analyses ?: 0}", Modifier.weight(1f))
            StatCard("Threats", "${stats?.totals?.threats ?: 0}", Modifier.weight(1f))
            StatCard("Suspicious", "${stats?.totals?.suspicious ?: 0}", Modifier.weight(1f))
        }
        Card(colors = CardDefaults.cardColors(containerColor = CyberCard)) {
            Column(modifier = Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("Active Protections", fontWeight = FontWeight.SemiBold)
                Text("SMS Monitoring: ${if (tokenStore.smsMonitoringEnabled) "Enabled" else "Off"}", style = MaterialTheme.typography.bodySmall)
                Text("Call Screening: ${if (tokenStore.callScreeningEnabled) "Enabled" else "Off"}", style = MaterialTheme.typography.bodySmall)
                Text("Notifications: ${if (tokenStore.notificationMonitoringEnabled) "Enabled" else "Off"}", style = MaterialTheme.typography.bodySmall)
            }
        }
    }
}

@Composable
private fun StatCard(title: String, value: String, modifier: Modifier = Modifier) {
    Card(modifier = modifier, colors = CardDefaults.cardColors(containerColor = CyberCard)) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text(title, style = MaterialTheme.typography.labelSmall)
            Text(value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = ElectricBlue)
        }
    }
}

@Composable
private fun ScannerTab(api: ScamShieldApi) {
    var input by remember { mutableStateOf("") }
    var isUrl by remember { mutableStateOf(false) }
    var result by remember { mutableStateOf<AnalysisDto?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Column(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("AI Threat Scanner", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(selected = !isUrl, onClick = { isUrl = false }, label = { Text("Message / SMS") })
            FilterChip(selected = isUrl, onClick = { isUrl = true }, label = { Text("URL") })
        }
        OutlinedTextField(
            value = input,
            onValueChange = { input = it },
            label = { Text(if (isUrl) "Paste URL" else "Paste SMS or message") },
            modifier = Modifier.fillMaxWidth(),
            minLines = 3
        )
        Button(
            enabled = !busy && input.trim().length >= 3,
            modifier = Modifier.fillMaxWidth(),
            onClick = {
                scope.launch {
                    busy = true
                    error = null
                    runCatching {
                        result = if (isUrl) api.analyzeUrl(UrlAnalyzeRequest(input.trim()))
                        else api.analyzeText(TextAnalyzeRequest(input.trim()))
                    }.onFailure { error = it.message ?: "Scan failed" }
                    busy = false
                }
            }
        ) { Text(if (busy) "Analyzing..." else "Analyze Now") }

        error?.let { Text(it, color = ThreatRed, style = MaterialTheme.typography.bodySmall) }

        result?.let { r ->
            Card(colors = CardDefaults.cardColors(containerColor = CyberCard)) {
                Column(modifier = Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("${r.riskLevel} · Score ${r.riskScore.toInt()}/100", fontWeight = FontWeight.Bold, color = if (r.riskScore >= 50) ThreatRed else SafeEmerald)
                    Text(r.explanation, style = MaterialTheme.typography.bodySmall)
                    r.recommendations.firstOrNull()?.let { Text("Action: $it", style = MaterialTheme.typography.bodySmall, color = CyberCyan) }
                }
            }
        }
    }
}

@Composable
private fun EventsTab(api: ScamShieldApi) {
    var events by remember { mutableStateOf<List<MobileEventDto>>(emptyList()) }
    LaunchedEffect(Unit) { runCatching { events = api.syncMobileEvents() } }

    LazyColumn(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item { Text("Synced Threat Events", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold) }
        items(events) { ev ->
            Card(colors = CardDefaults.cardColors(containerColor = CyberCard)) {
                Column(modifier = Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("${ev.eventType} · ${ev.riskLevel} (${ev.riskScore.toInt()}/100)", fontWeight = FontWeight.SemiBold)
                    Text(ev.contentPreview, style = MaterialTheme.typography.bodySmall)
                    if (ev.isDemo) Text("DEMONSTRATION DATA", style = MaterialTheme.typography.labelSmall, color = WarnAmber)
                }
            }
        }
    }
}

@Composable
private fun SettingsTab(api: ScamShieldApi, tokenStore: TokenStore, onLogout: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var smsOn by remember { mutableStateOf(tokenStore.smsMonitoringEnabled) }
    var notifOn by remember { mutableStateOf(tokenStore.notificationMonitoringEnabled) }
    var callOn by remember { mutableStateOf(tokenStore.callScreeningEnabled) }

    val smsPermLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        smsOn = granted
        tokenStore.smsMonitoringEnabled = granted
    }

    Column(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Permissions & Privacy", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Card(colors = CardDefaults.cardColors(containerColor = CyberCard)) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("SMS Monitoring")
                    Switch(checked = smsOn, onCheckedChange = { want ->
                        if (want) smsPermLauncher.launch(Manifest.permission.RECEIVE_SMS)
                        else { smsOn = false; tokenStore.smsMonitoringEnabled = false }
                    })
                }
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Call Screening")
                    Switch(checked = callOn, onCheckedChange = {
                        callOn = it
                        tokenStore.callScreeningEnabled = it
                    })
                }
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Notification Monitor")
                    Switch(checked = notifOn, onCheckedChange = {
                        notifOn = it
                        tokenStore.notificationMonitoringEnabled = it
                        if (it) context.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                    })
                }
            }
        }
        OutlinedButton(
            modifier = Modifier.fillMaxWidth(),
            onClick = { scope.launch { ScamShieldDatabase.get(context).localEventDao().clearAll() } }
        ) { Text("Delete Local Event History") }

        Button(
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(containerColor = ThreatRed),
            onClick = onLogout
        ) { Text("Sign Out & Clear Session") }
    }
}
