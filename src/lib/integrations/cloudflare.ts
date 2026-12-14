import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";

type ProjectInsert = Database["public"]["Tables"]["projects"]["Insert"];
type ProjectUpdate = Database["public"]["Tables"]["projects"]["Update"];
type DeploymentInsert = Database["public"]["Tables"]["deployments"]["Insert"];

/** Env vars (values live in Vercel env only, never in code or chat):
 *  CLOUDFLARE_API_TOKEN   required, a read-only API token with "Cloudflare Pages: Read" and "Account Settings: Read"
 *  CLOUDFLARE_ACCOUNT_ID  optional, picked automatically when the token sees exactly one account */
export function cloudflareConfigured() {
  return Boolean(process.env.CLOUDFLARE_API_TOKEN?.trim());
}

export type CloudflarePagesProject = {
  id: string;
  name: string;
  subdomain: string;
  domains?: string[];
  production_branch?: string;
  created_on?: string;
  source?: { type?: string; config?: { owner?: string; repo_name?: string } } | null;
  latest_deployment?: CloudflareDeployment | null;
};

export type CloudflareDeployment = {
  id: string;
  url?: string;
  environment?: "production" | "preview";
  created_on?: string;
  modified_on?: string;
  deployment_trigger?: { metadata?: { branch?: string; commit_hash?: string; commit_message?: string } };
  latest_stage?: { name?: string; status?: string; ended_on?: string | null };
};

type CfEnvelope<T> = { success: boolean; result: T; errors?: Array<{ message: string }>; result_info?: { total_pages?: number } };

async function cfRequest<T>(path: string, params: Record<string, string | number> = {}) {
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!token) throw new Error("CLOUDFLARE_API_TOKEN is not configured.");
  const url = new URL(`https://api.cloudflare.com/client/v4${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  const response = await fetch(url, {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(response.status === 401 || response.status === 403 ? "Cloudflare authorization expired." : `Cloudflare API request failed (${response.status}).`);
  }
  const body = (await response.json()) as CfEnvelope<T>;
  if (!body.success) throw new Error("Cloudflare API request was not successful.");
  return body;
}

export async function fetchCloudflareAccount() {
  const configured = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const { result } = await cfRequest<Array<{ id: string; name: string }>>("/accounts", { per_page: 50 });
  if (configured) {
    const match = result.find((account) => account.id === configured);
    if (!match) throw new Error("CLOUDFLARE_ACCOUNT_ID is not visible to this token.");
    return match;
  }
  if (result.length !== 1) throw new Error("Set CLOUDFLARE_ACCOUNT_ID: the token sees zero or several accounts.");
  return result[0];
}

export async function fetchCloudflarePagesProjects(accountId: string) {
  const projects: CloudflarePagesProject[] = [];
  for (let page = 1; page <= 20; page += 1) {
    const body = await cfRequest<CloudflarePagesProject[]>(`/accounts/${accountId}/pages/projects`, { per_page: 10, page });
    projects.push(...body.result);
    if (page >= (body.result_info?.total_pages ?? 1)) break;
  }
  return projects;
}

function mapDeploymentState(stage?: { name?: string; status?: string }): DeploymentInsert["state"] {
  switch (stage?.status) {
    case "success": return "ready";
    case "failure": return "error";
    case "canceled": return "canceled";
    case "active": return stage?.name === "queued" ? "queued" : "building";
    default: return "queued";
  }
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

function pagesUrl(project: CloudflarePagesProject) {
  const host = project.domains?.[0] ?? `${project.subdomain}`;
  return host.startsWith("http") ? host : `https://${host}`;
}

/** Syncs Cloudflare Pages projects and their latest deployment into projects/deployments. */
export async function syncCloudflareForOwner(ownerId: string) {
  const account = await fetchCloudflareAccount();
  const pages = await fetchCloudflarePagesProjects(account.id);

  const admin = createAdminClient();
  const { data: existing, error: existingError } = await admin
    .from("projects")
    .select("id, slug, github_full_name, production_url")
    .eq("owner_id", ownerId);
  if (existingError) throw existingError;
  const rows = existing ?? [];
  const byGitHub = new Map(rows.filter((r) => r.github_full_name).map((r) => [r.github_full_name?.toLowerCase(), r]));
  const byUrl = new Map(rows.filter((r) => r.production_url).map((r) => [r.production_url?.replace(/\/$/, "").toLowerCase(), r]));
  const nextSlug = makeSlugFactory(new Set(rows.map((r) => r.slug)));
  const localIds = new Map<string, string>();
  const updates: Array<{ id: string; payload: ProjectUpdate }> = [];
  const inserts: Array<{ cfId: string; row: ProjectInsert }> = [];

  for (const project of pages) {
    const url = pagesUrl(project);
    const gh = project.source?.config?.owner && project.source.config.repo_name
      ? `${project.source.config.owner}/${project.source.config.repo_name}`.toLowerCase()
      : null;
    // Match by linked GitHub repo or by URL only. Never by bare name.
    const current = (gh ? byGitHub.get(gh) : undefined) ?? byUrl.get(url.replace(/\/$/, "").toLowerCase());
    if (current?.id) {
      updates.push({
        id: current.id,
        payload: {
          production_url: current.production_url ?? url,
          framework: "cloudflare-pages",
          last_deployed_at: project.latest_deployment?.created_on ?? null,
        },
      });
      localIds.set(project.id, current.id);
    } else {
      inserts.push({
        cfId: project.id,
        row: {
          owner_id: ownerId,
          slug: nextSlug(project.name),
          name: project.name,
          description: `Cloudflare Pages project ${project.name}`,
          health_status: "unknown",
          status: "active",
          production_url: url,
          framework: "cloudflare-pages",
          default_branch: project.production_branch ?? null,
          repository_url: gh ? `https://github.com/${gh}` : null,
          github_full_name: gh,
          last_deployed_at: project.latest_deployment?.created_on ?? null,
        },
      });
    }
  }

  for (const batch of chunks(updates, 10)) {
    const results = await Promise.all(batch.map(({ id, payload }) => admin.from("projects").update(payload).eq("id", id).eq("owner_id", ownerId)));
    for (const r of results) if (r.error) throw r.error;
  }
  for (const item of inserts) {
    const { data, error } = await admin.from("projects").insert(item.row).select("id").single();
    if (error) throw error;
    localIds.set(item.cfId, data.id);
  }

  const deployments: DeploymentInsert[] = pages.flatMap((project) => {
    const deployment = project.latest_deployment;
    const projectId = localIds.get(project.id);
    if (!deployment || !projectId) return [];
    const meta = deployment.deployment_trigger?.metadata;
    return [{
      project_id: projectId,
      provider: "cloudflare" as const,
      external_id: deployment.id,
      url: deployment.url ?? null,
      state: mapDeploymentState(deployment.latest_stage),
      target: deployment.environment ?? null,
      commit_sha: meta?.commit_hash ?? null,
      commit_message: meta?.commit_message ?? null,
      branch: meta?.branch ?? null,
      created_at: deployment.created_on ?? new Date().toISOString(),
      deployed_at: deployment.latest_stage?.ended_on ?? null,
      metadata: { cloudflare_project: project.name },
    }];
  });
  for (const batch of chunks(deployments, 25)) {
    const { error } = await admin.from("deployments").upsert(batch, { onConflict: "project_id,provider,external_id" });
    if (error) throw error;
  }

  const { error: integrationError } = await admin.from("integrations").upsert(
    {
      owner_id: ownerId,
      provider: "cloudflare",
      account_id: account.id,
      account_login: account.name,
      scopes: ["pages:read", "account:read"],
      status: "connected",
      last_synced_at: new Date().toISOString(),
      metadata: { source: "cloudflare-api", projects: pages.length },
    },
    { onConflict: "owner_id,provider" },
  );
  if (integrationError) throw integrationError;
  return pages.length;
}
