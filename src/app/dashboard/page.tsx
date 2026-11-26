import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  CircleCheck,
  CircleX,
  Code2,
  FolderKanban,
  Globe2,
  Plus,
  Rocket,
  Unplug,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { ProjectCard } from "@/components/projects/project-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { getAuthenticatedUser } from "@/lib/auth";
import { getDashboardStats, getRecentDeployments, getRecentProjects } from "@/lib/data/projects";
import { getTranslator } from "@/lib/i18n/server";
import { formatDate, formatNumber } from "@/lib/utils";

export const metadata = { title: "Command Center" };

export default async function DashboardPage() {
  const [{ user, profile }, t] = await Promise.all([getAuthenticatedUser(), getTranslator()]);
  const [stats, recentProjects, recentDeployments] = await Promise.all([
    getDashboardStats(user.id),
    getRecentProjects(user.id),
    getRecentDeployments(user.id),
  ]);
  const name = profile.display_name ?? user.email?.split("@")[0] ?? "MOTRIX";
  const locale = profile.locale;
  const paused = Math.max(0, stats.total - stats.active - stats.development - stats.offline);
  const distribution = [
    { label: "active", value: stats.active, tone: "bg-emerald-400" },
    { label: "development", value: stats.development, tone: "bg-gold-300" },
    { label: "paused", value: paused, tone: "bg-amber-400" },
    { label: "offline", value: stats.offline, tone: "bg-red-400" },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={t("commandCenter")}
        title={t("welcomeBack", { name })}
        description={t("dashboardSubtitle")}
        actions={
          <Link href="/dashboard/projects/new" className={buttonStyles("primary", "md")}>
            <Plus className="size-4" />
            {t("newProject")}
          </Link>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={t("commandCenter")}>
        <StatCard label="totalProjects" value={formatNumber(stats.total, locale)} icon={<FolderKanban className="size-[18px]" />} accent />
        <StatCard label="productionProjects" value={formatNumber(stats.production, locale)} icon={<Rocket className="size-[18px]" />} />
        <StatCard label="developmentProjects" value={formatNumber(stats.development, locale)} icon={<Code2 className="size-[18px]" />} />
        <StatCard label="liveWebsites" value={formatNumber(stats.live, locale)} icon={<Globe2 className="size-[18px]" />} />
        <StatCard label="offlineProjects" value={formatNumber(stats.offline, locale)} icon={<Unplug className="size-[18px]" />} />
        <StatCard label="deployments" value={formatNumber(stats.deployments, locale)} icon={<CircleCheck className="size-[18px]" />} />
        <StatCard label="failedDeployments" value={formatNumber(stats.failedDeployments, locale)} icon={<CircleX className="size-[18px]" />} />
        <StatCard
          label="monitoringStatus"
          value={stats.monitoringStatus === "not_monitored" ? t("notMonitored") : stats.monitoringStatus === "operational" ? t("operational") : stats.monitoringStatus === "incident" ? t("incident") : t("degraded")}
          hint={stats.uptime === null ? t("notMonitored") : `${stats.onlineChecks}/${stats.healthChecks}`}
          icon={<Activity className="size-[18px]" />}
          accent={stats.monitoringStatus === "operational"}
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t("projectDistribution")}</CardTitle>
              <CardDescription>{t("projectDistributionBody")}</CardDescription>
            </div>
            <Badge tone="gold">{formatNumber(stats.total, locale)}</Badge>
          </CardHeader>
          <CardContent>
            {stats.total === 0 ? (
              <EmptyState title={t("noChartData")} description={t("noChartDataBody")} className="min-h-56 py-8" />
            ) : (
              <div className="space-y-5 pt-2">
                {distribution.map((item) => {
                  const percentage = stats.total > 0 ? (item.value / stats.total) * 100 : 0;
                  return (
                    <div key={item.label}>
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="text-zinc-400">{t(item.label as "active" | "development" | "paused" | "offline")}</span>
                        <span className="font-mono text-zinc-500">{item.value} · {percentage.toFixed(0)}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/[0.05]">
                        <div className={`h-full rounded-full ${item.tone}`} style={{ width: `${percentage}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t("deploymentActivity")}</CardTitle>
              <CardDescription>{t("deploymentActivityBody")}</CardDescription>
            </div>
            <Rocket className="size-4 text-zinc-700" />
          </CardHeader>
          <CardContent>
            {recentDeployments.length === 0 ? (
              <EmptyState title={t("noData")} description={t("deploymentActivityBody")} className="min-h-56 py-8" />
            ) : (
              <div className="divide-y divide-white/[0.05]">
                {recentDeployments.map((deployment) => (
                  <div key={deployment.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span className={`size-2 rounded-full ${deployment.state === "ready" ? "bg-emerald-400" : deployment.state === "error" ? "bg-red-400" : "bg-gold-300"}`} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-zinc-300">{deployment.project?.name ?? "Project"}</p>
                      <p className="mt-1 text-[10px] text-zinc-600">{formatDate(deployment.created_at, locale)}</p>
                    </div>
                    <Badge tone={deployment.state === "ready" ? "emerald" : deployment.state === "error" ? "red" : "gold"}>
                      {deployment.state}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">{t("recentProjects")}</h2>
            <p className="mt-1 text-sm text-zinc-500">{t("recentProjectsBody")}</p>
          </div>
          <Link href="/dashboard/projects" className="inline-flex items-center gap-1.5 text-xs text-gold-300 hover:text-gold-100">
            {t("viewAll")}
            <ArrowUpRight className="size-3.5 rtl:rotate-90" />
          </Link>
        </div>

        {recentProjects.length === 0 ? (
          <Card>
            <EmptyState
              title={t("noProjectsTitle")}
              description={t("noProjectsBody")}
              action={
                <Link href="/dashboard/projects/new" className={buttonStyles("primary", "md")}>
                  <Plus className="size-4" />
                  {t("addFirstProject")}
                </Link>
              }
            />
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {recentProjects.map((project) => <ProjectCard key={project.id} project={project} />)}
          </div>
        )}
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t("healthOverview")}</CardTitle>
            <CardDescription>{t("healthOverviewBody")}</CardDescription>
          </div>
          <Activity className="size-4 text-zinc-700" />
        </CardHeader>
        <CardContent>
          {stats.healthChecks === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-5 text-sm text-zinc-600">{t("notMonitored")}</p>
          ) : (
            <div>
              <div className="mb-2 flex items-center justify-between text-xs text-zinc-500">
                <span>{t("online")}: {stats.onlineChecks}</span>
                <span>{t("overallUptime")}: {stats.uptime?.toFixed(1)}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/[0.05]">
                <div className="h-full rounded-full bg-emerald-400" style={{ width: `${stats.uptime ?? 0}%` }} />
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
