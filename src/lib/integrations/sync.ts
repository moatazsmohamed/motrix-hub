import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { findProjectForRepository } from "./match";
import type { Database } from "@/lib/supabase/types";
import {
  fetchGitHubProfile,
  fetchGitHubRepositories,
  getGitHubToken,
} from "./github";
import {
  fetchRecentVercelDeployments,
  fetchVercelProjects,
  fetchVercelUser,
  vercelProductionUrl,
} from "./vercel";

type ProjectInsert = Database["public"]["Tables"]["projects"]["Insert"];
type ProjectUpdate = Database["public"]["Tables"]["projects"]["Update"];
type DeploymentInsert = Database["public"]["Tables"]["deployments"]["Insert"];

function chunks<T>(items: T[], size: number) {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) result.push(items.slice(index, index + size));
  return result;
}

function makeSlugFactory(usedSlugs: Set<string>) {
  return (name: string) => {
    const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "project";
    let slug = base;
    let suffix = 2;
    while (usedSlugs.has(slug)) {
      slug = `${base}-${suffix}`;
      suffix += 1;
    }
    usedSlugs.add(slug);
    return slug;
  };
}

function normalizeHttpUrl(value: string | null | undefined) {
  if (!value) return null;
  const trimmed = value.trim();
  return /^https?:\/\/[^\s]+$/i.test(trimmed) ? trimmed : null;
}

function mapDeploymentState(state: string): DeploymentInsert["state"] {
  switch (state) {
    case "QUEUED": return "queued";
    case "BUILDING": return "building";
    case "READY": return "ready";
    case "ERROR": return "error";
    default: return "canceled";
  }
}

export async function syncGitHubForOwner(ownerId: string) {
  const token = await getGitHubToken();
  const [profile, repositories] = await Promise.all([fetchGitHubProfile(token), fetchGitHubRepositories(token)]);
  const admin = createAdminClient();
  const { data: existing, error: existingError } = await admin
    .from("projects")
    .select("id, name, slug, status, github_repo_id, github_full_name, repository_url, vercel_project_name, production_url")
    .eq("owner_id", ownerId);
  if (existingError) throw existingError;

  const rows = existing ?? [];
  const claimed = new Set<string>();
  const usedSlugs = new Set(rows.map((row) => row.slug));
  const nextSlug = makeSlugFactory(usedSlugs);
  const updates: Array<{ id: string; payload: ProjectUpdate }> = [];
  const inserts: ProjectInsert[] = [];

  for (const repository of repositories) {
    const current = findProjectForRepository(rows, repository, claimed);
    if (current) claimed.add(current.id);
    const payload: ProjectUpdate = {
      name: repository.name,
      description: repository.description,
      repository_url: repository.html_url,
      github_repo_id: repository.id,
      github_full_name: repository.full_name,
      default_branch: repository.default_branch,
      primary_language: repository.language,
      topics: repository.topics ?? [],
      production_url: normalizeHttpUrl(repository.homepage) ?? current?.production_url ?? null,
    };
    if (current?.id) {
      updates.push({ id: current.id, payload });
    } else {
      inserts.push({
        owner_id: ownerId,
        slug: nextSlug(repository.name),
        health_status: "unknown",
        status: repository.archived ? "paused" : "development",
        ...payload,
        name: repository.name,
      });
    }
  }

  for (const batch of chunks(updates, 10)) {
    const results = await Promise.all(batch.map(({ id, payload }) => admin.from("projects").update(payload).eq("id", id).eq("owner_id", ownerId)));
    for (const result of results) if (result.error) throw result.error;
  }
  for (const batch of chunks(inserts, 10)) {
    const { error } = await admin.from("projects").insert(batch);
    if (error) throw error;
  }

  await admin.from("integrations").upsert(
    {
      owner_id: ownerId,
      provider: "github",
      account_id: String(profile.id),
      account_login: profile.login,
      scopes: ["repositories", "profile", "email"],
      status: "connected",
      last_synced_at: new Date().toISOString(),
      metadata: { connector_uid: process.env.GITHUB_CONNECTOR_UID ?? null, source: "vercel-connect" },
    },
    { onConflict: "owner_id,provider" },
  );
  await admin.from("notifications").insert({
    user_id: ownerId,
    type: "github",
    severity: "info",
    title: "GitHub synchronization completed",
    message: `${repositories.length} repositories were synchronized from @${profile.login}.`,
  });
  return repositories.length;
}

export async function syncVercelForOwner(ownerId: string) {
  const [profile, projects] = await Promise.all([fetchVercelUser(), fetchVercelProjects()]);
  const admin = createAdminClient();
  const { data: existing, error: existingError } = await admin
    .from("projects")
    .select("id, name, slug, status, vercel_project_id, github_full_name, repository_url, production_url")
    .eq("owner_id", ownerId)
    .order("updated_at", { ascending: false });
  if (existingError) throw existingError;

  const rows = existing ?? [];
  const byVercelId = new Map(rows.filter((row) => row.vercel_project_id).map((row) => [row.vercel_project_id, row]));
  const byGitHub = new Map(rows.filter((row) => row.github_full_name).map((row) => [row.github_full_name, row]));
  const byName = new Map(
    rows
      .filter((row) => row.status !== "archived" && (!row.vercel_project_id))
      .map((row) => [row.name, row]),
  );
  const usedSlugs = new Set(rows.map((row) => row.slug));
  const nextSlug = makeSlugFactory(usedSlugs);
  const projectIds = new Map<string, string>();
  const updates: Array<{ id: string; payload: ProjectUpdate }> = [];
  const inserts: ProjectInsert[] = [];

  for (const project of projects) {
    const githubFullName = project.link?.org && project.link?.repo ? `${project.link.org}/${project.link.repo}` : null;
    const current = byVercelId.get(project.id) ?? (githubFullName ? byGitHub.get(githubFullName) : undefined) ?? byName.get(project.name);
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
        description: `Vercel project ${project.name}`,
        health_status: "unknown",
        status: productionUrl ? "active" : "development",
        ...payload,
        name: project.name,
      });
    }
  }

  for (const batch of chunks(updates, 10)) {
    const results = await Promise.all(batch.map(({ id, payload }) => admin.from("projects").update(payload).eq("id", id).eq("owner_id", ownerId)));
    for (const result of results) if (result.error) throw result.error;
  }
  for (const batch of chunks(inserts, 10)) {
    const { data, error } = await admin.from("projects").insert(batch).select("id, vercel_project_id");
    if (error) throw error;
    for (const row of data ?? []) if (row.vercel_project_id) projectIds.set(row.vercel_project_id, row.id);
  }

  const recentDeployments = await fetchRecentVercelDeployments(100);
  const deploymentRecords: DeploymentInsert[] = recentDeployments.flatMap((deployment) => {
    const localProjectId = projectIds.get(deployment.projectId);
    if (!localProjectId) return [];
    return [{
      project_id: localProjectId,
      provider: "vercel",
      external_id: deployment.uid || deployment.id,
      url: `https://${deployment.url}`,
      state: mapDeploymentState(deployment.state),
      target: deployment.target,
      branch: deployment.meta?.githubCommitRef ?? null,
      commit_sha: deployment.meta?.githubCommitSha ?? null,
      commit_message: deployment.meta?.githubCommitMessage ?? null,
      build_time_ms: deployment.buildingTime ?? null,
      created_at: new Date(deployment.created).toISOString(),
      deployed_at: deployment.ready ? new Date(deployment.ready).toISOString() : null,
      metadata: { vercel_deployment_id: deployment.id },
    }];
  });
  for (const batch of chunks(deploymentRecords, 25)) {
    const { error } = await admin.from("deployments").upsert(batch, { onConflict: "project_id,provider,external_id" });
    if (error) throw error;
  }

  await admin.from("integrations").upsert(
    {
      owner_id: ownerId,
      provider: "vercel",
      account_id: profile.id,
      account_login: profile.username,
      scopes: ["projects:read", "deployments:read"],
      status: "connected",
      last_synced_at: new Date().toISOString(),
      metadata: { team_id: process.env.VERCEL_TEAM_ID ?? null, source: "vercel-api" },
    },
    { onConflict: "owner_id,provider" },
  );
  await admin.from("notifications").insert({
    user_id: ownerId,
    type: "deployment",
    severity: "info",
    title: "Vercel synchronization completed",
    message: `${projects.length} projects and ${deploymentRecords.length} deployments were synchronized.`,
  });
  return projects.length;
}
