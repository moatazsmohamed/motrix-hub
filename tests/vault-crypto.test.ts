import assert from "node:assert/strict";
import test from "node:test";
import { randomBytes } from "node:crypto";
import { decryptField, encryptField, isVaultConfigured } from "@/lib/vault/crypto";

function withKey<T>(key: string | undefined, run: () => T): T {
  const previous = process.env.VAULT_ENCRYPTION_KEY;
  if (key === undefined) delete process.env.VAULT_ENCRYPTION_KEY;
  else process.env.VAULT_ENCRYPTION_KEY = key;
  try {
    return run();
  } finally {
    if (previous === undefined) delete process.env.VAULT_ENCRYPTION_KEY;
    else process.env.VAULT_ENCRYPTION_KEY = previous;
  }
}

const key = randomBytes(32).toString("base64");

test("vault round-trips unicode secrets and never stores plaintext", () => {
  withKey(key, () => {
    const secret = "كلمة-سر!@#\u00e9 123";
    const enc = encryptField(secret, "owner-1", "password");
    assert.ok(enc.startsWith("v1:"));
    assert.ok(!enc.includes(secret));
    assert.equal(decryptField(enc, "owner-1", "password"), secret);
    assert.notEqual(enc, encryptField(secret, "owner-1", "password"));
  });
});

test("vault ciphertext is bound to owner and field and detects tampering", () => {
  withKey(key, () => {
    const enc = encryptField("s3cret", "owner-1", "password");
    assert.throws(() => decryptField(enc, "owner-2", "password"));
    assert.throws(() => decryptField(enc, "owner-1", "notes"));
    const bytes = Buffer.from(enc.slice(3), "base64");
    bytes[bytes.length - 1] ^= 1;
    assert.throws(() => decryptField(`v1:${bytes.toString("base64")}`, "owner-1", "password"));
  });
});

test("vault refuses to work without a valid key", () => {
  withKey(undefined, () => {
    assert.equal(isVaultConfigured(), false);
    assert.throws(() => encryptField("x", "o", "password"));
  });
  withKey("c2hvcnQ=", () => assert.equal(isVaultConfigured(), false));
});
