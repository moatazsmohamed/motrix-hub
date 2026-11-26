import "server-only";

import { createClient } from "@/lib/supabase/server";

export async function getIntegrations(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("integrations")
    .select("*")
    .eq("owner_id", userId);

  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getRecentActivity(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("project_activity")
    .select("*, projects!inner(id, name, slug)")
    .eq("projects.owner_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
}

export async function getNotifications(userId: string, unreadOnly = false) {
  const supabase = await createClient();
  let query = supabase
    .from("notifications")
    .select("*, project:projects(name, slug)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (unreadOnly) query = query.is("read_at", null);

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Array<{
    id: string;
    project_id: string | null;
    type: "downtime" | "deployment" | "github" | "incident" | "system";
    severity: "info" | "warning" | "critical";
    title: string;
    message: string;
    read_at: string | null;
    created_at: string;
    project: { name: string; slug: string } | null;
  }>;
}
