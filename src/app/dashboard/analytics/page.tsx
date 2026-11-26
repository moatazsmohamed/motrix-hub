import { Activity, BarChart3, Rocket, Timer } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { getAuthenticatedUser } from "@/lib/auth";
import { getDashboardStats, getRecentDeployments } from "@/lib/data/projects";
import { getLiveWallProjects } from "@/lib/data/monitoring";
import { getTranslator } from "@/lib/i18n/server";

export const metadata = { title: "Analytics" };

export default async function AnalyticsPage() {
  const [{ user }, t] = await Promise.all([getAuthenticatedUser(), getTranslator()]);
  const [stats, deployments, projects] = await Promise.all([
    getDashboardStats(user.id),
    getRecentDeployments(user.id, 100),
    getLiveWallProjects(user.id),
  ]);
  const states = ["ready", "building", "queued", "error", "canceled"] as const;
  const maxState = Math.max(1, ...states.map((state) => deployments.filter((item) => item.state === state).length));
  const monitored = projects.filter((project) => project.production_url);
  const healthTotal = Math.max(1, monitored.length);
  const onlinePercent = (monitored.filter((project) => project.health_status === "online").length / healthTotal) * 100;
  const degradedPercent = (monitored.filter((project) => project.health_status === "degraded").length / healthTotal) * 100;
  const responseSamples = monitored.map((project) => project.response_time_ms).filter((value): value is number => value !== null);
  const averageResponse = responseSamples.length ? Math.round(responseSamples.reduce((sum, value) => sum + value, 0) / responseSamples.length) : null;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t("workspace")} title={t("analyticsTab")} description={t("noAnalyticsBody")} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5"><Rocket className="size-4 text-violet-300" /><p className="mt-4 text-[10px] uppercase tracking-wider text-zinc-600">{t("deployments")}</p><p className="mt-2 font-mono text-3xl text-white">{stats.deployments}</p></Card>
        <Card className="p-5"><BarChart3 className="size-4 text-red-300" /><p className="mt-4 text-[10px] uppercase tracking-wider text-zinc-600">{t("failedDeployments")}</p><p className="mt-2 font-mono text-3xl text-white">{stats.failedDeployments}</p></Card>
        <Card className="p-5"><Activity className="size-4 text-emerald-300" /><p className="mt-4 text-[10px] uppercase tracking-wider text-zinc-600">{t("overallUptime")}</p><p className="mt-2 font-mono text-3xl text-white">{stats.uptime === null ? "—" : `${stats.uptime.toFixed(1)}%`}</p></Card>
        <Card className="p-5"><Timer className="size-4 text-amber-300" /><p className="mt-4 text-[10px] uppercase tracking-wider text-zinc-600">{t("responseTime")}</p><p className="mt-2 font-mono text-3xl text-white">{averageResponse === null ? "—" : `${averageResponse} ms`}</p></Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><div><CardTitle>{t("deploymentActivity")}</CardTitle><CardDescription>{t("noAnalyticsBody")}</CardDescription></div></CardHeader><CardContent>{deployments.length === 0 ? <EmptyState title={t("noAnalyticsTitle")} description={t("noAnalyticsBody")} /> : <div className="space-y-4">{states.map((state) => { const count = deployments.filter((item) => item.state === state).length; return <div key={state}><div className="mb-2 flex justify-between text-xs"><span className="text-zinc-400">{state}</span><span className="font-mono text-zinc-600">{count}</span></div><div className="h-2 rounded-full bg-white/[0.05]"><div className={state === "ready" ? "h-full rounded-full bg-emerald-400" : state === "error" ? "h-full rounded-full bg-red-400" : "h-full rounded-full bg-violet-400"} style={{ width: `${(count / maxState) * 100}%` }} /></div></div>; })}</div>}</CardContent></Card>
        <Card><CardHeader><div><CardTitle>{t("healthOverview")}</CardTitle><CardDescription>{t("monitoringBody")}</CardDescription></div></CardHeader><CardContent>{monitored.length === 0 ? <EmptyState title={t("notMonitored")} description={t("noResponseHistory")} /> : <div className="flex items-center gap-6"><div className="relative size-36 rounded-full" style={{ background: `conic-gradient(#34d399 0 ${onlinePercent}%, #fbbf24 ${onlinePercent}% ${onlinePercent + degradedPercent}%, #f87171 ${onlinePercent + degradedPercent}% 100%)` }}><div className="absolute inset-4 rounded-full bg-[#090e1d]" /><div className="absolute inset-0 flex items-center justify-center font-mono text-xl text-white">{monitored.length}</div></div><div className="space-y-2 text-xs text-zinc-400"><p className="flex items-center gap-2"><span className="size-2 rounded-full bg-emerald-400" />{t("online")}: {monitored.filter((project) => project.health_status === "online").length}</p><p className="flex items-center gap-2"><span className="size-2 rounded-full bg-amber-400" />{t("degraded")}: {monitored.filter((project) => project.health_status === "degraded").length}</p><p className="flex items-center gap-2"><span className="size-2 rounded-full bg-red-400" />{t("offline")}: {monitored.filter((project) => project.health_status === "offline").length}</p></div></div>}</CardContent></Card>
      </div>
    </div>
  );
}
