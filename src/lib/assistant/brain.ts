import { z } from "zod";
import type { AssistantAction } from "@/lib/ai/types";
import { requiresHumanApproval } from "@/lib/ai/policy";
import type { AssistantBrainContext } from "./context";
import { getActionDefinition, sanitizeActionParams } from "./scopes";
import { GeminiBrain } from "./providers/gemini";
import { ExternalBrain } from "./providers/external";

export type AssistantChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type AssistantBrainReply = {
  reply: string;
  suggestedActions: AssistantAction[];
  citationIds?: string[];
};

export interface AssistantBrain {
  respond(messages: AssistantChatMessage[], context: AssistantBrainContext): Promise<AssistantBrainReply>;
}

export class BrainNotConfiguredError extends Error {
  constructor(message = "The assistant brain is not configured.") {
    super(message);
    this.name = "BrainNotConfiguredError";
  }
}

const replySchema = z.object({
  reply: z.string().min(1).max(12000),
  suggested_actions: z.array(z.unknown()).optional(),
  citations: z.array(z.unknown()).optional(),
});

export function parseBrainReply(value: unknown): AssistantBrainReply {
  const parsed = replySchema.safeParse(value);
  if (!parsed.success) throw new Error("Invalid assistant response");

  const suggestedActions = (parsed.data.suggested_actions ?? []).flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const record = item as Record<string, unknown>;
    if (typeof record.type !== "string" || typeof record.description !== "string") return [];
    const definition = getActionDefinition(record.type);
    if (!definition) return [];
    const action: AssistantAction = {
      type: definition.type,
      description: record.description.slice(0, 500),
      requiresApproval: false,
      params: sanitizeActionParams(
        definition.type,
        record.params && typeof record.params === "object" && !Array.isArray(record.params)
          ? record.params as Record<string, unknown>
          : {},
      ),
    };
    // Never trust any approval flag returned by a model. The policy is authoritative.
    return [{ ...action, requiresApproval: requiresHumanApproval(action) }];
  });

  const citationIds = [...new Set((parsed.data.citations ?? []).filter((id): id is string =>
    typeof id === "string" && /^(S0|P[1-6])$/.test(id),
  ))].slice(0, 8);
  return { reply: parsed.data.reply, suggestedActions, ...(citationIds.length ? { citationIds } : {}) };
}

export function getAssistantBrain(): AssistantBrain {
  const provider = process.env.ASSISTANT_BRAIN?.trim().toLowerCase() || "gemini";
  if (provider === "external") return new ExternalBrain();
  if (provider === "gemini") return new GeminiBrain();
  throw new BrainNotConfiguredError("Unsupported ASSISTANT_BRAIN provider.");
}

export function isAssistantBrainConfigured() {
  const provider = process.env.ASSISTANT_BRAIN?.trim().toLowerCase() || "gemini";
  if (provider === "gemini") return Boolean(process.env.GEMINI_API_KEY?.trim());
  if (provider === "external") {
    return Boolean(process.env.ASSISTANT_EXTERNAL_URL?.trim() && process.env.ASSISTANT_EXTERNAL_SECRET?.trim());
  }
  return false;
}
