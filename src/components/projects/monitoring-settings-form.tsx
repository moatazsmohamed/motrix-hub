"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Save, SlidersHorizontal } from "lucide-react";
import { useI18n } from "@/components/providers/locale-provider";
import { Button } from "@/components/ui/button";
import { FieldHint, Input, Label } from "@/components/ui/field";
import { updateMonitoringSettings } from "@/lib/actions/monitoring";
import type { Database } from "@/lib/supabase/types";

type Settings = Database["public"]["Tables"]["project_settings"]["Row"];

export function MonitoringSettingsForm({ projectId, settings }: { projectId: string; settings: Settings }) {
  const { t } = useI18n();
  const [message, setMessage] = useState<"saved" | "error" | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage(null);
    startTransition(async () => {
      const result = await updateMonitoringSettings(projectId, {
        monitoringEnabled: form.get("monitoringEnabled") === "on",
        intervalSeconds: Number(form.get("intervalSeconds")),
        timeoutMs: Number(form.get("timeoutMs")),
        expectedStatusMin: Number(form.get("expectedStatusMin")),
        expectedStatusMax: Number(form.get("expectedStatusMax")),
        hideFromLiveWall: form.get("hideFromLiveWall") === "on",
        liveWallOrder: Number(form.get("liveWallOrder")),
        screenshotUrl: String(form.get("screenshotUrl") ?? ""),
      });
      setMessage(result.ok ? "saved" : "error");
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex items-center gap-3"><div className="flex size-10 items-center justify-center rounded-xl border border-violet-400/15 bg-violet-400/[0.06] text-violet-300"><SlidersHorizontal className="size-5" /></div><div><h3 className="text-sm font-semibold text-white">{t("monitoringSettings")}</h3><p className="mt-1 text-xs text-zinc-600">Supabase scheduler · every 30 minutes</p></div></div>
      {message === "saved" ? <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-4 py-3 text-xs text-emerald-200">{t("settingsSaved")}</p> : null}
      {message === "error" ? <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/[0.06] px-4 py-3 text-xs text-red-200">{t("saveFailed")}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-black/20 p-3 text-xs text-zinc-300"><input type="checkbox" name="monitoringEnabled" defaultChecked={settings.monitoring_enabled} className="size-4 accent-violet-500" />{t("monitoringEnabled")}</label>
        <label className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-black/20 p-3 text-xs text-zinc-300"><input type="checkbox" name="hideFromLiveWall" defaultChecked={settings.hide_from_live_wall} className="size-4 accent-violet-500" />{t("hideFromLiveWall")}</label>
        <div><Label htmlFor="intervalSeconds">{t("monitoringInterval")}</Label><Input id="intervalSeconds" name="intervalSeconds" type="number" min={60} max={86400} defaultValue={settings.monitoring_interval_seconds} /><FieldHint>Effective scheduler minimum: 1800 seconds.</FieldHint></div>
        <div><Label htmlFor="timeoutMs">{t("monitoringTimeout")}</Label><Input id="timeoutMs" name="timeoutMs" type="number" min={1000} max={30000} defaultValue={settings.monitoring_timeout_ms} /></div>
        <div><Label htmlFor="expectedStatusMin">{t("expectedStatusRange")} · min</Label><Input id="expectedStatusMin" name="expectedStatusMin" type="number" min={100} max={599} defaultValue={settings.expected_status_min} /></div>
        <div><Label htmlFor="expectedStatusMax">{t("expectedStatusRange")} · max</Label><Input id="expectedStatusMax" name="expectedStatusMax" type="number" min={100} max={599} defaultValue={settings.expected_status_max} /></div>
        <div><Label htmlFor="liveWallOrder">{t("liveWallOrder")}</Label><Input id="liveWallOrder" name="liveWallOrder" type="number" min={0} max={100000} defaultValue={settings.live_wall_order} /></div>
        <div><Label htmlFor="screenshotUrl">{t("screenshotUrl")}</Label><Input id="screenshotUrl" name="screenshotUrl" type="url" defaultValue={settings.screenshot_url ?? ""} placeholder="https://example.com/screenshot.png" /></div>
      </div>
      <div className="flex justify-end border-t border-white/[0.06] pt-4"><Button type="submit" loading={pending}><Save className="size-4" />{pending ? t("saving") : t("save")}</Button></div>
    </form>
  );
}
