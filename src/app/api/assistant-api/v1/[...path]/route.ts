import { authenticateAssistant, tokenHasScope } from "@/lib/assistant/auth";
import { requestAssistantAction } from "@/lib/assistant/actions";
import {
  getAssistantActivity,
  getAssistantDeployment,
  getAssistantDuplicates,
  getAssistantIntegrations,
  getAssistantMonitoring,
  getAssistantNotifications,
  getAssistantProject,
  getAssistantSummary,
  listAssistantDeployments,
  listAssistantProjects,
} from "@/lib/assistant/data";
import { apiError, apiOk, writeAssistantAudit } from "@/lib/assistant/http";
import { getOpenApiDocument, renderAssistantDocs } from "@/lib/assistant/openapi";
import type { ProjectStatus } from "@/lib/supabase/types";

export const runtime = "nodejs";
export const maxDuration = 300;

const projectStatuses: ProjectStatus[] = ["active", "development", "paused", "offline", "archived"];

function parseLimit(value: string | null, fallback: number, max: number) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(1, parsed)) : fallback;
}

function parsePage(value: string | null) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? Math.max(1, parsed) : 1;
}

export async function GET(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const route = path.join("/");

  if (route === "openapi.json") return Response.json(getOpenApiDocument());
  if (route === "docs") return new Response(renderAssistantDocs(), { headers: { "Content-Type": "text/html; charset=utf-8" } });

  const auth = await authenticateAssistant(request.headers.get("authorization"));
  if (!auth.ok) return apiError(auth.error, auth.status);
  const { token } = auth;

  if (!tokenHasScope(token, "read")) {
    await writeAssistantAudit({ tokenId: token.id, ownerId: token.owner_id, action: `GET ${route}`, result: "denied" });
    return apiError("insufficient_scope", 403);
  }

  try {
    const url = new URL(request.url);
    let data: unknown;

    if (route === "me") {
      data = {
        token: { id: token.id, name: token.name, prefix: token.token_prefix, scopes: token.scopes },
        workspace: await getAssistantSummary(token.owner_id),
        apiVersion: "1.0.0",
        serverTime: new Date().toISOString(),
      };
    } else if (route === "summary") {
      data = await getAssistantSummary(token.owner_id);
    } else if (route === "projects") {
      const rawStatus = url.searchParams.get("status") ?? undefined;
      const status = projectStatuses.includes(rawStatus as ProjectStatus) ? rawStatus as ProjectStatus : undefined;
      const environment = url.searchParams.get("environment") ?? undefined;
      data = await listAssistantProjects({
        ownerId: token.owner_id,
        status,
        environment: environment === "production" || environment === "development" ? environment : undefined,
        q: url.searchParams.get("q") ?? undefined,
        page: parsePage(url.searchParams.get("page")),
        limit: parseLimit(url.searchParams.get("limit"), 24, 100),
      });
    } else if (route === "projects/duplicates") {
      data = await getAssistantDuplicates(token.owner_id);
    } else if (path.length === 2 && path[0] === "projects") {
      data = await getAssistantProject(token.owner_id, path[1]);
      if (!data) return apiError("not_found", 404);
    } else if (route === "deployments") {
      data = await listAssistantDeployments({
        ownerId: token.owner_id,
        projectId: url.searchParams.get("project") ?? undefined,
        state: url.searchParams.get("state") ?? undefined,
        limit: parseLimit(url.searchParams.get("limit"), 50, 100),
      });
    } else if (path.length === 2 && path[0] === "deployments") {
      data = await getAssistantDeployment(token.owner_id, path[1]);
      if (!data) return apiError("not_found", 404);
    } else if (route === "monitoring") {
      data = await getAssistantMonitoring(token.owner_id);
    } else if (route === "integrations") {
      data = await getAssistantIntegrations(token.owner_id);
    } else if (route === "notifications") {
      data = await getAssistantNotifications(token.owner_id);
    } else if (route === "activity") {
      data = await getAssistantActivity(token.owner_id);
    } else if (path.length === 2 && path[0] === "actions") {
      const admin = await import("@/lib/supabase/admin").then((module) => module.createAdminClient());
      const { data: pending, error } = await admin
        .from("assistant_pending_actions")
        .select("id, action, params, reason, status, requested_at, expires_at, decided_at, result")
        .eq("id", path[1])
        .eq("token_id", token.id)
        .eq("owner_id", token.owner_id)
        .maybeSingle();
      if (error) throw error;
      if (!pending) return apiError("not_found", 404);
      data = pending;
    } else {
      await writeAssistantAudit({ tokenId: token.id, ownerId: token.owner_id, action: `GET ${route}`, result: "denied" });
      return apiError("not_found", 404);
    }

    await writeAssistantAudit({ tokenId: token.id, ownerId: token.owner_id, action: `GET ${route}`, result: "ok" });
    return apiOk(data);
  } catch (error) {
    await writeAssistantAudit({ tokenId: token.id, ownerId: token.owner_id, action: `GET ${route}`, result: "error" });
    console.error("Assistant API read failed", error instanceof Error ? error.message : error);
    return apiError("internal_error", 500);
  }
}

export async function POST(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const route = path.join("/");
  if (route !== "actions") return apiError("not_found", 404);

  const auth = await authenticateAssistant(request.headers.get("authorization"));
  if (!auth.ok) return apiError(auth.error, auth.status);
  const { token } = auth;

  if (!tokenHasScope(token, "actions:request")) {
    await writeAssistantAudit({ tokenId: token.id, ownerId: token.owner_id, action: "POST /actions", result: "denied" });
    return apiError("insufficient_scope", 403);
  }

  try {
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > 32_768) return apiError("payload_too_large", 413);
    const body = await request.json();
    const result = await requestAssistantAction(token, body);
    if (!result.ok) return apiError(result.error, result.status);
    return apiOk(result, result.status === "pending_approval" ? 202 : 200);
  } catch (error) {
    await writeAssistantAudit({ tokenId: token.id, ownerId: token.owner_id, action: "POST /actions", result: "error" });
    console.error("Assistant API action failed", error instanceof Error ? error.message : error);
    return apiError("action_failed", 500);
  }
}
