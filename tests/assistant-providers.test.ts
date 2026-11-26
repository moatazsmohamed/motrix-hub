/**
 * Copyright (c) 2026 Moataz Mohamed (@moatazsmohamed). All rights reserved.
 * Unauthorized copying, redistribution or reuse is prohibited. See LICENSE.
 * Authorship marker: mm-0270ce6f8bdf8f9c
 */
import assert from "node:assert/strict";
import test from "node:test";
import { BrainNotConfiguredError, parseBrainReply } from "@/lib/assistant/brain";
import type { AssistantBrainContext } from "@/lib/assistant/context";
import { ExternalBrain } from "@/lib/assistant/providers/external";
import { GeminiBrain } from "@/lib/assistant/providers/gemini";

const emptyContext = {} as AssistantBrainContext;

test("Gemini returns a friendly configuration error when the key is missing", async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await assert.rejects(
      () => new GeminiBrain().respond([{ role: "user", content: "Summarize" }], emptyContext),
      (error: unknown) => error instanceof BrainNotConfiguredError,
    );
  } finally {
    if (previous !== undefined) process.env.GEMINI_API_KEY = previous;
  }
});

test("external brain sends metadata and parses a mocked provider response", async () => {
  const previousUrl = process.env.ASSISTANT_EXTERNAL_URL;
  const previousSecret = process.env.ASSISTANT_EXTERNAL_SECRET;
  process.env.ASSISTANT_EXTERNAL_URL = "https://example.com/assistant";
  process.env.ASSISTANT_EXTERNAL_SECRET = "test-secret";

  const fetcher = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    assert.equal(new Headers(init?.headers).get("authorization"), "Bearer test-secret");
    const body = JSON.parse(String(init?.body)) as { messages: unknown[]; context: unknown };
    assert.equal(body.messages.length, 1);
    assert.equal(typeof body.context, "object");
    return new Response(JSON.stringify({
      reply: "Workspace summary",
      suggested_actions: [{ type: "project.archive", description: "Archive project", params: { projectId: "p1" } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;

  try {
    const result = await new ExternalBrain(fetcher).respond([{ role: "user", content: "Summarize" }], emptyContext);
    assert.equal(result.reply, "Workspace summary");
    assert.equal(result.suggestedActions[0]?.type, "project.archive");
  } finally {
    if (previousUrl === undefined) delete process.env.ASSISTANT_EXTERNAL_URL;
    else process.env.ASSISTANT_EXTERNAL_URL = previousUrl;
    if (previousSecret === undefined) delete process.env.ASSISTANT_EXTERNAL_SECRET;
    else process.env.ASSISTANT_EXTERNAL_SECRET = previousSecret;
  }
});

test("external brain rejects provider failures", async () => {
  const previousUrl = process.env.ASSISTANT_EXTERNAL_URL;
  const previousSecret = process.env.ASSISTANT_EXTERNAL_SECRET;
  process.env.ASSISTANT_EXTERNAL_URL = "https://example.com/assistant";
  process.env.ASSISTANT_EXTERNAL_SECRET = "test-secret";
  const fetcher = (async () => new Response("{}", { status: 503 })) as typeof fetch;

  try {
    await assert.rejects(() => new ExternalBrain(fetcher).respond([{ role: "user", content: "Summarize" }], emptyContext));
  } finally {
    if (previousUrl === undefined) delete process.env.ASSISTANT_EXTERNAL_URL;
    else process.env.ASSISTANT_EXTERNAL_URL = previousUrl;
    if (previousSecret === undefined) delete process.env.ASSISTANT_EXTERNAL_SECRET;
    else process.env.ASSISTANT_EXTERNAL_SECRET = previousSecret;
  }
});

test("invalid brain responses are rejected", () => {
  assert.throws(() => parseBrainReply({ reply: "" }));
  assert.throws(() => parseBrainReply({ reply: 42 }));
});
