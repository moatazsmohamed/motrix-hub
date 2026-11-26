import Link from "next/link";
import { Activity, ExternalLink, HeartPulse } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { getAuthenticatedUser } from "@/lib/auth";
import { getLiveWallProjects } from "@/lib/data/monitoring";
import { getLocale, getTranslator } from "@/lib/i18n/server";
import { formatDate, healthStatusTone } from "@/lib/utils";

export const metadata = { title: "Website Health" };

export default async function WebsiteHealthPage() {
  const [{ user }, t, locale] = await Promise.all([getAuthenticatedUser(), getTranslator(), getLocale()]);
  const projects = (await getLiveWallProjects(user.id)).filter((project) => project.production_url);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t("monitoringTab")} title={t("websiteHealth")} description={t("monitoringBody")} actions={<Link href="/dashboard/monitoring/live-wall" className={buttonStyles("primary", "md")}><HeartPulse className="size-4" />Live Wall</Link>} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {["online", "degraded", "offline", "unknown"].map((status) => <Card key={status} className="p-4"><p className="text-[10px] uppercase tracking-wider text-zinc-600">{t(status as "online" | "degraded" | "offline" | "unknown")}</p><p className="mt-2 font-mono text-2xl text-white">{projects.filter((project) => project.health_status === status).length}</p></Card>)}
      </div>
      <Card>
        {projects.length === 0 ? <EmptyState title={t("noData")} description={t("noProductionUrl")} /> : <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-start text-xs"><thead className="text-[10px] uppercase tracking-wider text-zinc-600"><tr className="border-b border-white/[0.06]"><th className="px-4 py-3 text-start">{t("projects")}</th><th className="px-4 py-3 text-start">{t("status")}</th><th className="px-4 py-3 text-start">HTTP</th><th className="px-4 py-3 text-start">{t("responseTime")}</th><th className="px-4 py-3 text-start">{t("lastHealthCheck")}</th><th className="px-4 py-3 text-start">{t("lastDeployment")}</th><th className="px-4 py-3 text-start">{t("actions")}</th></tr></thead><tbody>{projects.map((project) => <tr key={project.id} className="border-b border-white/[0.04] last:border-0"><td className="px-4 py-3"><p className="font-medium text-zinc-200">{project.name}</p><p className="mt-1 font-mono text-[10px] text-zinc-700">{project.production_url}</p></td><td className="px-4 py-3"><Badge tone={healthStatusTone(project.health_status)}>{project.health_status}</Badge></td><td className="px-4 py-3 font-mono text-zinc-400">{project.last_http_status ?? "—"}</td><td className="px-4 py-3 font-mono text-zinc-400">{project.response_time_ms === null ? "—" : `${project.response_time_ms} ms`}</td><td className="px-4 py-3 text-zinc-500">{formatDate(project.last_checked_at, locale)}</td><td className="px-4 py-3 text-zinc-500">{formatDate(project.last_success_at, locale)}</td><td className="px-4 py-3"><div className="flex gap-2"><Link href={`/dashboard/projects/${project.id}?tab=monitoring`} className="text-violet-300 hover:text-violet-100"><Activity className="size-3.5" /></Link><a href={project.production_url ?? "#"} target="_blank" rel="noopener noreferrer" className="text-zinc-600 hover:text-white"><ExternalLink className="size-3.5" /></a></div></td></tr>)}</tbody></table></div>}
      </Card>
    </div>
  );
}
