"use server";

import { revalidatePath } from "next/cache";
import { getAuthenticatedUser } from "@/lib/auth";
import { cloudflareConfigured, syncCloudflareForOwner } from "@/lib/integrations/cloudflare";

export type CloudflareSyncState = { status: "success" | "error"; count?: number; errorCode?: "not_configured" | "sync_failed" };

export async function syncCloudflare(): Promise<CloudflareSyncState> {
  const { user } = await getAuthenticatedUser();
  if (!cloudflareConfigured()) return { status: "error", errorCode: "not_configured" };
  try {
    const count = await syncCloudflareForOwner(user.id);
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/projects");
    revalidatePath("/dashboard/integrations");
    return { status: "success", count };
  } catch (error) {
    console.error("Cloudflare synchronization failed", error instanceof Error ? error.message : error);
    return { status: "error", errorCode: "sync_failed" };
  }
}

export async function disconnectCloudflare() {
  const { user } = await getAuthenticatedUser();
  const { createAdminClient } = await import("@/lib/supabase/admin");
  await createAdminClient()
    .from("integrations")
    .update({ status: "disconnected", account_id: null, account_login: null, last_synced_at: null })
    .eq("owner_id", user.id)
    .eq("provider", "cloudflare");
  revalidatePath("/dashboard/integrations");
}
