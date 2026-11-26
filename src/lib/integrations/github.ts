import "server-only";

import { getToken } from "@vercel/connect";

export type GitHubProfile = {
  id: number;
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
};

export type GitHubRepository = {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  private: boolean;
  archived: boolean;
  default_branch: string;
  language: string | null;
  topics: string[];
  updated_at: string;
  owner: {
    id: number;
    login: string;
    avatar_url: string;
    html_url: string;
  };
};

export async function getGitHubToken() {
  const connector = process.env.GITHUB_CONNECTOR_UID?.trim();
  if (!connector) throw new Error("GITHUB_CONNECTOR_UID is not configured.");

  return getToken(connector, {
    subject: { type: "app" },
    scopes: ["*"],
  });
}

async function githubRequest<T>(token: string, path: string): Promise<T> {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "MOTRIX-HUB",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const message = response.status === 401 ? "GitHub authorization expired." : `GitHub API request failed (${response.status}).`;
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export async function fetchGitHubProfile(token: string) {
  const result = await githubRequest<{ repositories: GitHubRepository[] }>(
    token,
    "/installation/repositories?per_page=1",
  );
  const owner = result.repositories[0]?.owner;
  if (!owner) throw new Error("No GitHub repositories are available to this installation.");
  return {
    id: owner.id,
    login: owner.login,
    name: owner.login,
    avatar_url: owner.avatar_url,
    html_url: owner.html_url,
  } satisfies GitHubProfile;
}

export async function fetchGitHubRepositories(token: string) {
  const repositories: GitHubRepository[] = [];

  for (let page = 1; page <= 5; page += 1) {
    const result = await githubRequest<{ repositories: GitHubRepository[] }>(
      token,
      `/installation/repositories?per_page=100&page=${page}`,
    );
    repositories.push(...result.repositories);
    if (result.repositories.length < 100) break;
  }

  return repositories;
}

export type GitHubBranch = { name: string; commit: { sha: string }; protected: boolean };
export type GitHubCommit = {
  sha: string;
  html_url: string;
  commit: { message: string; author: { name: string; date: string } };
};
export type GitHubIssue = {
  number: number;
  title: string;
  state: "open" | "closed";
  html_url: string;
  user: { login: string };
  created_at: string;
  comments: number;
};
export type GitHubPullRequest = GitHubIssue & {
  draft: boolean;
  head: { ref: string };
  base: { ref: string };
};

function repoPath(fullName: string) {
  return fullName.split("/").map(encodeURIComponent).join("/");
}

export function fetchGitHubBranches(token: string, fullName: string) {
  return githubRequest<GitHubBranch[]>(token, `/repos/${repoPath(fullName)}/branches?per_page=100`);
}

export function fetchGitHubCommits(token: string, fullName: string, branch?: string) {
  const query = new URLSearchParams({ per_page: "20" });
  if (branch) query.set("sha", branch);
  return githubRequest<GitHubCommit[]>(token, `/repos/${repoPath(fullName)}/commits?${query}`);
}

export async function fetchGitHubIssues(token: string, fullName: string) {
  const issues = await githubRequest<Array<GitHubIssue & { pull_request?: unknown }>>(
    token,
    `/repos/${repoPath(fullName)}/issues?state=all&per_page=30`,
  );
  return issues.filter((issue) => !issue.pull_request);
}

export function fetchGitHubPullRequests(token: string, fullName: string) {
  return githubRequest<GitHubPullRequest[]>(token, `/repos/${repoPath(fullName)}/pulls?state=all&per_page=30`);
}
