import type { AssistantActionType } from "@/lib/ai/types";
import type { Json } from "@/lib/supabase/types";

export const assistantScopes = [
  "read",
  "actions:request",
  "projects:write",
  "notifications:write",
  "monitoring:run",
  "monitoring:manage",
  "integrations:sync",
  "deployments:manage",
  "env:manage",
  "messages:send",
] as const;

export type AssistantScope = (typeof assistantScopes)[number];

export type ActionDefinition = {
  type: AssistantActionType;
  scope: AssistantScope;
  description: string;
};

export const actionDefinitions: Record<AssistantActionType, ActionDefinition> = {
  "project.update_notes": { type: "project.update_notes", scope: "projects:write", description: "Update project notes" },
  "project.add_tag": { type: "project.add_tag", scope: "projects:write", description: "Add a project tag" },
  "notification.mark_read": { type: "notification.mark_read", scope: "notifications:write", description: "Mark a notification as read" },
  "monitoring.run_check": { type: "monitoring.run_check", scope: "monitoring:run", description: "Run one website health check" },
  "integration.request_sync": { type: "integration.request_sync", scope: "integrations:sync", description: "Request GitHub or Vercel synchronization" },
  "project.archive": { type: "project.archive", scope: "projects:write", description: "Archive a project" },
  "project.link_repo": { type: "project.link_repo", scope: "projects:write", description: "Link a GitHub repository to a Vercel project" },
  "monitoring.change_config": { type: "monitoring.change_config", scope: "monitoring:manage", description: "Change monitoring configuration" },
  "deployment.redeploy": { type: "deployment.redeploy", scope: "deployments:manage", description: "Redeploy an existing deployment" },
  "deployment.rollback": { type: "deployment.rollback", scope: "deployments:manage", description: "Roll back to a previous deployment" },
  "env.change": { type: "env.change", scope: "env:manage", description: "Change an environment variable" },
  "project.delete": { type: "project.delete", scope: "projects:write", description: "Delete a project" },
  "message.send": { type: "message.send", scope: "messages:send", description: "Send an external message" },
  deploy: { type: "deploy", scope: "deployments:manage", description: "Deploy a project" },
  rollback: { type: "rollback", scope: "deployments:manage", description: "Roll back a deployment" },
  change_environment: { type: "change_environment", scope: "env:manage", description: "Change environment configuration" },
  archive_project: { type: "archive_project", scope: "projects:write", description: "Archive a project" },
  send_message: { type: "send_message", scope: "messages:send", description: "Send a message" },
  modify_monitoring: { type: "modify_monitoring", scope: "monitoring:manage", description: "Modify monitoring" },
};

export function getActionDefinition(type: string) {
  return Object.prototype.hasOwnProperty.call(actionDefinitions, type)
    ? actionDefinitions[type as AssistantActionType]
    : null;
}

export function hasScope(scopes: string[], required: AssistantScope) {
  return scopes.includes(required);
}

export const actionParamKeys: Record<AssistantActionType, string[]> = {
  "project.update_notes": ["projectId", "notes"],
  "project.add_tag": ["projectId", "tag"],
  "notification.mark_read": ["notificationId"],
  "monitoring.run_check": ["projectId"],
  "integration.request_sync": ["provider"],
  "project.archive": ["projectId"],
  "project.link_repo": ["githubProjectId", "vercelProjectId"],
  "monitoring.change_config": ["projectId", "monitoringEnabled", "intervalSeconds", "timeoutMs", "expectedStatusMin", "expectedStatusMax"],
  "deployment.redeploy": ["deploymentId"],
  "deployment.rollback": ["deploymentId"],
  "env.change": [],
  "project.delete": ["projectId"],
  "message.send": [],
  deploy: ["deploymentId"],
  rollback: ["deploymentId"],
  change_environment: [],
  archive_project: ["projectId"],
  send_message: [],
  modify_monitoring: ["projectId", "monitoringEnabled", "intervalSeconds", "timeoutMs", "expectedStatusMin", "expectedStatusMax"],
};

export function sanitizeActionParams(type: AssistantActionType, params: Record<string, unknown>): Json {
  const safe: Record<string, unknown> = {};
  for (const key of actionParamKeys[type]) {
    if (params[key] !== undefined) safe[key] = params[key];
  }
  return JSON.parse(JSON.stringify(safe)) as Json;
}
