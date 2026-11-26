alter table public.projects
  add column if not exists vercel_project_id text,
  add column if not exists vercel_project_name text;

create unique index if not exists projects_owner_github_repo_uidx
on public.projects (owner_id, github_repo_id)
where github_repo_id is not null;

create unique index if not exists projects_owner_vercel_project_uidx
on public.projects (owner_id, vercel_project_id)
where vercel_project_id is not null;

create unique index if not exists deployments_project_provider_external_uidx
on public.deployments (project_id, provider, external_id)
where external_id is not null;

create policy "Users can create their integrations"
on public.integrations for insert to authenticated
with check (owner_id = auth.uid());

create policy "Users can update their integrations"
on public.integrations for update to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());
