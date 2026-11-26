import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { HealthStatus, ProjectStatus } from "@/lib/supabase/types";

export type LiveWallProject = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  status: ProjectStatus;
  production_url: string | null;
  admin_url: string | null;
  health_status: HealthStatus;
  last_checked_at: string | null;
  last_success_at: string | null;
  last_http_status: number | null;
  response_time_ms: number | null;
  settings: {
    monitoring_enabled: boolean;
    preview_enabled: boolean;
    screenshot_url: string | null;
    hide_from_live_wall: boolean;
    live_wall_order: number;
    monitoring_interval_seconds: number;
  };
  integrations: Array<{ provider: "github" | "vercel"; status: "connected" | "disconnected" | "error" }>;
};

export async function getLiveWallProjects(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .select(
      "id, name, slug, description, logo_url, status, production_url, admin_url, health_status, last_checked_at, last_success_at, last_http_status, response_time_ms, project_settings!inner(monitoring_enabled, preview_enabled, screenshot_url, hide_from_live_wall, live_wall_order, monitoring_interval_seconds), project_integrations(provider, status)",
    )
    .eq("owner_id", userId)
    .neq("status", "archived")
    .order("name", { ascending: true });

  if (error) throw error;
  return ((data ?? []) as unknown as Array<Omit<LiveWallProject, "settings" | "integrations"> & {
    project_settings: LiveWallProject["settings"];
    project_integrations: LiveWallProject["integrations"];
  }>).map(({ project_settings, project_integrations, ...project }) => ({
    ...project,
    settings: project_settings,
    integrations: project_integrations,
  })).sort((a, b) => a.settings.live_wall_order - b.settings.live_wall_order || a.name.localeCompare(b.name));
}

export async function getMonitoringRuns() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("monitoring_runs")
    .select("*")
    .order("started_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return data ?? [];
}

export async function getIncidents(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("incidents")
    .select("*, projects!inner(name, slug, production_url)")
    .eq("projects.owner_id", userId)
    .order("started_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
}
