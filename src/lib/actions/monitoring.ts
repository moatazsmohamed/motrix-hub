"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const settingsSchema = z.object({
  monitoringEnabled: z.boolean(),
  intervalSeconds: z.number().int().min(60).max(86400),
  timeoutMs: z.number().int().min(1000).max(30000),
  expectedStatusMin: z.number().int().min(100).max(599),
  expectedStatusMax: z.number().int().min(100).max(599),
  hideFromLiveWall: z.boolean(),
  liveWallOrder: z.number().int().min(0).max(100000),
  screenshotUrl: z.string().trim().max(2048).refine((value) => value === "" || /^https?:\/\//i.test(value)).optional().or(z.null()),
});

export async function updateMonitoringSettings(projectId: string, input: z.input<typeof settingsSchema>) {
  await getAuthenticatedUser();
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success || parsed.data.expectedStatusMax < parsed.data.expectedStatusMin) {
    return { ok: false, error: "invalid_settings" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("project_settings")
    .update({
      monitoring_enabled: parsed.data.monitoringEnabled,
      monitoring_interval_seconds: parsed.data.intervalSeconds,
      monitoring_timeout_ms: parsed.data.timeoutMs,
      expected_status_min: parsed.data.expectedStatusMin,
      expected_status_max: parsed.data.expectedStatusMax,
      hide_from_live_wall: parsed.data.hideFromLiveWall,
      live_wall_order: parsed.data.liveWallOrder,
      screenshot_url: parsed.data.screenshotUrl?.trim() || null,
    })
    .eq("project_id", projectId);

  if (error) return { ok: false, error: "save_failed" };

  revalidatePath(`/dashboard/projects/${projectId}`);
  revalidatePath("/dashboard/monitoring/live-wall");
  return { ok: true };
}

export async function setLiveWallVisibility(projectId: string, hidden: boolean, order: number) {
  await getAuthenticatedUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("project_settings")
    .update({ hide_from_live_wall: hidden, live_wall_order: Math.max(0, Math.floor(order)) })
    .eq("project_id", projectId);

  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/monitoring/live-wall");
}
