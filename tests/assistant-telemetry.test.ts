import assert from "node:assert/strict";
import test from "node:test";
import { startAssistantChatTelemetry } from "@/lib/assistant/telemetry";

test("assistant telemetry measures elapsed time and reports counts without content", () => {
  let now = 100;
  const emit = startAssistantChatTelemetry("gemini", () => now);
  now = 225.6;
  const record = emit("ok", "provider", [
    { type: "deployment.rollback", description: "SYNTHETIC_PRIVATE_TEXT", requiresApproval: false, params: { deploymentId: "SYNTHETIC_PRIVATE_ID" } },
    { type: "monitoring.run_check", description: "SYNTHETIC_PRIVATE_TEXT", requiresApproval: false },
  ]);

  assert.equal(record.event, "assistant.chat");
  assert.equal(record.version, 1);
  assert.match(record.requestId, /^[a-f0-9-]{36}$/i);
  assert.equal(record.provider, "gemini");
  assert.equal(record.durationMs, 126);
  assert.equal(record.suggestedActions, 2);
  assert.equal(record.impactfulActions, 1);
  assert.equal(record.stage, "provider");
  assert.equal(record.outcome, "ok");
  assert.doesNotMatch(JSON.stringify(record), /SYNTHETIC_PRIVATE/);
});

test("assistant telemetry uses fixed provider labels and error outcomes", () => {
  const emit = startAssistantChatTelemetry(" https://example.invalid/SYNTHETIC_PRIVATE ", () => 0);
  const record = emit("brain_failed", "context");
  assert.equal(record.provider, "unknown");
  assert.equal(record.outcome, "brain_failed");
  assert.equal(record.stage, "context");
  assert.equal(record.suggestedActions, 0);
  assert.equal(record.impactfulActions, 0);
  assert.doesNotMatch(JSON.stringify(record), /SYNTHETIC_PRIVATE|example.invalid/);
  assert.equal(startAssistantChatTelemetry(undefined, () => 0)("setup_needed", "provider").provider, "gemini");
  assert.equal(startAssistantChatTelemetry(" External ", () => 0)("brain_rate_limited", "provider").provider, "external");
});

test("retrieval and provider stage measurements are numeric only", () => {
  const emit = startAssistantChatTelemetry("gemini", () => 0);
  const event = emit("ok", "provider", [], {
    retrievalMs: 45.6, providerMs: 310, searchedProjects: 80, matchedProjects: 6, contextChars: 2200, validCitations: 2,
  });
  assert.equal(event.retrievalMs, 46);
  assert.equal(event.providerMs, 310);
  assert.equal(event.contextChars, 2200);
  assert.equal(event.validCitations, 2);
  assert.equal(event.searchedProjects, 80);
});
