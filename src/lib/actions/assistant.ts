"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { decideAssistantAction, decideManyAssistantActions, requestDashboardAssistantAction } from "@/lib/assistant/actions";
import { assistantScopes } from "@/lib/assistant/scopes";
import { generateAssistantToken } from "@/lib/assistant/tokens";

const createTokenSchema = z.object({
  name: z.string().trim().min(1).max(120),
  scopes: z.array(z.enum(assistantScopes)).min(1),
  expiresInDays: z.number().int().min(1).max(3650).nullable(),
});

export async function createAssistantToken(input: z.input<typeof createTokenSchema>) {
  const { user } = await getAuthenticatedUser();
  const parsed = createTokenSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: "invalid_request" };

  const token = generateAssistantToken();
  const expiresAt = parsed.data.expiresInDays
    ? new Date(Date.now() + parsed.data.expiresInDays * 86_400_000).toISOString()
    : null;
  const supabase = await createClient();
  const { error } = await supabase.from("assistant_tokens").insert({
    owner_id: user.id,
    name: parsed.data.name,
    token_hash: token.hash,
    token_prefix: token.prefix,
    scopes: parsed.data.scopes,
    expires_at: expiresAt,
  });

  if (error) return { ok: false as const, error: "create_failed" };
  revalidatePath("/dashboard/settings");
  return { ok: true as const, rawToken: token.raw };
}

export async function revokeAssistantToken(tokenId: string) {
  const { user } = await getAuthenticatedUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("assistant_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", tokenId)
    .eq("owner_id", user.id)
    .is("revoked_at", null);
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/settings");
}

export async function decidePendingAssistantAction(actionId: string, approved: boolean) {
  const { user } = await getAuthenticatedUser();
  const result = await decideAssistantAction(user.id, actionId, approved);
  revalidatePath("/dashboard/settings");
  return result;
}

export async function requestAssistantApproval(input: { action: string; params?: Record<string, unknown>; reason?: string }) {
  const { user } = await getAuthenticatedUser();
  const result = await requestDashboardAssistantAction(user.id, input);
  revalidatePath("/dashboard/settings");
  return result;
}

export async function decidePendingAssistantActionsBulk(actionIds: string[], approved: boolean) {
  const { user } = await getAuthenticatedUser();
  if (!Array.isArray(actionIds) || actionIds.some((id) => typeof id !== "string")) {
    return { requested: 0, succeeded: 0, failed: [], skipped: [] };
  }
  const result = await decideManyAssistantActions(user.id, actionIds, approved);
  revalidatePath("/dashboard/settings");
  return result;
}
