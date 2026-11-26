import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { isOwnerId } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export type AuthenticatedUser = {
  user: User;
  profile: Profile;
};

export const getAuthenticatedUser = cache(async (): Promise<AuthenticatedUser> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  if (!isOwnerId(user.id)) {
    redirect("/login?error=forbidden");
  }

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
    redirect("/login/mfa");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (profile) {
    return { user, profile };
  }

  if (error && error.code !== "PGRST116") {
    throw error;
  }

  const { data: createdProfile, error: insertError } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        display_name:
          user.user_metadata.full_name ??
          user.user_metadata.name ??
          user.email?.split("@")[0] ??
          "MOTRIX user",
        avatar_url: user.user_metadata.avatar_url ?? null,
      },
      { onConflict: "id" },
    )
    .select("*")
    .single();

  if (insertError || !createdProfile) {
    throw insertError ?? new Error("Unable to initialize your profile.");
  }

  return { user, profile: createdProfile };
});
