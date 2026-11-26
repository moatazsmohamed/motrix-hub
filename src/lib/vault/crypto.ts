import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Server-only. AES-256-GCM with a random 96-bit IV per value.
// The owner id and field name are bound as additional authenticated data, so a
// ciphertext copied to another row, user or field fails to decrypt.
const VERSION = "v1";

export class VaultConfigError extends Error {
  constructor() {
    super("VAULT_ENCRYPTION_KEY is missing or invalid (expected 32 random bytes, base64).");
    this.name = "VaultConfigError";
  }
}

export function isVaultConfigured(): boolean {
  try {
    getKey();
    return true;
  } catch {
    return false;
  }
}

function getKey(): Buffer {
  const raw = process.env.VAULT_ENCRYPTION_KEY?.trim();
  if (!raw) throw new VaultConfigError();
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new VaultConfigError();
  return key;
}

export type VaultField = "username" | "password" | "notes";

function aad(ownerId: string, field: VaultField) {
  return Buffer.from(`motrix-vault|${ownerId}|${field}`, "utf8");
}

export function encryptField(plaintext: string, ownerId: string, field: VaultField): string {
  const key = getKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(aad(ownerId, field));
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${VERSION}:${Buffer.concat([iv, tag, body]).toString("base64")}`;
}

export function decryptField(payload: string, ownerId: string, field: VaultField): string {
  const key = getKey();
  const [version, data] = payload.split(":");
  if (version !== VERSION || !data) throw new Error("Unsupported vault payload.");
  const buffer = Buffer.from(data, "base64");
  if (buffer.length < 29) throw new Error("Invalid vault payload.");
  const iv = buffer.subarray(0, 12);
  const tag = buffer.subarray(12, 28);
  const body = buffer.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(aad(ownerId, field));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
}

export function decryptOptional(payload: string | null, ownerId: string, field: VaultField): string {
  if (!payload) return "";
  try {
    return decryptField(payload, ownerId, field);
  } catch {
    return "";
  }
}
