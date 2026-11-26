import Link from "next/link";
import {
  ArrowRight,
  Activity,
  Boxes,
  Command,
  FolderGit2,
  Gauge,
  Layers3,
  ShieldCheck,
  Triangle,
} from "lucide-react";
import { LanguageToggle } from "@/components/providers/locale-provider";
import { GitHubIcon } from "@/components/icons/github-icon";
import { Logo } from "@/components/ui/logo";
import { buttonStyles } from "@/components/ui/button";
import { getTranslator } from "@/lib/i18n/server";

const features = [
  { icon: FolderGit2, title: "featureRepositories", body: "featureRepositoriesBody" },
  { icon: Triangle, title: "featureDeployments", body: "featureDeploymentsBody" },
  { icon: Activity, title: "featureMonitoring", body: "featureMonitoringBody" },
  { icon: Layers3, title: "featureControl", body: "featureControlBody" },
] as const;

export default async function Home() {
  const t = await getTranslator();

  return (
    <main id="main-content" className="relative min-h-screen overflow-hidden">
      <div className="grid-bg pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute -top-40 end-[10%] size-[34rem] rounded-full bg-gold-400/[0.07] blur-[120px]" />

      <header className="relative z-10 mx-auto flex h-20 w-full max-w-7xl items-center justify-between px-5 sm:px-8">
        <Logo />
        <div className="flex items-center gap-2">
          <LanguageToggle compact />
          <Link href="/login" className={buttonStyles("secondary", "sm")}>
            {t("signIn")}
            <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <section className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-14 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:pb-28 lg:pt-24">
        <div className="fade-up">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-gold-400/20 bg-gold-400/[0.06] px-3 py-1.5 text-xs text-gold-200">
            <span className="size-1.5 rounded-full bg-gold-300 shadow-[0_0_12px_rgba(232,202,104,0.8)]" />
            {t("levelOne")}
          </div>
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-gold-300">{t("heroEyebrow")}</p>
          <h1 className="max-w-3xl text-4xl font-semibold leading-[1.08] tracking-[-0.045em] text-white sm:text-6xl lg:text-7xl">
            {t("heroTitle")}
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-8 text-zinc-400 sm:text-lg">{t("heroDescription")}</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/dashboard" className={buttonStyles("primary", "lg")}>
              <Command className="size-4" aria-hidden="true" />
              {t("enterDashboard")}
              <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
            </Link>
            <Link href="/login" className={buttonStyles("secondary", "lg")}>
              <GitHubIcon className="size-4" />
              {t("continueGithub")}
            </Link>
          </div>
          <p className="mt-6 flex items-center gap-2 text-xs text-zinc-600">
            <ShieldCheck className="size-3.5 text-gold-400/70" aria-hidden="true" />
            {t("trustedBy")}
          </p>
        </div>

        <div className="fade-up fade-up-delay-2 relative mx-auto w-full max-w-xl">
          <div className="absolute -inset-6 rounded-[2rem] bg-gold-400/[0.04] blur-2xl" />
          <div className="glass relative overflow-hidden rounded-3xl p-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-3">
              <Logo compact />
              <div className="flex items-center gap-2">
                <span className="rounded-md border border-white/10 px-2 py-1 font-mono text-[10px] text-zinc-500">LEVEL 01</span>
                <span className="size-2 rounded-full bg-gold-300" />
              </div>
            </div>
            <div className="grid grid-cols-[72px_1fr] gap-3 p-3">
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/[0.06] bg-black/30 py-4">
                <Command className="size-4 text-gold-300" />
                <Boxes className="size-4 text-zinc-600" />
                <GitHubIcon className="size-4 text-zinc-600" />
                <Activity className="size-4 text-zinc-600" />
                <Gauge className="size-4 text-zinc-600" />
              </div>
              <div className="space-y-3">
                <div className="rounded-2xl border border-gold-400/15 bg-gradient-to-br from-gold-400/[0.08] to-transparent p-5">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-gold-300">{t("commandCenter")}</p>
                  <p className="mt-2 text-lg font-semibold text-white">MOTRIX HUB</p>
                  <p className="mt-1 text-xs text-zinc-500">{t("levelOneBody")}</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {[t("projects"), t("deployments")].map((label) => (
                    <div key={label} className="rounded-xl border border-white/[0.06] bg-black/30 p-4">
                      <p className="text-xs text-zinc-500">{label}</p>
                      <p className="mt-3 font-mono text-lg text-zinc-300">—</p>
                      <p className="mt-1 text-[10px] text-zinc-600">{t("noData")}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-black/30 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-zinc-400">{t("healthOverview")}</p>
                    <span className="text-[10px] text-zinc-600">{t("notMonitored")}</span>
                  </div>
                  <div className="mt-3 space-y-2">
                    {[t("githubIntegration"), t("vercelIntegration"), t("monitoring")].map((label) => (
                      <div key={label} className="flex items-center justify-between rounded-lg bg-white/[0.025] px-3 py-2">
                        <span className="text-[11px] text-zinc-500">{label}</span>
                        <span className="text-[10px] text-zinc-600">{t("notConnected")}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="capabilities" className="relative z-10 mx-auto w-full max-w-7xl px-5 pb-24 sm:px-8">
        <div className="mb-10 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-300">{t("commandCenter")}</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">{t("tagline")}</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, body }, index) => (
            <article
              key={title}
              className="fade-up group rounded-2xl border border-white/[0.08] bg-zinc-950/60 p-6 transition duration-300 hover:-translate-y-1 hover:border-gold-400/25 hover:bg-zinc-900/70"
              style={{ animationDelay: `${index * 70}ms` }}
            >
              <div className="mb-8 flex size-11 items-center justify-center rounded-xl border border-gold-400/15 bg-gold-400/[0.06] text-gold-300 transition group-hover:border-gold-400/30">
                <Icon className="size-5" aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold text-white">{t(title)}</h3>
              <p className="mt-3 text-sm leading-6 text-zinc-500">{t(body)}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/[0.06]">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-5 py-8 text-xs text-zinc-600 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Logo compact />
          <p>{t("tagline")}</p>
          <p className="font-mono">MOTRIX HUB · LEVEL 01</p>
        </div>
      </footer>
    </main>
  );
}
