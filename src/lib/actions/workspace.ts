"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { setLocale } from "@/lib/actions/preferences";

export type ProfileActionState = {
  status: "idle" | "success" | "error";
};

const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(120),
  locale: z.enum(["en", "ar"]),
});

export async function updateProfile(
  _previousState: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const { user } = await getAuthenticatedUser();
  const parsed = profileSchema.safeParse({
    displayName: formData.get("displayName"),
    locale: formData.get("locale"),
  });

  if (!parsed.success) return { status: "error" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: parsed.data.displayName, locale: parsed.data.locale })
    .eq("id", user.id);

  if (error) return { status: "error" };

  await setLocale(parsed.data.locale);
  revalidatePath("/dashboard/settings");
  revalidatePath("/", "layout");
  return { status: "success" };
}

export async function markNotificationRead(notificationId: string) {
  const { user } = await getAuthenticatedUser();
  const supabase = await createClient();
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId)
    .eq("user_id", user.id);
  revalidatePath("/dashboard/notifications");
}

export async function markAllNotificationsRead() {
  const { user } = await getAuthenticatedUser();
  const supabase = await createClient();
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);
  revalidatePath("/dashboard/notifications");
}
