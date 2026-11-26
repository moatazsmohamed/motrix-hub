import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { RedeployButton } from "@/components/projects/redeploy-button";
import { getAuthenticatedUser } from "@/lib/auth";
import { getRecentDeployments } from "@/lib/data/projects";
import { getLocale, getTranslator } from "@/lib/i18n/server";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Deployments" };

export default async function DeploymentsPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  const [{ user }, t, locale, params] = await Promise.all([getAuthenticatedUser(), getTranslator(), getLocale(), searchParams]);
  const all = await getRecentDeployments(user.id, 100);
  const deployments = params.state ? all.filter((deployment) => deployment.state === params.state) : all;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t("workspace")} title={t("deploymentsTab")} description={t("deploymentHistoryBody")} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: t("deployments"), value: all.length, tone: "text-violet-200" },
          { label: "READY", value: all.filter((item) => item.state === "ready").length, tone: "text-emerald-300" },
          { label: "ERROR", value: all.filter((item) => item.state === "error").length, tone: "text-red-300" },
          { label: "BUILDING", value: all.filter((item) => item.state === "building" || item.state === "queued").length, tone: "text-amber-300" },
        ].map((item) => <Card key={item.label} className="p-4"><p className="text-[10px] uppercase tracking-wider text-zinc-600">{item.label}</p><p className={item.tone + " mt-2 font-mono text-2xl"}>{item.value}</p></Card>)}
      </div>
      <Card>
        {deployments.length === 0 ? <EmptyState title={t("noData")} description={t("deploymentHistoryBody")} /> : <div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-start text-xs"><thead className="text-[10px] uppercase tracking-wider text-zinc-600"><tr className="border-b border-white/[0.06]"><th className="px-4 py-3 text-start">{t("projects")}</th><th className="px-4 py-3 text-start">{t("deploymentId")}</th><th className="px-4 py-3 text-start">{t("buildStatus")}</th><th className="px-4 py-3 text-start">{t("branch")}</th><th className="px-4 py-3 text-start">{t("commit")}</th><th className="px-4 py-3 text-start">{t("created")}</th><th className="px-4 py-3 text-start">{t("duration")}</th><th className="px-4 py-3 text-start">{t("actions")}</th></tr></thead><tbody>{deployments.map((deployment) => <tr key={deployment.id} className="border-b border-white/[0.04] last:border-0"><td className="px-4 py-3"><Link href={`/dashboard/projects/${deployment.project_id}?tab=deployments`} className="text-zinc-200 hover:text-violet-200">{deployment.project?.name ?? "Project"}</Link><p className="mt-1 text-[10px] text-zinc-700">{deployment.target ?? "preview"}</p></td><td className="px-4 py-3 font-mono text-zinc-500">{deployment.external_id?.slice(0, 14) ?? deployment.id.slice(0, 8)}</td><td className="px-4 py-3"><Badge tone={deployment.state === "ready" ? "emerald" : deployment.state === "error" ? "red" : "gold"}>{deployment.state}</Badge></td><td className="px-4 py-3 text-zinc-400">{deployment.branch ?? "—"}</td><td className="px-4 py-3 font-mono text-zinc-500">{deployment.commit_sha?.slice(0, 7) ?? "—"}</td><td className="px-4 py-3 text-zinc-500">{formatDate(deployment.created_at, locale)}</td><td className="px-4 py-3 font-mono text-zinc-500">{deployment.build_time_ms === null ? "—" : `${(deployment.build_time_ms / 1000).toFixed(1)}s`}</td><td className="px-4 py-3"><div className="flex items-center gap-2">{deployment.url ? <a href={deployment.url} target="_blank" rel="noopener noreferrer" className="text-zinc-600 hover:text-white" aria-label={t("viewDeployment")}><ExternalLink className="size-3.5" /></a> : null}<RedeployButton projectId={deployment.project_id} deploymentId={deployment.id} /></div></td></tr>)}</tbody></table></div>}
      </Card>
    </div>
  );
}
