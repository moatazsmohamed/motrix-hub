create table if not exists public.assistant_tokens (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  token_hash text not null unique check (char_length(token_hash) = 64),
  token_prefix text not null check (char_length(token_prefix) = 8),
  scopes text[] not null default '{}',
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz
);

create table if not exists public.assistant_audit_log (
  id uuid primary key default gen_random_uuid(),
  token_id uuid not null references public.assistant_tokens(id) on delete restrict,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  action text not null,
  target text,
  params_summary jsonb not null default '{}'::jsonb,
  result text not null check (result in ('ok', 'denied', 'pending_approval', 'error')),
  created_at timestamptz not null default now()
);

create table if not exists public.assistant_pending_actions (
  id uuid primary key default gen_random_uuid(),
  token_id uuid not null references public.assistant_tokens(id) on delete restrict,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  action text not null,
  params jsonb not null default '{}'::jsonb,
  reason text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'expired', 'executed', 'failed')),
  requested_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  decided_at timestamptz,
  decided_by uuid references public.profiles(id) on delete set null,
  result jsonb
);

create index if not exists assistant_tokens_owner_idx
on public.assistant_tokens (owner_id, created_at desc);

create index if not exists assistant_audit_owner_created_idx
on public.assistant_audit_log (owner_id, created_at desc);

create index if not exists assistant_pending_owner_status_idx
on public.assistant_pending_actions (owner_id, status, requested_at desc);

create index if not exists assistant_pending_expiry_idx
on public.assistant_pending_actions (expires_at)
where status = 'pending';

alter table public.assistant_tokens enable row level security;
alter table public.assistant_audit_log enable row level security;
alter table public.assistant_pending_actions enable row level security;

drop policy if exists "Owners can view assistant tokens" on public.assistant_tokens;
create policy "Owners can view assistant tokens"
on public.assistant_tokens for select to authenticated
using (owner_id = auth.uid());

drop policy if exists "Owners can create assistant tokens" on public.assistant_tokens;
create policy "Owners can create assistant tokens"
on public.assistant_tokens for insert to authenticated
with check (owner_id = auth.uid());

drop policy if exists "Owners can revoke assistant tokens" on public.assistant_tokens;
create policy "Owners can revoke assistant tokens"
on public.assistant_tokens for update to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

drop policy if exists "Owners can view assistant audit log" on public.assistant_audit_log;
create policy "Owners can view assistant audit log"
on public.assistant_audit_log for select to authenticated
using (owner_id = auth.uid());

drop policy if exists "Owners can view pending assistant actions" on public.assistant_pending_actions;
create policy "Owners can view pending assistant actions"
on public.assistant_pending_actions for select to authenticated
using (owner_id = auth.uid());

drop policy if exists "Owners can decide pending assistant actions" on public.assistant_pending_actions;
create policy "Owners can decide pending assistant actions"
on public.assistant_pending_actions for update to authenticated
using (owner_id = auth.uid() and status = 'pending')
with check (owner_id = auth.uid() and status in ('approved', 'rejected'));

drop policy if exists "Service roles can write assistant audit log" on public.assistant_audit_log;
create policy "Service roles can write assistant audit log"
on public.assistant_audit_log for all to service_role
using (true) with check (true);

drop policy if exists "Service roles can write pending assistant actions" on public.assistant_pending_actions;
create policy "Service roles can write pending assistant actions"
on public.assistant_pending_actions for all to service_role
using (true) with check (true);

create table if not exists public.assistant_rate_limits (
  token_id uuid primary key references public.assistant_tokens(id) on delete cascade,
  window_start timestamptz not null,
  count integer not null default 0 check (count >= 0)
);

alter table public.assistant_rate_limits enable row level security;

create or replace function public.consume_assistant_rate_limit(p_token_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  current_window timestamptz := date_trunc('minute', now());
  new_count integer;
begin
  insert into public.assistant_rate_limits (token_id, window_start, count)
  values (p_token_id, current_window, 1)
  on conflict (token_id) do update
  set
    count = case
      when assistant_rate_limits.window_start < current_window then 1
      else assistant_rate_limits.count + 1
    end,
    window_start = current_window
  returning count into new_count;

  return new_count;
end;
$$;

revoke all on function public.consume_assistant_rate_limit(uuid) from public;
revoke all on function public.consume_assistant_rate_limit(uuid) from anon;
revoke all on function public.consume_assistant_rate_limit(uuid) from authenticated;
grant execute on function public.consume_assistant_rate_limit(uuid) to service_role;

alter table public.assistant_audit_log alter column token_id drop not null;
alter table public.assistant_pending_actions alter column token_id drop not null;

create table if not exists public.assistant_chat_rate_limits (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  window_start timestamptz not null,
  count integer not null default 0 check (count >= 0)
);

alter table public.assistant_chat_rate_limits enable row level security;

create or replace function public.consume_assistant_chat_rate_limit(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  current_window timestamptz := date_trunc('minute', now());
  new_count integer;
begin
  insert into public.assistant_chat_rate_limits (user_id, window_start, count)
  values (p_user_id, current_window, 1)
  on conflict (user_id) do update
  set
    count = case
      when assistant_chat_rate_limits.window_start < current_window then 1
      else assistant_chat_rate_limits.count + 1
    end,
    window_start = current_window
  returning count into new_count;

  return new_count;
end;
$$;

revoke all on function public.consume_assistant_chat_rate_limit(uuid) from public;
revoke all on function public.consume_assistant_chat_rate_limit(uuid) from anon;
revoke all on function public.consume_assistant_chat_rate_limit(uuid) from authenticated;
grant execute on function public.consume_assistant_chat_rate_limit(uuid) to service_role;
