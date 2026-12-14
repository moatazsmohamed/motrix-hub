import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, HealthStatus } from "@/lib/supabase/types";

type IncidentInsert = Database["public"]["Tables"]["incidents"]["Insert"];
type NotificationInsert = Database["public"]["Tables"]["notifications"]["Insert"];
type ActivityInsert = Database["public"]["Tables"]["project_activity"]["Insert"];
import { assertPublicHttpUrl } from "./url";

// Scheduled runs never check a site more often than this (seconds), whatever its saved interval.
// Cuts Vercel CPU. Manual refresh (force) ignores it. Override with MONITORING_MIN_INTERVAL_SECONDS.
const MIN_SCHEDULED_INTERVAL_SECONDS = Math.max(300, Number(process.env.MONITORING_MIN_INTERVAL_SECONDS) || 3600);

type MonitorTarget = {
  id: string;
  owner_id: string;
  name: string;
  production_url: string;
  health_status: HealthStatus;
  last_checked_at: string | null;
  last_success_at: string | null;
  response_time_ms: number | null;
  settings: {
    monitoring_enabled: boolean;
    monitoring_interval_seconds: number;
    monitoring_timeout_ms: number;
    expected_status_min: number;
    expected_status_max: number;
  };
};

type CheckResult = {
  target: MonitorTarget;
  status: HealthStatus;
  responseTimeMs: number;
  statusCode: number | null;
  errorMessage: string | null;
  checkedAt: string;
};

export type MonitoringSummary = {
  total: number;
  skipped: number;
  online: number;
  degraded: number;
  offline: number;
  errors: number;
  durationMs: number;
};

async function mapLimit<T, R>(items: T[], limit: number, mapper: (item: T) => Promise<R>) {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await mapper(items[index]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

async function checkTarget(target: MonitorTarget): Promise<CheckResult> {
  const checkedAt = new Date().toISOString();
  const startedAt = performance.now();

  try {
    const url = await assertPublicHttpUrl(target.production_url);
    const response = await fetch(url, {
      method: "GET",
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(target.settings.monitoring_timeout_ms),
      headers: {
        "User-Agent": "MOTRIX-HUB-Monitor/1.0",
        Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
      },
    });
    await response.body?.cancel().catch(() => undefined);

    const responseTimeMs = Math.round(performance.now() - startedAt);
    const statusCode = response.status;
    const status: HealthStatus =
      statusCode >= target.settings.expected_status_min && statusCode <= target.settings.expected_status_max
        ? "online"
        : statusCode >= 500
          ? "offline"
          : "degraded";

    return {
      target,
      status,
      responseTimeMs,
      statusCode,
      errorMessage: status === "online" ? null : `Unexpected HTTP status ${statusCode}`,
      checkedAt,
    };
  } catch (error) {
    return {
      target,
      status: "offline",
      responseTimeMs: Math.round(performance.now() - startedAt),
      statusCode: null,
      errorMessage: error instanceof Error ? error.message : "Health check failed",
      checkedAt,
    };
  }
}

export async function runMonitoring({
  source = "manual",
  ownerId,
  projectId,
  force = false,
}: {
  source?: "scheduler" | "manual";
  ownerId?: string;
  projectId?: string;
  force?: boolean;
} = {}): Promise<MonitoringSummary> {
  const startedAt = Date.now();
  const admin = createAdminClient();
  let query = admin
    .from("projects")
    .select("id, owner_id, name, production_url, health_status, last_checked_at, last_success_at, response_time_ms")
    .not("production_url", "is", null)
    .neq("status", "archived");

  if (ownerId) query = query.eq("owner_id", ownerId);
  if (projectId) query = query.eq("id", projectId);

  const { data, error } = await query;
  if (error) throw error;

  const projects = (data ?? []) as unknown as Array<Omit<MonitorTarget, "settings">>;
  const candidateIds = projects.map((project) => project.id);
  const { data: settingsRows, error: settingsError } = candidateIds.length
    ? await admin
        .from("project_settings")
        .select("project_id, monitoring_enabled, monitoring_interval_seconds, monitoring_timeout_ms, expected_status_min, expected_status_max")
        .in("project_id", candidateIds)
        .eq("monitoring_enabled", true)
    : { data: [], error: null };
  if (settingsError) throw settingsError;

  const settingsByProject = new Map(
    (settingsRows ?? []).map((settings) => [settings.project_id, settings]),
  );
  const now = Date.now();
  const targets = projects
    .map((project) => {
      const settings = settingsByProject.get(project.id);
      return settings
        ? {
            ...project,
            production_url: project.production_url!,
            settings: {
              monitoring_enabled: settings.monitoring_enabled,
              monitoring_interval_seconds: settings.monitoring_interval_seconds,
              monitoring_timeout_ms: settings.monitoring_timeout_ms,
              expected_status_min: settings.expected_status_min,
              expected_status_max: settings.expected_status_max,
            },
          }
        : null;
    })
    .filter((target): target is MonitorTarget => target !== null)
    .filter((target) => {
      if (force) return true;
      if (!target.last_checked_at) return true;
      const intervalSeconds = Math.max(target.settings.monitoring_interval_seconds, MIN_SCHEDULED_INTERVAL_SECONDS);
      return now - new Date(target.last_checked_at).getTime() >= intervalSeconds * 1000;
    });

  // One page can sit behind several project rows: a renamed project keeps its old row,
  // a duplicate import creates a second one. Fetching the same URL twice in one run
  // costs the same CPU as two different sites and tells us nothing new, so each URL is
  // checked once. The row that was checked most recently wins, which keeps the status
  // the hub already shows current; the other rows are skipped for this run only, never
  // deleted and never modified.
  const targetByUrl = new Map<string, MonitorTarget>();
  for (const target of targets) {
    const key = target.production_url.trim().replace(/\/+$/, "").toLowerCase();
    const current = targetByUrl.get(key);
    if (!current) {
      targetByUrl.set(key, target);
      continue;
    }
    const currentAt = current.last_checked_at ? Date.parse(current.last_checked_at) : 0;
    const candidateAt = target.last_checked_at ? Date.parse(target.last_checked_at) : 0;
    if (candidateAt > currentAt || (candidateAt === currentAt && target.id < current.id)) {
      targetByUrl.set(key, target);
    }
  }
  const skipped = targets.length - targetByUrl.size;
  const uniqueTargets = Array.from(targetByUrl.values());

  if (uniqueTargets.length === 0) {
    return { total: 0, skipped, online: 0, degraded: 0, offline: 0, errors: 0, durationMs: Date.now() - startedAt };
  }

  const projectIds = uniqueTargets.map((target) => target.id);
  const { data: openIncidents, error: incidentError } = await admin
    .from("incidents")
    .select("id, project_id")
    .in("project_id", projectIds)
    .eq("status", "open");
  if (incidentError) throw incidentError;

  const incidentsByProject = new Map<string, string[]>();
  for (const incident of openIncidents ?? []) {
    const list = incidentsByProject.get(incident.project_id) ?? [];
    list.push(incident.id);
    incidentsByProject.set(incident.project_id, list);
  }

  const results = await mapLimit(uniqueTargets, 12, checkTarget);
  const newIncidents: IncidentInsert[] = [];
  const notifications: NotificationInsert[] = [];
  const activity: ActivityInsert[] = [];
  const resolvedIncidentIds: string[] = [];

  for (const result of results) {
    const open = incidentsByProject.get(result.target.id) ?? [];
    const isHealthy = result.status === "online";

    if (!isHealthy && open.length === 0) {
      const title = result.status === "offline" ? "Website is offline" : "Website is degraded";
      const details = result.errorMessage ?? `HTTP ${result.statusCode ?? "unavailable"}`;
      newIncidents.push({
        project_id: result.target.id,
        title,
        details,
        status: "open",
        last_success_at: result.target.last_success_at,
        http_status: result.statusCode,
        response_time_ms: result.responseTimeMs,
      });
      notifications.push({
        user_id: result.target.owner_id,
        project_id: result.target.id,
        type: "downtime",
        severity: result.status === "offline" ? "critical" : "warning",
        title,
        message: `${result.target.name}: ${details}`,
      });
      activity.push({
        project_id: result.target.id,
        action: "monitoring.incident_opened",
        description: `${title}: ${details}`,
      });
    }

    if (isHealthy && open.length > 0) {
      resolvedIncidentIds.push(...open);
      notifications.push({
        user_id: result.target.owner_id,
        project_id: result.target.id,
        type: "incident",
        severity: "info",
        title: "Website recovered",
        message: `${result.target.name} is responding with HTTP ${result.statusCode}.`,
      });
      activity.push({
        project_id: result.target.id,
        action: "monitoring.incident_resolved",
        description: `Website recovered with HTTP ${result.statusCode}`,
      });
    }
  }

  const { error: checksError } = await admin.from("health_checks").insert(
    results.map((result) => ({
      project_id: result.target.id,
      checked_at: result.checkedAt,
      status: result.status,
      response_time_ms: result.responseTimeMs,
      status_code: result.statusCode,
      error_message: result.errorMessage,
    })),
  );
  if (checksError) throw checksError;

  for (const batch of chunk(results, 10)) {
    const updates = await Promise.all(
      batch.map((result) =>
        admin
          .from("projects")
          .update({
            health_status: result.status,
            last_checked_at: result.checkedAt,
            last_success_at: result.status === "online" ? result.checkedAt : result.target.last_success_at,
            last_http_status: result.statusCode,
            response_time_ms: result.responseTimeMs,
          })
          .eq("id", result.target.id),
      ),
    );
    for (const update of updates) if (update.error) throw update.error;
  }

  if (newIncidents.length > 0) {
    const { error: insertError } = await admin.from("incidents").insert(newIncidents);
    if (insertError) throw insertError;
  }

  if (resolvedIncidentIds.length > 0) {
    const { error: resolveError } = await admin
      .from("incidents")
      .update({ status: "resolved", resolved_at: new Date().toISOString() })
      .in("id", resolvedIncidentIds);
    if (resolveError) throw resolveError;
  }

  if (notifications.length > 0) {
    const { error: notificationError } = await admin.from("notifications").insert(notifications);
    if (notificationError) throw notificationError;
  }

  if (activity.length > 0) {
    const { error: activityError } = await admin.from("project_activity").insert(activity);
    if (activityError) throw activityError;
  }

  const summary: MonitoringSummary = {
    total: results.length,
    skipped,
    online: results.filter((result) => result.status === "online").length,
    degraded: results.filter((result) => result.status === "degraded").length,
    offline: results.filter((result) => result.status === "offline").length,
    errors: results.filter((result) => !result.statusCode).length,
    durationMs: Date.now() - startedAt,
  };

  await admin.from("monitoring_runs").insert({
    started_at: new Date(startedAt).toISOString(),
    completed_at: new Date().toISOString(),
    total: summary.total,
    online: summary.online,
    degraded: summary.degraded,
    offline: summary.offline,
    errors: summary.errors,
    source,
    metadata: { duration_ms: summary.durationMs },
  });

  return summary;
}

function chunk<T>(items: T[], size: number) {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) result.push(items.slice(index, index + size));
  return result;
}
