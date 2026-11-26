"use client";

import { useRef, useState } from "react";
import { ExternalLink, Globe2, Image as ImageIcon, Maximize2, Monitor, RefreshCw, Smartphone, Tablet } from "lucide-react";
import { useI18n } from "@/components/providers/locale-provider";
import { Button, buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Device = "desktop" | "tablet" | "mobile";

const deviceWidths: Record<Device, string> = {
  desktop: "100%",
  tablet: "768px",
  mobile: "390px",
};

export function ProjectPreview({
  url,
  projectName,
  screenshotUrl,
}: {
  url: string | null;
  projectName: string;
  screenshotUrl?: string | null;
}) {
  const { t } = useI18n();
  const [device, setDevice] = useState<Device>("desktop");
  const [mode, setMode] = useState<"live" | "screenshot">("live");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);

  function refresh() {
    setLoading(true);
    setError(false);
    setRefreshKey((value) => value + 1);
  }

  async function fullscreen() {
    await frameRef.current?.requestFullscreen?.();
  }

  if (!url) {
    return (
      <div className="flex min-h-96 flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-black/20 p-8 text-center">
        <Globe2 className="size-8 text-zinc-700" />
        <p className="mt-4 text-sm text-zinc-500">{t("noProductionUrl")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-xl border border-white/[0.07] bg-black/20 p-1">
          {([
            { key: "desktop", icon: Monitor, label: t("previewDesktop") },
            { key: "tablet", icon: Tablet, label: t("previewTablet") },
            { key: "mobile", icon: Smartphone, label: t("previewMobile") },
          ] as const).map(({ key, icon: Icon, label }) => (
            <button key={key} type="button" onClick={() => setDevice(key)} className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] transition", device === key ? "bg-violet-400/15 text-violet-100" : "text-zinc-600 hover:text-white")}><Icon className="size-3.5" />{label}</button>
          ))}
        </div>
        {screenshotUrl ? <Button type="button" size="sm" variant="secondary" onClick={() => setMode((value) => value === "live" ? "screenshot" : "live")}><ImageIcon className="size-3.5" />{mode === "live" ? "Screenshot" : "Live"}</Button> : null}
        <div className="ms-auto flex items-center gap-1">
          <Button type="button" size="icon" variant="ghost" onClick={refresh} aria-label={t("refreshPreview")}><RefreshCw className="size-4" /></Button>
          <Button type="button" size="icon" variant="ghost" onClick={fullscreen} aria-label={t("fullscreen")}><Maximize2 className="size-4" /></Button>
          <a href={url} target="_blank" rel="noopener noreferrer" className={buttonStyles("secondary", "sm")}><ExternalLink className="size-3.5" />{t("openExternal")}</a>
        </div>
      </div>

      <div ref={frameRef} className="overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0b1020]">
        <div className="flex h-11 items-center gap-2 border-b border-white/[0.07] bg-[#080d1a] px-3">
          <div className="flex gap-1.5"><span className="size-2 rounded-full bg-red-400/70" /><span className="size-2 rounded-full bg-amber-400/70" /><span className="size-2 rounded-full bg-emerald-400/70" /></div>
          <div className="mx-auto flex h-7 min-w-0 max-w-xl flex-1 items-center justify-center rounded-lg border border-white/[0.06] bg-black/30 px-3 font-mono text-[10px] text-zinc-600"><span className="truncate">{url}</span></div>
          <span className="w-12" />
        </div>
        <div className="relative flex min-h-[520px] items-start justify-center overflow-auto bg-[#0e1424] p-3">
          <div className="relative h-[720px] w-full overflow-hidden rounded-xl border border-white/[0.08] bg-white shadow-2xl transition-[max-width] duration-300" style={{ maxWidth: deviceWidths[device] }}>
            {mode === "live" ? (
              <>
                {loading ? <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#050816] text-xs text-zinc-500"><RefreshCw className="me-2 size-4 animate-spin" />{t("previewLoading")}</div> : null}
                <iframe key={refreshKey} src={url} title={`${projectName} — ${t("livePreview")}`} onLoad={() => setLoading(false)} onError={() => { setLoading(false); setError(true); }} sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox" referrerPolicy="strict-origin-when-cross-origin" className="size-full border-0 bg-white" />
              </>
            ) : screenshotUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={screenshotUrl} alt={projectName} className="size-full object-cover" />
            ) : null}
          </div>
        </div>
      </div>
      <p className={cn("rounded-xl border px-4 py-3 text-xs leading-6", error ? "border-red-400/20 bg-red-400/[0.05] text-red-200" : "border-white/[0.06] bg-white/[0.02] text-zinc-600")}>{error ? t("previewError") : t("previewNotice")}{" "}<a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold text-violet-300 underline underline-offset-2">Blank or blocked? Some sites refuse to be embedded. Open in a new tab / لو الصفحة فاضية افتحها في تاب جديد</a></p>
    </div>
  );
}
