export type Json = string | number | boolean | null | { [key: string]: Json } | Json[];

export type ProjectStatus = "active" | "development" | "paused" | "offline" | "archived";
export type HealthStatus = "unknown" | "online" | "offline" | "degraded";
export type Locale = "en" | "ar";
export type NotificationType = "downtime" | "deployment" | "github" | "incident" | "system";
export type NotificationSeverity = "info" | "warning" | "critical";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          avatar_url: string | null;
          role: "owner" | "admin" | "member";
          locale: Locale;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string | null;
          avatar_url?: string | null;
          role?: "owner" | "admin" | "member";
          locale?: Locale;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          display_name?: string | null;
          avatar_url?: string | null;
          role?: "owner" | "admin" | "member";
          locale?: Locale;
          updated_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          slug: string;
          description: string | null;
          logo_url: string | null;
          status: ProjectStatus;
          production_url: string | null;
          development_url: string | null;
          admin_url: string | null;
          repository_url: string | null;
          github_repo_id: number | null;
          github_full_name: string | null;
          vercel_project_id: string | null;
          vercel_project_name: string | null;
          default_branch: string | null;
          primary_language: string | null;
          topics: string[];
          framework: string | null;
          health_status: HealthStatus;
          last_checked_at: string | null;
          last_success_at: string | null;
          last_http_status: number | null;
          response_time_ms: number | null;
          last_deployed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          slug: string;
          description?: string | null;
          logo_url?: string | null;
          status?: ProjectStatus;
          production_url?: string | null;
          development_url?: string | null;
          admin_url?: string | null;
          repository_url?: string | null;
          github_repo_id?: number | null;
          github_full_name?: string | null;
          vercel_project_id?: string | null;
          vercel_project_name?: string | null;
          default_branch?: string | null;
          primary_language?: string | null;
          topics?: string[];
          framework?: string | null;
          health_status?: HealthStatus;
          last_checked_at?: string | null;
          last_success_at?: string | null;
          last_http_status?: number | null;
          response_time_ms?: number | null;
          last_deployed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          slug?: string;
          description?: string | null;
          logo_url?: string | null;
          status?: ProjectStatus;
          production_url?: string | null;
          development_url?: string | null;
          admin_url?: string | null;
          repository_url?: string | null;
          github_repo_id?: number | null;
          github_full_name?: string | null;
          vercel_project_id?: string | null;
          vercel_project_name?: string | null;
          default_branch?: string | null;
          primary_language?: string | null;
          topics?: string[];
          framework?: string | null;
          health_status?: HealthStatus;
          last_checked_at?: string | null;
          last_success_at?: string | null;
          last_http_status?: number | null;
          response_time_ms?: number | null;
          last_deployed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_members: {
        Row: {
          project_id: string;
          user_id: string;
          role: "owner" | "admin" | "member";
          created_at: string;
        };
        Insert: {
          project_id: string;
          user_id: string;
          role?: "owner" | "admin" | "member";
          created_at?: string;
        };
        Update: { role?: "owner" | "admin" | "member" };
        Relationships: [];
      };
      deployments: {
        Row: {
          id: string;
          project_id: string;
          provider: "vercel" | "github" | "manual" | "cloudflare";
          external_id: string | null;
          url: string | null;
          state: "queued" | "building" | "ready" | "error" | "canceled";
          target: "production" | "preview" | null;
          branch: string | null;
          commit_sha: string | null;
          commit_message: string | null;
          build_time_ms: number | null;
          metadata: Json;
          created_at: string;
          deployed_at: string | null;
        };
        Insert: {
          id?: string;
          project_id: string;
          provider?: "vercel" | "github" | "manual" | "cloudflare";
          external_id?: string | null;
          url?: string | null;
          state: "queued" | "building" | "ready" | "error" | "canceled";
          target?: "production" | "preview" | null;
          branch?: string | null;
          commit_sha?: string | null;
          commit_message?: string | null;
          build_time_ms?: number | null;
          metadata?: Json;
          created_at?: string;
          deployed_at?: string | null;
        };
        Update: {
          project_id?: string;
          state?: "queued" | "building" | "ready" | "error" | "canceled";
          target?: "production" | "preview" | null;
          branch?: string | null;
          commit_sha?: string | null;
          commit_message?: string | null;
          build_time_ms?: number | null;
          metadata?: Json;
          deployed_at?: string | null;
        };
        Relationships: [];
      };
      health_checks: {
        Row: {
          id: string;
          project_id: string;
          checked_at: string;
          status: HealthStatus;
          response_time_ms: number | null;
          status_code: number | null;
          error_message: string | null;
        };
        Insert: {
          id?: string;
          project_id: string;
          checked_at?: string;
          status: HealthStatus;
          response_time_ms?: number | null;
          status_code?: number | null;
          error_message?: string | null;
        };
        Update: {
          project_id?: string;
          status?: HealthStatus;
          response_time_ms?: number | null;
          status_code?: number | null;
          error_message?: string | null;
        };
        Relationships: [];
      };
      incidents: {
        Row: {
          id: string;
          project_id: string;
          title: string;
          details: string | null;
          status: "open" | "resolved";
          started_at: string;
          resolved_at: string | null;
          last_success_at: string | null;
          http_status: number | null;
          response_time_ms: number | null;
        };
        Insert: {
          id?: string;
          project_id: string;
          title: string;
          details?: string | null;
          status?: "open" | "resolved";
          started_at?: string;
          resolved_at?: string | null;
          last_success_at?: string | null;
          http_status?: number | null;
          response_time_ms?: number | null;
        };
        Update: {
          project_id?: string;
          status?: "open" | "resolved";
          resolved_at?: string | null;
          last_success_at?: string | null;
          http_status?: number | null;
          response_time_ms?: number | null;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          project_id: string | null;
          type: NotificationType;
          severity: NotificationSeverity;
          title: string;
          message: string;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          project_id?: string | null;
          type: NotificationType;
          severity?: NotificationSeverity;
          title: string;
          message: string;
          read_at?: string | null;
          created_at?: string;
        };
        Update: { read_at?: string | null; project_id?: string | null };
        Relationships: [];
      };
      project_activity: {
        Row: {
          id: string;
          project_id: string;
          actor_id: string | null;
          action: string;
          description: string;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          actor_id?: string | null;
          action: string;
          description: string;
          metadata?: Json;
          created_at?: string;
        };
        Update: { project_id?: string };
        Relationships: [];
      };
      integrations: {
        Row: {
          id: string;
          owner_id: string;
          provider: "github" | "vercel" | "cloudflare";
          account_id: string | null;
          account_login: string | null;
          scopes: string[];
          status: "connected" | "disconnected" | "error";
          last_synced_at: string | null;
          metadata: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          provider: "github" | "vercel" | "cloudflare";
          account_id?: string | null;
          account_login?: string | null;
          scopes?: string[];
          status?: "connected" | "disconnected" | "error";
          last_synced_at?: string | null;
          metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          account_id?: string | null;
          account_login?: string | null;
          scopes?: string[];
          status?: "connected" | "disconnected" | "error";
          last_synced_at?: string | null;
          metadata?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      monitoring_runs: {
        Row: {
          id: string;
          started_at: string;
          completed_at: string | null;
          total: number;
          online: number;
          degraded: number;
          offline: number;
          errors: number;
          source: string;
          metadata: Json;
        };
        Insert: {
          id?: string;
          started_at?: string;
          completed_at?: string | null;
          total?: number;
          online?: number;
          degraded?: number;
          offline?: number;
          errors?: number;
          source?: string;
          metadata?: Json;
        };
        Update: {
          completed_at?: string | null;
          total?: number;
          online?: number;
          degraded?: number;
          offline?: number;
          errors?: number;
          metadata?: Json;
        };
        Relationships: [];
      };
      project_settings: {
        Row: {
          project_id: string;
          logo_url: string | null;
          monitoring_enabled: boolean;
          monitoring_interval_seconds: number;
          monitoring_timeout_ms: number;
          expected_status_min: number;
          expected_status_max: number;
          preview_enabled: boolean;
          screenshot_url: string | null;
          hide_from_live_wall: boolean;
          live_wall_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          project_id: string;
          logo_url?: string | null;
          monitoring_enabled?: boolean;
          monitoring_interval_seconds?: number;
          monitoring_timeout_ms?: number;
          expected_status_min?: number;
          expected_status_max?: number;
          preview_enabled?: boolean;
          screenshot_url?: string | null;
          hide_from_live_wall?: boolean;
          live_wall_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          logo_url?: string | null;
          monitoring_enabled?: boolean;
          monitoring_interval_seconds?: number;
          monitoring_timeout_ms?: number;
          expected_status_min?: number;
          expected_status_max?: number;
          preview_enabled?: boolean;
          screenshot_url?: string | null;
          hide_from_live_wall?: boolean;
          live_wall_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_environments: {
        Row: {
          id: string;
          project_id: string;
          name: string;
          type: "production" | "development" | "preview" | "staging" | "custom";
          url: string | null;
          branch: string | null;
          status: HealthStatus;
          last_deployed_at: string | null;
          metadata: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          name: string;
          type: "production" | "development" | "preview" | "staging" | "custom";
          url?: string | null;
          branch?: string | null;
          status?: HealthStatus;
          last_deployed_at?: string | null;
          metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          project_id?: string;
          name?: string;
          type?: "production" | "development" | "preview" | "staging" | "custom";
          url?: string | null;
          branch?: string | null;
          status?: HealthStatus;
          last_deployed_at?: string | null;
          metadata?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_integrations: {
        Row: {
          id: string;
          project_id: string;
          provider: "github" | "vercel" | "cloudflare";
          external_id: string;
          resource_name: string | null;
          status: "connected" | "disconnected" | "error";
          last_synced_at: string | null;
          metadata: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          provider: "github" | "vercel" | "cloudflare";
          external_id: string;
          resource_name?: string | null;
          status?: "connected" | "disconnected" | "error";
          last_synced_at?: string | null;
          metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          external_id?: string;
          resource_name?: string | null;
          status?: "connected" | "disconnected" | "error";
          last_synced_at?: string | null;
          metadata?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      assistant_chat_rate_limits: {
        Row: {
          user_id: string;
          window_start: string;
          count: number;
        };
        Insert: {
          user_id: string;
          window_start: string;
          count?: number;
        };
        Update: {
          window_start?: string;
          count?: number;
        };
        Relationships: [];
      };
      assistant_rate_limits: {
        Row: {
          token_id: string;
          window_start: string;
          count: number;
        };
        Insert: {
          token_id: string;
          window_start: string;
          count?: number;
        };
        Update: {
          window_start?: string;
          count?: number;
        };
        Relationships: [];
      };
      assistant_tokens: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          token_hash: string;
          token_prefix: string;
          scopes: string[];
          created_at: string;
          last_used_at: string | null;
          expires_at: string | null;
          revoked_at: string | null;
        };
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          token_hash: string;
          token_prefix: string;
          scopes?: string[];
          created_at?: string;
          last_used_at?: string | null;
          expires_at?: string | null;
          revoked_at?: string | null;
        };
        Update: {
          name?: string;
          scopes?: string[];
          last_used_at?: string | null;
          expires_at?: string | null;
          revoked_at?: string | null;
        };
        Relationships: [];
      };
      assistant_audit_log: {
        Row: {
          id: string;
          token_id: string | null;
          owner_id: string;
          action: string;
          target: string | null;
          params_summary: Json;
          result: "ok" | "denied" | "pending_approval" | "error";
          created_at: string;
        };
        Insert: {
          id?: string;
          token_id?: string | null;
          owner_id: string;
          action: string;
          target?: string | null;
          params_summary?: Json;
          result: "ok" | "denied" | "pending_approval" | "error";
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      assistant_pending_actions: {
        Row: {
          id: string;
          token_id: string | null;
          owner_id: string;
          action: string;
          params: Json;
          reason: string | null;
          status: "pending" | "approved" | "rejected" | "expired" | "executed" | "failed";
          requested_at: string;
          expires_at: string;
          decided_at: string | null;
          decided_by: string | null;
          result: Json | null;
        };
        Insert: {
          id?: string;
          token_id?: string | null;
          owner_id: string;
          action: string;
          params?: Json;
          reason?: string | null;
          status?: "pending" | "approved" | "rejected" | "expired" | "executed" | "failed";
          requested_at?: string;
          expires_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          result?: Json | null;
        };
        Update: {
          status?: "pending" | "approved" | "rejected" | "expired" | "executed" | "failed";
          decided_at?: string | null;
          decided_by?: string | null;
          result?: Json | null;
        };
        Relationships: [];
      };
      account_inventory: {
        Row: {
          vault_entry_id: string;
          owner_id: string;
          two_factor: "unknown" | "none" | "app" | "sms" | "email" | "passkey" | "hardware";
          last_rotated: string | null;
          risk: "unknown" | "low" | "medium" | "high";
          note: string | null;
          updated_at: string;
        };
        Insert: {
          vault_entry_id: string;
          owner_id: string;
          two_factor?: "unknown" | "none" | "app" | "sms" | "email" | "passkey" | "hardware";
          last_rotated?: string | null;
          risk?: "unknown" | "low" | "medium" | "high";
          note?: string | null;
        };
        Update: {
          two_factor?: "unknown" | "none" | "app" | "sms" | "email" | "passkey" | "hardware";
          last_rotated?: string | null;
          risk?: "unknown" | "low" | "medium" | "high";
          note?: string | null;
        };
        Relationships: [];
      };
      vault_entries: {
        Row: {
          id: string;
          owner_id: string;
          project_id: string | null;
          site_name: string;
          site_url: string | null;
          has_dashboard: boolean;
          dashboard_url: string | null;
          username_enc: string | null;
          password_enc: string | null;
          notes_enc: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          project_id?: string | null;
          site_name: string;
          site_url?: string | null;
          has_dashboard?: boolean;
          dashboard_url?: string | null;
          username_enc?: string | null;
          password_enc?: string | null;
          notes_enc?: string | null;
        };
        Update: {
          project_id?: string | null;
          site_name?: string;
          site_url?: string | null;
          has_dashboard?: boolean;
          dashboard_url?: string | null;
          username_enc?: string | null;
          password_enc?: string | null;
          notes_enc?: string | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      consume_assistant_rate_limit: {
        Args: { p_token_id: string };
        Returns: number;
      };
      consume_assistant_chat_rate_limit: {
        Args: { p_user_id: string };
        Returns: number;
      };
    };
    Enums: {
      project_status: ProjectStatus;
      health_status: HealthStatus;
      project_role: "owner" | "admin" | "member";
      integration_provider: "github" | "vercel" | "cloudflare";
      integration_status: "connected" | "disconnected" | "error";
      notification_type: NotificationType;
      notification_severity: NotificationSeverity;
    };
    CompositeTypes: Record<string, never>;
  };
}
