import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { validateSites, reachable, alertFingerprint, alertMarker, alreadyReported, buildAlert } from "../scripts/uptime-check.mjs";

test("canonical uptime inventory is validated and retired portfolio remains explicit", async () => {
  const entries = validateSites(JSON.parse(await readFile(new URL("../scripts/uptime-sites.json", import.meta.url), "utf8")));
  assert.equal(entries.length, 71);
  assert.equal(entries.filter((site: { active: boolean }) => site.active).length, 70);
  const active = new Map(entries.filter((site: { active: boolean }) => site.active).map((site: { name: string; url: string }) => [site.name, site.url]));
  const expected = {
  "taqasim": "https://taqasim.pages.dev",
  "zakhraf": "https://zakhraf.pages.dev",
  "car-showcase": "https://car-showcase-amg.pages.dev",
  "halyard": "https://halyard-47j.pages.dev",
  "linux-quiz-arabic": "https://linux-quiz-arabic.pages.dev",
  "moataz-folio": "https://mo3taz.me",
  "khazna": "https://khazna-5pt.pages.dev",
  "moataz-ai": "https://moataz-ai.pages.dev",
  "computer-explorer": "https://computer-explorer-2v0.pages.dev",
  "nawa-studio": "https://nawa-studio.pages.dev",
  "pcverse": "https://pcverse.pages.dev"
};
  for (const [name,url] of Object.entries(expected)) assert.equal(active.get(name), url);
  const retired = entries.find((site: { name: string }) => site.name === "moataz-portfolio");
  assert.equal(retired.active, false);
  assert.match(retired.reason, /mo3taz\.me/);
});

test("validation rejects credentials, duplicates and unexplained retirement without any network", () => {
  const site = { name: "test", url: "https://example.invalid", active: true };
  assert.throws(() => validateSites([site, site]), /Duplicate/);
  assert.throws(() => validateSites([site, { ...site, name: "test2" }]), /Duplicate/);
  assert.throws(() => validateSites([{ ...site, url: "https://user:pass@example.invalid" }]), /Unsafe/);
  assert.throws(() => validateSites([{ ...site, active: false }]), /reason/);
  assert.throws(() => validateSites([{ ...site, url: "https://example.invalid/?key=synthetic" }]), /Unsafe/);
});

test("reachability policy is explicit; transport and 404/500 are not reachable", () => {
  for (const code of ["200", "204", "302", "401", "403"]) assert.equal(reachable(code), true);
  for (const code of ["000", "404", "429", "500", "000000"]) assert.equal(reachable(code), false);
});

test("stable outage fingerprint deduplicates ordering; new status or URL deserves separate alert", () => {
  const a = { name: "one", url: "https://one.invalid", code: "404" };
  const b = { name: "two", url: "https://two.invalid", code: "000" };
  assert.equal(alertFingerprint([a,b]), alertFingerprint([b,a]));
  assert.notEqual(alertFingerprint([a,b]), alertFingerprint([a, { ...b, code: "500" }]));
  assert.notEqual(alertFingerprint([a,b]), alertFingerprint([a, { ...b, url: "https://new.invalid" }]));
  const body = buildAlert([a,b], "2026-12-27T02:00:00Z");
  assert.ok(body.includes(alertMarker([b,a])));
  assert.equal(alreadyReported([b,a], [{ body }]), true);
  assert.equal(alreadyReported([a], [{ body }]), false);
});
