export type UserRole = "USER" | "ADMIN";

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  is_verified: boolean;
  is_active: boolean;
  created_at: string;
}

export interface Indicator {
  id: number;
  rule_id: string;
  indicator_type: string;
  evidence: string;
  severity: "low" | "medium" | "high" | "critical";
  explanation: string;
  start_index: number | null;
  end_index: number | null;
}

export type AnalysisChannel = "text" | "audio" | "url" | "email" | "document" | "qr";

export interface Analysis {
  public_id: string;
  analysis_type: AnalysisChannel;
  content: string | null;
  transcript: string | null;
  classification: string;
  risk_level: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  risk_score: number;
  model_confidence: number | null;
  category: string | null;
  explanation: string;
  recommendations: string[];
  model_version: string | null;
  meta: Record<string, unknown>;
  created_at: string;
  indicators: Indicator[];
  preview?: string | null;
}

export interface AnalysisSummary {
  public_id: string;
  analysis_type: AnalysisChannel;
  classification: string;
  risk_level: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  risk_score: number;
  category: string | null;
  created_at: string;
  preview?: string | null;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface DashboardStats {
  range: string;
  user: { full_name: string; email: string };
  totals: {
    analyses: number;
    threats: number;
    suspicious: number;
    voice: number;
    urls: number;
    text: number;
    emails?: number;
    documents?: number;
    qr?: number;
    safe_or_unclear: number;
  };
  risk_distribution: { level: string; count: number }[];
  type_distribution: { type: string; count: number }[];
  category_distribution: { category: string; label: string; count: number }[];
  trend: { date: string; analyses: number; threats: number }[];
  recent: AnalysisSummary[];
  has_data: boolean;
}

export interface AdminStats {
  users: { total: number; active: number; disabled: number; admins: number; new_last_7_days: number };
  analyses: { total: number; threats: number; last_7_days: number; by_type: Record<string, number> };
  risk_distribution: { level: string; count: number }[];
  category_distribution: { category: string; label: string; count: number }[];
}

export interface AdminUser extends User {
  analysis_count: number;
}

export interface Rule {
  rule_id: string;
  category: string;
  severity: string;
  weight: number;
  explanation: string;
  action: string;
  enabled: boolean;
  overridden: boolean;
}

export interface SystemHealth {
  database: { status: string; latency_ms: number; engine: string };
  model: {
    available: boolean;
    version: string | null;
    algorithm: string | null;
    trained_at: string | null;
    test_f1: number | null;
  };
  whisper: { enabled: boolean; available: boolean; model_size: string; device: string; error: string | null };
  api: { status: string; debug: boolean; docs: string };
}

export interface AuditLog {
  id: number;
  action: string;
  actor_email: string | null;
  detail: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export type IncidentStatus =
  | "NEW"
  | "UNDER_INVESTIGATION"
  | "CONFIRMED"
  | "FALSE_POSITIVE"
  | "RESOLVED"
  | "ARCHIVED";

export interface IncidentNote {
  id: number;
  author_id: number | null;
  note: string;
  note_type: string;
  created_at: string;
}

export interface Incident {
  public_id: string;
  user_id: number;
  assigned_to_id: number | null;
  title: string;
  description: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: IncidentStatus;
  category: string | null;
  evidence_summary: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  notes: IncidentNote[];
}

export interface NotificationItem {
  public_id: string;
  title: string;
  message: string;
  severity: string;
  category: string;
  link: string | null;
  is_read: boolean;
  meta: Record<string, unknown>;
  created_at: string;
}

export interface NotificationList {
  items: NotificationItem[];
  unread_count: number;
  total: number;
}

export interface DevicePermission {
  permission_key: string;
  status: string;
  purpose: string;
  updated_at: string;
}

export interface DeviceInfo {
  public_id: string;
  device_name: string;
  device_model: string;
  os_version: string;
  app_version: string;
  platform: string;
  capabilities: Record<string, unknown>;
  is_active: boolean;
  last_seen_at: string;
  created_at: string;
  permissions: DevicePermission[];
}

export interface MobileEvent {
  public_id: string;
  client_event_id: string | null;
  event_type: string;
  source_app: string | null;
  sender: string | null;
  content_preview: string;
  classification: string;
  risk_level: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  risk_score: number;
  confidence: number | null;
  evidence: Record<string, unknown>[];
  recommended_action: string;
  model_version: string | null;
  is_demo: boolean;
  event_timestamp: string;
  synced_at: string;
}

export interface EmailIntegration {
  public_id: string;
  provider: "gmail" | "outlook";
  email_address: string;
  status: string;
  scopes: string[];
  last_synced_at: string | null;
  created_at: string;
}
