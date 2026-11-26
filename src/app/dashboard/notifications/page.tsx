import Link from "next/link";
import { Activity, Bell, Check, CheckCheck, Rocket, TriangleAlert } from "lucide-react";
import { GitHubIcon } from "@/components/icons/github-icon";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { getAuthenticatedUser } from "@/lib/auth";
import { getNotifications } from "@/lib/data/workspace";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/actions/workspace";
import { getLocale, getTranslator } from "@/lib/i18n/server";
import { cn, formatDate } from "@/lib/utils";

export const metadata = { title: "Notifications" };

const typeIcons = {
  downtime: Activity,
  deployment: Rocket,
  github: GitHubIcon,
  incident: TriangleAlert,
  system: Bell,
};

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const [{ user }, t, locale, params] = await Promise.all([
    getAuthenticatedUser(),
    getTranslator(),
    getLocale(),
    searchParams,
  ]);
  const unreadOnly = params.filter === "unread";
  const notifications = await getNotifications(user.id, unreadOnly);
  const unreadCount = notifications.filter((item) => !item.read_at).length;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={t("workspace")}
        title={t("notifications")}
        description={t("notificationCount", { count: unreadCount })}
        actions={
          notifications.some((item) => !item.read_at) ? (
            <form action={markAllNotificationsRead}>
              <Button type="submit" variant="secondary" size="sm">
                <CheckCheck className="size-3.5" />
                {t("markAllRead")}
              </Button>
            </form>
          ) : null
        }
      />

      <nav className="flex w-fit gap-1 rounded-xl border border-white/[0.07] bg-zinc-950/60 p-1.5">
        <Link href="/dashboard/notifications" className={cn("rounded-lg px-3 py-2 text-xs", !unreadOnly ? "bg-gold-400/10 text-gold-100" : "text-zinc-500 hover:text-white")}>
          {t("all")}
        </Link>
        <Link href="/dashboard/notifications?filter=unread" className={cn("rounded-lg px-3 py-2 text-xs", unreadOnly ? "bg-gold-400/10 text-gold-100" : "text-zinc-500 hover:text-white")}>
          {t("unread")}
        </Link>
      </nav>

      <Card>
        {notifications.length === 0 ? (
          <EmptyState title={t("noNotifications")} description={t("noNotificationsBody")} />
        ) : (
          <div className="divide-y divide-white/[0.05]">
            {notifications.map((notification) => {
              const Icon = typeIcons[notification.type];
              return (
                <article key={notification.id} className={cn("flex items-start gap-4 p-5 sm:p-6", !notification.read_at && "bg-gold-400/[0.025]")}>
                  <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl border", notification.severity === "critical" ? "border-red-400/20 bg-red-400/[0.06] text-red-200" : notification.severity === "warning" ? "border-amber-400/20 bg-amber-400/[0.06] text-amber-200" : "border-white/[0.07] bg-white/[0.025] text-zinc-500")}>
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-medium text-zinc-200">{notification.title}</h2>
                      {!notification.read_at ? <span className="size-1.5 rounded-full bg-gold-300" /> : null}
                      {notification.project ? (
                        <Link href={`/dashboard/projects/${notification.project_id}`} className="text-[11px] text-gold-300/80 hover:text-gold-100">
                          {notification.project.name}
                        </Link>
                      ) : null}
                    </div>
                    <p className="mt-2 text-sm leading-6 text-zinc-500">{notification.message}</p>
                    <p className="mt-2 text-[10px] text-zinc-700">{formatDate(notification.created_at, locale)}</p>
                  </div>
                  {!notification.read_at ? (
                    <form action={markNotificationRead.bind(null, notification.id)}>
                      <Button type="submit" variant="ghost" size="icon" aria-label={t("markAllRead")} title={t("markAllRead")}>
                        <Check className="size-4" />
                      </Button>
                    </form>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
