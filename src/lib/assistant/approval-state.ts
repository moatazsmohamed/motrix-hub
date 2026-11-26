export type PendingDecision = "decide" | "not_pending" | "expired";

export function getPendingDecision(
  status: string,
  expiresAt: string,
  now = Date.now(),
): PendingDecision {
  if (status !== "pending") return "not_pending";
  if (new Date(expiresAt).getTime() <= now) return "expired";
  return "decide";
}
