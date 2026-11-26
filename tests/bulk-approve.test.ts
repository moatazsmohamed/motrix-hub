/**
 * Copyright (c) 2026 Moataz Mohamed (@moatazsmohamed). All rights reserved.
 * Unauthorized copying, redistribution or reuse is prohibited. See LICENSE.
 * Authorship marker: mm-0270ce6f8bdf8f9c
 */
import assert from "node:assert/strict";
import test from "node:test";
import { isBulkApprovableAction } from "@/lib/assistant/bulk";

test("bulk approval covers routine cleanup actions only", () => {
  assert.equal(isBulkApprovableAction("project.archive"), true);
  assert.equal(isBulkApprovableAction("project.link_repo"), true);
  for (const risky of ["project.delete", "env.change", "deployment.redeploy", "deployment.rollback", "message.send"]) {
    assert.equal(isBulkApprovableAction(risky), false);
  }
});
