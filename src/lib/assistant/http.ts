import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/types";

export function apiOk<T>(data: T, status = 200) {
  return Response.json({ ok: true, data }, { status });
}

export function apiError(error: string, status = 400) {
  return Response.json({ ok: false, error }, { status });
}

export async function writeAssistantAudit({
  tokenId,
  ownerId,
  action,
  target,
  params,
  result,
}: {
  tokenId?: string | null;
  ownerId: string;
  action: string;
  target?: string | null;
  params?: Json;
  result: "ok" | "denied" | "pending_approval" | "error";
}) {
  const admin = createAdminClient();
  await admin.from("assistant_audit_log").insert({
    token_id: tokenId ?? null,
    owner_id: ownerId,
    action,
    target: target ?? null,
    params_summary: params ?? {},
    result,
  });
}
