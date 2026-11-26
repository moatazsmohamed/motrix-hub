import Link from "next/link";
import { CheckCircle2, Clock3, Siren } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { getAuthenticatedUser } from "@/lib/auth";
import { getIncidents } from "@/lib/data/monitoring";
import { getLocale, getTranslator } from "@/lib/i18n/server";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Incidents" };

export default async function IncidentsPage() {
  const [{ user }, t, locale] = await Promise.all([getAuthenticatedUser(), getTranslator(), getLocale()]);
  const incidents = (await getIncidents(user.id)) as unknown as Array<{
    id: string;
    project_id: string;
    title: string;
    details: string | null;
    status: "open" | "resolved";
    started_at: string;
    resolved_at: string | null;
    last_success_at: string | null;
    http_status: number | null;
    projects: { name: string; slug: string; production_url: string | null };
  }>;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t("monitoringTab")} title={t("incidents")} description={t("monitoringBody")} />
      <Card>
        {incidents.length === 0 ? <EmptyState title={t("noNotifications")} description={t("noNotificationsBody")} /> : <div className="divide-y divide-white/[0.05]">{incidents.map((incident) => <article key={incident.id} className={incident.status === "open" ? "border-s-2 border-s-red-400/60 bg-red-400/[0.025]" : ""}><div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start"><div className={incident.status === "open" ? "flex size-10 shrink-0 items-center justify-center rounded-xl border border-red-400/20 bg-red-400/[0.07] text-red-200" : "flex size-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-200"}>{incident.status === "open" ? <Siren className="size-5" /> : <CheckCircle2 className="size-5" />}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-semibold text-white">{incident.title}</h2><Badge tone={incident.status === "open" ? "red" : "emerald"}>{incident.status}</Badge></div><p className="mt-2 text-sm leading-6 text-zinc-500">{incident.details ?? "—"}</p><div className="mt-3 flex flex-wrap gap-4 text-[10px] text-zinc-700"><span className="flex items-center gap-1"><Clock3 className="size-3" />{formatDate(incident.started_at, locale)}</span><span>HTTP {incident.http_status ?? "—"}</span><span>Last success: {formatDate(incident.last_success_at, locale)}</span></div></div><Link href={`/dashboard/projects/${incident.project_id}?tab=monitoring`} className="text-xs text-violet-300 hover:text-violet-100">{incident.projects.name}</Link></div></article>)}</div>}
      </Card>
    </div>
  );
}
