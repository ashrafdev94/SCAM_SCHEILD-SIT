import EncryptedStorage from "react-native-encrypted-storage";

export const DEFAULT_API_BASE = "http://10.0.2.2:8000/api/v1";

async function getToken(): Promise<string | null> {
  return EncryptedStorage.getItem("scamshield_access_token");
}

export async function setToken(token: string | null): Promise<void> {
  if (token) {
    await EncryptedStorage.setItem("scamshield_access_token", token);
  } else {
    await EncryptedStorage.removeItem("scamshield_access_token");
  }
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const res = await fetch(`${DEFAULT_API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.detail || `Request failed (${res.status})`);
  }
  return data as T;
}

export const mobileApi = {
  requestOtp: (phoneNumber: string) =>
    apiFetch<{ message: string; dev_otp?: string }>("/auth/phone/request-otp", {
      method: "POST",
      body: JSON.stringify({ phone_number: phoneNumber }),
    }),
  verifyOtp: (phoneNumber: string, otpCode: string) =>
    apiFetch<{ access_token: string; user: { email: string; phone_number?: string } }>(
      "/auth/phone/verify-otp",
      {
        method: "POST",
        body: JSON.stringify({ phone_number: phoneNumber, otp_code: otpCode }),
      },
    ),
  verifyFirebasePhone: (idToken: string) =>
    apiFetch<{ access_token: string; user: { email: string; phone_number?: string } }>(
      "/auth/firebase-phone",
      {
        method: "POST",
        body: JSON.stringify({ id_token: idToken }),
      },
    ),
  registerDevice: (payload: {
    device_name: string;
    device_model: string;
    os_version: string;
    app_version: string;
    device_fingerprint: string;
  }) =>
    apiFetch<{ public_id: string }>("/devices/register", {
      method: "POST",
      body: JSON.stringify({ ...payload, platform: "android" }),
    }),
  analyzeText: (text: string) =>
    apiFetch<{ risk_level: string; risk_score: number; explanation: string; recommendations: string[] }>(
      "/analyze/text",
      { method: "POST", body: JSON.stringify({ text }) },
    ),
  analyzeUrl: (url: string) =>
    apiFetch<{ risk_level: string; risk_score: number; explanation: string; recommendations: string[] }>(
      "/analyze/url",
      { method: "POST", body: JSON.stringify({ url }) },
    ),
  syncEvents: () => apiFetch<any[]>("/mobile/sync?limit=50"),
  connectGmail: (emailAddress: string) =>
    apiFetch("/integrations/gmail/connect", {
      method: "POST",
      body: JSON.stringify({ email_address: emailAddress }),
    }),
  registerPush: (fcmToken: string) =>
    apiFetch("/push/register", {
      method: "POST",
      body: JSON.stringify({ platform: "fcm", endpoint_or_token: fcmToken }),
    }),
  logout: () => apiFetch("/auth/logout", { method: "POST" }),
};
