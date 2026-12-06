-- Status-page health checks: hourly is plenty. Cuts the biggest Vercel CPU consumer.
-- Replaces the every-30-minutes trigger with an hourly one, and lifts the saved
-- per-project interval to match, so the dashboard shows what actually happens.
-- Run it only after the owner approves (it is not applied automatically).

select cron.unschedule('motrix-monitoring')
where exists (select 1 from cron.job where jobname = 'motrix-monitoring');

select cron.schedule(
  'motrix-monitoring',
  '0 * * * *',
  $$ select public.trigger_motrix_monitoring(); $$
);

alter table public.project_settings
  alter column monitoring_interval_seconds set default 3600;

update public.project_settings
  set monitoring_interval_seconds = 3600
  where monitoring_interval_seconds < 3600;
