import type { Json } from "@/lib/supabase/types";

export type AssistantActionType =
  | "project.update_notes"
  | "project.add_tag"
  | "notification.mark_read"
  | "monitoring.run_check"
  | "integration.request_sync"
  | "project.archive"
  | "project.link_repo"
  | "monitoring.change_config"
  | "deployment.redeploy"
  | "deployment.rollback"
  | "env.change"
  | "project.delete"
  | "message.send"
  | "deploy"
  | "rollback"
  | "change_environment"
  | "archive_project"
  | "send_message"
  | "modify_monitoring";

export type AssistantAction = {
  type: AssistantActionType;
  projectId?: string;
  description: string;
  requiresApproval: boolean;
  params?: Json;
};

export type AssistantContext = {
  project?: {
    id: string;
    name: string;
    status: string;
    framework: string | null;
    healthStatus: string;
    metadata?: Json;
  };
  recentErrors?: string[];
  summary?: Record<string, string | number | null>;
};

export type AssistantRecommendation = {
  summary: string;
  findings: Array<{ severity: "info" | "warning" | "critical"; message: string }>;
  suggestedActions: AssistantAction[];
};
