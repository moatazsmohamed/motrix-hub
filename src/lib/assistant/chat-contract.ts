import type { AssistantBrainReply } from "./brain";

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
  | { ok: true; data: AssistantBrainReply }
  | { ok: false; error: AssistantChatError };

export function assistantChatSuccess(data: AssistantBrainReply): AssistantChatResponse {
  return { ok: true, data };
}
