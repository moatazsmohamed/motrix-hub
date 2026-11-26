import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, GitCommitHorizontal, GitPullRequest, GitBranch, CircleDot } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { getAuthenticatedUser } from "@/lib/auth";
import { getProjectById } from "@/lib/data/projects";
import {
  fetchGitHubBranches,
  fetchGitHubCommits,
  fetchGitHubIssues,
  fetchGitHubPullRequests,
  getGitHubToken,
} from "@/lib/integrations/github";
import { getLocale, getTranslator } from "@/lib/i18n/server";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "GitHub repository" };

export default async function GitHubRepositoryPage({ params }: { params: Promise<{ projectId: string }> }) {
  const [{ projectId }, { user }, t, locale] = await Promise.all([params, getAuthenticatedUser(), getTranslator(), getLocale()]);
  const project = await getProjectById(user.id, projectId);
  if (!project?.github_full_name) notFound();

  let data: Awaited<ReturnType<typeof loadRepository>> | null = null;
  try {
    data = await loadRepository(project.github_full_name);
  } catch {
    data = null;
  }

  return (
    <div className="space-y-6">
      <Link href="/dashboard/github" className="inline-flex items-center gap-2 text-xs text-zinc-500 hover:text-violet-200"><ArrowLeft className="size-3.5 rtl:rotate-180" />GitHub</Link>
      <PageHeader title={project.github_full_name} description={project.description ?? t("noDescription")} actions={project.repository_url ? <a href={project.repository_url} target="_blank" rel="noopener noreferrer" className={buttonStyles("secondary", "md")}><ExternalLink className="size-4" />{t("openExternal")}</a> : null} />
      {!data ? <Card><EmptyState title={t("errorTitle")} description={t("authorizationRequired")} /></Card> : (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card><CardHeader><div><CardTitle>{t("branches")}</CardTitle><CardDescription>{project.default_branch ?? "—"}</CardDescription></div><GitBranch className="size-4 text-zinc-700" /></CardHeader><CardContent>{data.branches.length === 0 ? <p className="text-sm text-zinc-600">{t("noBranches")}</p> : <div className="space-y-2">{data.branches.map((branch) => <div key={branch.name} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-black/20 p-3"><GitBranch className="size-3.5 text-zinc-600" /><span className="flex-1 truncate font-mono text-xs text-zinc-300">{branch.name}</span>{branch.protected ? <Badge tone="gold">protected</Badge> : null}</div>)}</div>}</CardContent></Card>
          <Card><CardHeader><div><CardTitle>{t("commits")}</CardTitle><CardDescription>{t("details")}</CardDescription></div><GitCommitHorizontal className="size-4 text-zinc-700" /></CardHeader><CardContent>{data.commits.length === 0 ? <p className="text-sm text-zinc-600">{t("noCommits")}</p> : <div className="divide-y divide-white/[0.05]">{data.commits.map((commit) => <a key={commit.sha} href={commit.html_url} target="_blank" rel="noopener noreferrer" className="block py-3 first:pt-0 last:pb-0"><p className="line-clamp-2 text-xs text-zinc-300">{commit.commit.message}</p><p className="mt-1 font-mono text-[10px] text-zinc-700">{commit.sha.slice(0, 7)} · {commit.commit.author.name} · {formatDate(commit.commit.author.date, locale)}</p></a>)}</div>}</CardContent></Card>
          <Card><CardHeader><div><CardTitle>{t("issues")}</CardTitle><CardDescription>{data.issues.length.toString()}</CardDescription></div><CircleDot className="size-4 text-zinc-700" /></CardHeader><CardContent>{data.issues.length === 0 ? <p className="text-sm text-zinc-600">{t("noIssues")}</p> : <div className="divide-y divide-white/[0.05]">{data.issues.map((issue) => <a key={issue.number} href={issue.html_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"><Badge tone={issue.state === "open" ? "emerald" : "zinc"}>#{issue.number}</Badge><span className="min-w-0 flex-1 truncate text-xs text-zinc-300">{issue.title}</span><span className="text-[10px] text-zinc-700">{issue.comments}</span></a>)}</div>}</CardContent></Card>
          <Card><CardHeader><div><CardTitle>{t("pullRequests")}</CardTitle><CardDescription>{data.pullRequests.length.toString()}</CardDescription></div><GitPullRequest className="size-4 text-zinc-700" /></CardHeader><CardContent>{data.pullRequests.length === 0 ? <p className="text-sm text-zinc-600">{t("noPullRequests")}</p> : <div className="divide-y divide-white/[0.05]">{data.pullRequests.map((pull) => <a key={pull.number} href={pull.html_url} target="_blank" rel="noopener noreferrer" className="block py-3 first:pt-0 last:pb-0"><div className="flex items-center gap-2"><Badge tone={pull.state === "open" ? "emerald" : "zinc"}>#{pull.number}</Badge><span className="min-w-0 flex-1 truncate text-xs text-zinc-300">{pull.title}</span></div><p className="mt-1 font-mono text-[10px] text-zinc-700">{pull.head.ref} → {pull.base.ref}</p></a>)}</div>}</CardContent></Card>
        </div>
      )}
    </div>
  );
}

async function loadRepository(fullName: string) {
  const token = await getGitHubToken();
  const [branches, commits, issues, pullRequests] = await Promise.all([
    fetchGitHubBranches(token, fullName),
    fetchGitHubCommits(token, fullName),
    fetchGitHubIssues(token, fullName),
    fetchGitHubPullRequests(token, fullName),
  ]);
  return { branches, commits, issues, pullRequests };
}
