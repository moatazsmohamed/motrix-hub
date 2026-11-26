"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Clock3,
  ExternalLink,
  FolderGit2,
  Gauge,
  Globe2,
  LayoutDashboard,
  MonitorPlay,
  Settings2,
  Triangle,
} from "lucide-react";
import { useI18n } from "@/components/providers/locale-provider";
import { GitHubIcon } from "@/components/icons/github-icon";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import type { ProjectListItem } from "@/lib/data/projects";
import { cn, formatDate, healthStatusTone, projectStatusTone } from "@/lib/utils";

function domainOf(url: string | null) {
  if (!url) return "—";
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export function ProjectCard({ project }: { project: ProjectListItem }) {
  const { locale, t } = useI18n();
  const deployment = project.latestDeployment;
  const domain = domainOf(project.production_url);

  return (
    <article className="group panel relative overflow-hidden rounded-3xl transition duration-300 hover:-translate-y-1 hover:border-sky-300/30">
      <div className="pointer-events-none absolute -end-20 -top-24 size-56 rounded-full bg-violet-500/[0.18] opacity-40 blur-3xl transition group-hover:opacity-100" />
      <div className="relative p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex size-12 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-violet-400/25 to-sky-400/20 text-sky-100">
            {project.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={project.logo_url} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <FolderGit2 className="size-5" aria-hidden="true" />
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-1.5">
            <Badge tone={projectStatusTone(project.status)}>{t(project.status)}</Badge>
            <Badge tone={healthStatusTone(project.health_status)}>
              <span className="size-1.5 rounded-full bg-current" />
              {project.health_status === "unknown" ? t("notMonitored") : t(project.health_status)}
            </Badge>
          </div>
        </div>

        <Link href={`/dashboard/projects/${project.id}`} className="mt-5 block">
          <h3 className="truncate font-[family-name:var(--font-display)] text-lg font-bold text-slate-50">{project.name}</h3>
          <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-slate-400">{project.description ?? t("noDescription")}</p>
        </Link>

        <div className="aurora-track mt-4 h-2" aria-hidden="true">
          <div className="aurora-bar h-full" style={{ width: project.health_status === "online" ? "100%" : project.health_status === "degraded" ? "62%" : project.health_status === "offline" ? "18%" : "36%" }} />
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {project.framework ? <Badge tone="violet">{project.framework}</Badge> : null}
          {project.primary_language ? <Badge tone="zinc">{project.primary_language}</Badge> : null}
          {project.topics.slice(0, 2).map((topic) => <Badge key={topic} tone="zinc">{topic}</Badge>)}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-600"><Clock3 className="size-3" />{t("lastDeployment")}</p>
            <p className="mt-2 truncate text-xs text-zinc-300">{deployment ? deployment.state : t("noDeployment")}</p>
            <p className="mt-1 text-[10px] text-zinc-700">{deployment ? formatDate(deployment.created_at, locale, { timeStyle: undefined }) : "—"}</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-600"><Gauge className="size-3" />{t("responseTime")}</p>
            <p className="mt-2 font-mono text-xs text-zinc-300">{project.response_time_ms === null ? "—" : `${project.response_time_ms} ms`}</p>
            <p className="mt-1 text-[10px] text-zinc-700">HTTP {project.last_http_status ?? "—"}</p>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
          <Globe2 className="size-3.5 shrink-0 text-zinc-600" />
          <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-zinc-400">{domain}</span>
          <div className="flex items-center gap-2">
            <span title={project.githubConnected ? t("connected") : t("notConnected")} className={cn("flex items-center gap-1 text-[10px]", project.githubConnected ? "text-emerald-400" : "text-zinc-700")}><GitHubIcon className="size-3.5" /></span>
            <span title={project.vercelConnected ? t("connected") : t("notConnected")} className={cn("flex items-center gap-1 text-[10px]", project.vercelConnected ? "text-emerald-400" : "text-zinc-700")}><Triangle className="size-3.5" /></span>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-1.5 border-t border-white/[0.06] pt-4">
          <Link href={`/dashboard/projects/${project.id}`} className={buttonStyles("primary", "sm", "me-auto")}>
            <LayoutDashboard className="size-3.5" />
            {t("openProject")}
          </Link>
          <Link href={`/dashboard/projects/${project.id}?tab=preview`} className={buttonStyles("ghost", "icon", "size-8")} title={t("livePreview")} aria-label={t("livePreview")}><MonitorPlay className="size-4" /></Link>
          {project.production_url ? <a href={project.production_url} target="_blank" rel="noopener noreferrer" className={buttonStyles("ghost", "icon", "size-8")} title={t("openWebsite")} aria-label={t("openWebsite")}><ExternalLink className="size-4" /></a> : <button type="button" disabled className={buttonStyles("ghost", "icon", "size-8 opacity-30")} title={t("noProductionUrl")} aria-label={t("noProductionUrl")}><Globe2 className="size-4" /></button>}
          {project.admin_url ? <a href={project.admin_url} target="_blank" rel="noopener noreferrer" className={buttonStyles("ghost", "icon", "size-8")} title={t("openAdminPanel")} aria-label={t("openAdminPanel")}><Settings2 className="size-4" /></a> : <button type="button" disabled className={buttonStyles("ghost", "icon", "size-8 opacity-30")} title={t("noAdminPanel")} aria-label={t("noAdminPanel")}><Settings2 className="size-4" /></button>}
          {project.repository_url ? <a href={project.repository_url} target="_blank" rel="noopener noreferrer" className={buttonStyles("ghost", "icon", "size-8")} title={t("githubRepository")} aria-label={t("githubRepository")}><ArrowUpRight className="size-4" /></a> : <button type="button" disabled className={buttonStyles("ghost", "icon", "size-8 opacity-30")} title={t("notConnected")} aria-label={t("notConnected")}><GitHubIcon className="size-4" /></button>}
        </div>
      </div>
    </article>
  );
}
