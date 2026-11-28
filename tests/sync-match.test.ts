/**
 * Copyright (c) 2026 Moataz Mohamed (@moatazsmohamed). All rights reserved.
 * Unauthorized copying, redistribution or reuse is prohibited. See LICENSE.
 * Authorship marker: mm-0270ce6f8bdf8f9c
 */
import assert from "node:assert/strict";
import test from "node:test";
import { findProjectForRepository, type MatchableProject } from "@/lib/integrations/match";

const base = { status: "active", github_repo_id: null, github_full_name: null, repository_url: null, vercel_project_name: null };
const repo = { id: 7, name: "menux", full_name: "me/menux", html_url: "https://github.com/me/menux" };

test("a repository matches the Vercel project with the same name instead of creating a duplicate", () => {
  const rows: MatchableProject[] = [{ ...base, id: "v1", name: "menux", slug: "menux", vercel_project_name: "menux" }];
  assert.equal(findProjectForRepository(rows, repo)?.id, "v1");
});

test("matching is stable on a second run once the repo id is attached", () => {
  const rows: MatchableProject[] = [{ ...base, id: "v1", name: "menux", slug: "menux", github_repo_id: 7, github_full_name: "me/menux" }];
  assert.equal(findProjectForRepository(rows, repo)?.id, "v1");
});

test("archived or already linked projects are not claimed by name", () => {
  const archived: MatchableProject[] = [{ ...base, id: "a", name: "menux", slug: "menux", status: "archived" }];
  assert.equal(findProjectForRepository(archived, repo), undefined);
  const linked: MatchableProject[] = [{ ...base, id: "b", name: "menux", slug: "menux", github_repo_id: 99 }];
  assert.equal(findProjectForRepository(linked, repo), undefined);
});

test("one project is claimed by only one repository", () => {
  const rows: MatchableProject[] = [{ ...base, id: "v1", name: "menux", slug: "menux" }];
  const claimed = new Set<string>(["v1"]);
  assert.equal(findProjectForRepository(rows, repo, claimed), undefined);
});
