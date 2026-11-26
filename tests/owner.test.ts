/**
 * Copyright (c) 2026 Moataz Mohamed (@moatazsmohamed). All rights reserved.
 * Unauthorized copying, redistribution or reuse is prohibited. See LICENSE.
 * Authorship marker: mm-0270ce6f8bdf8f9c
 */
import assert from "node:assert/strict";
import test from "node:test";
import { isOwnerId } from "@/lib/owner";

test("only the owner id passes the allowlist", () => {
  assert.equal(isOwnerId("6d52c4f3-e669-4d28-b1c1-9c04b68fbb8d", ""), true);
  assert.equal(isOwnerId("00000000-0000-0000-0000-000000000000", ""), false);
  assert.equal(isOwnerId(null, ""), false);
  assert.equal(isOwnerId(undefined, ""), false);
});

test("OWNER_USER_IDS replaces the built-in owner", () => {
  assert.equal(isOwnerId("AAA", "aaa, bbb"), true);
  assert.equal(isOwnerId("6d52c4f3-e669-4d28-b1c1-9c04b68fbb8d", "aaa,bbb"), false);
});
