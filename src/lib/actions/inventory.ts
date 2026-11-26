"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  vaultEntryId: z.string().uuid(),
  twoFactor: z.enum(["unknown", "none", "app", "sms", "email", "passkey", "hardware"]),
  lastRotated: z
    .string()
    .trim()
    .refine((value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value), "invalid date"),
  risk: z.enum(["unknown", "low", "medium", "high"]),
  note: z.string().trim().max(500),
});

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

// Metadata only. This never reads or writes passwords or usernames.
export async function saveInventoryRow(formData: FormData): Promise<void> {
  const { user } = await getAuthenticatedUser();
  const parsed = schema.safeParse({
    vaultEntryId: text(formData, "vaultEntryId"),
    twoFactor: text(formData, "twoFactor"),
    lastRotated: text(formData, "lastRotated"),
    risk: text(formData, "risk"),
    note: text(formData, "note"),
  });
  if (!parsed.success) return;
  const data = parsed.data;
  const supabase = await createClient();

  // The entry must belong to the signed-in owner.
  const { data: entry } = await supabase
    .from("vault_entries")
    .select("id")
    .eq("id", data.vaultEntryId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!entry) return;

  await supabase.from("account_inventory").upsert(
    {
      vault_entry_id: data.vaultEntryId,
      owner_id: user.id,
      two_factor: data.twoFactor,
      last_rotated: data.lastRotated || null,
      risk: data.risk,
      note: data.note || null,
    },
    { onConflict: "vault_entry_id" },
  );
  revalidatePath("/dashboard/vault/inventory");
}
