/**
 * Bounded local retrieval over owner-scoped operational metadata.
 * No embeddings, repository contents, secrets, URLs, commit text, or arbitrary
 * descriptions leave this boundary. Project labels remain untrusted data.
 */
import { redactSecretText } from "./redact";

export const MAX_RETRIEVAL_CANDIDATES = 500;
export const RETRIEVAL_LIMIT = 6;
export const PROJECT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ProjectMetadata = {
  id: string;
  name: string;
  slug: string;
  status: string;
  framework: string | null;
  health_status: string;
  response_time_ms: number | null;
  last_checked_at: string | null;
  last_deployed_at: string | null;
};

export type RetrievedProject = {
  sourceId: string;
  id: string;
  name: string;
  status: string;
  framework: string | null;
  health: string;
  responseTimeMs: number | null;
  lastCheckedAt: string | null;
  lastDeployment: string | null;
};

export type AssistantCitation = { id: string; label: string; href: string };

const states = new Set(["active", "development", "paused", "offline", "archived"]);
const healthStates = new Set(["unknown", "online", "offline", "degraded"]);
const frameworks = new Map([
  ["nextjs", "Next.js"], ["next", "Next.js"], ["react", "React"], ["nuxtjs", "Nuxt"],
  ["nuxt", "Nuxt"], ["vue", "Vue"], ["vuejs", "Vue"], ["vite", "Vite"],
  ["svelte", "Svelte"], ["sveltekit", "SvelteKit"], ["astro", "Astro"],
  ["angular", "Angular"], ["express", "Express"], ["nodejs", "Node.js"],
  ["flask", "Flask"], ["django", "Django"], ["remix", "Remix"], ["other", "Other"],
]);
const normalize = (text: string) => text.normalize("NFKC").toLowerCase()
  .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
  .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
  .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const compact = (text: string) => normalize(text).replace(/ /g, "");

function safeLabel(value: string, fallback: string) {
  // Names and slugs are the only free-form metadata admitted. Reject suspicious
  // labels rather than trying to salvage pieces of them.
  const v = value.normalize("NFKC").trim();
  return v.length <= 80 && /^[\p{L}\p{M}\p{N} ._-]+$/u.test(v)
    && !/[a-z0-9]{32,}/i.test(v)
    && redactSecretText(v) === v
    && !/\b(?:token|secret|password|api[_ -]?key|credential)\b/i.test(v)
    ? v : fallback;
}

export function safeTimestamp(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

export function safeDuration(value: number | null) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
}

const stop = new Set(normalize("a an the is are of on for to and or what which where how my me i it its about show tell list projects project status workspace summarize current latest details deployment deployments health check please fix first should need can do duplicate duplicated look looks any اي ايه ما ماذا هل عن في من علي الي انا لي لخص ملخص مشروع المشاريع مشروعي حاله حاله اعرض اظهر كل دلوقتي اللي ال عندي اصلح اول ايهم وبعدين مكرره مكرر").split(" "));
const intents = [
  { health: "offline", terms: ["down", "offline", "unreachable", "outage", "واقعة", "واقع", "متوقفة", "متوقف", "مش شغال", "معطلة"] },
  { health: "degraded", terms: ["degraded", "slow", "latency", "بطيء", "بطيئة", "بطء", "متدهور"] },
  { health: "online", terms: ["online", "healthy", "working", "شغالة", "شغال", "متاحة"] },
  { health: "unknown", terms: ["unmonitored", "unknown", "غير مراقبة", "مجهولة"] },
] as const;
const allIntentWords = new Set(intents.flatMap((item) => item.terms.flatMap((term) => normalize(term).split(" "))));
function hasTerm(query: string, term: string) { return (" " + query + " ").includes(" " + normalize(term) + " "); }

export function retrieveProjects(rows: readonly ProjectMetadata[], query: string, limit = RETRIEVAL_LIMIT) {
  const q = normalize(query.slice(0, 4000));
  const qWords = q.split(" ").filter((word) => word && !stop.has(word) && !allIntentWords.has(word));
  const queryWords = new Set(q.split(" "));
  const matchingHealth = intents.filter((intent) => intent.terms.some((term) => hasTerm(q, term))).map((intent) => intent.health);
  if (["fix first", "what should i fix", "اصلح ايه الاول", "اصلح ايه اول"].some((term) => hasTerm(q, term))) matchingHealth.push("offline", "degraded");
  const selectedHealth = matchingHealth.includes("offline") ? matchingHealth.filter((status) => status !== "online") : matchingHealth;
  const candidates = rows.slice(0, MAX_RETRIEVAL_CANDIDATES).flatMap((row) => {
    if (!PROJECT_UUID.test(row.id) || row.status === "archived") return [];
    const name = safeLabel(row.name, "");
    const slug = safeLabel(row.slug, "");
    const nameWords = new Set(normalize(name + " " + slug).split(" ").filter(Boolean));
    const forms = [name, slug].filter((form) => compact(form).length >= 3);
    const phraseMatch = forms.some((form) => hasTerm(q, form) || queryWords.has(compact(form)));
    const matches = qWords.filter((word) => nameWords.has(word));
    const score = (phraseMatch ? 100 : 0) + matches.length * 10;
    const framework = frameworks.get(compact(row.framework ?? "")) ?? null;
    const health = healthStates.has(row.health_status) ? row.health_status : "unknown";
    const frameworkMatch = Boolean(framework && hasTerm(q, framework));
    const statusMatch = Boolean(states.has(row.status) && hasTerm(q, row.status));
    const project = {
      id: row.id, name: name || "Project", status: states.has(row.status) ? row.status : "unknown",
      framework, health, responseTimeMs: safeDuration(row.response_time_ms),
      lastCheckedAt: safeTimestamp(row.last_checked_at), lastDeployment: safeTimestamp(row.last_deployed_at),
    };
    return [{ score, frameworkMatch, statusMatch, project }];
  });
  const named = candidates.filter((item) => item.score > 0);
  const duplicateQuery = ["duplicate", "duplicated", "مكرر", "مكررة"].some((term) => hasTerm(q, term));
  const duplicateNames = new Map<string, number>();
  if (duplicateQuery) for (const item of candidates) {
    const name = compact(item.project.name);
    if (name && name !== "project") duplicateNames.set(name, (duplicateNames.get(name) ?? 0) + 1);
  }
  const ranking = named.length ? named : candidates.filter((item) => item.frameworkMatch ||
    (duplicateQuery && (duplicateNames.get(compact(item.project.name)) ?? 0) > 1) ||
    (selectedHealth.length ? selectedHealth.some((status) => status === item.project.health) : item.statusMatch));
  ranking.sort((a,b) => b.score - a.score || Number(b.frameworkMatch) - Number(a.frameworkMatch) ||
    (a.project.name < b.project.name ? -1 : a.project.name > b.project.name ? 1 : a.project.id.localeCompare(b.project.id)));
  return ranking.slice(0, Math.max(0, Math.min(RETRIEVAL_LIMIT, limit))).map((item, index) => ({
    sourceId: "P" + (index + 1), ...item.project,
  }));
}

export function projectCitations(projects: readonly RetrievedProject[]): AssistantCitation[] {
  return [
    { id: "S0", label: "Workspace summary", href: "/dashboard" },
    ...projects.filter((p) => PROJECT_UUID.test(p.id)).map((p) => ({
      id: p.sourceId, label: p.name, href: "/dashboard/projects/" + p.id,
    })),
  ];
}

export function resolveCitations(ids: readonly string[] | undefined, sources: readonly AssistantCitation[]) {
  const valid = new Map(sources.map((source) => [source.id, source]));
  return [...new Set(ids ?? [])].slice(0, 8).flatMap((id) => {
    const source = valid.get(id);
    return source ? [source] : [];
  });
}
