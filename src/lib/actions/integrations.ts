"use server";

import { revalidatePath } from "next/cache";
import { getAuthenticatedUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  fetchGitHubProfile,
  fetchGitHubRepositories,
  getGitHubToken,
} from "@/lib/integrations/github";
import {
  fetchRecentVercelDeployments,
  fetchVercelProjects,
  fetchVercelUser,
  redeployVercelDeployment,
  vercelProductionUrl,
} from "@/lib/integrations/vercel";
import { slugify } from "@/lib/utils";
import type { Database } from "@/lib/supabase/types";

type ProjectInsert = Database["public"]["Tables"]["projects"]["Insert"];
type ProjectUpdate = Database["public"]["Tables"]["projects"]["Update"];
type DeploymentInsert = Database["public"]["Tables"]["deployments"]["Insert"];

export type IntegrationActionState = {
  status: "idle" | "success" | "error";
  errorCode?: "not_configured" | "authorization_required" | "sync_failed";
  count?: number;
};

function normalizeHttpUrl(value: string | null | undefined) {
  if (!value) return null;
  const trimmed = value.trim();
  return /^https?:\/\/[^\s]+$/i.test(trimmed) ? trimmed : null;
}

function makeSlugFactory(usedSlugs: Set<string>) {
  return (name: string) => {
    const base = slugify(name) || "project";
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

function chunks<T>(items: T[], size: number) {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

function mapDeploymentState(state: string): DeploymentInsert["state"] {
  switch (state) {
    case "QUEUED":
      return "queued";
    case "BUILDING":
      return "building";
    case "READY":
      return "ready";
    case "ERROR":
      return "error";
    default:
      return "canceled";
  }
}

export async function connectGitHub(): Promise<IntegrationActionState> {
  const { user } = await getAuthenticatedUser();

  try {
    const token = await getGitHubToken();
    const profile = await fetchGitHubProfile(token);
    const admin = createAdminClient();
    const { error } = await admin.from("integrations").upsert(
      {
        owner_id: user.id,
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
    if (error) throw error;

    revalidatePath("/dashboard/integrations");
    return { status: "success" };
  } catch {
    return { status: "error", errorCode: "authorization_required" };
  }
}

export async function syncGitHub(): Promise<IntegrationActionState> {
  const { user } = await getAuthenticatedUser();

  try {
    const token = await getGitHubToken();
    const [profile, repositories] = await Promise.all([
      fetchGitHubProfile(token),
      fetchGitHubRepositories(token),
    ]);
    const admin = createAdminClient();
    const { data: existing, error: existingError } = await admin
      .from("projects")
      .select("id, slug, github_repo_id, repository_url")
      .eq("owner_id", user.id);
    if (existingError) throw existingError;

    const rows = existing ?? [];
    const byRepoId = new Map(rows.filter((row) => row.github_repo_id !== null).map((row) => [row.github_repo_id, row]));
    const byUrl = new Map(rows.filter((row) => row.repository_url).map((row) => [row.repository_url, row]));
    const usedSlugs = new Set(rows.map((row) => row.slug));
    const nextSlug = makeSlugFactory(usedSlugs);
    const updates: Array<{ id: string; payload: ProjectUpdate }> = [];
    const inserts: ProjectInsert[] = [];

    for (const repository of repositories) {
      const current = byRepoId.get(repository.id) ?? byUrl.get(repository.html_url);
      const payload: ProjectUpdate = {
        name: repository.name,
        description: repository.description,
        repository_url: repository.html_url,
        github_repo_id: repository.id,
        github_full_name: repository.full_name,
        default_branch: repository.default_branch,
        primary_language: repository.language,
        topics: repository.topics ?? [],
        production_url: normalizeHttpUrl(repository.homepage),
      };

      if (current?.id) {
        updates.push({ id: current.id, payload });
        byRepoId.set(repository.id, current);
        byUrl.set(repository.html_url, current);
      } else {
        inserts.push({
          owner_id: user.id,
          slug: nextSlug(repository.name),
          health_status: "unknown",
          status: repository.archived ? "paused" : "development",
          ...payload,
          name: repository.name,
        });
      }
    }

    for (const batch of chunks(updates, 10)) {
      const results = await Promise.all(
        batch.map(({ id, payload }) => admin.from("projects").update(payload).eq("id", id).eq("owner_id", user.id)),
      );
      for (const result of results) if (result.error) throw result.error;
    }

    for (const batch of chunks(inserts, 10)) {
      const { error } = await admin.from("projects").insert(batch);
      if (error) throw error;
    }

    const { error: integrationError } = await admin.from("integrations").upsert(
      {
        owner_id: user.id,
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
    if (integrationError) throw integrationError;

    await admin.from("notifications").insert({
      user_id: user.id,
      type: "github",
      severity: "info",
      title: "GitHub synchronization completed",
      message: `${repositories.length} repositories were synchronized from @${profile.login}.`,
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/projects");
    revalidatePath("/dashboard/integrations");
    return { status: "success", count: repositories.length };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return {
      status: "error",
      errorCode: message.includes("authorization") ? "authorization_required" : "sync_failed",
    };
  }
}

export async function connectVercel(): Promise<IntegrationActionState> {
  const { user } = await getAuthenticatedUser();

  try {
    const profile = await fetchVercelUser();
    const admin = createAdminClient();
    const { error } = await admin.from("integrations").upsert(
      {
        owner_id: user.id,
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
    if (error) throw error;

    revalidatePath("/dashboard/integrations");
    return { status: "success" };
  } catch {
    return { status: "error", errorCode: "not_configured" };
  }
}

export async function syncVercel(): Promise<IntegrationActionState> {
  const { user } = await getAuthenticatedUser();

  try {
    const [profile, projects] = await Promise.all([fetchVercelUser(), fetchVercelProjects()]);
    const admin = createAdminClient();
    const { data: existing, error: existingError } = await admin
      .from("projects")
      .select("id, name, slug, vercel_project_id, github_full_name, repository_url, production_url")
      .eq("owner_id", user.id)
      .order("updated_at", { ascending: false });
    if (existingError) throw existingError;

    const rows = existing ?? [];
    const byVercelId = new Map(rows.filter((row) => row.vercel_project_id).map((row) => [row.vercel_project_id, row]));
    const byGitHub = new Map(rows.filter((row) => row.github_full_name).map((row) => [row.github_full_name, row]));
    const byName = new Map(rows.map((row) => [row.name, row]));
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
        byVercelId.set(project.id, current);
        byName.set(project.name, current);
      } else {
        inserts.push({
          owner_id: user.id,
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
      const results = await Promise.all(
        batch.map(({ id, payload }) => admin.from("projects").update(payload).eq("id", id).eq("owner_id", user.id)),
      );
      for (const result of results) if (result.error) throw result.error;
    }

    for (const batch of chunks(inserts, 10)) {
      const { data, error } = await admin.from("projects").insert(batch).select("id, name, vercel_project_id");
      if (error) throw error;
      for (const row of data ?? []) {
        if (row.vercel_project_id) projectIds.set(row.vercel_project_id, row.id);
      }
    }

    const recentDeployments = await fetchRecentVercelDeployments(100);
    const deploymentRecords: DeploymentInsert[] = recentDeployments.flatMap((deployment) => {
      const localProjectId = projectIds.get(deployment.projectId);
      if (!localProjectId) return [];
      return [
        {
          project_id: localProjectId,
          provider: "vercel" as const,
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
        },
      ];
    });

    for (const batch of chunks(deploymentRecords, 25)) {
      const { error } = await admin
        .from("deployments")
        .upsert(batch, { onConflict: "project_id,provider,external_id" });
      if (error) throw error;
    }

    const { error: integrationError } = await admin.from("integrations").upsert(
      {
        owner_id: user.id,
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
    if (integrationError) throw integrationError;

    await admin.from("notifications").insert({
      user_id: user.id,
      type: "deployment",
      severity: "info",
      title: "Vercel synchronization completed",
      message: `${projects.length} projects and ${deploymentRecords.length} deployments were synchronized.`,
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/projects");
    revalidatePath("/dashboard/integrations");
    return { status: "success", count: projects.length };
  } catch (error) {
    console.error("Vercel synchronization failed", error instanceof Error ? error.message : error);
    return { status: "error", errorCode: "sync_failed" };
  }
}

export async function disconnectIntegration(provider: "github" | "vercel") {
  const { user } = await getAuthenticatedUser();
  const admin = createAdminClient();
  await admin
    .from("integrations")
    .update({
      status: "disconnected",
      account_id: null,
      account_login: null,
      last_synced_at: null,
    })
    .eq("owner_id", user.id)
    .eq("provider", provider);
  revalidatePath("/dashboard/integrations");
}

export async function redeployProjectDeployment(projectId: string, deploymentId: string) {
  const { user } = await getAuthenticatedUser();
  const supabase = await createClient();
  const [{ data: project }, { data: deployment }] = await Promise.all([
    supabase.from("projects").select("id, name, vercel_project_name").eq("id", projectId).eq("owner_id", user.id).maybeSingle(),
    supabase.from("deployments").select("*").eq("id", deploymentId).eq("project_id", projectId).maybeSingle(),
  ]);
  if (!project?.vercel_project_name || !deployment) return { ok: false, error: "not_found" };

  const metadata = deployment.metadata as { vercel_deployment_id?: string };
  const vercelDeploymentId = metadata.vercel_deployment_id ?? deployment.external_id;
  if (!vercelDeploymentId) return { ok: false, error: "not_found" };

  try {
    const result = await redeployVercelDeployment({
      projectName: project.vercel_project_name,
      deploymentId: vercelDeploymentId,
      target: deployment.target === "production" ? "production" : "preview",
    });
    const admin = createAdminClient();
    await admin.from("deployments").insert({
      project_id: project.id,
      provider: "vercel",
      external_id: result.id,
      url: result.url ? `https://${result.url}` : null,
      state: "queued",
      target: deployment.target,
      branch: deployment.branch,
      commit_sha: deployment.commit_sha,
      commit_message: deployment.commit_message,
      metadata: { vercel_deployment_id: result.id, redeployed_from: deployment.id },
    });
    await admin.from("project_activity").insert({
      project_id: project.id,
      actor_id: user.id,
      action: "deployment.redeploy_requested",
      description: `Redeployment requested for ${project.name}`,
    });
    revalidatePath(`/dashboard/projects/${projectId}`);
    revalidatePath("/dashboard/deployments");
    return { ok: true, deploymentId: result.id };
  } catch {
    return { ok: false, error: "redeploy_failed" };
  }
}
