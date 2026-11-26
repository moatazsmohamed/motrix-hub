import { verifyAssistantToken } from "./tokens";

export type TokenRecordForValidation = {
  token_hash: string;
  expires_at: string | null;
  revoked_at: string | null;
};

export function isAssistantTokenValid(raw: string, token: TokenRecordForValidation, now = Date.now()) {
  if (token.revoked_at) return false;
  if (token.expires_at && new Date(token.expires_at).getTime() <= now) return false;
  return verifyAssistantToken(raw, token.token_hash);
}
