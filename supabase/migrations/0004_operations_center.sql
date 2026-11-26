alter table public.projects
  add column if not exists logo_url text;

alter table public.deployments
  add column if not exists branch text,
  add column if not exists commit_sha text,
  add column if not exists commit_message text;

alter table public.incidents
  add column if not exists last_success_at timestamptz,
  add column if not exists http_status integer,
  add column if not exists response_time_ms integer;

create table if not exists public.project_settings (
  project_id uuid primary key references public.projects(id) on delete cascade,
  logo_url text,
  monitoring_enabled boolean not null default true,
  monitoring_interval_seconds integer not null default 300 check (monitoring_interval_seconds between 60 and 86400),
  monitoring_timeout_ms integer not null default 10000 check (monitoring_timeout_ms between 1000 and 30000),
  expected_status_min integer not null default 200 check (expected_status_min between 100 and 599),
  expected_status_max integer not null default 399 check (expected_status_max between 100 and 599),
  preview_enabled boolean not null default true,
  screenshot_url text,
  hide_from_live_wall boolean not null default false,
  live_wall_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expected_status_max >= expected_status_min)
);

create table if not exists public.project_environments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  type text not null check (type in ('production', 'development', 'preview', 'staging', 'custom')),
  url text check (url is null or url ~* '^https?://'),
  branch text,
  status text not null default 'unknown' check (status in ('unknown', 'online', 'offline', 'degraded')),
  last_deployed_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, name)
);

create table if not exists public.project_integrations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  provider text not null check (provider in ('github', 'vercel')),
  external_id text not null,
  resource_name text,
  status text not null default 'connected' check (status in ('connected', 'disconnected', 'error')),
  last_synced_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, provider)
);

create index if not exists project_settings_live_wall_idx
on public.project_settings (hide_from_live_wall, live_wall_order);

create index if not exists project_environments_project_idx
on public.project_environments (project_id, type);

create index if not exists project_integrations_project_idx
on public.project_integrations (project_id, provider);

create trigger project_settings_set_updated_at
before update on public.project_settings
for each row execute function public.set_updated_at();

create trigger project_environments_set_updated_at
before update on public.project_environments
for each row execute function public.set_updated_at();

create trigger project_integrations_set_updated_at
before update on public.project_integrations
for each row execute function public.set_updated_at();

insert into public.project_settings (project_id)
select id from public.projects
on conflict (project_id) do nothing;

insert into public.project_environments (project_id, name, type, url)
select id, 'Production', 'production', production_url
from public.projects
where production_url is not null
on conflict (project_id, name) do nothing;

insert into public.project_environments (project_id, name, type, url)
select id, 'Development', 'development', development_url
from public.projects
where development_url is not null
on conflict (project_id, name) do nothing;

insert into public.project_integrations (project_id, provider, external_id, resource_name, status, last_synced_at)
select id, 'github', github_repo_id::text, github_full_name, 'connected', now()
from public.projects
where github_repo_id is not null
on conflict (project_id, provider) do nothing;

insert into public.project_integrations (project_id, provider, external_id, resource_name, status, last_synced_at)
select id, 'vercel', vercel_project_id, vercel_project_name, 'connected', now()
from public.projects
where vercel_project_id is not null
on conflict (project_id, provider) do nothing;

alter table public.project_settings enable row level security;
alter table public.project_environments enable row level security;
alter table public.project_integrations enable row level security;

drop policy if exists "Project owners can view settings" on public.project_settings;
create policy "Project owners can view settings"
on public.project_settings for select to authenticated
using (exists (select 1 from public.projects where projects.id = project_settings.project_id and projects.owner_id = auth.uid()));

drop policy if exists "Project owners can update settings" on public.project_settings;
create policy "Project owners can update settings"
on public.project_settings for update to authenticated
using (exists (select 1 from public.projects where projects.id = project_settings.project_id and projects.owner_id = auth.uid()))
with check (exists (select 1 from public.projects where projects.id = project_settings.project_id and projects.owner_id = auth.uid()));

drop policy if exists "Project owners can view environments" on public.project_environments;
create policy "Project owners can view environments"
on public.project_environments for select to authenticated
using (exists (select 1 from public.projects where projects.id = project_environments.project_id and projects.owner_id = auth.uid()));

drop policy if exists "Project owners can manage environments" on public.project_environments;
create policy "Project owners can manage environments"
on public.project_environments for all to authenticated
using (exists (select 1 from public.projects where projects.id = project_environments.project_id and projects.owner_id = auth.uid()))
with check (exists (select 1 from public.projects where projects.id = project_environments.project_id and projects.owner_id = auth.uid()));

drop policy if exists "Project owners can view project integrations" on public.project_integrations;
create policy "Project owners can view project integrations"
on public.project_integrations for select to authenticated
using (exists (select 1 from public.projects where projects.id = project_integrations.project_id and projects.owner_id = auth.uid()));

drop policy if exists "Service roles can write project settings" on public.project_settings;
create policy "Service roles can write project settings"
on public.project_settings for all to service_role
using (true) with check (true);

drop policy if exists "Service roles can write environments" on public.project_environments;
create policy "Service roles can write environments"
on public.project_environments for all to service_role
using (true) with check (true);

drop policy if exists "Service roles can write project integrations" on public.project_integrations;
create policy "Service roles can write project integrations"
on public.project_integrations for all to service_role
using (true) with check (true);
