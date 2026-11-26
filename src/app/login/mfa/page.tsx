import { redirect } from "next/navigation";
import { MfaChallenge } from "@/components/security/mfa-challenge";
import { Logo } from "@/components/ui/logo";
import { isOwnerId } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Two-factor sign in" };
export const dynamic = "force-dynamic";

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next: nextParam } = await searchParams;
  const next = nextParam && nextParam.startsWith("/dashboard") && !nextParam.startsWith("//") ? nextParam : "/dashboard";

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!isOwnerId(user.id)) redirect("/login?error=forbidden");
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (!aal || aal.nextLevel !== "aal2" || aal.currentLevel === "aal2") redirect(next);

  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center px-5 py-16">
      <div className="fade-up w-full max-w-md">
        <Logo />
        <h1 className="mt-10 text-3xl font-semibold tracking-tight text-white">التحقق بخطوتين · Two-step check</h1>
        <p className="mt-3 text-sm leading-7 text-zinc-500">افتح تطبيق المصادقة واكتب الكود. Open your authenticator app and type the code.</p>
        <MfaChallenge next={next} />
      </div>
    </main>
  );
}
