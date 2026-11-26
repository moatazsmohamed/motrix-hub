drop index if exists public.deployments_project_provider_external_uidx;

create unique index deployments_project_provider_external_uidx
on public.deployments (project_id, provider, external_id);
