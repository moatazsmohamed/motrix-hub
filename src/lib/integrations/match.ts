export type MatchableProject = {
  id: string;
  name: string;
  slug: string;
  status?: string | null;
  github_repo_id: number | null;
  github_full_name: string | null;
  repository_url: string | null;
  vercel_project_name: string | null;
};

export type MatchableRepository = {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
};

export function normalizeProjectName(value: string | null | undefined) {
  return (value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/**
 * Finds the existing project a GitHub repository belongs to, so the sync never
 * creates a second row for an app that Vercel already synced.
 * Order: same repo id, same full name, same repo url, then the same normalized
 * name on a live project that has no repository yet.
 */
export function findProjectForRepository<T extends MatchableProject>(
  rows: T[],
  repository: MatchableRepository,
  claimed: Set<string> = new Set(),
): T | undefined {
  const free = (row: T) => !claimed.has(row.id);
  const exact =
    rows.find((row) => row.github_repo_id === repository.id && free(row)) ??
    rows.find((row) => row.github_full_name === repository.full_name && free(row)) ??
    rows.find((row) => row.repository_url === repository.html_url && free(row));
  if (exact) return exact;

  const target = normalizeProjectName(repository.name);
  if (!target) return undefined;
  return rows.find(
    (row) =>
      free(row) &&
      row.status !== "archived" &&
      row.github_repo_id === null &&
      [row.name, row.vercel_project_name, row.slug].some((candidate) => normalizeProjectName(candidate) === target),
  );
}
