import assert from "node:assert/strict";
import test from "node:test";
import { countDashboards, filterVaultEntries, type VaultFilterableEntry } from "@/lib/vault/filter";

const entries: VaultFilterableEntry[] = [
  {
    siteName: "batu-club-portal",
    siteUrl: "https://batu-club-portal.vercel.app",
    dashboardUrl: null,
    username: "",
    projectName: null,
    hasDashboard: false,
  },
  {
    siteName: "Flowza admin",
    siteUrl: "https://flowza-murex.vercel.app",
    dashboardUrl: "https://flowza-murex.vercel.app/admin",
    username: "admin@flowza.app",
    projectName: "Flowza",
    hasDashboard: true,
  },
  {
    siteName: "GitHub (moatazsmohamed)",
    siteUrl: null,
    dashboardUrl: "https://github.com",
    username: "moatazsmohamed",
    projectName: null,
    hasDashboard: true,
  },
];

test("dashboards scope keeps only sites that have a dashboard", () => {
  const visible = filterVaultEntries(entries, { scope: "dashboards" });
  assert.deepEqual(visible.map((entry) => entry.siteName), ["Flowza admin", "GitHub (moatazsmohamed)"]);
});

test("all scope keeps every site", () => {
  assert.equal(filterVaultEntries(entries, { scope: "all" }).length, 3);
  assert.equal(filterVaultEntries(entries).length, 3);
});

test("search matches site name, site link, dashboard link, username and project", () => {
  assert.deepEqual(filterVaultEntries(entries, { query: "batu-club" }).map((entry) => entry.siteName), ["batu-club-portal"]);
  assert.deepEqual(filterVaultEntries(entries, { query: "/admin" }).map((entry) => entry.siteName), ["Flowza admin"]);
  assert.deepEqual(filterVaultEntries(entries, { query: "flowza.app" }).map((entry) => entry.siteName), ["Flowza admin"]);
  assert.deepEqual(filterVaultEntries(entries, { query: "moatazsmohamed" }).map((entry) => entry.siteName), ["GitHub (moatazsmohamed)"]);
  assert.deepEqual(filterVaultEntries(entries, { query: "flowza", scope: "all" }).length, 1);
});

test("search and dashboards scope combine", () => {
  assert.deepEqual(filterVaultEntries(entries, { query: "batu", scope: "dashboards" }), []);
  assert.deepEqual(filterVaultEntries(entries, { query: "flowza", scope: "dashboards" }).map((entry) => entry.siteName), ["Flowza admin"]);
});

test("countDashboards counts only dashboard sites", () => {
  assert.equal(countDashboards(entries), 2);
  assert.equal(countDashboards([]), 0);
});
