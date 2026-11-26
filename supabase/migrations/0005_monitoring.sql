alter table public.projects
  add column if not exists last_success_at timestamptz,
  add column if not exists last_http_status integer;

create table if not exists public.monitoring_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  total integer not null default 0,
  online integer not null default 0,
  degraded integer not null default 0,
  offline integer not null default 0,
  errors integer not null default 0,
  source text not null default 'scheduler',
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists monitoring_runs_started_idx
on public.monitoring_runs (started_at desc);

alter table public.monitoring_runs enable row level security;

drop policy if exists "Authenticated users can view monitoring runs" on public.monitoring_runs;
create policy "Authenticated users can view monitoring runs"
on public.monitoring_runs for select to authenticated
using (true);

create schema if not exists extensions;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault;

create or replace function public.trigger_motrix_monitoring()
returns void
language plpgsql
security definer
set search_path = public, extensions, net, vault
as $$
declare
  monitoring_secret text;
begin
  select decrypted_secret
  into monitoring_secret
  from vault.decrypted_secrets
  where name = 'MOTRIX_MONITORING_SECRET'
  limit 1;

  if monitoring_secret is null then
    raise warning 'MOTRIX_MONITORING_SECRET is missing from Supabase Vault';
    return;
  end if;

  perform net.http_post(
    url := 'https://motrix-hub.vercel.app/api/monitoring/run',
    body := '{}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', concat('Bearer ', monitoring_secret)
    ),
    timeout_milliseconds := 30000
  );
end;
$$;

revoke all on function public.trigger_motrix_monitoring() from public;
revoke all on function public.trigger_motrix_monitoring() from anon;
revoke all on function public.trigger_motrix_monitoring() from authenticated;

select cron.unschedule('motrix-monitoring')
where exists (select 1 from cron.job where jobname = 'motrix-monitoring');

select cron.schedule(
  'motrix-monitoring',
  '*/5 * * * *',
  $$ select public.trigger_motrix_monitoring(); $$
);
