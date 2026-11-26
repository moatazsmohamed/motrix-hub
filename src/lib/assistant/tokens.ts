import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export function generateAssistantToken() {
  const raw = `mhub_${randomBytes(32).toString("base64url")}`;
  return {
    raw,
    hash: hashAssistantToken(raw),
    prefix: raw.slice(0, 8),
  };
}

export function hashAssistantToken(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

export function verifyAssistantToken(raw: string, expectedHash: string) {
  const actual = Buffer.from(hashAssistantToken(raw));
  const expected = Buffer.from(expectedHash);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
