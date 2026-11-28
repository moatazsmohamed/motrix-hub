-- Cloudflare Pages integration. Additive: new enum value and a wider check. No rows change.
-- Run as two steps if your tool wraps statements in one transaction (ALTER TYPE ... ADD VALUE
-- cannot be used in the same transaction as statements that use the new value).
alter type public.integration_provider add value if not exists 'cloudflare';

alter table public.deployments drop constraint if exists deployments_provider_check;
alter table public.deployments
  add constraint deployments_provider_check
  check (provider in ('vercel', 'github', 'manual', 'cloudflare'));
