import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { vercelProductionUrl, type VercelDeployment, type VercelProject, type VercelUser } from "./vercel";
import type { GitHubRepository } from "./github";
import type { Database } from "@/lib/supabase/types";
import type { SupabaseClient } from "@supabase/supabase-js";

type ProjectInsert = Database["public"]["Tables"]["projects"]["Insert"];
type ProjectUpdate = Database["public"]["Tables"]["projects"]["Update"];
type DeploymentInsert = Database["public"]["Tables"]["deployments"]["Insert"];

const SLOT = "secondary";

/** Env vars (values set in Vercel, never in code):
 *  VERCEL_API_TOKEN_2, VERCEL_TEAM_ID_2 (optional, only for team accounts), GITHUB_TOKEN_2 */
export function secondaryConfigured() {
  return {
    vercel: Boolean(process.env.VERCEL_API_TOKEN_2?.trim()),
    github: Boolean(process.env.GITHUB_TOKEN_2?.trim()),
  };
}

function chunks<T>(items: T[], size: number) {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function makeSlugFactory(used: Set<string>) {
  return (name: string) => {
    const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "project";
    let slug = base;
    let n = 2;
    while (used.has(slug)) slug = `${base}-${n++}`;
    used.add(slug);
    return slug;
  };
}

function normalizeHttpUrl(value: string | null | undefined) {
  if (!value) return null;
  const v = value.trim();
  return /^https?:\/\/[^\s]+$/i.test(v) ? v : null;
}

function mapState(state: string): DeploymentInsert["state"] {
  switch (state) {
    case "QUEUED": return "queued";
    case "BUILDING": return "building";
    case "READY": return "ready";
    case "ERROR": return "error";
    default: return "canceled";
  }
}

async function getJson<T>(url: URL | string, token: string, extra: Record<string, string> = {}) {
  const res = await fetch(url, {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}`, "User-Agent": "MOTRIX-HUB", ...extra },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(res.status === 401 ? "authorization expired" : `request failed (${res.status})`);
  return res.json() as Promise<T>;
}

function vercelUrl(path: string, params: Record<string, string | number> = {}) {
  const url = new URL(`https://api.vercel.com${path}`);
  const team = process.env.VERCEL_TEAM_ID_2?.trim();
  if (team) url.searchParams.set("teamId", team);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  return url;
}

async function recordAccount(
  ownerId: string,
  provider: "github" | "vercel",
  accountId: string,
  login: string,
  metadata: Record<string, unknown>,
) {
  // integration_accounts is new (migration 0009) and not yet in the generated types.
  const admin = createAdminClient() as unknown as SupabaseClient;
  const { error } = await admin.from("integration_accounts").upsert(
    {
      owner_id: ownerId,
      provider,
      slot: SLOT,
      account_id: accountId,
      account_login: login,
      status: "connected",
      last_synced_at: new Date().toISOString(),
      metadata,
    },
    { onConflict: "owner_id,provider,slot" },
  );
  if (error) throw error;
}

export async function syncSecondaryGitHub(ownerId: string) {
  const token = process.env.GITHUB_TOKEN_2?.trim();
  if (!token) throw new Error("GITHUB_TOKEN_2 is not configured.");

  const me = await getJson<{ id: number; login: string }>("https://api.github.com/user", token);
  const repositories: GitHubRepository[] = [];
  for (let page = 1; page <= 5; page += 1) {
    const batch = await getJson<GitHubRepository[]>(
      `https://api.github.com/user/repos?per_page=100&page=${page}&sort=updated&affiliation=owner`,
      token,
      { "X-GitHub-Api-Version": "2022-11-28" },
    );
    repositories.push(...batch);
    if (batch.length < 100) break;
  }

  const admin = createAdminClient();
  const { data: existing, error: existingError } = await admin
    .from("projects")
    .select("id, slug, github_repo_id, repository_url, production_url")
    .eq("owner_id", ownerId);
  if (existingError) throw existingError;
  const rows = existing ?? [];
  const byRepoId = new Map(rows.filter((r) => r.github_repo_id !== null).map((r) => [r.github_repo_id, r]));
  const byUrl = new Map(rows.filter((r) => r.repository_url).map((r) => [r.repository_url, r]));
  const nextSlug = makeSlugFactory(new Set(rows.map((r) => r.slug)));
  const updates: Array<{ id: string; payload: ProjectUpdate }> = [];
  const inserts: ProjectInsert[] = [];

  for (const repo of repositories) {
    // Match only by repo id or URL. Never by name, so same-named repos on the first account stay separate.
    const current = byRepoId.get(repo.id) ?? byUrl.get(repo.html_url);
    const payload: ProjectUpdate = {
      name: repo.name,
      description: repo.description,
      repository_url: repo.html_url,
      github_repo_id: repo.id,
      github_full_name: repo.full_name,
      default_branch: repo.default_branch,
      primary_language: repo.language,
      topics: repo.topics ?? [],
      production_url: normalizeHttpUrl(repo.homepage) ?? current?.production_url ?? null,
    };
    if (current?.id) updates.push({ id: current.id, payload });
    else
      inserts.push({
        owner_id: ownerId,
        slug: nextSlug(repo.name),
        health_status: "unknown",
        status: repo.archived ? "paused" : "development",
        ...payload,
        name: repo.name,
      });
  }

  for (const batch of chunks(updates, 10)) {
    const results = await Promise.all(batch.map(({ id, payload }) => admin.from("projects").update(payload).eq("id", id).eq("owner_id", ownerId)));
    for (const r of results) if (r.error) throw r.error;
  }
  for (const batch of chunks(inserts, 10)) {
    const { error } = await admin.from("projects").insert(batch);
    if (error) throw error;
  }

  await recordAccount(ownerId, "github", String(me.id), me.login, { source: "env-token", repos: repositories.length });
  return repositories.length;
}

export async function syncSecondaryVercel(ownerId: string) {
  const token = process.env.VERCEL_API_TOKEN_2?.trim();
  if (!token) throw new Error("VERCEL_API_TOKEN_2 is not configured.");

  const { user } = await getJson<{ user: VercelUser }>(vercelUrl("/v2/user"), token);
  const { projects } = await getJson<{ projects: VercelProject[] }>(vercelUrl("/v9/projects", { limit: 100 }), token);

  const admin = createAdminClient();
  const { data: existing, error: existingError } = await admin
    .from("projects")
    .select("id, slug, vercel_project_id, github_full_name, production_url")
    .eq("owner_id", ownerId);
  if (existingError) throw existingError;
  const rows = existing ?? [];
  const byVercelId = new Map(rows.filter((r) => r.vercel_project_id).map((r) => [r.vercel_project_id, r]));
  const byGitHub = new Map(rows.filter((r) => r.github_full_name).map((r) => [r.github_full_name, r]));
  const nextSlug = makeSlugFactory(new Set(rows.map((r) => r.slug)));
  const projectIds = new Map<string, string>();
  const updates: Array<{ id: string; payload: ProjectUpdate }> = [];
  const inserts: ProjectInsert[] = [];

  for (const project of projects) {
    const gh = project.link?.org && project.link?.repo ? `${project.link.org}/${project.link.repo}` : null;
    // Match by Vercel project id or linked GitHub repo. Never by name across accounts.
    const current = byVercelId.get(project.id) ?? (gh ? byGitHub.get(gh) : undefined);
    const productionUrl = vercelProductionUrl(project);
    const payload: ProjectUpdate = {
      name: project.name,
      vercel_project_id: project.id,
      vercel_project_name: project.name,
      framework: project.framework,
      production_url: current?.production_url ?? productionUrl,
      last_deployed_at: project.updatedAt ? new Date(project.updatedAt).toISOString() : null,
    };
    if (current?.id) {
      updates.push({ id: current.id, payload });
      projectIds.set(project.id, current.id);
    } else {
      inserts.push({
        owner_id: ownerId,
        slug: nextSlug(project.name),
        description: `Vercel project ${project.name} (account 2)`,
        health_status: "unknown",
        status: productionUrl ? "active" : "development",
        ...payload,
        name: project.name,
      });
    }
  }

  for (const batch of chunks(updates, 10)) {
    const results = await Promise.all(batch.map(({ id, payload }) => admin.from("projects").update(payload).eq("id", id).eq("owner_id", ownerId)));
    for (const r of results) if (r.error) throw r.error;
  }
  for (const batch of chunks(inserts, 10)) {
    const { data, error } = await admin.from("projects").insert(batch).select("id, vercel_project_id");
    if (error) throw error;
    for (const row of data ?? []) if (row.vercel_project_id) projectIds.set(row.vercel_project_id, row.id);
  }

  const { deployments } = await getJson<{ deployments: VercelDeployment[] }>(vercelUrl("/v6/deployments", { limit: 100 }), token);
  const records: DeploymentInsert[] = deployments.flatMap((d) => {
    const projectId = projectIds.get(d.projectId);
    if (!projectId) return [];
    return [{
      project_id: projectId,
      provider: "vercel" as const,
      external_id: d.uid || d.id,
      url: `https://${d.url}`,
      state: mapState(d.state),
      target: d.target,
      branch: d.meta?.githubCommitRef ?? null,
      commit_sha: d.meta?.githubCommitSha ?? null,
      commit_message: d.meta?.githubCommitMessage ?? null,
      build_time_ms: d.buildingTime ?? null,
      created_at: new Date(d.created).toISOString(),
      deployed_at: d.ready ? new Date(d.ready).toISOString() : null,
      metadata: { vercel_deployment_id: d.id, account: SLOT },
    }];
  });
  for (const batch of chunks(records, 25)) {
    const { error } = await admin.from("deployments").upsert(batch, { onConflict: "project_id,provider,external_id" });
    if (error) throw error;
  }

  await recordAccount(ownerId, "vercel", user.id, user.username, {
    source: "env-token",
    team_id: process.env.VERCEL_TEAM_ID_2 ?? null,
    projects: projects.length,
  });
  return projects.length;
}
