-- Additive only: a new table for extra connected accounts (second Vercel, second GitHub).
-- Does not touch public.integrations (its unique (owner_id, provider) key stays as is),
-- and does not modify any existing rows. Back up the database before running.
create table if not exists public.integration_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  provider public.integration_provider not null,
  slot text not null default 'secondary',
  account_id text,
  account_login text,
  status public.integration_status not null default 'disconnected',
  last_synced_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, provider, slot)
);

alter table public.integration_accounts enable row level security;

create policy "Users can view their integration accounts"
on public.integration_accounts for select to authenticated
using (owner_id = auth.uid());

create trigger integration_accounts_set_updated_at
before update on public.integration_accounts
for each row execute function public.set_updated_at();
-- Writes happen only through the service role (admin client), which bypasses RLS.
-- No secrets are stored here. Tokens live in Vercel env vars only.
