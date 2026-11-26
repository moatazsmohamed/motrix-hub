const BULK_EXCLUDED_ACTIONS = new Set([
  "project.delete",
  "env.change",
  "change_environment",
  "deployment.redeploy",
  "deployment.rollback",
  "deploy",
  "rollback",
  "message.send",
  "send_message",
]);

/** Risky action types are never part of bulk approval; they are approved one by one. */
export function isBulkApprovableAction(action: string) {
  return !BULK_EXCLUDED_ACTIONS.has(action);
}
