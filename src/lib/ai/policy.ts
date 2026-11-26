import type { AssistantAction } from "./types";

const impactfulActions = new Set<AssistantAction["type"]>([
  "project.archive",
  "project.link_repo",
  "monitoring.change_config",
  "deployment.redeploy",
  "deployment.rollback",
  "env.change",
  "project.delete",
  "message.send",
  "deploy",
  "rollback",
  "change_environment",
  "archive_project",
  "send_message",
  "modify_monitoring",
]);

export function requiresHumanApproval(action: AssistantAction) {
  return impactfulActions.has(action.type) || action.requiresApproval;
}

export function assertActionApproved(action: AssistantAction, approved: boolean) {
  if (requiresHumanApproval(action) && !approved) {
    throw new Error("Explicit human approval is required for this action.");
  }
}
