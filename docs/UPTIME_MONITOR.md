# Uptime monitor inventory and incident deduplication

The scheduled workflow probes the active public HTTPS URLs in `scripts/uptime-sites.json` at 02:00 UTC. During the December 27 review, eleven stale destinations were replaced with their verified current project homepages. The old moataz-portfolio endpoint is retained in the inventory as explicitly retired, with the current portfolio monitored at mo3taz.me. The underlying project/repository has not been deleted or modified.

- 71 inventory entries: 70 active, one retired. These are **configured endpoints**, not a claim that all 70 are currently healthy.
- GET checks public HTTP reachability only. 2xx, 3xx, 401 and 403 count as reachable (a protected site can respond); other HTTP codes and transport failures are reported. This is not authenticated app readiness, functional testing, or a live backend check.
- Each run probes at most four endpoints concurrently, follows only HTTPS redirects and has a per-request timeout. The GitHub write token is not passed to the curl process.
- New outage sets create an issue with a stable SHA-256 fingerprint of sorted project/name/URL/status tuples. If an identical fingerprint appears on an open uptime issue, the monitor logs that it was already reported instead of opening another issue. Changed endpoint/status sets produce new reports. Closed incidents are not auto-reopened or resolved; old unmarked issues are left untouched. The search is bounded to 100 open uptime issues, so this is practical deduplication rather than a distributed exactly-once guarantee.
- Do not run the monitor merely to validate a pull request: unit tests import pure inventory/alert helpers without activating main, performing any network scans, or creating issues. The production schedule and deployments are unchanged by a draft PR.

When a project's canonical URL changes, update the single inventory entry, validate the public destination with the owner's permission and ordinary GET, and run `npm test`. If a project is superseded, retain a retired record with a reason rather than silently dropping it.
