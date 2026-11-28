// Pure helpers for the vault list, kept out of the client component so they can
// be tested without a browser.

export type VaultScope = "all" | "dashboards";

export type VaultFilterableEntry = {
  siteName: string;
  siteUrl: string | null;
  dashboardUrl: string | null;
  username: string;
  projectName: string | null;
  hasDashboard: boolean;
};

export function countDashboards(entries: { hasDashboard: boolean }[]): number {
  return entries.filter((entry) => entry.hasDashboard).length;
}

export function filterVaultEntries<T extends VaultFilterableEntry>(
  entries: T[],
  options: { query?: string; scope?: VaultScope } = {},
): T[] {
  const needle = (options.query ?? "").trim().toLowerCase();
  const scope = options.scope ?? "all";

  return entries.filter((entry) => {
    if (scope === "dashboards" && !entry.hasDashboard) return false;
    if (!needle) return true;
    return [entry.siteName, entry.siteUrl ?? "", entry.dashboardUrl ?? "", entry.username, entry.projectName ?? ""].some(
      (value) => value.toLowerCase().includes(needle),
    );
  });
}
