import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

test("cloudflare sync never matches projects by bare name", () => {
  const src = readFileSync("src/lib/integrations/cloudflare.ts", "utf8");
  assert.ok(src.includes("byGitHub"));
  assert.ok(src.includes("byUrl"));
  assert.ok(!/byName/.test(src));
});

test("cloudflare token is read from env only", () => {
  const src = readFileSync("src/lib/integrations/cloudflare.ts", "utf8");
  assert.ok(src.includes("process.env.CLOUDFLARE_API_TOKEN"));
});
