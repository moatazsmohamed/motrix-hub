-- Run the scheduled monitoring trigger every 30 minutes instead of every 5 (less Vercel CPU).
-- Not applied automatically: run it only after the owner approves.
select cron.unschedule('motrix-monitoring')
where exists (select 1 from cron.job where jobname = 'motrix-monitoring');

select cron.schedule(
  'motrix-monitoring',
  '*/30 * * * *',
  $$ select public.trigger_motrix_monitoring(); $$
);
