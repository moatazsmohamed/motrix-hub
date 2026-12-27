import { randomUUID } from "node:crypto";
import { requiresHumanApproval } from "../ai/policy";
import type { AssistantAction } from "../ai/types";

export type RetrievalTelemetry = {
  retrievalMs: number;
  providerMs: number;
  searchedProjects: number;
  matchedProjects: number;
  contextChars: number;
  validCitations: number;
};

function safeCount(value: number) { return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0; }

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
    metrics?: RetrievalTelemetry,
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
    ...(metrics ? {
      retrievalMs: safeCount(metrics.retrievalMs),
      providerMs: safeCount(metrics.providerMs),
      searchedProjects: safeCount(metrics.searchedProjects),
      matchedProjects: safeCount(metrics.matchedProjects),
      contextChars: safeCount(metrics.contextChars),
      validCitations: safeCount(metrics.validCitations),
    } : {}),
  });
}
