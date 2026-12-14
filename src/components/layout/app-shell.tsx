"use client";

import { useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Archive,
  BarChart3,
  Bell,
  Bot,
  Code2,
  Command,
  FolderKanban,
  Globe2,
  HeartPulse,
  KeyRound,
  ShieldCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  MonitorPlay,
  PanelLeftClose,
  PanelLeftOpen,
  PlugZap,
  Plus,
  Rocket,
  Search,
  Settings,
  Siren,
  Triangle,
  Cloud,
  X,
  type LucideIcon,
} from "lucide-react";
import { signOut } from "@/lib/actions/auth";
import { cn, initials } from "@/lib/utils";
import { LanguageToggle, useI18n } from "@/components/providers/locale-provider";
import { GitHubIcon } from "@/components/icons/github-icon";
import { Logo } from "@/components/ui/logo";
import { ProfileMenu } from "@/components/ui/affectui-profile-menu";
import { buttonStyles } from "@/components/ui/button";

// affectUI components ship their own styles but read their colours from --aui-*,
// so point those at the hub's dark palette.
const affectTokens = {
  "--aui-ink": "#f4f4f5",
  "--aui-muted": "#8b8b94",
  "--aui-surface": "#12121a",
  "--aui-overlay": "#12121a",
  "--aui-border": "rgba(255, 255, 255, 0.10)",
  "--aui-subtle": "rgba(255, 255, 255, 0.05)",
  "--aui-blue": "#a78bfa",
  "--aui-font": "inherit",
} as CSSProperties;

type AppShellProps = {
  children: ReactNode;
  user: { name: string; email: string; avatarUrl: string | null };
  unreadCount: number;
  githubConnected: boolean;
  vercelConnected: boolean;
  cloudflareConnected?: boolean;
};

type NavItem = {
  href: string;
  label: string;
  labelAr: string;
  icon: LucideIcon | typeof GitHubIcon;
};

const navigation: Array<{ label: string; labelAr: string; items: NavItem[] }> = [
  {
    label: "OVERVIEW",
    labelAr: "نظرة عامة",
    items: [{ href: "/dashboard", label: "Command Center", labelAr: "مركز التحكم", icon: LayoutDashboard }],
  },
  {
    label: "PROJECTS",
    labelAr: "المشاريع",
    items: [
      { href: "/dashboard/projects", label: "All Projects", labelAr: "كل المشاريع", icon: FolderKanban },
      { href: "/dashboard/projects?status=active", label: "Live Projects", labelAr: "المشاريع الحية", icon: Globe2 },
      { href: "/dashboard/projects?status=development", label: "Development Projects", labelAr: "مشاريع التطوير", icon: Code2 },
      { href: "/dashboard/projects?status=archived", label: "Archived Projects", labelAr: "المشاريع المؤرشفة", icon: Archive },
    ],
  },
  {
    label: "MONITORING",
    labelAr: "المراقبة",
    items: [
      { href: "/dashboard/monitoring/live-wall", label: "Live Wall", labelAr: "الجدار المباشر", icon: MonitorPlay },
      { href: "/dashboard/monitoring/health", label: "Website Health", labelAr: "صحة المواقع", icon: HeartPulse },
      { href: "/dashboard/monitoring/incidents", label: "Incidents", labelAr: "الحوادث", icon: Siren },
    ],
  },
  {
    label: "DEVELOPMENT",
    labelAr: "التطوير",
    items: [
      { href: "/dashboard/github", label: "GitHub", labelAr: "GitHub", icon: GitHubIcon },
      { href: "/dashboard/deployments", label: "Deployments", labelAr: "عمليات النشر", icon: Rocket },
      { href: "/dashboard/activity", label: "Activity", labelAr: "النشاط", icon: Activity },
    ],
  },
  {
    label: "MANAGEMENT",
    labelAr: "الإدارة",
    items: [
      { href: "/dashboard/vault", label: "Vault", labelAr: "الخزنة", icon: KeyRound },
      { href: "/dashboard/analytics", label: "Analytics", labelAr: "التحليلات", icon: BarChart3 },
      { href: "/dashboard/integrations", label: "Integrations", labelAr: "التكاملات", icon: PlugZap },
      { href: "/dashboard/security", label: "Security", labelAr: "الأمان", icon: ShieldCheck },
      { href: "/dashboard/settings", label: "Settings", labelAr: "الإعدادات", icon: Settings },
    ],
  },
];

export function AppShell({ children, user, unreadCount, githubConnected, vercelConnected, cloudflareConnected = false }: AppShellProps) {
  const { locale, t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const signOutForm = useRef<HTMLFormElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    setMobileOpen(false);
    setUserMenuOpen(false);
    void event;
  }

  const sidebar = (
    <div className="glass flex h-full flex-col overflow-hidden rounded-3xl">
      <div className={cn("flex h-20 items-center", collapsed ? "justify-center px-3" : "justify-between px-5")}>
        <Logo compact={collapsed} />
        {!collapsed ? (
          <button type="button" onClick={() => setMobileOpen(false)} className="rounded-lg p-2 text-zinc-500 hover:bg-white/5 hover:text-white lg:hidden" aria-label={t("close")}>
            <X className="size-4" />
          </button>
        ) : null}
      </div>

      <div className={cn("min-h-0 flex-1 overflow-y-auto py-5", collapsed ? "px-3" : "px-4")}>
        <nav className="space-y-5" aria-label={t("commandCenter")}>
          {navigation.map((section) => (
            <div key={section.label}>
              {!collapsed ? <p className="mb-2 px-3 text-[9px] font-semibold tracking-[0.2em] text-slate-500">{locale === "ar" ? section.labelAr : section.label}</p> : null}
              <div className="space-y-1">
                {section.items.map(({ href, label, labelAr, icon: Icon }) => {
                  const itemPath = href.split("?")[0];
                  const active = itemPath === "/dashboard" ? pathname === itemPath : pathname.startsWith(itemPath);
                  const text = locale === "ar" ? labelAr : label;
                  return (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "group relative flex h-10 items-center rounded-xl border border-transparent text-[13px] transition",
                        collapsed ? "justify-center px-3" : "gap-3 px-3",
                        active ? "border-white/15 bg-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]" : "text-slate-400 hover:bg-white/[0.06] hover:text-slate-100",
                      )}
                      title={collapsed ? text : undefined}
                    >
                      {active ? <span className="absolute inset-y-2 start-0 w-0.5 rounded-full bg-gradient-to-b from-violet-300 to-sky-300" /> : null}
                      <Icon className={cn("size-[17px] shrink-0", active ? "text-sky-300" : "text-slate-500 group-hover:text-slate-300")} aria-hidden="true" />
                      {!collapsed ? <span className="truncate">{text}</span> : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="my-5 h-px bg-white/[0.05]" />
        <Link href="/dashboard/projects/new" onClick={() => setMobileOpen(false)} className={buttonStyles("primary", collapsed ? "icon" : "md", "w-full")} title={collapsed ? t("newProject") : undefined}>
          <Plus className="size-4" />
          {!collapsed ? t("newProject") : null}
        </Link>
        <Link href="/dashboard/assistant" onClick={() => setMobileOpen(false)} className={cn("mt-2 flex h-10 items-center rounded-xl text-[13px] text-zinc-600 hover:bg-white/[0.035] hover:text-zinc-300", collapsed ? "justify-center px-3" : "gap-3 px-3")} title={collapsed ? t("aiAssistant") : undefined}>
          <Bot className="size-[17px]" />
          {!collapsed ? <span className="flex-1">{t("aiAssistant")}</span> : null}
          {!collapsed ? <span className="rounded border border-white/10 px-1.5 py-0.5 text-[8px] uppercase tracking-wider">Soon</span> : null}
        </Link>
      </div>

      <div className="mt-auto p-3">
        {!collapsed ? (
          <div className="mb-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
            <div className="flex items-center gap-2 text-[11px] text-zinc-500"><GitHubIcon className="size-3.5" /><span>GitHub</span><span className={cn("ms-auto", githubConnected ? "text-[#6EE7B7]" : "text-zinc-700")}>{githubConnected ? t("connected") : t("notConnected")}</span></div>
            <div className="mt-2 flex items-center gap-2 text-[11px] text-zinc-500"><Triangle className="size-3.5" /><span>Vercel</span><span className={cn("ms-auto", vercelConnected ? "text-[#6EE7B7]" : "text-zinc-700")}>{vercelConnected ? t("connected") : t("notConnected")}</span></div>
            <div className="mt-2 flex items-center gap-2 text-[11px] text-zinc-500"><Cloud className="size-3.5" /><span>Cloudflare</span><span className={cn("ms-auto", cloudflareConnected ? "text-[#6EE7B7]" : "text-zinc-700")}>{cloudflareConnected ? t("connected") : t("notConnected")}</span></div>
          </div>
        ) : null}

        <button type="button" onClick={() => setCollapsed((value) => !value)} className="mb-2 hidden h-9 w-full items-center justify-center gap-2 rounded-lg text-xs text-zinc-600 transition hover:bg-white/[0.035] hover:text-zinc-300 lg:flex" aria-label={collapsed ? t("openNavigation") : t("collapseNavigation")}>
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4 rtl:rotate-180" />}
          {!collapsed ? t("collapseNavigation") : null}
        </button>

        {!collapsed ? (
          <div style={affectTokens}>
            <ProfileMenu
              name={user.name || user.email}
              email={user.email}
              avatar={
                user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.avatarUrl} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
                ) : undefined
              }
              items={[
                { id: "settings", label: t("settings"), icon: <Settings className="size-3.5" />, onSelect: () => router.push("/dashboard/settings") },
                { id: "signout", label: t("signOut"), icon: <LogOut className="size-3.5" />, onSelect: () => signOutForm.current?.requestSubmit() },
              ]}
            />
            <form ref={signOutForm} action={signOut} className="hidden" />
          </div>
        ) : (
          <div className="relative">
            <button type="button" onClick={() => setUserMenuOpen((value) => !value)} className="flex w-full items-center justify-center rounded-xl border border-transparent p-2 transition hover:border-white/[0.06] hover:bg-white/[0.03]" aria-expanded={userMenuOpen} aria-label={t("userMenu")}>
              <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-gradient-to-br from-violet-400/30 to-sky-400/25 text-xs font-semibold text-slate-50">
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.avatarUrl} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
                ) : initials(user.name || user.email)}
              </span>
            </button>
            {userMenuOpen ? (
              <div className="absolute bottom-full start-full mb-2 ms-2 w-56 glass rounded-2xl p-1.5 shadow-2xl">
                <Link href="/dashboard/settings" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-zinc-400 hover:bg-white/5 hover:text-white"><Settings className="size-3.5" />{t("settings")}</Link>
                <form action={signOut}><button type="submit" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-zinc-400 hover:bg-white/5 hover:text-red-200"><LogOut className="size-3.5" />{t("signOut")}</button></form>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className={cn("fixed inset-y-4 start-4 z-40 hidden transition-[width] duration-300 lg:block", collapsed ? "w-[4.5rem]" : "w-64")}>{sidebar}</aside>
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden"><button type="button" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-label={t("close")} /><aside className="absolute inset-y-3 start-3 w-72 max-w-[85vw]">{sidebar}</aside></div>
      ) : null}
      <div className={cn("min-h-screen transition-[margin] duration-300", collapsed ? "lg:ms-24" : "lg:ms-72")}>
        <header className="sticky top-0 z-30 flex h-20 items-center gap-3 px-4 sm:px-6 lg:px-8">
          <button type="button" onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-white lg:hidden" aria-label={t("menu")}><Menu className="size-5" /></button>
          <form action="/dashboard/projects" onSubmit={submitSearch} className="relative hidden max-w-md flex-1 sm:block">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-zinc-600" />
            <input name="q" type="search" placeholder={t("searchProjects")} className="h-10 w-full rounded-full border border-white/10 bg-white/[0.06] ps-10 pe-16 text-xs text-white outline-none backdrop-blur transition placeholder:text-slate-500 focus:border-sky-300/40 focus:bg-white/[0.09]" />
            <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 rounded border border-white/10 px-1.5 py-0.5 font-mono text-[9px] text-zinc-600">⌘ K</span>
          </form>
          <div className="ms-auto flex items-center gap-2">
            <LanguageToggle compact />
            <Link href="/dashboard/notifications" className="relative flex size-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-slate-300 backdrop-blur transition hover:border-sky-300/40 hover:text-sky-200" aria-label={t("notificationCount", { count: unreadCount })}><Bell className="size-4" />{unreadCount > 0 ? <span className="absolute -end-1 -top-1 size-2 rounded-full bg-violet-400 ring-2 ring-[#0B1020]" /> : null}</Link>
            <Link href="/dashboard" className="hidden size-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-slate-400 backdrop-blur transition hover:border-sky-300/40 hover:text-sky-200 md:flex" aria-label={t("commandCenter")}><Command className="size-4" /></Link>
          </div>
        </header>
        <main id="main-content" className="mx-auto w-full max-w-[1800px] p-4 sm:p-6 lg:p-8">{children}</main>
        <footer className="mx-auto flex w-full max-w-[1800px] flex-col gap-2 px-4 pb-6 pt-2 text-[10px] text-zinc-700 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8"><span className="flex items-center gap-2"><Activity className="size-3" /> MOTRIX HUB · DIGITAL OPERATIONS CENTER</span><span>{t("tagline")}</span></footer>
      </div>
    </div>
  );
}
