"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";
import { decryptOptional, encryptField, isVaultConfigured } from "@/lib/vault/crypto";

export type VaultActionState = { status: "idle" | "success" | "error" };

export type VaultSecrets = { username: string; password: string; notes: string };

const urlField = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => value === "" || /^https?:\/\//i.test(value), "invalid url");

const entrySchema = z.object({
  id: z.string().uuid().optional(),
  siteName: z.string().trim().min(1).max(160),
  siteUrl: urlField,
  hasDashboard: z.boolean(),
  dashboardUrl: urlField,
  username: z.string().max(500),
  password: z.string().max(2000),
  notes: z.string().max(5000),
  projectId: z.string().uuid().nullable(),
});

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

// Secrets are encrypted here, on the server, before they reach Supabase.
// Nothing in this file logs request data.
export async function saveVaultEntry(_previous: VaultActionState, formData: FormData): Promise<VaultActionState> {
  const { user } = await getAuthenticatedUser();
  if (!isVaultConfigured()) return { status: "error" };

  const parsed = entrySchema.safeParse({
    id: text(formData, "id") || undefined,
    siteName: text(formData, "siteName"),
    siteUrl: text(formData, "siteUrl"),
    hasDashboard: text(formData, "hasDashboard") === "true",
    dashboardUrl: text(formData, "dashboardUrl"),
    username: text(formData, "username"),
    password: text(formData, "password"),
    notes: text(formData, "notes"),
    projectId: text(formData, "projectId") || null,
  });
  if (!parsed.success) return { status: "error" };

  const data = parsed.data;
  const supabase = await createClient();
  const hasDashboard = data.hasDashboard;

  // A site without a dashboard keeps no dashboard link. Its stored username and
  // password are left untouched, so switching a dashboard back on restores them.
  const values = {
    site_name: data.siteName,
    site_url: data.siteUrl || null,
    has_dashboard: hasDashboard,
    dashboard_url: hasDashboard ? data.dashboardUrl || null : null,
    project_id: data.projectId,
    notes_enc: data.notes ? encryptField(data.notes, user.id, "notes") : null,
  };

  try {
    if (data.id) {
      const update: Database["public"]["Tables"]["vault_entries"]["Update"] = { ...values };
      if (hasDashboard) update.username_enc = data.username ? encryptField(data.username, user.id, "username") : null;
      if (hasDashboard && data.password) update.password_enc = encryptField(data.password, user.id, "password");
      const { data: updated, error } = await supabase
        .from("vault_entries")
        .update(update)
        .eq("id", data.id)
        .eq("owner_id", user.id)
        .select("id");
      if (error || !updated?.length) return { status: "error" };
    } else {
      const { error } = await supabase.from("vault_entries").insert({
        owner_id: user.id,
        ...values,
        username_enc: hasDashboard && data.username ? encryptField(data.username, user.id, "username") : null,
        password_enc: hasDashboard && data.password ? encryptField(data.password, user.id, "password") : null,
      });
      if (error) return { status: "error" };
    }
  } catch {
    return { status: "error" };
  }

  revalidatePath("/dashboard/vault");
  return { status: "success" };
}

export async function deleteVaultEntry(id: string): Promise<boolean> {
  const { user } = await getAuthenticatedUser();
  if (!z.string().uuid().safeParse(id).success) return false;
  const supabase = await createClient();
  const { error } = await supabase.from("vault_entries").delete().eq("id", id).eq("owner_id", user.id);
  if (error) return false;
  revalidatePath("/dashboard/vault");
  return true;
}

// Returns plaintext only to the signed-in owner, one entry at a time, on demand.
export async function revealVaultEntry(id: string): Promise<VaultSecrets | null> {
  const { user } = await getAuthenticatedUser();
  if (!isVaultConfigured() || !z.string().uuid().safeParse(id).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vault_entries")
    .select("username_enc, password_enc, notes_enc")
    .eq("id", id)
    .eq("owner_id", user.id)
    .single();
  if (error || !data) return null;
  return {
    username: decryptOptional(data.username_enc, user.id, "username"),
    password: decryptOptional(data.password_enc, user.id, "password"),
    notes: decryptOptional(data.notes_enc, user.id, "notes"),
  };
}
