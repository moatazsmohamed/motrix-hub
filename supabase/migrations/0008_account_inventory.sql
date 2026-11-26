-- Accounts inventory: metadata only. One row per vault entry.
-- No passwords, no secret values and no usernames are stored here; the
-- username shown on the inventory page comes from the encrypted vault entry.
create table if not exists public.account_inventory (
  vault_entry_id uuid primary key references public.vault_entries(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  two_factor text not null default 'unknown' check (two_factor in ('unknown', 'none', 'app', 'sms', 'email', 'passkey', 'hardware')),
  last_rotated date,
  risk text not null default 'unknown' check (risk in ('unknown', 'low', 'medium', 'high')),
  note text check (note is null or char_length(note) <= 500),
  updated_at timestamptz not null default now()
);

create index if not exists account_inventory_owner_idx on public.account_inventory (owner_id);

drop trigger if exists account_inventory_set_updated_at on public.account_inventory;
create trigger account_inventory_set_updated_at
before update on public.account_inventory
for each row execute function public.set_updated_at();

alter table public.account_inventory enable row level security;

revoke all on public.account_inventory from anon;

drop policy if exists "Owners can view account inventory" on public.account_inventory;
create policy "Owners can view account inventory"
on public.account_inventory for select to authenticated
using (owner_id = auth.uid());

drop policy if exists "Owners can create account inventory" on public.account_inventory;
create policy "Owners can create account inventory"
on public.account_inventory for insert to authenticated
with check (owner_id = auth.uid());

drop policy if exists "Owners can update account inventory" on public.account_inventory;
create policy "Owners can update account inventory"
on public.account_inventory for update to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

drop policy if exists "Owners can delete account inventory" on public.account_inventory;
create policy "Owners can delete account inventory"
on public.account_inventory for delete to authenticated
using (owner_id = auth.uid());
