import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const exec = promisify(execFile);

export function validateSites(sites) {
  if (!Array.isArray(sites) || !sites.length) throw new Error("Expected nonempty uptime inventory");
  const names = new Set();
  const activeUrls = new Set();
  for (const site of sites) {
    if (!site || typeof site.name !== "string" || !/^[A-Za-z0-9._-]+$/.test(site.name)
      || typeof site.url !== "string" || typeof site.active !== "boolean") throw new Error("Invalid uptime entry");
    const parsed = new URL(site.url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.search || parsed.hash) throw new Error("Unsafe uptime URL");
    if (names.has(site.name)) throw new Error("Duplicate uptime name");
    names.add(site.name);
    if (site.active) {
      if (activeUrls.has(parsed.href)) throw new Error("Duplicate active uptime URL");
      activeUrls.add(parsed.href);
    } else if (typeof site.reason !== "string" || !site.reason.trim()) throw new Error("Retired entry requires a reason");
  }
  return sites;
}

// A public probe can establish reachability, not signed-in application health.
export function reachable(code) {
  return /^(?:2\d\d|3\d\d|401|403)$/.test(code);
}

export function alertFingerprint(failures) {
  const normalized = failures.map(({ name, url, code }) => [name, url, code]).sort((a, b) =>
    JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
}

export function alertMarker(failures) {
  return "<!-- motrix-uptime:" + alertFingerprint(failures) + " -->";
}

export function alreadyReported(failures, openIssues) {
  const marker = alertMarker(failures);
  return openIssues.some((issue) => typeof issue.body === "string" && issue.body.includes(marker));
}

export function buildAlert(failures, timestamp) {
  return [
    alertMarker(failures),
    "الفحص الليلي لقى مواقع مش رادة:",
    "",
    ...failures.map(({ name, url, code }) => "- **" + name + "** — " + url + " (HTTP " + code + ")"),
    "",
    "الفحص اتعمل في " + timestamp + ".",
    "",
    "الفحص يقيس الوصول العام فقط؛ لا يثبت صحة تسجيل الدخول أو قاعدة البيانات.",
  ].join("\n");
}

async function probe(site) {
  // Never put GitHub credentials in a child that only needs public HTTP.
  const env = { ...process.env };
  delete env.GH_TOKEN;
  delete env.GITHUB_TOKEN;
  try {
    const { stdout } = await exec("curl", [
      "--silent", "--show-error", "--output", "/dev/null", "--write-out", "%{http_code}",
      "--location", "--max-redirs", "5", "--max-time", "20", "--proto", "=https",
      "--proto-redir", "=https", "--user-agent", "moataz-uptime-check/1.0", "--", site.url,
    ], { env, timeout: 22000, maxBuffer: 4096 });
    return { ...site, code: /^\d{3}$/.test(stdout.trim()) ? stdout.trim() : "000" };
  } catch {
    return { ...site, code: "000" };
  }
}

async function main() {
  const inventory = validateSites(JSON.parse(await readFile(new URL("./uptime-sites.json", import.meta.url), "utf8")));
  const active = inventory.filter((site) => site.active);
  for (const site of inventory.filter((site) => !site.active)) console.log("RETIRED " + site.name + " — " + site.reason);
  const results = [];
  // Bounded concurrency avoids the old sequential worst-case timeout.
  for (let index = 0; index < active.length; index += 4) {
    results.push(...await Promise.all(active.slice(index, index + 4).map(probe)));
  }
  for (const result of results) console.log((reachable(result.code) ? "REACHABLE" : "DOWN") + " " + result.code + " " + result.name + " " + result.url);
  const failures = results.filter((result) => !reachable(result.code));
  console.log("checked " + results.length + " active sites");
  if (!failures.length) return;
  const repo = process.env.REPO;
  if (!repo || !/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(repo)) throw new Error("Missing repository for uptime alerts");
  const { stdout } = await exec("gh", [
    "issue", "list", "--repo", repo, "--state", "open", "--limit", "100",
    "--search", "Uptime in:title", "--json", "number,body",
  ], { timeout: 30000, maxBuffer: 2 * 1024 * 1024 });
  if (alreadyReported(failures, JSON.parse(stdout))) {
    console.log("Identical outage already has an open issue; no duplicate created.");
    return;
  }
  const date = new Date().toISOString();
  await exec("gh", [
    "issue", "create", "--repo", repo, "--title", "Uptime: مواقع واقعة (" + date.slice(0, 10) + ")",
    "--body", buildAlert(failures, date),
  ], { timeout: 30000 });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => { console.error("Uptime check failed:", error instanceof Error ? error.name : "Unknown error"); process.exitCode = 1; });
}
