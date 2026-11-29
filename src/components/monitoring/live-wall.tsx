"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Clock3,
  ExternalLink,
  Eye,
  EyeOff,
  Gauge,
  Globe2,
  Maximize2,
  MonitorPlay,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { useI18n } from "@/components/providers/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { setLiveWallVisibility } from "@/lib/actions/monitoring";
import type { LiveWallProject } from "@/lib/data/monitoring";
import { cn, formatDate, healthStatusTone } from "@/lib/utils";

const layouts = [
  { size: 2, label: "2×2", className: "grid-cols-1 md:grid-cols-2" },
  { size: 3, label: "3×3", className: "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3" },
  { size: 4, label: "4×4", className: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" },
  { size: 5, label: "5×5", className: "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5" },
] as const;

type StatusFilter = "all" | "online" | "degraded" | "offline" | "unknown";

function domainOf(url: string | null) {
  if (!url) return "—";
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export function LiveWall({ projects }: { projects: LiveWallProject[] }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<(typeof layouts)[number]>(layouts[0]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [showHidden, setShowHidden] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [expanded, setExpanded] = useState<LiveWallProject | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = window.setInterval(() => router.refresh(), 120000);
    return () => window.clearInterval(interval);
  }, [autoRefresh, router]);

  const visibleProjects = useMemo(
    () => projects.filter((project) => project.production_url && (showHidden || !project.settings.hide_from_live_wall)),
    [projects, showHidden],
  );

  const filtered = useMemo(
    () =>
      visibleProjects.filter((project) => {
        const matchesQuery = `${project.name} ${domainOf(project.production_url)}`.toLowerCase().includes(query.toLowerCase());
        const matchesStatus = status === "all" || project.health_status === status;
        return matchesQuery && matchesStatus;
      }),
    [visibleProjects, query, status],
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / (layout.size * layout.size)));
  const safePage = Math.min(page, pageCount);
  const pageProjects = filtered.slice((safePage - 1) * layout.size * layout.size, safePage * layout.size * layout.size);
  const monitored = projects.filter((project) => project.production_url);
  const summary = {
    total: monitored.length,
    online: monitored.filter((project) => project.health_status === "online").length,
    degraded: monitored.filter((project) => project.health_status === "degraded").length,
    offline: monitored.filter((project) => project.health_status === "offline").length,
    unknown: monitored.filter((project) => project.health_status === "unknown").length,
  };

  async function manualRefresh() {
    setRefreshing(true);
    setMessage(null);
    try {
      const response = await fetch("/api/monitoring/refresh", { method: "POST" });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error("refresh_failed");
      setMessage(
        locale === "ar"
          ? `تم فحص ${result.summary.total} موقع: ${result.summary.online} متصل، ${result.summary.degraded} منخفض، ${result.summary.offline} غير متصل.`
          : `Checked ${result.summary.total} websites: ${result.summary.online} online, ${result.summary.degraded} degraded, ${result.summary.offline} offline.`,
      );
      router.refresh();
    } catch {
      setMessage(locale === "ar" ? "فشل الفحص اليدوي." : "Manual monitoring refresh failed.");
    } finally {
      setRefreshing(false);
    }
  }

  async function fullscreen() {
    await rootRef.current?.requestFullscreen?.();
  }

  function move(project: LiveWallProject, direction: -1 | 1) {
    const ordered = [...visibleProjects].sort((a, b) => a.settings.live_wall_order - b.settings.live_wall_order || a.name.localeCompare(b.name));
    const index = ordered.findIndex((item) => item.id === project.id);
    const swap = ordered[index + direction];
    if (!swap) return;
    const firstOrder = (index + direction) * 10;
    const secondOrder = index * 10;
    startTransition(async () => {
      await setLiveWallVisibility(project.id, project.settings.hide_from_live_wall, firstOrder);
      await setLiveWallVisibility(swap.id, swap.settings.hide_from_live_wall, secondOrder);
      router.refresh();
    });
  }

  function toggleHidden(project: LiveWallProject) {
    startTransition(async () => {
      await setLiveWallVisibility(project.id, !project.settings.hide_from_live_wall, project.settings.live_wall_order);
      router.refresh();
    });
  }

  return (
    <div ref={rootRef} className="space-y-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-violet-300"><MonitorPlay className="size-3.5" />LIVE WALL</p>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">{locale === "ar" ? "مركز مراقبة المواقع العالمي" : "Global Website Monitoring Center"}</h1>
          <p className="mt-2 text-sm text-zinc-500">{locale === "ar" ? "مراقبة حقيقية كل 5 دقائق، مستقلة عن فتح المتصفح." : "Real monitoring every 5 minutes, independent of your browser."}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => setAutoRefresh((value) => !value)}><RefreshCw className={cn("size-3.5", autoRefresh && "animate-spin")} />{locale === "ar" ? (autoRefresh ? "إيقاف التحديث" : "تحديث تلقائي") : autoRefresh ? "Auto refresh on" : "Auto refresh"}</Button>
          <Button type="button" variant="secondary" size="sm" onClick={manualRefresh} loading={refreshing}><Activity className="size-3.5" />{locale === "ar" ? "فحص الآن" : "Check now"}</Button>
          <Button type="button" size="sm" onClick={fullscreen}><Maximize2 className="size-3.5" />{locale === "ar" ? "ملء الشاشة" : "Fullscreen"}</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {[
          { label: locale === "ar" ? "إجمالي المواقع" : "Websites", value: summary.total, tone: "text-violet-200" },
          { label: t("online"), value: summary.online, tone: "text-emerald-300" },
          { label: t("degraded"), value: summary.degraded, tone: "text-amber-300" },
          { label: t("offline"), value: summary.offline, tone: "text-red-300" },
          { label: t("unknown"), value: summary.unknown, tone: "text-zinc-400" },
        ].map((item) => (
          <div key={item.label} className="panel rounded-xl p-4"><p className="text-[10px] uppercase tracking-wider text-zinc-600">{item.label}</p><p className={cn("mt-2 font-mono text-2xl font-semibold", item.tone)}>{item.value}</p></div>
        ))}
      </div>

      <div className="panel flex flex-col gap-3 rounded-2xl p-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-zinc-600" /><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder={locale === "ar" ? "ابحث بالاسم أو الدومين…" : "Search name or domain…"} className="h-10 w-full rounded-xl border border-white/[0.07] bg-black/20 ps-9 pe-3 text-xs text-white outline-none focus:border-violet-400/30" /></div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "online", "degraded", "offline", "unknown"] as StatusFilter[]).map((item) => (
            <button key={item} type="button" onClick={() => { setStatus(item); setPage(1); }} className={cn("rounded-lg px-3 py-2 text-xs transition", status === item ? "bg-violet-400/15 text-violet-100" : "text-zinc-500 hover:bg-white/5 hover:text-white")}>{item === "all" ? (locale === "ar" ? "الكل" : "All") : t(item)}</button>
          ))}
        </div>
        <div className="flex items-center gap-1 rounded-xl border border-white/[0.07] bg-black/20 p-1">
          {layouts.map((item) => <button key={item.size} type="button" onClick={() => { setLayout(item); setPage(1); }} className={cn("h-8 min-w-10 rounded-lg px-2 font-mono text-[11px] transition", layout.size === item.size ? "bg-violet-400/15 text-violet-100" : "text-zinc-600 hover:text-white")}>{item.label}</button>)}
        </div>
        <button type="button" onClick={() => { setShowHidden((value) => !value); setPage(1); }} className={cn("inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs", showHidden ? "bg-white/10 text-white" : "text-zinc-500 hover:bg-white/5")}><EyeOff className="size-3.5" />{locale === "ar" ? (showHidden ? "إخفاء المخفي" : "عرض المخفي") : showHidden ? "Hide hidden" : "Show hidden"}</button>
      </div>

      {message ? <p role="status" className="rounded-xl border border-violet-400/20 bg-violet-400/[0.06] px-4 py-3 text-xs text-violet-200">{message}</p> : null}

      {pageProjects.length === 0 ? (
        <div className="panel flex min-h-72 flex-col items-center justify-center rounded-2xl p-8 text-center"><Globe2 className="size-8 text-zinc-700" /><p className="mt-4 text-sm text-zinc-500">{locale === "ar" ? "لا توجد مواقع مطابقة." : "No websites match this view."}</p></div>
      ) : (
        <div className={cn("grid gap-3", layout.className)}>
          {pageProjects.map((project) => (
            <MonitorPanel
              key={project.id}
              project={project}
              locale={locale}
              pending={pending}
              onExpand={() => setExpanded(project)}
              onMove={(direction) => move(project, direction)}
              onToggleHidden={() => toggleHidden(project)}
            />
          ))}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-white/[0.06] pt-4">
        <Button type="button" variant="secondary" size="sm" disabled={safePage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}><ArrowLeft className="size-3.5 rtl:rotate-180" />{locale === "ar" ? "السابق" : "Previous"}</Button>
        <span className="font-mono text-xs text-zinc-600">{safePage} / {pageCount} · {filtered.length} {locale === "ar" ? "مواقع" : "websites"}</span>
        <Button type="button" variant="secondary" size="sm" disabled={safePage >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>{locale === "ar" ? "التالي" : "Next"}<ArrowRight className="size-3.5 rtl:rotate-180" /></Button>
      </div>

      {expanded ? <ExpandedPanel project={expanded} locale={locale} onClose={() => setExpanded(null)} /> : null}
    </div>
  );
}

function MonitorPanel({
  project,
  locale,
  pending,
  onExpand,
  onMove,
  onToggleHidden,
}: {
  project: LiveWallProject;
  locale: "en" | "ar";
  pending: boolean;
  onExpand: () => void;
  onMove: (direction: -1 | 1) => void;
  onToggleHidden: () => void;
}) {
  const [preview, setPreview] = useState<"iframe" | "screenshot">("iframe");
  const bad = project.health_status === "offline" || project.health_status === "degraded";

  return (
    <article className={cn("panel group relative overflow-hidden rounded-2xl", bad && "border-red-400/30 shadow-[0_0_35px_-18px_rgba(248,113,113,0.45)]", project.settings.hide_from_live_wall && "opacity-50")}>
      <div className="flex items-center gap-2 border-b border-white/[0.06] px-3 py-2.5">
        <span className={cn("size-2 rounded-full", project.health_status === "online" ? "bg-emerald-400" : project.health_status === "offline" ? "bg-red-400" : project.health_status === "degraded" ? "bg-amber-400" : "bg-zinc-600", project.health_status === "online" && "status-pulse")} />
        <span className="min-w-0 flex-1 truncate text-xs font-medium text-zinc-200">{project.name}</span>
        <Badge tone={healthStatusTone(project.health_status)}>{project.health_status === "unknown" ? (locale === "ar" ? "غير معروف" : "Unknown") : project.health_status}</Badge>
        <button type="button" onClick={onExpand} className="rounded p-1 text-zinc-600 hover:bg-white/5 hover:text-white" aria-label={locale === "ar" ? "توسيع" : "Expand"}><Maximize2 className="size-3.5" /></button>
      </div>

      <div className="relative aspect-[16/10] bg-[#0b1020]">
        {project.production_url && project.settings.preview_enabled ? (
          preview === "iframe" ? (
            <iframe src={project.production_url} title={project.name} loading="lazy" sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox" referrerPolicy="strict-origin-when-cross-origin" className="size-full border-0 bg-white" />
          ) : project.settings.screenshot_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={project.settings.screenshot_url} alt={project.name} className="size-full object-cover" loading="lazy" />
          ) : (
            <div className="flex size-full items-center justify-center p-4 text-center text-xs text-zinc-600">{locale === "ar" ? "لا توجد لقطة شاشة." : "No screenshot configured."}</div>
          )
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 p-4 text-center"><Globe2 className="size-6 text-zinc-700" /><span className="text-xs text-zinc-600">{locale === "ar" ? "لا يوجد رابط إنتاج." : "No production URL."}</span></div>
        )}
        {bad ? <div className="absolute inset-x-0 top-0 flex items-center justify-center gap-2 bg-red-950/85 px-3 py-2 text-[11px] font-medium text-red-200 backdrop-blur"><ShieldAlert className="size-3.5" />{project.health_status === "offline" ? "OFFLINE" : "DEGRADED"}</div> : null}
        <a href={project.production_url ?? "#"} target="_blank" rel="noopener noreferrer" className={buttonStyles("secondary", "icon", "absolute bottom-2 end-2 size-8 bg-black/70 backdrop-blur")} aria-label={locale === "ar" ? "فتح الموقع" : "Open website"}><ExternalLink className="size-3.5" /></a>
      </div>

      <div className="grid grid-cols-3 gap-2 border-t border-white/[0.06] px-3 py-2.5 text-[10px]">
        <div><p className="text-zinc-700">HTTP</p><p className="mt-1 font-mono text-zinc-400">{project.last_http_status ?? "—"}</p></div>
        <div><p className="flex items-center gap-1 text-zinc-700"><Gauge className="size-2.5" />{locale === "ar" ? "الاستجابة" : "Response"}</p><p className="mt-1 font-mono text-zinc-400">{project.response_time_ms === null ? "—" : `${project.response_time_ms} ms`}</p></div>
        <div><p className="flex items-center gap-1 text-zinc-700"><Clock3 className="size-2.5" />{locale === "ar" ? "آخر نجاح" : "Last success"}</p><p className="mt-1 truncate text-zinc-400">{project.last_success_at ? formatDate(project.last_success_at, locale, { timeStyle: undefined }) : "—"}</p></div>
      </div>

      <div className="flex items-center gap-1 border-t border-white/[0.06] px-2 py-2">
        <span className="min-w-0 flex-1 truncate px-1 font-mono text-[9px] text-zinc-700">{domainOf(project.production_url)}</span>
        {project.settings.screenshot_url ? <button type="button" onClick={() => setPreview((value) => value === "iframe" ? "screenshot" : "iframe")} className="rounded px-2 py-1 text-[9px] text-zinc-600 hover:bg-white/5">{preview === "iframe" ? "Screenshot" : "Live"}</button> : null}
        <button type="button" disabled={pending} onClick={() => onMove(-1)} className="rounded p-1 text-zinc-700 hover:bg-white/5 hover:text-white" aria-label={locale === "ar" ? "تحريك لأعلى" : "Move up"}><ArrowUp className="size-3" /></button>
        <button type="button" disabled={pending} onClick={() => onMove(1)} className="rounded p-1 text-zinc-700 hover:bg-white/5 hover:text-white" aria-label={locale === "ar" ? "تحريك لأسفل" : "Move down"}><ArrowDown className="size-3" /></button>
        <button type="button" disabled={pending} onClick={onToggleHidden} className="rounded p-1 text-zinc-700 hover:bg-white/5 hover:text-white" aria-label={locale === "ar" ? "إخفاء" : "Hide"}>{project.settings.hide_from_live_wall ? <Eye className="size-3" /> : <EyeOff className="size-3" />}</button>
      </div>
    </article>
  );
}

function ExpandedPanel({ project, locale, onClose }: { project: LiveWallProject; locale: "en" | "ar"; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[80] bg-[#0B1020]/95 p-3 backdrop-blur-xl sm:p-6">
      <div className="mb-3 flex items-center gap-3"><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{project.name}</p><p className="mt-1 truncate font-mono text-[10px] text-zinc-600">{project.production_url}</p><a href={project.production_url ?? "#"} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-[10px] font-semibold text-violet-300 underline">Blank or blocked? Open in a new tab / افتح في تاب جديد</a></div><Badge tone={healthStatusTone(project.health_status)}>{project.health_status}</Badge><a href={project.production_url ?? "#"} target="_blank" rel="noopener noreferrer" className={buttonStyles("secondary", "sm")}><ExternalLink className="size-3.5" />{locale === "ar" ? "فتح الموقع" : "Open website"}</a><Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label={locale === "ar" ? "إغلاق" : "Close"}><X className="size-5" /></Button></div>
      <div className="h-[calc(100vh-110px)] overflow-hidden rounded-2xl border border-white/10 bg-white">{project.production_url ? <iframe src={project.production_url} title={project.name} sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox" className="size-full border-0" /> : <div className="flex size-full items-center justify-center bg-[#050816] text-sm text-zinc-500">No production URL</div>}</div>
    </div>
  );
}
