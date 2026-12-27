<!-- project-profile-20261227 -->
<div align="center">
  <img src="public/og-image.png" alt="MOTRIX HUB · موتريكس هاب — existing project brand asset" width="760" />
  <h1>MOTRIX HUB · موتريكس هاب</h1>
  <p><strong>One private command center for a growing digital project portfolio.</strong></p>
  <p dir="rtl">كل مشاريعك الرقمية وعملياتها في مكان واحد.</p>
  <p><a href="https://motrix-hub.vercel.app/">Configured project homepage</a> · <a href="#project-at-a-glance">Project at a glance</a></p>
</div>

## Project at a glance

- Project inventory and deployment history across connected hosting and source-control integrations.
- Live Wall, website health checks, and incident history.
- Metadata-focused AI assistant with a human approval queue for impactful actions.

| | |
| --- | --- |
| **Stack** | Next.js · TypeScript · Supabase/PostgreSQL · Tailwind CSS |
| **Visual identity** | Glass Aurora — midnight navy `#0B1020`, violet `#6D28D9`, sky `#0EA5E9`; bilingual RTL/LTR. |
| **Project status** | Internal single-owner operations tool; sign-in required. Repository profile is a technical overview, not a public service. |

---

## Original project documentation

# MOTRIX HUB — Digital Operations Center

A private command center that keeps every project I run in one place: what is deployed where, what is up, what broke, and which accounts and dashboards it lives on. Built for one operator — me — and used daily.

## What it does

- **Live wall and website health** — every monitored site with its current status, uptime history and incidents, so a dead deployment is visible before a visitor finds it.
- **Deployments and activity** — recent deploys per project, plus an activity feed across the projects.
- **Analytics** — traffic and usage summaries per site.
- **Assistant with approvals** — an in-app assistant that can read the hub's data and propose actions; anything that changes state waits in a *Pending approvals* queue until I approve it.
- **Accounts and vault** — every hosting and code account, with a site link and an optional dashboard block (admin link, username, password). Secrets are encrypted with AES-256 before they ever reach the database, and the inventory page lists accounts without exposing passwords.
- **Connected sources** — both GitHub accounts, both Vercel accounts and Cloudflare sync on a schedule, so the inventory is not maintained by hand.

## Security

- Sign-in is restricted to a single GitHub account; public signups are closed.
- Two-factor authentication is enforced.
- The app is deliberately not embeddable in other sites.
- No credentials live in this repository. Runtime secrets come from environment variables.

## Stack

Next.js (App Router) · TypeScript · Supabase (Postgres) · Vercel · GitHub / Vercel / Cloudflare APIs

## Local development

```bash
npm install
npm run dev     # http://localhost:3000
npm run build
npm test
```

Copy the example environment file, fill in your own Supabase project and API tokens, then run the migrations in `supabase/`. The app is single-tenant: without the configured owner account and 2FA, sign-in will refuse.

## Quality checks and AI evaluation

Pull requests run lint, generated Next.js route type checking, tests and a production build using only the committed lockfile and placeholder build configuration. No live provider credentials, database, deployment, or production actions are used.

Run the same local checks:

```bash
npm ci
npm exec --offline -- next typegen
npm run lint
npm run typecheck
npm test
npm run build
```

The assistant evals use deterministic provider-response fixtures, including Arabic output, the chat response contract, malformed suggestions, allowlisted action parameters and approval-policy enforcement. They require no model API key and do not measure live-model answer quality or accuracy.

Authenticated assistant provider attempts emit structured `assistant.chat` operational events with a request ID, provider label, outcome, stage, latency and suggestion/impactful-action counts. Prompt, answer, context, action values, owner IDs, provider URLs and credentials are excluded. These events are available in the application's runtime logs; they are not sent to a new external analytics service.

## Notes

This is an internal operations tool, not a product. It is not accepting contributions or issues.
