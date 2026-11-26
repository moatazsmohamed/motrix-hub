-- Vault: site dashboards with credentials.
-- username, password and notes are stored ONLY as AES-256-GCM ciphertext
-- (encrypted in the app server with VAULT_ENCRYPTION_KEY, never in the database).
create table if not exists public.vault_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  site_name text not null check (char_length(site_name) between 1 and 160),
  dashboard_url text check (dashboard_url is null or dashboard_url ~* '^https?://'),
  username_enc text,
  password_enc text,
  notes_enc text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vault_entries_owner_idx on public.vault_entries (owner_id, site_name);

drop trigger if exists vault_entries_set_updated_at on public.vault_entries;
create trigger vault_entries_set_updated_at
before update on public.vault_entries
for each row execute function public.set_updated_at();

alter table public.vault_entries enable row level security;

revoke all on public.vault_entries from anon;

drop policy if exists "Owners can view vault entries" on public.vault_entries;
create policy "Owners can view vault entries"
on public.vault_entries for select to authenticated
using (owner_id = auth.uid());

drop policy if exists "Owners can create vault entries" on public.vault_entries;
create policy "Owners can create vault entries"
on public.vault_entries for insert to authenticated
with check (owner_id = auth.uid());

drop policy if exists "Owners can update vault entries" on public.vault_entries;
create policy "Owners can update vault entries"
on public.vault_entries for update to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

drop policy if exists "Owners can delete vault entries" on public.vault_entries;
create policy "Owners can delete vault entries"
on public.vault_entries for delete to authenticated
using (owner_id = auth.uid());
