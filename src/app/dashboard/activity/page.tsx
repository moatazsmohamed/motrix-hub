import Link from "next/link";
import { Activity, Clock3 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { getAuthenticatedUser } from "@/lib/auth";
import { getRecentActivity } from "@/lib/data/workspace";
import { getLocale, getTranslator } from "@/lib/i18n/server";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Activity" };

export default async function ActivityPage() {
  const [{ user }, t, locale] = await Promise.all([getAuthenticatedUser(), getTranslator(), getLocale()]);
  const activity = (await getRecentActivity(user.id)) as unknown as Array<{
    id: string;
    project_id: string;
    action: string;
    description: string;
    created_at: string;
    projects: { id: string; name: string; slug: string };
  }>;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t("workspace")} title={t("activity")} description={t("activityBody")} />
      <Card>
        {activity.length === 0 ? <EmptyState title={t("noActivity")} description={t("activityBody")} /> : <div className="divide-y divide-white/[0.05]">{activity.map((item) => <div key={item.id} className="flex items-start gap-4 p-5 first:pt-5 last:pb-5"><div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-violet-400/15 bg-violet-400/[0.06] text-violet-300"><Activity className="size-4" /></div><div className="min-w-0 flex-1"><p className="text-sm text-zinc-300">{item.description}</p><div className="mt-2 flex flex-wrap items-center gap-3 text-[10px] text-zinc-700"><Link href={`/dashboard/projects/${item.project_id}`} className="text-violet-300/80 hover:text-violet-100">{item.projects.name}</Link><span className="font-mono">{item.action}</span><span className="flex items-center gap-1"><Clock3 className="size-3" />{formatDate(item.created_at, locale)}</span></div></div></div>)}</div>}
      </Card>
    </div>
  );
}
