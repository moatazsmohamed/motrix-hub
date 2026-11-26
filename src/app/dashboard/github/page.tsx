import Link from "next/link";
import { ExternalLink, GitBranch, RefreshCw } from "lucide-react";
import { GitHubIcon } from "@/components/icons/github-icon";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { getAuthenticatedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchGitHubProfile, getGitHubToken } from "@/lib/integrations/github";
import { getTranslator } from "@/lib/i18n/server";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "GitHub" };

export default async function GitHubPage() {
  const [{ user }, t] = await Promise.all([getAuthenticatedUser(), getTranslator()]);
  const supabase = await createClient();
  const { data: projects, error } = await supabase
    .from("projects")
    .select("id, name, description, repository_url, github_full_name, primary_language, default_branch, topics, updated_at")
    .eq("owner_id", user.id)
    .not("github_full_name", "is", null)
    .neq("status", "archived")
    .order("updated_at", { ascending: false });
  if (error) throw error;

  let profile: Awaited<ReturnType<typeof fetchGitHubProfile>> | null = null;
  let providerError = false;
  try {
    profile = await fetchGitHubProfile(await getGitHubToken());
  } catch {
    providerError = true;
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t("workspace")} title="GitHub" description={t("githubIntegrationBody")} actions={<Link href="/dashboard/integrations" className={buttonStyles("secondary", "md")}><RefreshCw className="size-4" />{t("syncNow")}</Link>} />

      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center">
          <div className="flex size-12 items-center justify-center rounded-2xl border border-violet-400/20 bg-violet-400/[0.07] text-violet-200"><GitHubIcon className="size-6" /></div>
          <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-white">{profile?.login ?? t("notConnected")}</p><p className="mt-1 text-xs text-zinc-600">{profile?.html_url ?? (providerError ? t("authorizationRequired") : t("noRepositories"))}</p></div>
          <Badge tone={profile ? "emerald" : "red"}>{profile ? t("connected") : t("notConnected")}</Badge>
        </CardContent>
      </Card>

      {projects.length === 0 ? <Card><EmptyState title={t("noRepositories")} description={t("githubIntegrationBody")} /></Card> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <Card key={project.id} className="transition hover:border-violet-400/25">
              <CardContent className="pt-6">
                <div className="flex items-start justify-between gap-3"><div className="flex size-10 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.025] text-zinc-400"><GitHubIcon className="size-4" /></div><Badge tone="violet">{project.primary_language ?? "Repository"}</Badge></div>
                <h2 className="mt-4 truncate text-sm font-semibold text-white">{project.github_full_name}</h2>
                <p className="mt-2 line-clamp-2 min-h-10 text-xs leading-5 text-zinc-500">{project.description ?? t("noDescription")}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">{project.topics.slice(0, 3).map((topic) => <Badge key={topic} tone="zinc">{topic}</Badge>)}</div>
                <div className="mt-4 flex items-center gap-2 border-t border-white/[0.06] pt-4 text-[10px] text-zinc-600"><GitBranch className="size-3" />{project.default_branch ?? "—"}<span className="ms-auto">{formatDate(project.updated_at, "en", { timeStyle: undefined })}</span></div>
                <div className="mt-3 flex gap-2"><Link href={`/dashboard/github/${project.id}`} className={buttonStyles("secondary", "sm", "flex-1")}>{t("details")}</Link>{project.repository_url ? <a href={project.repository_url} target="_blank" rel="noopener noreferrer" className={buttonStyles("ghost", "icon", "size-8")} aria-label={t("openExternal")}><ExternalLink className="size-3.5" /></a> : null}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
