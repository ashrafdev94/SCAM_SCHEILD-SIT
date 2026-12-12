import React, { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { mobileApi, setToken } from "../api/client";

export function PhoneAuthScreen({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const fullPhone = `${countryCode}${phone.replace(/\D/g, "")}`;

  const handleRequestOtp = async () => {
    if (phone.replace(/\D/g, "").length < 8) {
      setStatus("Enter a valid mobile number.");
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const res = await mobileApi.requestOtp(fullPhone);
      setOtpSent(true);
      setCooldown(30);
      setStatus(res.dev_otp ? `OTP sent (Dev Sandbox: ${res.dev_otp})` : "OTP sent to your phone.");
    } catch (err: any) {
      setStatus(err?.message || "Failed to send OTP.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const res = await mobileApi.verifyOtp(fullPhone, otp.trim());
      await setToken(res.access_token);
      onAuthenticated();
    } catch (err: any) {
      setStatus(err?.message || "Invalid or expired OTP.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>ScamShield AI</Text>
      <Text style={styles.subtitle}>Verify your mobile number to activate protection</Text>

      <View style={styles.row}>
        <TextInput
          style={[styles.input, styles.codeInput]}
          value={countryCode}
          onChangeText={setCountryCode}
          placeholder="+91"
          placeholderTextColor="#64748b"
        />
        <TextInput
          style={[styles.input, styles.phoneInput]}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="9876543210"
          placeholderTextColor="#64748b"
        />
      </View>

      {otpSent && (
        <TextInput
          style={styles.input}
          value={otp}
          onChangeText={setOtp}
          keyboardType="number-pad"
          placeholder="Enter 6-digit OTP"
          placeholderTextColor="#64748b"
        />
      )}

      <TouchableOpacity
        style={[styles.button, busy && styles.buttonDisabled]}
        disabled={busy || (!otpSent && cooldown > 0)}
        onPress={otpSent ? handleVerifyOtp : handleRequestOtp}
      >
        <Text style={styles.buttonText}>
          {busy ? "Please wait..." : otpSent ? "Verify & Sign In" : "Send OTP"}
        </Text>
      </TouchableOpacity>

      {otpSent && (
        <TouchableOpacity disabled={cooldown > 0 || busy} onPress={handleRequestOtp}>
          <Text style={styles.link}>
            {cooldown > 0 ? `Resend OTP in ${cooldown}s` : "Resend OTP"}
          </Text>
        </TouchableOpacity>
      )}

      {status && <Text style={styles.status}>{status}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050b18", padding: 24, justifyContent: "center" },
  title: { color: "#f8fafc", fontSize: 28, fontWeight: "700", marginBottom: 6 },
  subtitle: { color: "#94a3b8", fontSize: 14, marginBottom: 24 },
  row: { flexDirection: "row", gap: 10, marginBottom: 12 },
  input: {
    backgroundColor: "#0c162d",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 12,
    color: "#f8fafc",
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  codeInput: { width: 76, textAlign: "center" },
  phoneInput: { flex: 1 },
  button: {
    backgroundColor: "#3b82f6",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: "#ffffff", fontWeight: "600", fontSize: 15 },
  link: { color: "#38bdf8", textAlign: "center", marginTop: 14, fontSize: 13 },
  status: { color: "#fbbf24", marginTop: 14, fontSize: 13, textAlign: "center" },
});
