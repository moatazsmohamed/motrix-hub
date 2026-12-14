/**
 * Copyright (c) 2026 Moataz Mohamed (@moatazsmohamed). All rights reserved.
 * Unauthorized copying, redistribution or reuse is prohibited. See LICENSE.
 * Authorship marker: mm-0270ce6f8bdf8f9c
 */
import assert from "node:assert/strict";
import test from "node:test";
import { assertActionApproved, requiresHumanApproval } from "@/lib/ai/policy";
import type { AssistantAction } from "@/lib/ai/types";
import { getPendingDecision } from "@/lib/assistant/approval-state";
import { parseBrainReply } from "@/lib/assistant/brain";
import { isAssistantChatRateLimited, isAssistantRateLimited } from "@/lib/assistant/rate-limit";
import { redactSecretText } from "@/lib/assistant/redact";
import { getActionDefinition, hasScope, sanitizeActionParams } from "@/lib/assistant/scopes";
import { generateAssistantToken, hashAssistantToken, verifyAssistantToken } from "@/lib/assistant/tokens";
import { isAssistantTokenValid } from "@/lib/assistant/token-validation";

test("assistant tokens are hashed and verified without storing the raw value", () => {
  const token = generateAssistantToken();
  assert.equal(token.raw.startsWith("mhub_"), true);
  assert.equal(token.raw.length >= 48, true);
  assert.equal(token.hash.length, 64);
  assert.equal(token.prefix.length, 8);
  assert.equal(token.raw.includes(token.hash), false);
  assert.equal(verifyAssistantToken(token.raw, token.hash), true);
  assert.equal(verifyAssistantToken(`${token.raw}x`, token.hash), false);
  assert.equal(hashAssistantToken(token.raw), token.hash);
});

test("revoked expired and unknown tokens are rejected", () => {
  const token = generateAssistantToken();
  const now = Date.now();
  const record = { token_hash: token.hash, expires_at: null, revoked_at: null };
  assert.equal(isAssistantTokenValid(token.raw, record, now), true);
  assert.equal(isAssistantTokenValid(token.raw, { ...record, revoked_at: new Date(now).toISOString() }, now), false);
  assert.equal(isAssistantTokenValid(token.raw, { ...record, expires_at: new Date(now - 1).toISOString() }, now), false);
  assert.equal(isAssistantTokenValid("mhub_unknown", record, now), false);
});

test("scope checks enforce least privilege", () => {
  assert.equal(hasScope(["read"], "read"), true);
  assert.equal(hasScope(["read"], "deployments:manage"), false);
  assert.equal(hasScope(["actions:request", "projects:write"], "projects:write"), true);
});

test("every impactful action requires human approval", () => {
  const impactful = [
    "project.archive",
    "project.link_repo",
    "monitoring.change_config",
    "deployment.redeploy",
    "deployment.rollback",
    "env.change",
    "project.delete",
    "message.send",
  ];
  for (const type of impactful) {
    const action: AssistantAction = { type: type as AssistantAction["type"], description: type, requiresApproval: false };
    assert.equal(requiresHumanApproval(action), true, type);
    assert.throws(() => assertActionApproved(action, false));
    assert.doesNotThrow(() => assertActionApproved(action, true));
  }

  for (const type of ["project.update_notes", "project.add_tag", "notification.mark_read", "monitoring.run_check", "integration.request_sync"] as const) {
    assert.equal(requiresHumanApproval({ type, description: type, requiresApproval: false }), false);
  }
});

test("unknown actions are rejected and params are whitelisted", () => {
  assert.equal(getActionDefinition("not.real"), null);
  const safe = sanitizeActionParams("project.update_notes", {
    projectId: "project-1",
    notes: "Ship fix",
    secret: "sb_secret_should_not_persist",
  }) as Record<string, unknown>;
  assert.deepEqual(safe, { projectId: "project-1", notes: "Ship fix" });
  assert.deepEqual(sanitizeActionParams("env.change", { value: "secret" }), {});
});

test("pending approvals expire and cannot be decided twice", () => {
  const now = Date.now();
  const future = new Date(now + 60_000).toISOString();
  const past = new Date(now - 60_000).toISOString();
  assert.equal(getPendingDecision("pending", future, now), "decide");
  assert.equal(getPendingDecision("pending", past, now), "expired");
  assert.equal(getPendingDecision("executed", future, now), "not_pending");
});

test("rate limits use strict request-count boundaries", () => {
  assert.equal(isAssistantRateLimited(60), false);
  assert.equal(isAssistantRateLimited(61), true);
  assert.equal(isAssistantChatRateLimited(30), false);
  assert.equal(isAssistantChatRateLimited(31), true);
});

test("secret redaction and brain parsing prevent token leakage", () => {
  const redacted = redactSecretText("token=mhub_abcdefghijklmnop secret=sb_secret_abcdefghijklmnop");
  assert.equal(redacted.includes("mhub_abcdefghijklmnop"), false);
  assert.equal(redacted.includes("sb_secret_abcdefghijklmnop"), false);

  const parsed = parseBrainReply({
    reply: "Use the project metadata.",
    suggested_actions: [
      { type: "project.update_notes", description: "Update notes", params: { projectId: "p1", notes: "ok", api_key: "secret" } },
      { type: "unknown.action", description: "Nope", params: {} },
    ],
  });
  assert.equal(parsed.suggestedActions.length, 1);
  assert.deepEqual(parsed.suggestedActions[0].params, { projectId: "p1", notes: "ok" });
});
