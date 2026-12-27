import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { retrieveProjects, projectCitations, resolveCitations, MAX_RETRIEVAL_CANDIDATES, RETRIEVAL_LIMIT } from "@/lib/assistant/retrieval";
import { parseBrainReply } from "@/lib/assistant/brain";
import { assistantChatSuccess } from "@/lib/assistant/chat-contract";
import { redactSecretText } from "@/lib/assistant/redact";

const id = (n: number) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const row = (n: number, name: string, health = "unknown", framework: string | null = null, status = "active") => ({
  id: id(n), name, slug: name.toLowerCase().replaceAll(" ", "-"), status,
  framework, health_status: health, response_time_ms: 230,
  last_checked_at: "2026-11-20T10:00:00Z", last_deployed_at: null,
});

// A deliberately synthetic dataset: the named target is beyond the previous
// fixed 20 recent project context; unrelated rows mimic newer activity.
const corpus = [
  ...Array.from({ length: 24 }, (_, i) => row(i + 100, "Noise " + (i + 1))),
  row(1, "Atlas Portal", "online", "Next.js"),
  row(2, "Atlas Admin", "degraded", "React"),
  row(3, "مكتبة النجوم", "offline", "Next.js"),
  row(4, "سِكّة", "online", "React"),
  row(5, "Cedar API", "offline", "Express"),
  row(6, "Alpha", "online", "Astro"),
  row(7, "AlphaBeta", "unknown", "Vite"),
  row(8, "Archived Portal", "offline", "React", "archived"),
  row(9, "Harbor", "unknown", null, "development"),
];

const cases = [
  { query: "What is the status of Atlas Portal?", relevant: [1] },
  { query: "Atlas Admin deployment", relevant: [2] },
  { query: "atlasportal health", relevant: [1] },
  { query: "إيه حالة مكتبة النجوم", relevant: [3] },
  { query: "سكة شغالة؟", relevant: [4] },
  { query: "Which projects are down?", relevant: [3, 5] },
  { query: "المشاريع اللي واقعة", relevant: [3, 5] },
  { query: "slow projects", relevant: [2] },
  { query: "show Next.js projects", relevant: [1, 3] },
  { query: "Alpha status", relevant: [6] },
  { query: "Cedar API online?", relevant: [5] },
  { query: "development projects", relevant: [9] },
  { query: "quasar telescope", relevant: [] },
  { query: "مشروع زحل المجهول", relevant: [] },
];

test("offline retrieval eval: recall@3, MRR@3, and no-match abstention", () => {
  let sumRecall = 0, sumReciprocalRank = 0, positives = 0, negatives = 0, abstained = 0;
  for (const sample of cases) {
    const results = retrieveProjects(corpus, sample.query, 3).map((project) => project.id);
    const relevant = sample.relevant.map(id);
    if (!relevant.length) { negatives++; if (!results.length) abstained++; continue; }
    positives++;
    sumRecall += relevant.filter((key) => results.includes(key)).length / relevant.length;
    const first = results.findIndex((key) => relevant.includes(key));
    sumReciprocalRank += first < 0 ? 0 : 1 / (first + 1);
    assert.ok(first >= 0, "no relevant source: " + sample.query);
  }
  const metrics = { queries: cases.length, recallAt3: sumRecall / positives, mrrAt3: sumReciprocalRank / positives, abstention: abstained / negatives };
  console.log("retrieval_eval " + JSON.stringify(metrics));
  assert.ok(metrics.recallAt3 >= 0.95);
  assert.ok(metrics.mrrAt3 >= 0.9);
  assert.equal(metrics.abstention, 1);
});

test("retrieval bounds results and never claims archived or out-of-cap inventory", () => {
  const many = Array.from({ length: MAX_RETRIEVAL_CANDIDATES }, (_, i) => row(i + 10, "Test " + i, "offline"));
  assert.equal(retrieveProjects(many, "offline").length, RETRIEVAL_LIMIT);
  assert.deepEqual(retrieveProjects([...many, row(1000, "Outside Cap")], "Outside Cap"), []);
  assert.deepEqual(retrieveProjects(corpus, "Archived Portal").map((project) => project.id).includes(id(8)), false);
});

test("retrieval projects allowlisted metadata, not raw secrets/logs/URLs even via malicious fields", () => {
  const malicious = {
    ...row(20, "ghp_SYNTHETICABCDEFGHIJKLMNOP1234567890", "offline", "token=synthetic"),
    slug: "credential=synthetic", last_checked_at: "https://private.invalid/token",
    description: "PRIVATE_DESCRIPTION_SENTINEL", production_url: "https://private.invalid/admin",
    owner_id: "PRIVATE_OWNER_SENTINEL", tokens: ["PRIVATE_TOKEN_SENTINEL"],
  };
  const selected = retrieveProjects([malicious], "down");
  assert.equal(selected.length, 1);
  assert.equal(selected[0].name, "Project");
  assert.equal(selected[0].framework, null);
  assert.equal(selected[0].lastCheckedAt, null);
  const serialized = JSON.stringify(selected);
  assert.doesNotMatch(serialized, /SYNTHETIC|PRIVATE_|private\.invalid|credential=/);
  assert.deepEqual(Object.keys(selected[0]).sort(), [
    "sourceId", "id", "name", "status", "framework", "health", "responseTimeMs", "lastCheckedAt", "lastDeployment",
  ].sort());
});

test("citations are current-source IDs only, deduplicated, and use server-built dashboard routes", () => {
  const retrieved = retrieveProjects(corpus, "Alpha status");
  const sources = projectCitations(retrieved);
  const provider = parseBrainReply({ reply: "Alpha is online.", citations: ["P1", "P1", "P6", "S0", "https://attacker.invalid", { href: "javascript:alert(1)" }] });
  const response = assistantChatSuccess(provider, sources);
  assert.equal(response.ok, true);
  if (!response.ok) throw Error("Expected success");
  assert.deepEqual(response.data.citations, [{ id: "P1", label: "Alpha", href: "/dashboard/projects/" + id(6) }, { id: "S0", label: "Workspace summary", href: "/dashboard" }]);
  assert.doesNotMatch(JSON.stringify(response), /attacker|javascript|citationIds/);
  assert.deepEqual(resolveCitations(["P6"], sources), []);
});

test("known credential shapes are scrubbed from assistant messages", () => {
  const fixture = "api_key=synthetic-value ghp_SYNTHETICTEST1234567890 github_pat_SYNTHETIC23 eyJsynthetic.payload.signature";
  assert.doesNotMatch(redactSecretText(fixture), /synthetic-value|ghp_|github_pat_|eyJsynthetic/);
});

test("grounding database contract scopes project metadata and deployment joins to the owner", async () => {
  const data = await readFile(new URL("../src/lib/assistant/data.ts", import.meta.url), "utf8");
  const projectSection = data.slice(data.indexOf("export async function listAssistantGroundingProjects"), data.indexOf("export async function listAssistantGroundingDeployments"));
  const deploymentSection = data.slice(data.indexOf("export async function listAssistantGroundingDeployments"), data.indexOf("export async function getAssistantGroundingIntegrations"));
  assert.match(projectSection, /\.eq\("owner_id", ownerId\)/);
  assert.match(deploymentSection, /\.eq\("projects.owner_id", ownerId\)/);
  assert.doesNotMatch(projectSection, /description|production_url|repository_url|admin_url|select\("\*"/);
  assert.doesNotMatch(deploymentSection, /commit_message|external_id|error_message|select\("\*"/);
});
