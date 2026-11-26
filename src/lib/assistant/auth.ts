import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";
import { hasScope, type AssistantScope } from "./scopes";
import { isAssistantRateLimited } from "./rate-limit";
import { isAssistantTokenValid } from "./token-validation";

type AssistantToken = Database["public"]["Tables"]["assistant_tokens"]["Row"];

export type AssistantAuthResult =
  | { ok: true; token: AssistantToken }
  | { ok: false; status: 401 | 429; error: "invalid_token" | "rate_limited" };

export async function authenticateAssistant(authorization: string | null): Promise<AssistantAuthResult> {
  if (!authorization?.startsWith("Bearer ")) return { ok: false, status: 401, error: "invalid_token" };
  const raw = authorization.slice(7).trim();
  if (!raw.startsWith("mhub_") || raw.length < 48) return { ok: false, status: 401, error: "invalid_token" };

  const admin = createAdminClient();
  const { data: candidates, error } = await admin
    .from("assistant_tokens")
    .select("*")
    .eq("token_prefix", raw.slice(0, 8))
    .is("revoked_at", null)
    .limit(10);
  if (error) return { ok: false, status: 401, error: "invalid_token" };

  const token = (candidates ?? []).find((candidate) => isAssistantTokenValid(raw, candidate));
  if (!token) return { ok: false, status: 401, error: "invalid_token" };

  const { data: requestCount, error: rateError } = await admin.rpc("consume_assistant_rate_limit", {
    p_token_id: token.id,
  });
  if (rateError) return { ok: false, status: 429, error: "rate_limited" };
  if (isAssistantRateLimited(requestCount ?? 0)) return { ok: false, status: 429, error: "rate_limited" };

  await admin.from("assistant_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", token.id);
  return { ok: true, token };
}

export function tokenHasScope(token: AssistantToken, scope: AssistantScope) {
  return hasScope(token.scopes, scope);
}
