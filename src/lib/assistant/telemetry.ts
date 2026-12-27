import { randomUUID } from "node:crypto";
import { requiresHumanApproval } from "../ai/policy";
import type { AssistantAction } from "../ai/types";

type Provider = "gemini" | "external" | "unknown";
export type AssistantChatOutcome = "ok" | "setup_needed" | "brain_rate_limited" | "brain_failed";
export type AssistantChatStage = "context" | "provider";

function safeProvider(value: string | undefined): Provider {
  const normalized = value?.trim().toLowerCase() || "gemini";
  return normalized === "gemini" || normalized === "external" ? normalized : "unknown";
}

/**
 * Structured operational metrics only. Never log the prompt, response, context,
 * action parameter values, provider URL, credentials, owner ID or raw errors.
 */
export function startAssistantChatTelemetry(
  provider: string | undefined,
  clock: () => number = () => performance.now(),
) {
  const started = clock();
  const requestId = randomUUID();
  const providerLabel = safeProvider(provider);

  return (
    outcome: AssistantChatOutcome,
    stage: AssistantChatStage,
    actions: readonly AssistantAction[] = [],
  ) => ({
    event: "assistant.chat",
    version: 1,
    requestId,
    provider: providerLabel,
    outcome,
    stage,
    durationMs: Math.max(0, Math.round(clock() - started)),
    suggestedActions: actions.length,
    impactfulActions: actions.filter(requiresHumanApproval).length,
  });
}
