import type {
  AdminStats,
  AdminUser,
  Analysis,
  AnalysisSummary,
  AuditLog,
  DashboardStats,
  DeviceInfo,
  EmailIntegration,
  Incident,
  MobileEvent,
  NotificationItem,
  NotificationList,
  Paginated,
  Rule,
  SystemHealth,
  User,
} from "@/types";

export const API_BASE = "/api/v1";

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function formatDetail(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (typeof item === "string") return item;
        const loc = Array.isArray(item?.loc) ? item.loc.filter((l: unknown) => l !== "body").join(".") : "";
        const msg = item?.msg || "Invalid value";
        return loc ? `${loc}: ${msg}` : msg;
      })
      .join(" ");
  }
  if (detail && typeof detail === "object" && "msg" in detail) {
    return String((detail as { msg: unknown }).msg);
  }
  return "Something went wrong. Please try again.";
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers);
  const isForm = options.body instanceof FormData;
  if (!isForm && options.body) headers.set("Content-Type", "application/json");
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const csrf = readCookie("scamshield_csrf");
    if (csrf) headers.set("X-CSRF-Token", csrf);
  }
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      method,
      headers,
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Cannot reach the ScamShield API. Check that the backend is running.", 0, "network");
  }

  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    if (!response.ok) throw new ApiError(`Request failed (${response.status}).`, response.status);
    return (await response.blob()) as T;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(formatDetail(data?.detail) || `Request failed (${response.status}).`, response.status, data?.code);
  }
  return data as T;
}

export const api = {
  auth: {
    csrf: () => request<{ csrf_token: string }>("/auth/csrf"),
    me: () => request<User>("/auth/me"),
    login: (body: { email: string; password: string }) =>
      request<{ user: User; csrf_token: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    register: (body: {
      full_name: string;
      email: string;
      password: string;
      confirm_password: string;
      accept_terms: boolean;
    }) =>
      request<{ user: User; csrf_token: string }>("/auth/register", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    logout: () => request<{ message: string }>("/auth/logout", { method: "POST" }),
    forgotPassword: (email: string) =>
      request<{ message: string; dev_reset_token?: string; reset_path?: string }>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      }),
    resetPassword: (body: { token: string; new_password: string; confirm_password: string }) =>
      request<{ message: string }>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    changePassword: (body: { current_password: string; new_password: string; confirm_password: string }) =>
      request<{ message: string }>("/auth/change-password", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    deleteAccount: (password: string) =>
      request<{ message: string }>("/auth/account", {
        method: "DELETE",
        body: JSON.stringify({ password }),
      }),
  },
  analyze: {
    text: (text: string, isDemo = false) =>
      request<Analysis>("/analyze/text", {
        method: "POST",
        body: JSON.stringify({ text, is_demo: isDemo }),
      }),
    url: (url: string, isDemo = false) =>
      request<Analysis>("/analyze/url", {
        method: "POST",
        body: JSON.stringify({ url, is_demo: isDemo }),
      }),
    audio: (file: File, consent: boolean, isDemo = false) => {
      const form = new FormData();
      form.append("file", file);
      form.append("consent", String(consent));
      form.append("is_demo", String(isDemo));
      return request<Analysis>("/analyze/audio", { method: "POST", body: form });
    },
    email: (body: {
      sender?: string;
      display_name?: string;
      reply_to?: string;
      subject: string;
      body: string;
      raw_headers?: string;
      is_demo?: boolean;
    }) =>
      request<Analysis>("/analyze/email", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    emailFile: (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return request<Analysis>("/analyze/email-file", { method: "POST", body: form });
    },
    document: (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return request<Analysis>("/analyze/document", { method: "POST", body: form });
    },
    qr: (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return request<Analysis>("/analyze/qr", { method: "POST", body: form });
    },
    batchText: (messages: string[]) =>
      request<Analysis[]>("/analyze/batch-text", {
        method: "POST",
        body: JSON.stringify({ messages }),
      }),
    bulkUrl: (urls: string[]) =>
      request<Analysis[]>("/analyze/bulk-url", {
        method: "POST",
        body: JSON.stringify({ urls }),
      }),
    universal: (content: string, inputType = "auto", isDemo = false) =>
      request<Analysis>("/analyze/universal", {
        method: "POST",
        body: JSON.stringify({ content, input_type: inputType, is_demo: isDemo }),
      }),
  },
  history: {
    list: (params: Record<string, string | number | undefined>) => {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== "" && value !== "all") query.set(key, String(value));
      });
      return request<Paginated<AnalysisSummary>>(`/history?${query.toString()}`);
    },
    get: (id: string) => request<Analysis>(`/history/${id}`),
    remove: (id: string) => request<{ message: string }>(`/history/${id}`, { method: "DELETE" }),
    bulkRemove: (ids: string[]) =>
      request<{ message: string }>("/history/bulk-delete", {
        method: "POST",
        body: JSON.stringify({ ids }),
      }),
    reportUrl: (id: string) => `${API_BASE}/history/${id}/report.pdf`,
    exportCsvUrl: (params?: { type?: string; risk?: string }) => {
      const query = new URLSearchParams();
      if (params?.type && params.type !== "all") query.set("type", params.type);
      if (params?.risk && params.risk !== "all") query.set("risk", params.risk);
      const qs = query.toString();
      return `${API_BASE}/history/export.csv${qs ? `?${qs}` : ""}`;
    },
  },
  incidents: {
    list: (params?: { status?: string; severity?: string }) => {
      const query = new URLSearchParams();
      if (params?.status && params.status !== "all") query.set("status", params.status);
      if (params?.severity && params.severity !== "all") query.set("severity", params.severity);
      const qs = query.toString();
      return request<Incident[]>(`/incidents${qs ? `?${qs}` : ""}`);
    },
    create: (body: {
      title: string;
      description?: string;
      severity?: string;
      category?: string;
      analysis_public_id?: string;
    }) =>
      request<Incident>("/incidents", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    get: (id: string) => request<Incident>(`/incidents/${id}`),
    update: (id: string, body: { status?: string; severity?: string; assigned_to_id?: number; note?: string }) =>
      request<Incident>(`/incidents/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    addNote: (id: string, note: string) =>
      request<Incident>(`/incidents/${id}/notes`, {
        method: "POST",
        body: JSON.stringify({ note }),
      }),
  },
  notifications: {
    list: (unreadOnly = false) =>
      request<NotificationList>(`/notifications?unread_only=${unreadOnly}`),
    markRead: (id: string) =>
      request<NotificationItem>(`/notifications/${id}/read`, { method: "PATCH" }),
    markAllRead: () =>
      request<{ message: string }>("/notifications/read-all", { method: "POST" }),
  },
  dashboard: {
    stats: (range: string) => request<DashboardStats>(`/dashboard/stats?range=${range}`),
  },
  admin: {
    stats: () => request<AdminStats>("/admin/stats"),
    users: (params: Record<string, string | number | boolean | undefined>) => {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== "" && value !== "all") query.set(key, String(value));
      });
      return request<Paginated<AdminUser>>(`/admin/users?${query.toString()}`);
    },
    updateUser: (id: number, body: { is_active?: boolean; role?: string; is_verified?: boolean }) =>
      request<{ message: string }>(`/admin/users/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    systemHealth: () => request<SystemHealth>("/admin/system-health"),
    rules: () => request<{ items: Rule[]; total: number }>("/admin/rules"),
    updateRule: (ruleId: string, body: { enabled?: boolean; weight?: number }) =>
      request<Rule>(`/admin/rules/${ruleId}`, { method: "PATCH", body: JSON.stringify(body) }),
    auditLogs: (page = 1) =>
      request<Paginated<AuditLog>>(`/admin/audit-logs?page=${page}&page_size=25`),
  },
  intel: {
    categories: () => request<{ items: { slug: string; name: string; description: string }[] }>("/intel/categories"),
  },
  devices: {
    list: () => request<DeviceInfo[]>("/devices"),
    register: (body: {
      device_name: string;
      device_model?: string;
      os_version?: string;
      app_version?: string;
      platform?: string;
      device_fingerprint: string;
      capabilities?: Record<string, unknown>;
    }) =>
      request<DeviceInfo>("/devices/register", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    updatePermissions: (
      publicId: string,
      permissions: { permission_key: string; status: string; purpose?: string }[],
    ) =>
      request<DeviceInfo>(`/devices/${publicId}/permissions`, {
        method: "PATCH",
        body: JSON.stringify(permissions),
      }),
    disconnect: (publicId: string) =>
      request<{ message: string }>(`/devices/${publicId}`, { method: "DELETE" }),
  },
  mobile: {
    sync: (params?: { include_demo?: boolean; event_type?: string }) => {
      const q = new URLSearchParams();
      if (params?.include_demo !== undefined) q.set("include_demo", String(params.include_demo));
      if (params?.event_type && params.event_type !== "all") q.set("event_type", params.event_type);
      const qs = q.toString();
      return request<MobileEvent[]>(`/mobile/sync${qs ? `?${qs}` : ""}`);
    },
    submitEvent: (body: {
      event_type: string;
      content: string;
      sender?: string;
      source_app?: string;
      device_public_id?: string;
      is_demo?: boolean;
    }) =>
      request<MobileEvent>("/mobile/events", {
        method: "POST",
        body: JSON.stringify(body),
      }),
  },
  integrations: {
    list: () => request<EmailIntegration[]>("/integrations"),
    connectGmail: (email_address: string, scopes = ["https://www.googleapis.com/auth/gmail.readonly"]) =>
      request<EmailIntegration>("/integrations/gmail/connect", {
        method: "POST",
        body: JSON.stringify({ email_address, scopes }),
      }),
    connectOutlook: (email_address: string, scopes = ["Mail.Read"]) =>
      request<EmailIntegration>("/integrations/outlook/connect", {
        method: "POST",
        body: JSON.stringify({ email_address, scopes }),
      }),
    disconnect: (publicId: string) =>
      request<{ message: string }>(`/integrations/${publicId}`, { method: "DELETE" }),
  },
  appVersion: {
    get: () =>
      request<{
        apk_built: boolean;
        versions: Record<
          string,
          {
            platform: string;
            version_code: number;
            version_name: string;
            min_android_sdk?: number;
            apk_url?: string | null;
            apk_sha256?: string | null;
            apk_size_bytes?: number | null;
            release_notes: string;
            apk_built?: boolean;
          }
        >;
      }>("/app/version"),
  },
  demo: {
    scenarios: () =>
      request<{
        banner: string;
        scenarios: { id: string; event_type: string; source_app: string; sender: string; content: string }[];
      }>("/demo/scenarios"),
    replay: (scenario = "full_suite") =>
      request<{ banner: string; session_id: string; events: MobileEvent[] }>("/demo/replay", {
        method: "POST",
        body: JSON.stringify({ scenario }),
      }),
  },
};

export async function downloadReport(publicId: string, filename?: string) {
  let response: Response;
  try {
    response = await fetch(`/api/v1/history/${publicId}/report.pdf`, {
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Cannot reach the ScamShield API.", 0, "network");
  }
  if (!response.ok) {
    throw new ApiError("The report could not be generated.", response.status);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename || `scamshield-report-${publicId.slice(0, 8)}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
