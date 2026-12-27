import type { AssistantBrainReply } from "./brain";
import { resolveCitations, type AssistantCitation } from "./retrieval";

export type AssistantChatError =
  | "unauthorized"
  | "forbidden"
  | "payload_too_large"
  | "invalid_request"
  | "rate_limited"
  | "setup_needed"
  | "brain_rate_limited"
  | "brain_failed";

export type AssistantChatResponse =
  | { ok: true; data: Omit<AssistantBrainReply, "citationIds"> & { citations?: AssistantCitation[] } }
  | { ok: false; error: AssistantChatError };

export function assistantChatSuccess(data: AssistantBrainReply, sources: readonly AssistantCitation[] = []): AssistantChatResponse {
  const { citationIds, ...reply } = data;
  const citations = resolveCitations(citationIds, sources);
  return { ok: true, data: { ...reply, ...(citations.length ? { citations } : {}) } };
}
