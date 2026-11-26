create extension if not exists pgcrypto;

create type public.project_status as enum (
  'active',
  'development',
  'paused',
  'offline',
  'archived'
);

create type public.health_status as enum (
  'unknown',
  'online',
  'offline',
  'degraded'
);

create type public.project_role as enum ('owner', 'admin', 'member');

create type public.integration_provider as enum ('github', 'vercel');

create type public.integration_status as enum ('connected', 'disconnected', 'error');

create type public.notification_type as enum (
  'downtime',
  'deployment',
  'github',
  'incident',
  'system'
);

create type public.notification_severity as enum ('info', 'warning', 'critical');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  locale text not null default 'en' check (locale in ('en', 'ar')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  slug text not null check (slug ~* '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text,
  status public.project_status not null default 'development',
  production_url text check (production_url is null or production_url ~* '^https?://'),
  development_url text check (development_url is null or development_url ~* '^https?://'),
  admin_url text check (admin_url is null or admin_url ~* '^https?://'),
  repository_url text check (repository_url is null or repository_url ~* '^https?://'),
  github_repo_id bigint,
  github_full_name text,
  default_branch text,
  primary_language text,
  topics text[] not null default '{}',
  framework text,
  health_status public.health_status not null default 'unknown',
  last_checked_at timestamptz,
  response_time_ms integer check (response_time_ms >= 0),
  last_deployed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, slug)
);

create table public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.project_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create table public.deployments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  provider text not null default 'vercel' check (provider in ('vercel', 'github', 'manual')),
  external_id text,
  url text,
  state text not null check (state in ('queued', 'building', 'ready', 'error', 'canceled')),
  target text check (target in ('production', 'preview')),
  build_time_ms integer check (build_time_ms >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  deployed_at timestamptz
);

create table public.health_checks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  checked_at timestamptz not null default now(),
  status public.health_status not null,
  response_time_ms integer check (response_time_ms >= 0),
  status_code integer check (status_code between 100 and 599),
  error_message text
);

create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  details text,
  status text not null default 'open' check (status in ('open', 'resolved')),
  started_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  type public.notification_type not null,
  severity public.notification_severity not null default 'info',
  title text not null,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.project_activity (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  description text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.integrations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  provider public.integration_provider not null,
  account_id text,
  account_login text,
  scopes text[] not null default '{}',
  status public.integration_status not null default 'disconnected',
  last_synced_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, provider)
);

create index projects_owner_status_idx on public.projects (owner_id, status);
create index projects_owner_updated_idx on public.projects (owner_id, updated_at desc);
create index projects_github_repo_idx on public.projects (github_repo_id) where github_repo_id is not null;
create index deployments_project_created_idx on public.deployments (project_id, created_at desc);
create index health_checks_project_checked_idx on public.health_checks (project_id, checked_at desc);
create index incidents_project_started_idx on public.incidents (project_id, started_at desc);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_user_unread_idx on public.notifications (user_id, read_at) where read_at is null;
create index project_activity_project_created_idx on public.project_activity (project_id, created_at desc);

create function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger projects_set_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

create trigger integrations_set_updated_at
before update on public.integrations
for each row execute function public.set_updated_at();

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create function public.protect_profile_role()
returns trigger
language plpgsql
as $$
begin
  if auth.role() <> 'service_role' and new.role is distinct from old.role then
    raise exception 'Only service roles can change profile roles';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_role
before update on public.profiles
for each row execute function public.protect_profile_role();

create function public.log_project_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.project_activity (project_id, actor_id, action, description)
    values (new.id, new.owner_id, 'project.created', 'Project created');
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.project_activity (project_id, actor_id, action, description)
    values (new.id, new.owner_id, 'project.status_changed', 'Status changed from ' || old.status || ' to ' || new.status);
  elsif new.name is distinct from old.name or new.description is distinct from old.description
    or new.production_url is distinct from old.production_url
    or new.development_url is distinct from old.development_url
    or new.admin_url is distinct from old.admin_url
    or new.repository_url is distinct from old.repository_url then
    insert into public.project_activity (project_id, actor_id, action, description)
    values (new.id, new.owner_id, 'project.updated', 'Project details updated');
  end if;
  return new;
end;
$$;

create trigger projects_log_activity
after insert or update on public.projects
for each row execute function public.log_project_activity();

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.deployments enable row level security;
alter table public.health_checks enable row level security;
alter table public.incidents enable row level security;
alter table public.notifications enable row level security;
alter table public.project_activity enable row level security;
alter table public.integrations enable row level security;

create policy "Users can view their profile"
on public.profiles for select to authenticated
using (id = auth.uid());

create policy "Users can update their profile"
on public.profiles for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy "Users can insert their profile"
on public.profiles for insert to authenticated
with check (id = auth.uid());

create policy "Owners can view projects"
on public.projects for select to authenticated
using (owner_id = auth.uid());

create policy "Owners can create projects"
on public.projects for insert to authenticated
with check (owner_id = auth.uid());

create policy "Owners can update projects"
on public.projects for update to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy "Owners can delete projects"
on public.projects for delete to authenticated
using (owner_id = auth.uid());

create policy "Project owners can view members"
on public.project_members for select to authenticated
using (
  exists (
    select 1 from public.projects
    where projects.id = project_members.project_id and projects.owner_id = auth.uid()
  )
);

create policy "Project owners can view deployments"
on public.deployments for select to authenticated
using (
  exists (
    select 1 from public.projects
    where projects.id = deployments.project_id and projects.owner_id = auth.uid()
  )
);

create policy "Project owners can view health checks"
on public.health_checks for select to authenticated
using (
  exists (
    select 1 from public.projects
    where projects.id = health_checks.project_id and projects.owner_id = auth.uid()
  )
);

create policy "Project owners can view incidents"
on public.incidents for select to authenticated
using (
  exists (
    select 1 from public.projects
    where projects.id = incidents.project_id and projects.owner_id = auth.uid()
  )
);

create policy "Users can view notifications"
on public.notifications for select to authenticated
using (user_id = auth.uid());

create policy "Users can update their notifications"
on public.notifications for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "Project owners can view activity"
on public.project_activity for select to authenticated
using (
  exists (
    select 1 from public.projects
    where projects.id = project_activity.project_id and projects.owner_id = auth.uid()
  )
);

create policy "Users can view integrations"
on public.integrations for select to authenticated
using (owner_id = auth.uid());

create policy "Service roles can write deployments"
on public.deployments for all to service_role
using (true) with check (true);

create policy "Service roles can write health checks"
on public.health_checks for all to service_role
using (true) with check (true);

create policy "Service roles can write incidents"
on public.incidents for all to service_role
using (true) with check (true);

create policy "Service roles can write notifications"
on public.notifications for all to service_role
using (true) with check (true);

create policy "Service roles can write integrations"
on public.integrations for all to service_role
using (true) with check (true);
