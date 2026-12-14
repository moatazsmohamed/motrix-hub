import "server-only";

import { z } from "zod";
import { assertActionApproved, requiresHumanApproval } from "@/lib/ai/policy";
import type { AssistantAction, AssistantActionType } from "@/lib/ai/types";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/types";
import { runMonitoring } from "@/lib/monitoring/engine";
import { syncGitHubForOwner, syncVercelForOwner } from "@/lib/integrations/sync";
import { redeployVercelDeployment } from "@/lib/integrations/vercel";
import { syncCloudflareForOwner } from "@/lib/integrations/cloudflare";
import { secondaryConfigured, syncSecondaryGitHub, syncSecondaryVercel } from "@/lib/integrations/secondary";
import { getActionDefinition, hasScope, sanitizeActionParams } from "./scopes";
import { writeAssistantAudit } from "./http";
import { redactSecretText } from "./redact";
import { getPendingDecision } from "./approval-state";
import { isBulkApprovableAction } from "./bulk";

type AssistantToken = Database["public"]["Tables"]["assistant_tokens"]["Row"];

const requestSchema = z.object({
  action: z.string().min(1).max(120),
  params: z.record(z.string(), z.unknown()).optional(),
  reason: z.string().trim().min(1).max(1000),
});

function objectParams(params: Json | undefined) {
  return params && typeof params === "object" && !Array.isArray(params)
    ? (params as Record<string, unknown>)
    : {};
}

function stringParam(params: Record<string, unknown>, key: string) {
  const value = params[key];
  if (typeof value !== "string" || !value.trim()) throw new Error(`Missing ${key}`);
  return value.trim();
}

function numberParam(params: Record<string, unknown>, key: string, fallback?: number) {
  const value = params[key];
  if (value === undefined && fallback !== undefined) return fallback;
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`Invalid ${key}`);
  return parsed;
}

function boolParam(params: Record<string, unknown>, key: string, fallback: boolean) {
  const value = params[key];
  return typeof value === "boolean" ? value : fallback;
}

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error && typeof (error as { message: unknown }).message === "string") {
    return (error as { message: string }).message.slice(0, 300);
  }
  return "Action failed";
}

async function executeSafeAction(action: AssistantAction, token: AssistantToken): Promise<unknown> {
  const params = objectParams(action.params);
  const admin = createAdminClient();

  switch (action.type) {
    case "project.update_notes": {
      const projectId = stringParam(params, "projectId");
      const notes = stringParam(params, "notes").slice(0, 2000);
      const { error } = await admin.from("projects").update({ description: notes }).eq("id", projectId).eq("owner_id", token.owner_id);
      if (error) throw error;
      return { projectId, updated: true };
    }
    case "project.add_tag": {
      const projectId = stringParam(params, "projectId");
      const tag = stringParam(params, "tag").toLowerCase().slice(0, 50);
      const { data: project, error: readError } = await admin.from("projects").select("topics").eq("id", projectId).eq("owner_id", token.owner_id).single();
      if (readError || !project) throw new Error("Project not found");
      const topics = [...new Set([...project.topics, tag])].slice(0, 20);
      const { error } = await admin.from("projects").update({ topics }).eq("id", projectId).eq("owner_id", token.owner_id);
      if (error) throw error;
      return { projectId, tag };
    }
    case "notification.mark_read": {
      const notificationId = stringParam(params, "notificationId");
      const { error } = await admin.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", notificationId).eq("user_id", token.owner_id);
      if (error) throw error;
      return { notificationId, read: true };
    }
    case "monitoring.run_check": {
      const projectId = stringParam(params, "projectId");
      return runMonitoring({ source: "manual", ownerId: token.owner_id, projectId, force: true });
    }
    case "integration.request_sync": {
      const provider = stringParam(params, "provider");
      // The second account (env-token based) is synced right after the first. A failure there never fails the first sync (retry preview).
      const configured = secondaryConfigured();
      if (provider === "github") {
        const synced = await syncGitHubForOwner(token.owner_id);
        let secondary: number | { error: string } | null = null;
        if (configured.github) {
          try { secondary = await syncSecondaryGitHub(token.owner_id); } catch { secondary = { error: "sync_failed" }; }
        }
        return { provider, synced, secondary };
      }
      if (provider === "vercel") {
        const synced = await syncVercelForOwner(token.owner_id);
        let secondary: number | { error: string } | null = null;
        if (configured.vercel) {
          try { secondary = await syncSecondaryVercel(token.owner_id); } catch { secondary = { error: "sync_failed" }; }
        }
        return { provider, synced, secondary };
      }
      if (provider === "cloudflare") return { provider, synced: await syncCloudflareForOwner(token.owner_id) };
      throw new Error("Unsupported provider");
    }
    default:
      throw new Error("Unsupported safe action");
  }
}

async function executeApprovedAction(action: AssistantAction, ownerId: string): Promise<Json> {
  assertActionApproved(action, true);
  const params = objectParams(action.params);
  const admin = createAdminClient();

  switch (action.type) {
    case "project.archive":
    case "archive_project": {
      const projectId = stringParam(params, "projectId");
      const { error } = await admin.from("projects").update({ status: "archived" }).eq("id", projectId).eq("owner_id", ownerId);
      if (error) throw error;
      return { projectId, archived: true };
    }
    case "project.link_repo": {
      const githubProjectId = stringParam(params, "githubProjectId");
      const vercelProjectId = stringParam(params, "vercelProjectId");
      if (githubProjectId === vercelProjectId) throw new Error("Both ids point to the same project");
      const [{ data: githubProject, error: githubError }, { data: vercelProject, error: vercelError }] = await Promise.all([
        admin.from("projects").select("*").eq("id", githubProjectId).eq("owner_id", ownerId).maybeSingle(),
        admin.from("projects").select("*").eq("id", vercelProjectId).eq("owner_id", ownerId).maybeSingle(),
      ]);
      if (githubError || vercelError || !githubProject || !vercelProject) throw new Error("Project pair not found");
      if (!githubProject.github_repo_id || !vercelProject.vercel_project_id) throw new Error("Projects are not linkable");

      // The Vercel project is the canonical one: it keeps its slug, deployments and health history.
      // The repository moves onto it and the GitHub-only copy is archived (never deleted).
      // The repo fields are released first because github_repo_id is unique per owner.
      const { error: releaseError } = await admin.from("projects").update({
        github_repo_id: null,
        github_full_name: null,
        repository_url: null,
        status: "archived",
      }).eq("id", githubProjectId).eq("owner_id", ownerId);
      if (releaseError) throw releaseError;

      const genericDescription = !vercelProject.description || vercelProject.description.startsWith("Vercel project");
      const { error: linkError } = await admin.from("projects").update({
        github_repo_id: githubProject.github_repo_id,
        github_full_name: githubProject.github_full_name,
        repository_url: githubProject.repository_url,
        default_branch: githubProject.default_branch ?? vercelProject.default_branch,
        primary_language: githubProject.primary_language ?? vercelProject.primary_language,
        topics: [...new Set([...(vercelProject.topics ?? []), ...(githubProject.topics ?? [])])].slice(0, 20),
        description: genericDescription ? githubProject.description ?? vercelProject.description : vercelProject.description,
        production_url: vercelProject.production_url ?? githubProject.production_url,
      }).eq("id", vercelProjectId).eq("owner_id", ownerId);
      if (linkError) {
        await admin.from("projects").update({
          github_repo_id: githubProject.github_repo_id,
          github_full_name: githubProject.github_full_name,
          repository_url: githubProject.repository_url,
          status: githubProject.status,
        }).eq("id", githubProjectId).eq("owner_id", ownerId);
        throw linkError;
      }
      await admin.from("project_integrations").upsert({
        project_id: vercelProjectId,
        provider: "github",
        external_id: String(githubProject.github_repo_id),
        resource_name: githubProject.github_full_name,
        status: "connected",
        last_synced_at: new Date().toISOString(),
      }, { onConflict: "project_id,provider" });
      return { canonicalProjectId: vercelProjectId, archivedProjectId: githubProjectId, linked: true };
    }
    case "monitoring.change_config":
    case "modify_monitoring": {
      const projectId = stringParam(params, "projectId");
      const interval = numberParam(params, "intervalSeconds", 3600);
      const timeout = numberParam(params, "timeoutMs", 10000);
      const min = numberParam(params, "expectedStatusMin", 200);
      const max = numberParam(params, "expectedStatusMax", 399);
      if (interval < 60 || interval > 86400 || timeout < 1000 || timeout > 30000 || min < 100 || max > 599 || max < min) throw new Error("Invalid monitoring settings");
      const { error } = await admin.from("project_settings").update({
        monitoring_enabled: boolParam(params, "monitoringEnabled", true),
        monitoring_interval_seconds: interval,
        monitoring_timeout_ms: timeout,
        expected_status_min: min,
        expected_status_max: max,
      }).eq("project_id", projectId);
      if (error) throw error;
      return { projectId, updated: true };
    }
    case "deployment.redeploy":
    case "deployment.rollback":
    case "deploy":
    case "rollback": {
      const deploymentId = stringParam(params, "deploymentId");
      const { data: deployment, error: deploymentError } = await admin.from("deployments").select("*").eq("id", deploymentId).maybeSingle();
      if (deploymentError || !deployment) throw new Error("Deployment not found");
      const { data: project, error: projectError } = await admin.from("projects").select("id, vercel_project_name").eq("id", deployment.project_id).eq("owner_id", ownerId).single();
      if (projectError || !project?.vercel_project_name) throw new Error("Vercel project not found");
      const metadata = deployment.metadata as { vercel_deployment_id?: string };
      const vercelDeploymentId = metadata.vercel_deployment_id ?? deployment.external_id;
      if (!vercelDeploymentId) throw new Error("Vercel deployment not found");
      const result = await redeployVercelDeployment({
        projectName: project.vercel_project_name,
        deploymentId: vercelDeploymentId,
        target: action.type === "deployment.rollback" || action.type === "rollback" ? "production" : deployment.target === "production" ? "production" : "preview",
      });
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
        metadata: { vercel_deployment_id: result.id, requested_by: "assistant" },
      });
      return { deploymentId: result.id, state: result.readyState };
    }
    case "env.change":
    case "change_environment":
      throw new Error("Environment changes are not available through the assistant API");
    case "project.delete": {
      const projectId = stringParam(params, "projectId");
      const { error } = await admin.from("projects").delete().eq("id", projectId).eq("owner_id", ownerId);
      if (error) throw error;
      return { projectId, deleted: true };
    }
    case "message.send":
    case "send_message":
      throw new Error("No messaging provider is configured");
    default:
      throw new Error("Unsupported approved action");
  }
}

export async function requestAssistantAction(token: AssistantToken, body: unknown) {
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    await writeAssistantAudit({ tokenId: token.id, ownerId: token.owner_id, action: "actions.invalid", result: "denied" });
    return { ok: false as const, status: 400, error: "invalid_request" };
  }

  const definition = getActionDefinition(parsed.data.action);
  if (!definition) {
    await writeAssistantAudit({ tokenId: token.id, ownerId: token.owner_id, action: parsed.data.action, result: "denied" });
    return { ok: false as const, status: 400, error: "unknown_action" };
  }
  const safeParams = sanitizeActionParams(definition.type, parsed.data.params ?? {});
  if (!hasScope(token.scopes, "actions:request") || !hasScope(token.scopes, definition.scope)) {
    await writeAssistantAudit({ tokenId: token.id, ownerId: token.owner_id, action: definition.type, params: safeParams, result: "denied" });
    return { ok: false as const, status: 403, error: "insufficient_scope" };
  }
  if (["env.change", "change_environment", "message.send", "send_message"].includes(definition.type)) {
    await writeAssistantAudit({ tokenId: token.id, ownerId: token.owner_id, action: definition.type, params: safeParams, result: "denied" });
    return { ok: false as const, status: 403, error: "action_not_available" };
  }

  const reason = redactSecretText(parsed.data.reason);
  const action: AssistantAction = {
    type: definition.type,
    description: definition.description,
    requiresApproval: false,
    params: safeParams,
  };

  if (requiresHumanApproval(action)) {
    const admin = createAdminClient();
    const { data: pending, error } = await admin.from("assistant_pending_actions").insert({
      token_id: token.id,
      owner_id: token.owner_id,
      action: action.type,
      params: safeParams,
      reason,
      status: "pending",
    }).select("id").single();
    if (error || !pending) throw error;
    await admin.from("notifications").insert({
      user_id: token.owner_id,
      type: "system",
      severity: "warning",
      title: "Assistant action needs approval",
      message: `${definition.description}: ${reason}`,
    });
    await writeAssistantAudit({ tokenId: token.id, ownerId: token.owner_id, action: action.type, params: safeParams, result: "pending_approval" });
    return { ok: true as const, status: "pending_approval", action_id: pending.id, requiresHumanApproval: true };
  }

  try {
    const data = await executeSafeAction(action, token);
    await writeAssistantAudit({ tokenId: token.id, ownerId: token.owner_id, action: action.type, params: safeParams, result: "ok" });
    return { ok: true as const, status: "executed", data };
  } catch (error) {
    await writeAssistantAudit({ tokenId: token.id, ownerId: token.owner_id, action: action.type, params: safeParams, result: "error" });
    throw error;
  }
}

export async function requestDashboardAssistantAction(ownerId: string, body: unknown) {
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return { ok: false as const, error: "invalid_request" };
  const definition = getActionDefinition(parsed.data.action);
  if (!definition) return { ok: false as const, error: "unknown_action" };
  if (["env.change", "change_environment", "message.send", "send_message"].includes(definition.type)) {
    return { ok: false as const, error: "action_not_available" };
  }

  const safeParams = sanitizeActionParams(definition.type, parsed.data.params ?? {});
  const reason = redactSecretText(parsed.data.reason || "Requested from AI assistant");
  const admin = createAdminClient();
  const { data: pending, error } = await admin.from("assistant_pending_actions").insert({
    token_id: null,
    owner_id: ownerId,
    action: definition.type,
    params: safeParams,
    reason,
    status: "pending",
  }).select("id").single();
  if (error || !pending) return { ok: false as const, error: "create_failed" };

  await admin.from("notifications").insert({
    user_id: ownerId,
    type: "system",
    severity: "warning",
    title: "Assistant action needs approval",
    message: `${definition.description}: ${reason}`,
  });
  await writeAssistantAudit({ ownerId, action: definition.type, params: safeParams, result: "pending_approval" });
  return { ok: true as const, action_id: pending.id, status: "pending_approval" };
}

export async function decideAssistantAction(ownerId: string, actionId: string, approved: boolean) {
  const admin = createAdminClient();
  const { data: pending, error } = await admin
    .from("assistant_pending_actions")
    .select("*")
    .eq("id", actionId)
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (error || !pending) return { ok: false, error: "not_found" };
  const decision = getPendingDecision(pending.status, pending.expires_at);
  if (decision === "not_pending") return { ok: false, error: "not_pending" };
  if (decision === "expired") {
    await admin.from("assistant_pending_actions").update({ status: "expired", decided_at: new Date().toISOString(), decided_by: ownerId }).eq("id", actionId);
    return { ok: false, error: "expired" };
  }

  if (!approved) {
    await admin.from("assistant_pending_actions").update({ status: "rejected", decided_at: new Date().toISOString(), decided_by: ownerId, result: { rejected: true } }).eq("id", actionId);
    await writeAssistantAudit({ tokenId: pending.token_id, ownerId, action: pending.action, params: pending.params, result: "denied" });
    return { ok: true, status: "rejected" };
  }

  const definition = getActionDefinition(pending.action);
  if (!definition) return { ok: false, error: "unknown_action" };
  const action: AssistantAction = {
    type: definition.type,
    description: definition.description,
    requiresApproval: false,
    params: pending.params,
  };

  try {
    const result = await executeApprovedAction(action, ownerId);
    await admin.from("assistant_pending_actions").update({ status: "executed", decided_at: new Date().toISOString(), decided_by: ownerId, result }).eq("id", actionId);
    await writeAssistantAudit({ tokenId: pending.token_id, ownerId, action: pending.action, params: pending.params, result: "ok" });
    return { ok: true, status: "executed", result };
  } catch (error) {
    const message = errorMessage(error);
    await admin.from("assistant_pending_actions").update({ status: "failed", decided_at: new Date().toISOString(), decided_by: ownerId, result: { error: message } }).eq("id", actionId);
    await writeAssistantAudit({ tokenId: pending.token_id, ownerId, action: pending.action, params: pending.params, result: "error" });
    return { ok: false, status: "failed", error: message };
  }
}

export const isBulkApprovable = isBulkApprovableAction;

export type BulkDecisionResult = {
  requested: number;
  succeeded: number;
  failed: Array<{ id: string; error: string }>;
  skipped: Array<{ id: string; reason: string }>;
};

/** Decides many pending actions one by one. A failure never stops the rest. Risky types are skipped on approve. */
export async function decideManyAssistantActions(ownerId: string, actionIds: string[], approved: boolean): Promise<BulkDecisionResult> {
  const ids = [...new Set(actionIds)].slice(0, 200);
  const result: BulkDecisionResult = { requested: ids.length, succeeded: 0, failed: [], skipped: [] };
  const admin = createAdminClient();
  const { data: rows } = await admin.from("assistant_pending_actions").select("id, action, status").eq("owner_id", ownerId).in("id", ids);
  const byId = new Map((rows ?? []).map((row) => [row.id, row]));
  for (const id of ids) {
    const row = byId.get(id);
    if (!row) { result.skipped.push({ id, reason: "not_found" }); continue; }
    if (approved && !isBulkApprovable(row.action)) { result.skipped.push({ id, reason: "needs_individual_approval" }); continue; }
    const outcome = await decideAssistantAction(ownerId, id, approved);
    if (outcome.ok) result.succeeded += 1;
    else result.failed.push({ id, error: String((outcome as { error?: string }).error ?? "failed") });
  }
  return result;
}

export function isAssistantActionType(value: string): value is AssistantActionType {
  return getActionDefinition(value) !== null;
}
