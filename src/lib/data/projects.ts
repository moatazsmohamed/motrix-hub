import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { ProjectStatus } from "@/lib/supabase/types";

export type DashboardStats = {
  total: number;
  active: number;
  production: number;
  development: number;
  offline: number;
  live: number;
  github: number;
  deployments: number;
  failedDeployments: number;
  uptime: number | null;
  healthChecks: number;
  onlineChecks: number;
  monitoringStatus: "not_monitored" | "operational" | "degraded" | "incident";
};

export type LatestDeployment = {
  id: string;
  state: "queued" | "building" | "ready" | "error" | "canceled";
  target: "production" | "preview" | null;
  url: string | null;
  branch: string | null;
  commit_sha: string | null;
  created_at: string;
  deployed_at: string | null;
  build_time_ms: number | null;
};

export type ProjectListItem = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  status: ProjectStatus;
  production_url: string | null;
  development_url: string | null;
  admin_url: string | null;
  repository_url: string | null;
  github_full_name: string | null;
  vercel_project_id: string | null;
  vercel_project_name: string | null;
  primary_language: string | null;
  framework: string | null;
  topics: string[];
  health_status: "unknown" | "online" | "offline" | "degraded";
  last_checked_at: string | null;
  last_success_at: string | null;
  last_http_status: number | null;
  response_time_ms: number | null;
  updated_at: string;
  created_at: string;
  latestDeployment: LatestDeployment | null;
  githubConnected: boolean;
  vercelConnected: boolean;
};

export type RecentDeployment = LatestDeployment & {
  external_id: string | null;
  project_id: string;
  project: { name: string } | null;
};

const projectCardColumns =
  "id, name, slug, description, logo_url, status, production_url, development_url, admin_url, repository_url, github_full_name, vercel_project_id, vercel_project_name, primary_language, framework, topics, health_status, last_checked_at, last_success_at, last_http_status, response_time_ms, updated_at, created_at";

function assertNoError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export async function getDashboardStats(userId: string): Promise<DashboardStats> {
  const supabase = await createClient();
  const { data: ownedProjects, error: projectError } = await supabase
    .from("projects")
    .select("id")
    .eq("owner_id", userId);
  assertNoError(projectError);

  const projectIds = (ownedProjects ?? []).map((project) => project.id);
  const scope = projectIds.length > 0 ? projectIds : ["00000000-0000-0000-0000-000000000000"];

  const [
    total,
    active,
    production,
    development,
    offline,
    live,
    github,
    deployments,
    failedDeployments,
    healthChecks,
    onlineChecks,
    degradedChecks,
  ] = await Promise.all([
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", userId).neq("status", "archived"),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", userId).eq("status", "active"),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", userId).eq("status", "active").not("production_url", "is", null),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", userId).eq("status", "development"),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", userId).eq("health_status", "offline").neq("status", "archived"),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", userId).eq("health_status", "online").neq("status", "archived"),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", userId).not("github_full_name", "is", null).neq("status", "archived"),
    supabase.from("deployments").select("id", { count: "exact", head: true }).in("project_id", scope),
    supabase.from("deployments").select("id", { count: "exact", head: true }).in("project_id", scope).eq("state", "error"),
    supabase.from("health_checks").select("id", { count: "exact", head: true }).in("project_id", scope),
    supabase.from("health_checks").select("id", { count: "exact", head: true }).in("project_id", scope).eq("status", "online"),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", userId).eq("health_status", "degraded").neq("status", "archived"),
  ]);

  for (const result of [total, active, production, development, offline, live, github, deployments, failedDeployments, healthChecks, onlineChecks, degradedChecks]) {
    assertNoError(result.error);
  }

  const checkCount = healthChecks.count ?? 0;
  const onlineCount = onlineChecks.count ?? 0;
  const offlineCount = offline.count ?? 0;
  const degradedCount = degradedChecks.count ?? 0;
  const monitoringStatus = checkCount === 0 ? "not_monitored" : offlineCount > 0 ? "incident" : degradedCount > 0 ? "degraded" : "operational";

  return {
    total: total.count ?? 0,
    active: active.count ?? 0,
    production: production.count ?? 0,
    development: development.count ?? 0,
    offline: offlineCount,
    live: live.count ?? 0,
    github: github.count ?? 0,
    deployments: deployments.count ?? 0,
    failedDeployments: failedDeployments.count ?? 0,
    uptime: checkCount > 0 ? (onlineCount / checkCount) * 100 : null,
    healthChecks: checkCount,
    onlineChecks: onlineCount,
    monitoringStatus,
  };
}

async function enrichProjects(
  projects: Array<Omit<ProjectListItem, "latestDeployment" | "githubConnected" | "vercelConnected">>,
): Promise<ProjectListItem[]> {
  if (projects.length === 0) return [];
  const ids = projects.map((project) => project.id);
  const supabase = await createClient();
  const [settings, integrations, deployments] = await Promise.all([
    supabase.from("project_settings").select("project_id, logo_url").in("project_id", ids),
    supabase.from("project_integrations").select("project_id, provider, status").in("project_id", ids),
    supabase.from("deployments").select("id, project_id, state, target, url, branch, commit_sha, created_at, deployed_at, build_time_ms").in("project_id", ids).order("created_at", { ascending: false }).limit(500),
  ]);
  assertNoError(settings.error);
  assertNoError(integrations.error);
  assertNoError(deployments.error);

  const logoByProject = new Map((settings.data ?? []).map((setting) => [setting.project_id, setting.logo_url]));
  const providerMap = new Map<string, Set<string>>();
  for (const integration of integrations.data ?? []) {
    const set = providerMap.get(integration.project_id) ?? new Set<string>();
    if (integration.status === "connected") set.add(integration.provider);
    providerMap.set(integration.project_id, set);
  }
  const latestByProject = new Map<string, LatestDeployment>();
  for (const deployment of deployments.data ?? []) {
    if (!latestByProject.has(deployment.project_id)) {
      latestByProject.set(deployment.project_id, {
        id: deployment.id,
        state: deployment.state,
        target: deployment.target,
        url: deployment.url,
        branch: deployment.branch,
        commit_sha: deployment.commit_sha,
        created_at: deployment.created_at,
        deployed_at: deployment.deployed_at,
        build_time_ms: deployment.build_time_ms,
      });
    }
  }

  return projects.map((project) => {
    const providers = providerMap.get(project.id) ?? new Set<string>();
    return {
      ...project,
      logo_url: project.logo_url ?? logoByProject.get(project.id) ?? null,
      latestDeployment: latestByProject.get(project.id) ?? null,
      githubConnected: providers.has("github"),
      vercelConnected: providers.has("vercel"),
    };
  });
}

export async function getRecentProjects(userId: string, limit = 6) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .select(projectCardColumns)
    .eq("owner_id", userId)
    .neq("status", "archived")
    .order("updated_at", { ascending: false })
    .limit(limit);
  assertNoError(error);
  return enrichProjects((data ?? []) as Array<Omit<ProjectListItem, "latestDeployment" | "githubConnected" | "vercelConnected">>);
}

export async function getRecentDeployments(userId: string, limit = 5) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("deployments")
    .select("id, project_id, external_id, state, target, url, branch, commit_sha, created_at, deployed_at, build_time_ms, projects!inner(name)")
    .eq("projects.owner_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  assertNoError(error);
  return ((data ?? []) as unknown as Array<Omit<RecentDeployment, "project"> & { projects: { name: string } }>).map(
    ({ projects, ...deployment }) => ({ ...deployment, project: projects }),
  );
}

export async function listProjects({
  userId,
  query = "",
  status,
  page = 1,
  pageSize = 24,
}: {
  userId: string;
  query?: string;
  status?: ProjectStatus;
  page?: number;
  pageSize?: number;
}) {
  const supabase = await createClient();
  const safePage = Math.max(1, Math.floor(page));
  const from = (safePage - 1) * pageSize;
  const to = from + pageSize - 1;
  const pattern = `%${query.trim().replace(/[%_]/g, "\\$&")}%`;

  let rowsQuery = supabase.from("projects").select(projectCardColumns, { count: "exact" }).eq("owner_id", userId);
  let countQuery = supabase.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", userId);

  if (query.trim()) {
    rowsQuery = rowsQuery.ilike("name", pattern);
    countQuery = countQuery.ilike("name", pattern);
  }
  if (status) {
    rowsQuery = rowsQuery.eq("status", status);
    countQuery = countQuery.eq("status", status);
  } else {
    rowsQuery = rowsQuery.neq("status", "archived");
    countQuery = countQuery.neq("status", "archived");
  }

  const [rowsResult, countResult] = await Promise.all([
    rowsQuery.order("updated_at", { ascending: false }).range(from, to),
    countQuery,
  ]);
  assertNoError(rowsResult.error);
  assertNoError(countResult.error);

  const projects = await enrichProjects((rowsResult.data ?? []) as Array<Omit<ProjectListItem, "latestDeployment" | "githubConnected" | "vercelConnected">>);
  return {
    projects,
    total: countResult.count ?? 0,
    page: safePage,
    pageSize,
    totalPages: Math.max(1, Math.ceil((countResult.count ?? 0) / pageSize)),
  };
}

export async function getProjectById(userId: string, projectId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("projects").select("*").eq("owner_id", userId).eq("id", projectId).maybeSingle();
  assertNoError(error);
  return data;
}

export async function getProjectWorkspace(userId: string, projectId: string) {
  const project = await getProjectById(userId, projectId);
  if (!project) return null;

  const supabase = await createClient();
  const [deployments, healthChecks, incidents, activity, settings, environments, integrations] = await Promise.all([
    supabase.from("deployments").select("*").eq("project_id", project.id).order("created_at", { ascending: false }).limit(50),
    supabase.from("health_checks").select("*").eq("project_id", project.id).order("checked_at", { ascending: false }).limit(100),
    supabase.from("incidents").select("*").eq("project_id", project.id).order("started_at", { ascending: false }).limit(50),
    supabase.from("project_activity").select("*").eq("project_id", project.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("project_settings").select("*").eq("project_id", project.id).maybeSingle(),
    supabase.from("project_environments").select("*").eq("project_id", project.id).order("type", { ascending: true }),
    supabase.from("project_integrations").select("*").eq("project_id", project.id),
  ]);
  for (const result of [deployments, healthChecks, incidents, activity, settings, environments, integrations]) assertNoError(result.error);

  return {
    project,
    deployments: deployments.data ?? [],
    healthChecks: healthChecks.data ?? [],
    incidents: incidents.data ?? [],
    activity: activity.data ?? [],
    settings: settings.data,
    environments: environments.data ?? [],
    integrations: integrations.data ?? [],
  };
}
