import { ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { VaultClient, type VaultListEntry } from "@/components/vault/vault-client";
import { getAuthenticatedUser } from "@/lib/auth";
import { getTranslator } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { decryptOptional, isVaultConfigured } from "@/lib/vault/crypto";

export const metadata = { title: "Vault" };
export const dynamic = "force-dynamic";

export default async function VaultPage() {
  const [{ user }, t] = await Promise.all([getAuthenticatedUser(), getTranslator()]);

  if (!isVaultConfigured()) {
    return (
      <div className="mx-auto max-w-3xl space-y-7">
        <PageHeader eyebrow={t("workspace")} title={t("vault")} description={t("vaultDescription")} />
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl border border-amber-300/20 bg-amber-300/10 text-amber-200"><ShieldAlert className="size-5" /></div>
              <div>
                <CardTitle>{t("vaultSetupTitle")}</CardTitle>
                <CardDescription>{t("vaultSetupBody")}</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent><code className="block rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-xs text-sky-200" dir="ltr">VAULT_ENCRYPTION_KEY=&lt;base64 · 32 bytes&gt;</code></CardContent>
        </Card>
      </div>
    );
  }

  const supabase = await createClient();
  const [entriesResult, projectsResult] = await Promise.all([
    supabase
      .from("vault_entries")
      .select("id, site_name, site_url, has_dashboard, dashboard_url, username_enc, password_enc, project_id, updated_at")
      .eq("owner_id", user.id)
      .order("site_name", { ascending: true }),
    supabase.from("projects").select("id, name").eq("owner_id", user.id).neq("status", "archived").order("name", { ascending: true }),
  ]);

  const projects = (projectsResult.data ?? []).map((project) => ({ id: project.id, name: project.name }));
  const projectNames = new Map(projects.map((project) => [project.id, project.name]));

  // Only the username reaches the page. Passwords and notes stay encrypted until the owner asks to reveal one.
  const entries: VaultListEntry[] = (entriesResult.data ?? []).map((row) => ({
    id: row.id,
    siteName: row.site_name,
    siteUrl: row.site_url,
    hasDashboard: row.has_dashboard,
    dashboardUrl: row.has_dashboard ? row.dashboard_url : null,
    username: row.has_dashboard ? decryptOptional(row.username_enc, user.id, "username") : "",
    hasPassword: row.has_dashboard && Boolean(row.password_enc),
    projectId: row.project_id,
    projectName: row.project_id ? (projectNames.get(row.project_id) ?? null) : null,
    updatedAt: row.updated_at,
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      <VaultClient entries={entries} projects={projects} />
    </div>
  );
}
