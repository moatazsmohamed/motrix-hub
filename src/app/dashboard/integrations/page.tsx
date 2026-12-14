import { CheckCircle2, CircleDashed, PlugZap, ShieldCheck, Triangle, XCircle } from "lucide-react";
import { GitHubIcon } from "@/components/icons/github-icon";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthenticatedUser } from "@/lib/auth";
import { getIntegrations } from "@/lib/data/workspace";
import { getLocale, getTranslator } from "@/lib/i18n/server";
import { IntegrationActions } from "@/components/integrations/integration-actions";
import { CloudflareActions } from "@/components/integrations/cloudflare-actions";
import { cloudflareConfigured } from "@/lib/integrations/cloudflare";
import { Cloud } from "lucide-react";
import { formatDate } from "@/lib/utils";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { secondaryConfigured } from "@/lib/integrations/secondary";
import { SecondaryAccountCard } from "@/components/integrations/secondary-account-card";

export const metadata = { title: "Integrations" };

export default async function IntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ github?: string; error?: string }>;
}) {
  const [{ user }, t, locale, params] = await Promise.all([
    getAuthenticatedUser(),
    getTranslator(),
    getLocale(),
    searchParams,
  ]);
  const integrations = await getIntegrations(user.id);
  const { data: extraRows } = await (createAdminClient() as unknown as SupabaseClient)
    .from("integration_accounts")
    .select("provider, account_login, last_synced_at")
    .eq("owner_id", user.id)
    .eq("slot", "secondary");
  const extra = secondaryConfigured();
  const extraBy = (provider: string) =>
    (extraRows as Array<{ provider: string; account_login: string | null; last_synced_at: string | null }> | null)?.find((row) => row.provider === provider);
  const github = integrations.find((item) => item.provider === "github");
  const vercel = integrations.find((item) => item.provider === "vercel");
  const cloudflare = integrations.find((item) => item.provider === "cloudflare");
  const cloudflareConnected = cloudflare?.status === "connected";
  const githubConfigured = Boolean(process.env.GITHUB_CONNECTOR_UID);
  const vercelConfigured = Boolean(process.env.VERCEL_API_TOKEN && process.env.VERCEL_TEAM_ID);

  const providers = [
    {
      key: "github",
      name: "GitHub",
      icon: GitHubIcon,
      title: t("githubIntegration"),
      description: t("githubIntegrationBody"),
      integration: github,
      capabilities: [t("featureRepositories"), t("repository"), t("defaultBranch")],
      configured: githubConfigured,
    },
    {
      key: "vercel",
      name: "Vercel",
      icon: Triangle,
      title: t("vercelIntegration"),
      description: t("vercelIntegrationBody"),
      integration: vercel,
      capabilities: [t("deployments"), t("production"), t("featureDeployments")],
      configured: vercelConfigured,
    },
  ] as const;

  return (
    <div className="space-y-7">
      <PageHeader eyebrow={t("workspace")} title={t("integrations")} description={t("integrationLevel")} />

      {params.github === "authorized" ? (
        <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.07] px-4 py-3 text-sm text-emerald-200">
          {t("githubAuthorized")}
        </p>
      ) : null}
      {params.error ? (
        <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/[0.07] px-4 py-3 text-sm text-red-200">
          {t("syncFailed")}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {providers.map(({ key, name, icon: Icon, title, description, integration, capabilities, configured }) => {
          const connected = integration?.status === "connected";
          return (
            <Card key={key}>
              <CardHeader>
                <div className="flex items-start gap-4">
                  <div className="flex size-12 items-center justify-center rounded-2xl border border-gold-400/15 bg-gold-400/[0.06] text-gold-300">
                    <Icon className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle>{title}</CardTitle>
                      <Badge tone={connected ? "emerald" : integration?.status === "error" ? "red" : "zinc"}>
                        {connected ? <CheckCircle2 className="size-3" /> : integration?.status === "error" ? <XCircle className="size-3" /> : <CircleDashed className="size-3" />}
                        {connected ? t("connected") : t("notConnected")}
                      </Badge>
                    </div>
                    <CardDescription>{description}</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {capabilities.map((capability) => <Badge key={capability} tone="zinc">{capability}</Badge>)}
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-black/20 p-4">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-zinc-600">{name}</span>
                    <span className="font-mono text-zinc-400">{integration?.account_login ?? "—"}</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3 text-xs">
                    <span className="text-zinc-600">{t("lastSynced")}</span>
                    <span className="text-zinc-400">{formatDate(integration?.last_synced_at ?? null, locale)}</span>
                  </div>
                </div>
                <IntegrationActions provider={key} connected={connected} configured={configured} />
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Second accounts</CardTitle>
          <CardDescription>Extra Vercel and GitHub accounts, synced into the same project list.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-2">
          <SecondaryAccountCard
            provider="vercel"
            label="Vercel (account 2)"
            login={extraBy("vercel")?.account_login ?? null}
            lastSynced={extraBy("vercel")?.last_synced_at ? formatDate(extraBy("vercel")?.last_synced_at ?? null, locale) : null}
            configured={extra.vercel}
          />
          <SecondaryAccountCard
            provider="github"
            label="GitHub (account 2)"
            login={extraBy("github")?.account_login ?? null}
            lastSynced={extraBy("github")?.last_synced_at ? formatDate(extraBy("github")?.last_synced_at ?? null, locale) : null}
            configured={extra.github}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-start gap-4">
            <div className="flex size-12 items-center justify-center rounded-2xl border border-gold-400/15 bg-gold-400/[0.06] text-gold-300">
              <Cloud className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Cloudflare Pages</CardTitle>
                <Badge tone={cloudflareConnected ? "emerald" : "zinc"}>
                  {cloudflareConnected ? <CheckCircle2 className="size-3" /> : <CircleDashed className="size-3" />}
                  {cloudflareConnected ? t("connected") : t("notConnected")}
                </Badge>
              </div>
              <CardDescription>Import Pages projects and their latest deployment.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl border border-white/[0.06] bg-black/20 p-4">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-zinc-600">Cloudflare</span>
              <span className="font-mono text-zinc-400">{cloudflare?.account_login ?? "—"}</span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 text-xs">
              <span className="text-zinc-600">{t("lastSynced")}</span>
              <span className="text-zinc-400">{formatDate(cloudflare?.last_synced_at ?? null, locale)}</span>
            </div>
          </div>
          <CloudflareActions connected={cloudflareConnected} configured={cloudflareConfigured()} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-gold-400/15 bg-gold-400/[0.06] text-gold-300">
            <ShieldCheck className="size-5" />
          </div>
          <div className="flex-1">
            <h2 className="text-sm font-semibold text-white">{t("integrationSecurity")}</h2>
            <p className="mt-1 text-xs leading-6 text-zinc-500">{t("integrationSecurity")}</p>
          </div>
          <PlugZap className="size-5 text-zinc-700" />
        </CardContent>
      </Card>
    </div>
  );
}
