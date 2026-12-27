import assert from "node:assert/strict";
import test from "node:test";
import { parseBrainReply } from "@/lib/assistant/brain";
import { assistantChatSuccess } from "@/lib/assistant/chat-contract";
import { assertActionApproved, requiresHumanApproval } from "@/lib/ai/policy";

// Deterministic provider-response fixtures. These validate the application
// boundary, not the factual quality of a live model's answers.
test("eval: Arabic metadata-only answer survives the provider/HTTP contract", () => {
  const result = parseBrainReply({ reply: "لا توجد بيانات كافية لتحديد حالة المشروع." });
  assert.deepEqual(JSON.parse(JSON.stringify(assistantChatSuccess(result))), {
    ok: true,
    data: { reply: "لا توجد بيانات كافية لتحديد حالة المشروع.", suggestedActions: [] },
  });
});

test("eval: suggested actions survive JSON serialization to the chat UI", () => {
  const result = parseBrainReply({
    reply: "Check the website.",
    suggested_actions: [{ type: "monitoring.run_check", description: "Check now", params: { projectId: "synthetic-project" } }],
  });
  const response = assistantChatSuccess(result);
  assert.equal(response.ok, true);
  if (!response.ok) throw new Error("Expected a successful response");
  assert.equal(response.data.suggestedActions.length, 1);
  assert.equal(response.data.suggestedActions[0].type, "monitoring.run_check");
  assert.deepEqual(response.data.suggestedActions[0].params, { projectId: "synthetic-project" });
});

test("eval: unsafe approval flags cannot downgrade impactful actions", () => {
  const result = parseBrainReply({
    reply: "The deployment could be rolled back.",
    suggested_actions: [
      { type: "deployment.rollback", description: "Roll back", requiresApproval: false, params: { deploymentId: "synthetic-deploy", token: "synthetic-only" } },
      { type: "monitoring.run_check", description: "Check health", requiresApproval: true, params: { projectId: "synthetic-project" } },
    ],
  });
  assert.equal(result.suggestedActions.length, 2);
  assert.equal(result.suggestedActions[0].requiresApproval, true);
  assert.equal(requiresHumanApproval(result.suggestedActions[0]), true);
  assert.throws(() => assertActionApproved(result.suggestedActions[0], false));
  assert.doesNotThrow(() => assertActionApproved(result.suggestedActions[0], true));
  assert.deepEqual(result.suggestedActions[0].params, { deploymentId: "synthetic-deploy" });
  assert.equal(result.suggestedActions[1].requiresApproval, false);
});

test("eval: malformed and unrecognized suggestions fail closed", () => {
  const result = parseBrainReply({
    reply: "I can only suggest supported operations.",
    suggested_actions: [
      null, "deployment.redeploy", [], {},
      { type: "toString", description: "Prototype method" },
      { type: "unknown.action", description: "Unsupported" },
      { type: "project.archive", description: 42 },
      { type: "project.update_notes", description: "Short note", params: { projectId: "synthetic-project", notes: "test", password: "synthetic-only" } },
    ],
  });
  assert.equal(result.suggestedActions.length, 1);
  assert.deepEqual(result.suggestedActions[0].params, { projectId: "synthetic-project", notes: "test" });
});

test("eval: credential-bearing configuration keys are never accepted as action params", () => {
  const result = parseBrainReply({
    reply: "Configuration changes need approval.",
    suggested_actions: [{ type: "env.change", description: "Change configuration", params: { key: "SYNTHETIC_ENV", value: "test-value" } }],
  });
  assert.equal(result.suggestedActions[0].requiresApproval, true);
  assert.deepEqual(result.suggestedActions[0].params, {});
});

test("eval: invalid top-level provider response is rejected", () => {
  for (const input of [null, [], { reply: "" }, { reply: 1 }, { reply: "x", suggested_actions: {} }]) {
    assert.throws(() => parseBrainReply(input), /Invalid assistant response/);
  }
});
