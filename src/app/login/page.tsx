import Link from "next/link";
import { ArrowLeft, ArrowRight, Command, FolderGit2, ShieldCheck, TriangleAlert } from "lucide-react";
import { GitHubIcon } from "@/components/icons/github-icon";
import { signInWithGitHub } from "@/lib/actions/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getTranslator } from "@/lib/i18n/server";
import { LanguageToggle } from "@/components/providers/locale-provider";
import { Logo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const t = await getTranslator();
  const { error } = await searchParams;
  const configured = isSupabaseConfigured;

  return (
    <main id="main-content" className="grid min-h-screen lg:grid-cols-[0.9fr_1.1fr]">
      <section className="relative hidden overflow-hidden border-e border-white/[0.06] lg:flex">
        <div className="grid-bg absolute inset-0" />
        <div className="absolute -bottom-32 -start-32 size-[32rem] rounded-full bg-gold-400/[0.08] blur-[110px]" />
        <div className="relative z-10 flex w-full flex-col justify-between p-12">
          <Logo />
          <div className="max-w-lg">
            <div className="mb-7 flex size-14 items-center justify-center rounded-2xl border border-gold-400/20 bg-gold-400/[0.07] text-gold-300">
              <Command className="size-6" aria-hidden="true" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-300">{t("commandCenter")}</p>
            <h2 className="mt-4 text-4xl font-semibold leading-tight tracking-tight text-white">{t("tagline")}</h2>
            <p className="mt-5 text-base leading-8 text-zinc-500">{t("heroDescription")}</p>
            <div className="mt-10 grid grid-cols-2 gap-3">
              {[FolderGit2, ShieldCheck].map((Icon, index) => (
                <div key={index} className="rounded-xl border border-white/[0.07] bg-black/20 p-4">
                  <Icon className="size-4 text-gold-300" aria-hidden="true" />
                  <p className="mt-3 text-xs text-zinc-400">
                    {index === 0 ? t("featureRepositories") : t("loginPrivacy")}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <p className="font-mono text-[10px] tracking-[0.18em] text-zinc-700">MOTRIX HUB · SECURE WORKSPACE</p>
        </div>
      </section>

      <section className="relative flex min-h-screen items-center justify-center px-5 py-16 sm:px-10">
        <div className="absolute end-5 top-5 sm:end-8 sm:top-8">
          <LanguageToggle compact />
        </div>
        <div className="fade-up w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <Logo />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-300">{t("signIn")}</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white">{t("loginTitle")}</h1>
          <p className="mt-3 text-sm leading-7 text-zinc-500">{t("loginDescription")}</p>

          {!configured ? (
            <div className="mt-8 rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] p-5">
              <div className="flex items-start gap-3">
                <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-200" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-amber-100">{t("configurationRequired")}</h2>
                  <p className="mt-2 text-sm leading-6 text-amber-100/60">{t("configurationMessage")}</p>
                  <p className="mt-3 font-mono text-[11px] leading-5 text-amber-200/70">
                    NEXT_PUBLIC_SUPABASE_URL
                    <br />
                    NEXT_PUBLIC_SUPABASE_ANON_KEY
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {error === "oauth_failed" ? (
            <p role="alert" className="mt-6 rounded-xl border border-red-400/20 bg-red-400/[0.07] px-4 py-3 text-sm text-red-200">
              {t("oauthFailed")}
            </p>
          ) : null}

          {error === "forbidden" ? (
            <p role="alert" className="mt-6 rounded-xl border border-red-400/20 bg-red-400/[0.07] px-4 py-3 text-sm text-red-200">
              هذا الحساب غير مصرح له بالدخول · This account is not allowed to access this workspace.
            </p>
          ) : null}

          <form action={signInWithGitHub} className="mt-8">
            <Button type="submit" size="lg" className="w-full" disabled={!configured}>
              <GitHubIcon className="size-5" />
              {t("continueGithub")}
              <ArrowRight className="ms-auto size-4 rtl:rotate-180" aria-hidden="true" />
            </Button>
          </form>

          <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-zinc-600">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-gold-400/60" aria-hidden="true" />
            {t("loginPrivacy")}
          </p>

          <Link
            href="/"
            className="mt-10 inline-flex items-center gap-2 text-xs text-zinc-500 transition hover:text-gold-200"
          >
            <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
            {t("back")}
          </Link>
        </div>
      </section>
    </main>
  );
}
