import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, ProjectStatus } from "@/lib/supabase/types";

type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];

function assertNoError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

function normalizeName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "").trim();
}

export async function getAssistantSummary(ownerId: string) {
  const admin = createAdminClient();
  const { data: owned, error } = await admin.from("projects").select("id").eq("owner_id", ownerId);
  assertNoError(error);
  const ids = (owned ?? []).map((project) => project.id);
  const scope = ids.length ? ids : ["00000000-0000-0000-0000-000000000000"];

  const [total, production, development, live, offline, deployments, failed] = await Promise.all([
    admin.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", ownerId).neq("status", "archived"),
    admin.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", ownerId).eq("status", "active").not("production_url", "is", null),
    admin.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", ownerId).eq("status", "development"),
    admin.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", ownerId).eq("health_status", "online"),
    admin.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", ownerId).eq("health_status", "offline"),
    admin.from("deployments").select("id", { count: "exact", head: true }).in("project_id", scope),
    admin.from("deployments").select("id", { count: "exact", head: true }).in("project_id", scope).eq("state", "error"),
  ]);
  for (const result of [total, production, development, live, offline, deployments, failed]) assertNoError(result.error);

  const monitoringStatus = (offline.count ?? 0) > 0 ? "incident" : (live.count ?? 0) > 0 ? "operational" : "not_monitored";
  return {
    projects: total.count ?? 0,
    production: production.count ?? 0,
    development: development.count ?? 0,
    live: live.count ?? 0,
    offline: offline.count ?? 0,
    deployments: deployments.count ?? 0,
    failed: failed.count ?? 0,
    monitoringStatus,
  };
}

export async function listAssistantProjects({
  ownerId,
  status,
  environment,
  q,
  page,
  limit,
}: {
  ownerId: string;
  status?: ProjectStatus;
  environment?: "production" | "development";
  q?: string;
  page: number;
  limit: number;
}) {
  const admin = createAdminClient();
  let query = admin
    .from("projects")
    .select(
      "id, name, slug, description, logo_url, status, production_url, development_url, admin_url, repository_url, github_full_name, vercel_project_id, vercel_project_name, framework, primary_language, topics, health_status, last_checked_at, last_success_at, last_http_status, response_time_ms, last_deployed_at, updated_at",
      { count: "exact" },
    )
    .eq("owner_id", ownerId);
  let countQuery = admin.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", ownerId);

  if (status) {
    query = query.eq("status", status);
    countQuery = countQuery.eq("status", status);
  } else {
    query = query.neq("status", "archived");
    countQuery = countQuery.neq("status", "archived");
  }
  if (environment === "production") {
    query = query.not("production_url", "is", null);
    countQuery = countQuery.not("production_url", "is", null);
  }
  if (environment === "development") {
    query = query.not("development_url", "is", null);
    countQuery = countQuery.not("development_url", "is", null);
  }
  if (q?.trim()) {
    const pattern = `%${q.trim().replace(/[%_]/g, "\\$&")}%`;
    query = query.ilike("name", pattern);
    countQuery = countQuery.ilike("name", pattern);
  }

  const from = (page - 1) * limit;
  const [rows, count] = await Promise.all([
    query.order("updated_at", { ascending: false }).range(from, from + limit - 1),
    countQuery,
  ]);
  assertNoError(rows.error);
  assertNoError(count.error);
  return { items: rows.data ?? [], total: count.count ?? 0, page, limit };
}

export async function getAssistantProject(ownerId: string, projectId: string) {
  const admin = createAdminClient();
  const { data: project, error } = await admin
    .from("projects")
    .select("*")
    .eq("owner_id", ownerId)
    .eq("id", projectId)
    .maybeSingle();
  assertNoError(error);
  if (!project) return null;

  const [deployments, healthChecks, activity, environments, integrations] = await Promise.all([
    admin.from("deployments").select("id, external_id, url, state, target, branch, commit_sha, commit_message, build_time_ms, created_at, deployed_at").eq("project_id", projectId).order("created_at", { ascending: false }).limit(10),
    admin.from("health_checks").select("checked_at, status, response_time_ms, status_code, error_message").eq("project_id", projectId).order("checked_at", { ascending: false }).limit(20),
    admin.from("project_activity").select("action, description, created_at").eq("project_id", projectId).order("created_at", { ascending: false }).limit(20),
    admin.from("project_environments").select("name, type, url, branch, status, last_deployed_at").eq("project_id", projectId),
    admin.from("project_integrations").select("provider, external_id, resource_name, status, last_synced_at").eq("project_id", projectId),
  ]);
  for (const result of [deployments, healthChecks, activity, environments, integrations]) assertNoError(result.error);

  return {
    project,
    deployments: deployments.data ?? [],
    responseTimes: healthChecks.data ?? [],
    activity: activity.data ?? [],
    environments: environments.data ?? [],
    integrations: integrations.data ?? [],
  };
}

export async function listAssistantDeployments({
  ownerId,
  projectId,
  state,
  limit,
}: {
  ownerId: string;
  projectId?: string;
  state?: string;
  limit: number;
}) {
  const admin = createAdminClient();
  let query = admin
    .from("deployments")
    .select("id, project_id, external_id, url, state, target, branch, commit_sha, commit_message, build_time_ms, created_at, deployed_at, projects!inner(name, slug)")
    .eq("projects.owner_id", ownerId);
  if (projectId) query = query.eq("project_id", projectId);
  const deploymentStates = ["queued", "building", "ready", "error", "canceled"] as const;
  if (state && deploymentStates.includes(state as (typeof deploymentStates)[number])) {
    query = query.eq("state", state as (typeof deploymentStates)[number]);
  }
  const { data, error } = await query.order("created_at", { ascending: false }).limit(limit);
  assertNoError(error);
  return data ?? [];
}

export async function getAssistantDeployment(ownerId: string, deploymentId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("deployments")
    .select("id, project_id, external_id, url, state, target, branch, commit_sha, commit_message, build_time_ms, created_at, deployed_at, projects!inner(name, slug)")
    .eq("id", deploymentId)
    .eq("projects.owner_id", ownerId)
    .maybeSingle();
  assertNoError(error);
  return data;
}

export async function getAssistantMonitoring(ownerId: string) {
  const admin = createAdminClient();
  const [projects, failures] = await Promise.all([
    admin.from("projects").select("id, name, production_url, health_status, last_checked_at, last_success_at, last_http_status, response_time_ms").eq("owner_id", ownerId).not("production_url", "is", null).neq("status", "archived").order("name"),
    admin.from("health_checks").select("id, project_id, checked_at, status, response_time_ms, status_code, error_message, projects!inner(name)").eq("projects.owner_id", ownerId).neq("status", "online").order("checked_at", { ascending: false }).limit(50),
  ]);
  assertNoError(projects.error);
  assertNoError(failures.error);
  return { projects: projects.data ?? [], recentFailures: failures.data ?? [] };
}

export async function getAssistantIntegrations(ownerId: string) {
  const admin = createAdminClient();
  const [{ data: integrations, error }, { data: projects, error: projectError }] = await Promise.all([
    admin.from("integrations").select("provider, status, account_login, scopes, last_synced_at").eq("owner_id", ownerId),
    admin.from("projects").select("github_repo_id, vercel_project_id").eq("owner_id", ownerId),
  ]);
  assertNoError(error);
  assertNoError(projectError);
  const rows = projects ?? [];
  return (integrations ?? []).map((integration) => ({
    ...integration,
    linkedCount: integration.provider === "github" ? rows.filter((row) => row.github_repo_id).length : rows.filter((row) => row.vercel_project_id).length,
  }));
}

export async function getAssistantNotifications(ownerId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("notifications")
    .select("id, project_id, type, severity, title, message, read_at, created_at")
    .eq("user_id", ownerId)
    .order("created_at", { ascending: false })
    .limit(50);
  assertNoError(error);
  return data ?? [];
}

export async function getAssistantActivity(ownerId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("project_activity")
    .select("id, project_id, action, description, created_at, projects!inner(name, slug)")
    .eq("projects.owner_id", ownerId)
    .order("created_at", { ascending: false })
    .limit(100);
  assertNoError(error);
  return data ?? [];
}

export type DuplicateCandidate = {
  githubProjectId: string;
  vercelProjectId: string;
  name: string;
  confidence: number;
  reasons: string[];
};

export function findDuplicateCandidates(projects: ProjectRow[]): DuplicateCandidate[] {
  const github = projects.filter((project) => project.github_repo_id !== null);
  const vercel = projects.filter((project) => project.vercel_project_id !== null);
  const candidates: DuplicateCandidate[] = [];

  for (const repo of github) {
    for (const deployment of vercel) {
      if (repo.id === deployment.id) continue;
      const repoName = normalizeName(repo.github_full_name?.split("/").pop() ?? repo.name);
      const vercelName = normalizeName(deployment.vercel_project_name ?? deployment.name);
      const sameName = repoName.length > 0 && repoName === vercelName;
      const sameDomain = Boolean(repo.production_url && deployment.production_url && new URL(repo.production_url).hostname === new URL(deployment.production_url).hostname);
      if (!sameName && !sameDomain) continue;

      const confidence = (sameName ? 0.7 : 0) + (sameDomain ? 0.3 : 0);
      const reasons = [sameName ? "matching_name" : null, sameDomain ? "matching_domain" : null].filter((reason): reason is string => reason !== null);
      candidates.push({
        githubProjectId: repo.id,
        vercelProjectId: deployment.id,
        name: repo.name,
        confidence,
        reasons,
      });
    }
  }

  return candidates.sort((a, b) => b.confidence - a.confidence);
}

export async function getAssistantDuplicates(ownerId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin.from("projects").select("*").eq("owner_id", ownerId);
  assertNoError(error);
  return findDuplicateCandidates(data ?? []);
}

/** AI retrieval data path: owner filter and explicit metadata projection, no
 * description, repository URLs, environment values, integration credentials,
 * commit messages or raw failure logs. */
export async function listAssistantGroundingProjects(ownerId: string, limit: number) {
  const admin = createAdminClient();
  const { data, error, count } = await admin.from("projects")
    .select("id, name, slug, status, framework, health_status, response_time_ms, last_checked_at, last_deployed_at", { count: "exact" })
    .eq("owner_id", ownerId).neq("status", "archived")
    .order("updated_at", { ascending: false }).order("id", { ascending: true })
    .limit(Math.min(500, Math.max(1, limit)));
  assertNoError(error);
  return { items: data ?? [], total: count ?? 0 };
}

export async function listAssistantGroundingDeployments(ownerId: string, projectIds: string[]) {
  const admin = createAdminClient();
  let query = admin.from("deployments")
    .select("id, project_id, state, target, build_time_ms, created_at, deployed_at, projects!inner(id)")
    .eq("projects.owner_id", ownerId);
  if (projectIds.length) query = query.in("project_id", projectIds);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(10);
  assertNoError(error);
  return data ?? [];
}

export async function getAssistantGroundingIntegrations(ownerId: string) {
  const admin = createAdminClient();
  const [{ data: integrations, error }, { data: projects, error: projectError }] = await Promise.all([
    admin.from("integrations").select("provider, status, last_synced_at").eq("owner_id", ownerId).limit(10),
    admin.from("projects").select("github_repo_id, vercel_project_id").eq("owner_id", ownerId),
  ]);
  assertNoError(error);
  assertNoError(projectError);
  const rows = projects ?? [];
  return (integrations ?? []).map((integration) => ({
    ...integration,
    linkedCount: integration.provider === "github" ? rows.filter((row) => row.github_repo_id).length
      : integration.provider === "vercel" ? rows.filter((row) => row.vercel_project_id).length : null,
  }));
}
