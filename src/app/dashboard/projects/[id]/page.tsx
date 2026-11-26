import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Clock3,
  ExternalLink,
  GitBranch,
  Globe2,
  History,
  MonitorPlay,
  Rocket,
  Server,
  Settings2,
  ShieldCheck,
} from "lucide-react";
import { GitHubIcon } from "@/components/icons/github-icon";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { ProjectForm } from "@/components/projects/project-form";
import { ProjectPreview } from "@/components/projects/project-preview";
import { ArchiveProjectButton } from "@/components/projects/archive-project-button";
import { MonitoringSettingsForm } from "@/components/projects/monitoring-settings-form";
import { RedeployButton } from "@/components/projects/redeploy-button";
import { getAuthenticatedUser } from "@/lib/auth";
import { getProjectWorkspace } from "@/lib/data/projects";
import { getLocale, getTranslator } from "@/lib/i18n/server";
import { cn, formatDate, healthStatusTone, projectStatusTone } from "@/lib/utils";

export const metadata = { title: "Project workspace" };

const tabs = [
  { key: "overview", icon: Settings2 },
  { key: "preview", icon: MonitorPlay },
  { key: "deployments", icon: Rocket },
  { key: "analytics", icon: BarChart3 },
  { key: "monitoring", icon: Activity },
  { key: "activity", icon: History },
  { key: "settings", icon: Settings2 },
] as const;

type TabKey = (typeof tabs)[number]["key"];

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ id }, query, { user }, t, locale] = await Promise.all([
    params,
    searchParams,
    getAuthenticatedUser(),
    getTranslator(),
    getLocale(),
  ]);
  const workspace = await getProjectWorkspace(user.id, id);
  if (!workspace) notFound();

  const { project, deployments, healthChecks, incidents, activity, settings, environments, integrations } = workspace;
  const activeTab: TabKey = tabs.some((tab) => tab.key === query.tab) ? (query.tab as TabKey) : "overview";
  const githubIntegration = integrations.find((item) => item.provider === "github");
  const vercelIntegration = integrations.find((item) => item.provider === "vercel");

  const urlItems = [
    { label: t("production"), value: project.production_url, icon: Globe2 },
    { label: t("developmentUrl"), value: project.development_url, icon: Server },
    { label: t("adminDashboard"), value: project.admin_url, icon: ShieldCheck },
    { label: t("repository"), value: project.repository_url, icon: GitHubIcon },
  ];

  const deploymentStates = (["ready", "building", "queued", "error", "canceled"] as const).map((state) => ({
    state,
    count: deployments.filter((deployment) => deployment.state === state).length,
  }));
  const maxResponse = Math.max(0, ...healthChecks.map((check) => check.response_time_ms ?? 0));

  return (
    <div className="space-y-7">
      <Link href="/dashboard/projects" className="inline-flex items-center gap-2 text-xs text-zinc-500 transition hover:text-violet-200"><ArrowLeft className="size-3.5 rtl:rotate-180" />{t("projects")}</Link>

      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-2"><Badge tone={projectStatusTone(project.status)}>{t(project.status)}</Badge><Badge tone={healthStatusTone(project.health_status)}><span className="size-1.5 rounded-full bg-current" />{project.health_status === "unknown" ? t("notMonitored") : t(project.health_status)}</Badge></div>
          <div className="flex items-center gap-3"><div className="flex size-12 items-center justify-center overflow-hidden rounded-2xl border border-violet-400/20 bg-violet-400/10 text-violet-200">{project.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={project.logo_url} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
          ) : <Globe2 className="size-5" />}</div><div><h1 className="truncate text-3xl font-semibold tracking-tight text-white">{project.name}</h1><p className="mt-1 max-w-2xl text-sm leading-6 text-zinc-500">{project.description ?? t("noDescription")}</p></div></div>
        </div>
        <div className="flex flex-wrap gap-2">
          {project.admin_url ? <a href={project.admin_url} target="_blank" rel="noopener noreferrer" className={buttonStyles("primary", "md")}><ShieldCheck className="size-4" />{t("openAdminPanel")}</a> : null}
          {project.production_url ? <a href={project.production_url} target="_blank" rel="noopener noreferrer" className={buttonStyles("secondary", "md")}><ExternalLink className="size-4" />{t("openWebsite")}</a> : null}
          <Link href={`/dashboard/projects/${project.id}?tab=settings`} className={buttonStyles("secondary", "md")}><Settings2 className="size-4" />{t("editProject")}</Link>
        </div>
      </div>

      <nav className="flex gap-1 overflow-x-auto rounded-xl border border-white/[0.07] bg-zinc-950/60 p-1.5" aria-label={t("projectWorkspace")}>
        {tabs.map(({ key, icon: Icon }) => (
          <Link key={key} href={`/dashboard/projects/${project.id}?tab=${key}`} className={cn("inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-xs font-medium transition", activeTab === key ? "bg-violet-400/10 text-violet-100" : "text-zinc-500 hover:bg-white/[0.035] hover:text-zinc-200")}><Icon className="size-3.5" />{key === "deployments" ? t("deploymentsTab") : key === "analytics" ? t("analyticsTab") : key === "monitoring" ? t("monitoringTab") : key === "preview" ? t("livePreview") : key === "settings" ? t("projectSettings") : t(key as "overview" | "activity")}</Link>
        ))}
      </nav>

      {activeTab === "overview" ? (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <Card>
              <CardHeader><div><CardTitle>{t("projectOverview")}</CardTitle><CardDescription>{t("projectOverviewBody")}</CardDescription></div></CardHeader>
              <CardContent className="space-y-3">
                {urlItems.map(({ label, value, icon: Icon }) => (
                  <div key={label} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-black/20 p-3.5"><Icon className="size-4 shrink-0 text-zinc-600" /><div className="min-w-0 flex-1"><p className="text-[10px] uppercase tracking-wider text-zinc-600">{label}</p>{value ? <a href={value} target="_blank" rel="noopener noreferrer" className="mt-1 block truncate font-mono text-xs text-zinc-300 hover:text-violet-200">{value}</a> : <p className="mt-1 text-xs text-zinc-700">{t("unavailable")}</p>}</div>{value ? <ExternalLink className="size-3.5 text-zinc-700" /> : null}</div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><div><CardTitle>{t("technicalInfo")}</CardTitle><CardDescription>{t("details")}</CardDescription></div></CardHeader>
              <CardContent>
                <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.06]">
                  {[
                    [t("framework"), project.framework],
                    [t("primaryLanguage"), project.primary_language],
                    [t("defaultBranch"), project.default_branch],
                    ["GitHub", githubIntegration?.status === "connected" ? project.github_full_name : t("notConnected")],
                    ["Vercel", vercelIntegration?.status === "connected" ? project.vercel_project_name : t("notConnected")],
                    [t("created"), formatDate(project.created_at, locale)],
                    [t("lastUpdated"), formatDate(project.updated_at, locale)],
                    [t("lastDeployment"), project.last_deployed_at ? formatDate(project.last_deployed_at, locale) : t("noDeployment")],
                  ].map(([label, value]) => <div key={String(label)} className="bg-zinc-950 p-4"><dt className="text-[10px] uppercase tracking-wider text-zinc-600">{label}</dt><dd className="mt-2 truncate text-xs text-zinc-300">{value ?? "—"}</dd></div>)}
                </dl>
                {project.topics.length > 0 ? <div className="mt-4 flex flex-wrap gap-1.5">{project.topics.map((topic) => <Badge key={topic} tone="zinc">{topic}</Badge>)}</div> : null}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
            <Card>
              <CardHeader><div><CardTitle>{t("monitoring")}</CardTitle><CardDescription>{t("monitoringBody")}</CardDescription></div><Activity className="size-4 text-zinc-700" /></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3"><div className="rounded-xl border border-white/[0.06] bg-black/20 p-4"><p className="text-[10px] uppercase tracking-wider text-zinc-600">{t("lastHealthCheck")}</p><p className="mt-2 text-xs text-zinc-300">{formatDate(project.last_checked_at, locale)}</p></div><div className="rounded-xl border border-white/[0.06] bg-black/20 p-4"><p className="text-[10px] uppercase tracking-wider text-zinc-600">{t("responseTime")}</p><p className="mt-2 font-mono text-xs text-zinc-300">{project.response_time_ms === null ? "—" : `${project.response_time_ms} ms`}</p></div></div>
                {healthChecks.length === 0 ? <p className="rounded-xl border border-dashed border-white/10 px-4 py-5 text-sm text-zinc-600">{t("noResponseHistory")}</p> : <div className="space-y-2">{healthChecks.slice(0, 5).map((check) => <div key={check.id} className="flex items-center gap-3 rounded-lg bg-white/[0.025] px-3 py-2.5"><span className={cn("size-2 rounded-full", check.status === "online" ? "bg-emerald-400" : check.status === "offline" ? "bg-red-400" : "bg-amber-400")} /><span className="flex-1 text-xs text-zinc-400">{formatDate(check.checked_at, locale)}</span><span className="font-mono text-[11px] text-zinc-600">{check.response_time_ms === null ? "—" : `${check.response_time_ms} ms`}</span></div>)}</div>}
                {incidents.length > 0 ? <div className="rounded-xl border border-red-400/15 bg-red-400/[0.04] p-4"><p className="text-xs font-medium text-red-200">{incidents[0].title}</p><p className="mt-1 text-[11px] text-red-200/50">{formatDate(incidents[0].started_at, locale)}</p></div> : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><div><CardTitle>{t("deploymentHistory")}</CardTitle><CardDescription>{t("deploymentHistoryBody")}</CardDescription></div><Rocket className="size-4 text-zinc-700" /></CardHeader>
              <CardContent>{deployments.length === 0 ? <EmptyState title={t("noData")} description={t("deploymentHistoryBody")} className="min-h-48 py-6" /> : <div className="divide-y divide-white/[0.05]">{deployments.slice(0, 6).map((deployment) => <div key={deployment.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"><span className={cn("size-2 rounded-full", deployment.state === "ready" ? "bg-emerald-400" : deployment.state === "error" ? "bg-red-400" : "bg-gold-300")} /><div className="min-w-0 flex-1"><p className="text-xs text-zinc-300">{deployment.state} · {deployment.target ?? "—"}</p><p className="mt-1 text-[10px] text-zinc-600">{deployment.branch ?? "—"} · {deployment.commit_sha?.slice(0, 7) ?? "—"}</p></div>{deployment.url ? <a href={deployment.url} target="_blank" rel="noopener noreferrer" className="text-zinc-600 hover:text-violet-200" aria-label={t("viewDeployment")}><ExternalLink className="size-3.5" /></a> : null}</div>)}</div>}</CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card><CardHeader><div><CardTitle>{t("environments")}</CardTitle><CardDescription>{t("details")}</CardDescription></div><Server className="size-4 text-zinc-700" /></CardHeader><CardContent>{environments.length === 0 ? <p className="text-sm text-zinc-600">{t("noEnvironments")}</p> : <div className="space-y-2">{environments.map((environment) => <div key={environment.id} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-black/20 p-3"><span className={cn("size-2 rounded-full", environment.status === "online" ? "bg-emerald-400" : environment.status === "offline" ? "bg-red-400" : "bg-zinc-600")} /><div className="min-w-0 flex-1"><p className="text-xs text-zinc-300">{environment.name}</p><p className="mt-1 truncate font-mono text-[10px] text-zinc-700">{environment.url ?? "—"}</p></div><Badge tone="zinc">{environment.type}</Badge></div>)}</div>}</CardContent></Card>
            <Card><CardHeader><div><CardTitle>{t("activity")}</CardTitle><CardDescription>{t("activityBody")}</CardDescription></div><History className="size-4 text-zinc-700" /></CardHeader><CardContent>{activity.length === 0 ? <p className="text-sm text-zinc-600">{t("noActivity")}</p> : <div className="space-y-3">{activity.slice(0, 6).map((item) => <div key={item.id} className="flex items-start gap-3"><span className="mt-1.5 size-1.5 rounded-full bg-violet-400/60" /><div className="flex-1"><p className="text-xs text-zinc-400">{item.description}</p><p className="mt-1 flex items-center gap-1 text-[10px] text-zinc-700"><Clock3 className="size-3" />{formatDate(item.created_at, locale)}</p></div></div>)}</div>}</CardContent></Card>
          </div>
        </div>
      ) : null}

      {activeTab === "preview" ? <Card><CardHeader><div><CardTitle>{t("livePreview")}</CardTitle><CardDescription>{t("livePreviewBody")}</CardDescription></div><MonitorPlay className="size-4 text-zinc-700" /></CardHeader><CardContent><ProjectPreview url={project.production_url} projectName={project.name} screenshotUrl={settings?.screenshot_url} /></CardContent></Card> : null}

      {activeTab === "deployments" ? <Card><CardHeader><div><CardTitle>{t("deploymentsTab")}</CardTitle><CardDescription>{t("deploymentHistoryBody")}</CardDescription></div><Rocket className="size-4 text-zinc-700" /></CardHeader><CardContent>{deployments.length === 0 ? <EmptyState title={t("noData")} description={t("deploymentHistoryBody")} /> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-start text-xs"><thead className="text-[10px] uppercase tracking-wider text-zinc-600"><tr className="border-b border-white/[0.06]"><th className="px-3 py-3 text-start">{t("deploymentId")}</th><th className="px-3 py-3 text-start">{t("status")}</th><th className="px-3 py-3 text-start">{locale === "ar" ? "البيئة" : "Environment"}</th><th className="px-3 py-3 text-start">{t("branch")}</th><th className="px-3 py-3 text-start">{t("commit")}</th><th className="px-3 py-3 text-start">{t("created")}</th><th className="px-3 py-3 text-start">{t("duration")}</th><th className="px-3 py-3 text-start">{t("actions")}</th></tr></thead><tbody>{deployments.map((deployment) => <tr key={deployment.id} className="border-b border-white/[0.04] last:border-0"><td className="px-3 py-3 font-mono text-zinc-400">{deployment.external_id?.slice(0, 14) ?? deployment.id.slice(0, 8)}</td><td className="px-3 py-3"><Badge tone={deployment.state === "ready" ? "emerald" : deployment.state === "error" ? "red" : "gold"}>{deployment.state}</Badge></td><td className="px-3 py-3 text-zinc-400">{deployment.target ?? "—"}</td><td className="px-3 py-3 text-zinc-400">{deployment.branch ?? "—"}</td><td className="px-3 py-3 font-mono text-zinc-500">{deployment.commit_sha?.slice(0, 7) ?? "—"}</td><td className="px-3 py-3 text-zinc-500">{formatDate(deployment.created_at, locale)}</td><td className="px-3 py-3 font-mono text-zinc-500">{deployment.build_time_ms === null ? "—" : `${(deployment.build_time_ms / 1000).toFixed(1)}s`}</td><td className="px-3 py-3"><div className="flex items-center gap-2">{deployment.url ? <a href={deployment.url} target="_blank" rel="noopener noreferrer" className="text-violet-300 hover:text-violet-100">{t("viewDeployment")}</a> : null}<RedeployButton projectId={project.id} deploymentId={deployment.id} /></div></td></tr>)}</tbody></table></div>}</CardContent></Card> : null}

      {activeTab === "analytics" ? <div className="space-y-4"><Card><CardHeader><div><CardTitle>{t("analytics")}</CardTitle><CardDescription>{t("noAnalyticsBody")}</CardDescription></div><BarChart3 className="size-4 text-zinc-700" /></CardHeader><CardContent>{deployments.length === 0 ? <EmptyState title={t("noAnalyticsTitle")} description={t("noAnalyticsBody")} /> : <div className="grid gap-3 sm:grid-cols-5">{deploymentStates.map((item) => <div key={item.state} className="rounded-xl border border-white/[0.06] bg-black/20 p-4"><p className="text-[10px] uppercase tracking-wider text-zinc-600">{item.state}</p><p className="mt-2 font-mono text-2xl text-white">{item.count}</p></div>)}</div>}</CardContent></Card><Card><CardHeader><div><CardTitle>{t("responseHistory")}</CardTitle><CardDescription>{t("noResponseHistory")}</CardDescription></div><Activity className="size-4 text-zinc-700" /></CardHeader><CardContent>{healthChecks.length === 0 ? <EmptyState title={t("noData")} description={t("noResponseHistory")} /> : <div className="flex h-48 items-end gap-1.5">{healthChecks.slice(0, 40).reverse().map((check) => <div key={check.id} className={cn("flex-1 rounded-t-sm", check.status === "online" ? "bg-emerald-400/60" : check.status === "offline" ? "bg-red-400/60" : "bg-amber-400/60")} style={{ height: `${maxResponse > 0 ? Math.max(4, ((check.response_time_ms ?? 0) / maxResponse) * 100) : 4}%` }} title={`${check.response_time_ms ?? "—"} ms`} />)}</div>}</CardContent></Card></div> : null}

      {activeTab === "monitoring" ? <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]"><Card><CardHeader><div><CardTitle>{t("monitoringSettings")}</CardTitle><CardDescription>{t("monitoringBody")}</CardDescription></div></CardHeader><CardContent>{settings ? <MonitoringSettingsForm projectId={project.id} settings={settings} /> : <p className="text-sm text-zinc-600">{t("configurationRequired")}</p>}</CardContent></Card><Card><CardHeader><div><CardTitle>{t("responseHistory")}</CardTitle><CardDescription>{t("noResponseHistory")}</CardDescription></div><Activity className="size-4 text-zinc-700" /></CardHeader><CardContent>{healthChecks.length === 0 ? <EmptyState title={t("noData")} description={t("noResponseHistory")} /> : <div className="divide-y divide-white/[0.05]">{healthChecks.map((check) => <div key={check.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"><span className={cn("size-2 rounded-full", check.status === "online" ? "bg-emerald-400" : check.status === "offline" ? "bg-red-400" : "bg-amber-400")} /><span className="flex-1 text-xs text-zinc-400">{formatDate(check.checked_at, locale)}</span><span className="font-mono text-[11px] text-zinc-600">HTTP {check.status_code ?? "—"}</span><span className="font-mono text-[11px] text-zinc-600">{check.response_time_ms === null ? "—" : `${check.response_time_ms} ms`}</span></div>)}</div>}</CardContent></Card></div> : null}

      {activeTab === "activity" ? <Card><CardHeader><div><CardTitle>{t("activity")}</CardTitle><CardDescription>{t("activityBody")}</CardDescription></div><History className="size-4 text-zinc-700" /></CardHeader><CardContent>{activity.length === 0 ? <EmptyState title={t("noActivity")} description={t("activityBody")} /> : <div className="divide-y divide-white/[0.05]">{activity.map((item) => <div key={item.id} className="flex items-start gap-4 py-4 first:pt-0 last:pb-0"><div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.06] bg-white/[0.025] text-zinc-600"><GitBranch className="size-3.5" /></div><div className="min-w-0 flex-1"><p className="text-sm text-zinc-300">{item.description}</p><p className="mt-1 font-mono text-[10px] text-zinc-700">{item.action} · {formatDate(item.created_at, locale)}</p></div></div>)}</div>}</CardContent></Card> : null}

      {activeTab === "settings" ? <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]"><Card><CardHeader><div><CardTitle>{t("editProject")}</CardTitle><CardDescription>{t("projectSettings")}</CardDescription></div></CardHeader><CardContent><ProjectForm project={project} /></CardContent></Card><div className="space-y-4"><Card><CardHeader><div><CardTitle>{t("monitoringSettings")}</CardTitle><CardDescription>{t("monitoringBody")}</CardDescription></div></CardHeader><CardContent>{settings ? <MonitoringSettingsForm projectId={project.id} settings={settings} /> : null}</CardContent></Card><Card><CardHeader><div><CardTitle>{t("dangerZone")}</CardTitle><CardDescription>{t("dangerZoneBody")}</CardDescription></div></CardHeader><CardContent><p className="mb-5 text-sm leading-6 text-zinc-500">{t("archiveConfirm")}</p><ArchiveProjectButton projectId={project.id} archived={project.status === "archived"} /></CardContent></Card></div></div> : null}
    </div>
  );
}
