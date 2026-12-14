import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { getAuthenticatedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, profile } = await getAuthenticatedUser();
  const supabase = await createClient();
  const [notificationsResult, integrationsResult] = await Promise.all([
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("read_at", null),
    supabase.from("integrations").select("provider, status").eq("owner_id", user.id),
  ]);
  const count = notificationsResult.count;
  const integrations = integrationsResult.data ?? [];

  return (
    <AppShell
      githubConnected={integrations.some((item) => item.provider === "github" && item.status === "connected")}
      vercelConnected={integrations.some((item) => item.provider === "vercel" && item.status === "connected")}
      cloudflareConnected={integrations.some((item) => item.provider === "cloudflare" && item.status === "connected")}
      user={{
        name: profile.display_name ?? user.email?.split("@")[0] ?? "MOTRIX user",
        email: user.email ?? "",
        avatarUrl: profile.avatar_url,
      }}
      unreadCount={count ?? 0}
    >
      {children}
    </AppShell>
  );
}
