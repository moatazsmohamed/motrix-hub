import { MfaEnroll } from "@/components/security/mfa-enroll";
import { PageHeader } from "@/components/ui/page-header";
import { getAuthenticatedUser } from "@/lib/auth";
import { getTranslator } from "@/lib/i18n/server";

export const metadata = { title: "Security" };
export const dynamic = "force-dynamic";

export default async function SecurityPage() {
  const [{ user }, t] = await Promise.all([getAuthenticatedUser(), getTranslator()]);
  return (
    <div className="mx-auto max-w-3xl space-y-7">
      <PageHeader eyebrow={t("workspace")} title="الأمان · Security" description={user.email ?? undefined} />
      <MfaEnroll />
    </div>
  );
}
