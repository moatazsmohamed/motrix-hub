import Link from "next/link";
import { ChevronLeft, ChevronRight, Filter, Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { ProjectCard } from "@/components/projects/project-card";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Button, buttonStyles } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { getAuthenticatedUser } from "@/lib/auth";
import { listProjects } from "@/lib/data/projects";
import { getTranslator } from "@/lib/i18n/server";
import type { ProjectStatus } from "@/lib/supabase/types";

export const metadata = { title: "Projects" };

const statuses = ["active", "development", "paused", "offline", "archived"] as const;

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const [{ user }, t] = await Promise.all([getAuthenticatedUser(), getTranslator()]);
  const params = await searchParams;
  const query = params.q?.trim().slice(0, 120) ?? "";
  const status = statuses.includes(params.status as (typeof statuses)[number])
    ? (params.status as ProjectStatus)
    : undefined;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const result = await listProjects({ userId: user.id, query, status, page });

  function pageHref(target: number) {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    if (status) search.set("status", status);
    search.set("page", String(target));
    return `/dashboard/projects?${search.toString()}`;
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={t("workspace")}
        title={t("projects")}
        description={t("showingResults", { count: result.projects.length, total: result.total })}
        actions={
          <Link href="/dashboard/projects/new" className={buttonStyles("primary", "md")}>
            <Plus className="size-4" />
            {t("newProject")}
          </Link>
        }
      />

      <Card className="p-4 sm:p-5">
        <form className="flex flex-col gap-3 sm:flex-row" action="/dashboard/projects">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-zinc-600" />
            <Input name="q" type="search" defaultValue={query} placeholder={t("searchProjects")} className="ps-10" />
          </div>
          <div className="relative sm:w-52">
            <Filter className="pointer-events-none absolute start-3.5 top-1/2 z-10 size-3.5 -translate-y-1/2 text-zinc-600" />
            <Select name="status" defaultValue={status ?? ""} className="ps-9">
              <option value="">{t("allStatuses")}</option>
              {statuses.map((item) => <option key={item} value={item}>{t(item)}</option>)}
            </Select>
          </div>
          <Button type="submit" variant="secondary">{t("search")}</Button>
        </form>
      </Card>

      {result.projects.length === 0 ? (
        <Card>
          <EmptyState
            title={query || status ? t("noProjectsFound") : t("noProjectsTitle")}
            description={query || status ? t("noProjectsFoundBody") : t("noProjectsBody")}
            action={
              query || status ? (
                <Link href="/dashboard/projects" className={buttonStyles("secondary", "md")}>{t("clearFilters")}</Link>
              ) : (
                <Link href="/dashboard/projects/new" className={buttonStyles("primary", "md")}>
                  <Plus className="size-4" />
                  {t("addFirstProject")}
                </Link>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {result.projects.map((project) => <ProjectCard key={project.id} project={project} />)}
        </div>
      )}

      {result.totalPages > 1 ? (
        <nav className="flex items-center justify-between border-t border-white/[0.06] pt-5" aria-label={t("projects")}>
          <Link
            href={pageHref(result.page - 1)}
            aria-disabled={result.page <= 1}
            className={`${buttonStyles("secondary", "sm")} ${result.page <= 1 ? "pointer-events-none opacity-40" : ""}`}
          >
            <ChevronLeft className="size-3.5 rtl:rotate-180" />
            {t("back")}
          </Link>
          <span className="font-mono text-xs text-zinc-600">{result.page} / {result.totalPages}</span>
          <Link
            href={pageHref(result.page + 1)}
            aria-disabled={result.page >= result.totalPages}
            className={`${buttonStyles("secondary", "sm")} ${result.page >= result.totalPages ? "pointer-events-none opacity-40" : ""}`}
          >
            {t("viewAll")}
            <ChevronRight className="size-3.5 rtl:rotate-180" />
          </Link>
        </nav>
      ) : null}
    </div>
  );
}
