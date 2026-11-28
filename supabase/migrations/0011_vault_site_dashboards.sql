-- Vault: a card is a site. It can have its own site link and, when the site
-- actually has one, a dashboard (admin link + username + password, still only
-- ever stored as AES-256-GCM ciphertext in the *_enc columns).
--
-- Existing rows keep their data:
--   * a row that already holds credentials is a dashboard -> has_dashboard = true;
--   * a row with no credentials was saved as a plain site link -> that link
--     becomes site_url, and dashboard_url is left exactly as it was so nothing
--     is lost (the app ignores dashboard_url while has_dashboard is false).
--
-- Reversible: to roll back, drop the two columns. No stored value is deleted.
alter table public.vault_entries
  add column if not exists site_url text check (site_url is null or site_url ~* '^https?://');

alter table public.vault_entries
  add column if not exists has_dashboard boolean not null default false;

update public.vault_entries
   set has_dashboard = true
 where has_dashboard = false
   and (username_enc is not null or password_enc is not null);

update public.vault_entries
   set site_url = dashboard_url
 where has_dashboard = false
   and site_url is null
   and dashboard_url is not null;

create index if not exists vault_entries_dashboard_idx on public.vault_entries (owner_id, has_dashboard);
