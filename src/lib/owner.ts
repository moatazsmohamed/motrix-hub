/**
 * Owner-only access. MOTRIX HUB is a single-owner workspace: even if sign-ups are ever
 * opened by mistake, only the listed owner accounts get past the login.
 * OWNER_USER_IDS (comma separated Supabase user ids) overrides the built-in owner.
 */
const BUILT_IN_OWNER_IDS = ["6d52c4f3-e669-4d28-b1c1-9c04b68fbb8d"];

export function getOwnerIds(env: string | undefined = process.env.OWNER_USER_IDS) {
  const configured = (env ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return configured.length > 0 ? configured : BUILT_IN_OWNER_IDS;
}

export function isOwnerId(userId: string | null | undefined, env?: string) {
  if (!userId) return false;
  return getOwnerIds(env).includes(userId.toLowerCase());
}
