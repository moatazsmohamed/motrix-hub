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
