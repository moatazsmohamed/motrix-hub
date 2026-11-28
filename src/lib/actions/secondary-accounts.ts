"use server";

import { revalidatePath } from "next/cache";
import { getAuthenticatedUser } from "@/lib/auth";
import { syncSecondaryGitHub, syncSecondaryVercel } from "@/lib/integrations/secondary";

export type SecondarySyncState = { status: "success" | "error"; count?: number };

export async function syncSecondaryAccount(provider: "github" | "vercel"): Promise<SecondarySyncState> {
  const { user } = await getAuthenticatedUser();
  try {
    const count = provider === "github" ? await syncSecondaryGitHub(user.id) : await syncSecondaryVercel(user.id);
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/projects");
    revalidatePath("/dashboard/integrations");
    return { status: "success", count };
  } catch (error) {
    console.error("Secondary sync failed", provider, error instanceof Error ? error.message : error);
    return { status: "error" };
  }
}
