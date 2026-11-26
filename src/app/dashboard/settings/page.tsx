import { KeyRound, Languages, ShieldCheck, UserRound } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { ProfileForm } from "@/components/settings/profile-form";
import { AssistantAccess } from "@/components/settings/assistant-access";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthenticatedUser } from "@/lib/auth";
import { getTranslator } from "@/lib/i18n/server";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const [{ user, profile }, t] = await Promise.all([getAuthenticatedUser(), getTranslator()]);
  const supabase = await createClient();
  const [tokensResult, auditResult, pendingResult] = await Promise.all([
    supabase.from("assistant_tokens").select("id, owner_id, name, token_prefix, scopes, created_at, last_used_at, expires_at, revoked_at").eq("owner_id", user.id).order("created_at", { ascending: false }),
    supabase.from("assistant_audit_log").select("*").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(20),
    supabase.from("assistant_pending_actions").select("*").eq("owner_id", user.id).eq("status", "pending").gt("expires_at", new Date().toISOString()).order("requested_at", { ascending: false }),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <PageHeader eyebrow={t("workspace")} title={t("settings")} description={t("accountSettingsBody")} />

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl border border-gold-400/15 bg-gold-400/[0.06] text-gold-300"><UserRound className="size-5" /></div>
              <div>
                <CardTitle>{t("accountSettings")}</CardTitle>
                <CardDescription>{t("accountSettingsBody")}</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <ProfileForm
              displayName={profile.display_name ?? ""}
              email={user.email ?? ""}
              locale={profile.locale}
            />
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <ShieldCheck className="size-5 text-gold-300" />
                <div>
                  <CardTitle>{t("role")}</CardTitle>
                  <CardDescription>{t("workspace")}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent><Badge tone="gold">{profile.role}</Badge></CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <Languages className="size-5 text-gold-300" />
                <div>
                  <CardTitle>{t("interfaceLanguage")}</CardTitle>
                  <CardDescription>English / العربية · RTL</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent><Badge tone="zinc">{profile.locale === "ar" ? "العربية" : "English"}</Badge></CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <KeyRound className="size-5 text-gold-300" />
                <div>
                  <CardTitle>{t("integrationSecurity")}</CardTitle>
                  <CardDescription>OAuth · Supabase Auth</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent><p className="text-xs leading-6 text-zinc-500">{t("loginPrivacy")}</p></CardContent>
          </Card>
        </div>
      </div>

      <AssistantAccess
        tokens={tokensResult.data ?? []}
        audit={auditResult.data ?? []}
        pending={pendingResult.data ?? []}
        now={new Date().toISOString()}
      />
    </div>
  );
}
