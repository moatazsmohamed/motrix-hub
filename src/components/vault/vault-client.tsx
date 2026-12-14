"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, ExternalLink, Eye, EyeOff, KeyRound, LayoutDashboard, Pencil, Plus, Save, Search, ShieldCheck, Trash2, X } from "lucide-react";
import { useI18n } from "@/components/providers/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FieldHint, Input, Label, Select, Textarea } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { deleteVaultEntry, revealVaultEntry, saveVaultEntry, type VaultActionState } from "@/lib/actions/vault";
import { countDashboards, filterVaultEntries, type VaultScope } from "@/lib/vault/filter";
import { cn } from "@/lib/utils";

export type VaultListEntry = {
  id: string;
  siteName: string;
  siteUrl: string | null;
  hasDashboard: boolean;
  dashboardUrl: string | null;
  username: string;
  hasPassword: boolean;
  projectId: string | null;
  projectName: string | null;
  updatedAt: string;
};

type ProjectOption = { id: string; name: string };

const AUTO_HIDE_MS = 15_000;

function hostOf(url: string | null) {
  if (!url) return "";
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export function VaultClient({ entries, projects }: { entries: VaultListEntry[]; projects: ProjectOption[] }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<VaultScope>("all");
  const [editing, setEditing] = useState<VaultListEntry | "new" | null>(null);

  const dashboardCount = countDashboards(entries);
  const visible = filterVaultEntries(entries, { query, scope });

  return (
    <>
      <PageHeader
        eyebrow={t("workspace")}
        title={t("vault")}
        description={t("vaultDescription")}
        actions={
          <Button type="button" onClick={() => setEditing("new")}>
            <Plus className="size-4" />
            {t("vaultAdd")}
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-64 max-w-md flex-1">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-zinc-600" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("vaultSearch")}
            aria-label={t("vaultSearch")}
            className="h-10 w-full rounded-full border border-white/10 bg-white/[0.06] ps-10 pe-4 text-xs text-white outline-none backdrop-blur transition placeholder:text-slate-500 focus:border-sky-300/40 focus:bg-white/[0.09]"
          />
        </div>
        <div className="inline-flex rounded-full border border-white/10 bg-white/[0.04] p-1" role="group" aria-label={t("vaultFilterLabel")}>
          {(["all", "dashboards"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setScope(value)}
              aria-pressed={scope === value}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs transition",
                scope === value ? "bg-white/10 text-white" : "text-slate-400 hover:text-white",
              )}
            >
              {value === "all" ? t("vaultFilterAll") : t("vaultFilterDashboards")}
              <span className="ms-1.5 text-[10px] text-slate-500">{value === "all" ? entries.length : dashboardCount}</span>
            </button>
          ))}
        </div>
        <Badge tone="emerald"><ShieldCheck className="size-3" />{t("vaultEncrypted")}</Badge>
        <Badge tone="zinc">{t("vaultEntries", { count: entries.length })}</Badge>
        <p className="text-xs text-slate-500">{t("vaultAutoHide")}</p>
      </div>

      {entries.length === 0 ? (
        <Card>
          <EmptyState
            icon={<KeyRound className="size-5" aria-hidden="true" />}
            title={t("vaultEmptyTitle")}
            description={t("vaultEmptyBody")}
            action={<Button type="button" onClick={() => setEditing("new")}><Plus className="size-4" />{t("vaultAdd")}</Button>}
          />
        </Card>
      ) : visible.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">
          {scope === "dashboards" && !query.trim() ? t("vaultNoDashboards") : t("vaultNoResults")}
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((entry) => (
            <EntryCard key={entry.id} entry={entry} onEdit={() => setEditing(entry)} />
          ))}
        </div>
      )}

      {editing ? <EntryDialog entry={editing === "new" ? null : editing} projects={projects} onClose={() => setEditing(null)} /> : null}
    </>
  );
}

function CopyButton({ label, getValue }: { label: string; getValue: () => Promise<string | null> }) {
  const [done, setDone] = useState(false);
  const [busy, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={busy}
      aria-label={label}
      title={label}
      onClick={() =>
        startTransition(async () => {
          const value = await getValue();
          if (!value) return;
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        })
      }
      className="flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/[0.08] hover:text-sky-200 disabled:opacity-50"
    >
      {done ? <Check className="size-4 text-[#6EE7B7]" /> : <Copy className="size-4" />}
    </button>
  );
}

function EntryCard({ entry, onEdit }: { entry: VaultListEntry; onEdit: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [password, setPassword] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [busy, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function hide() {
    if (timer.current) clearTimeout(timer.current);
    setPassword(null);
  }

  function toggle() {
    if (password !== null) return hide();
    setError(false);
    startTransition(async () => {
      const secrets = await revealVaultEntry(entry.id);
      if (!secrets) return setError(true);
      setPassword(secrets.password);
      timer.current = setTimeout(() => setPassword(null), AUTO_HIDE_MS);
    });
  }

  function remove() {
    if (!window.confirm(t("vaultDeleteConfirm"))) return;
    startTransition(async () => {
      const ok = await deleteVaultEntry(entry.id);
      if (ok) router.refresh();
      else setError(true);
    });
  }

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold text-slate-50">{entry.siteName}</h3>
          {entry.siteUrl ? (
            <a href={entry.siteUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex max-w-full items-center gap-1.5 text-xs text-sky-300 hover:text-sky-200" title={t("vaultOpenSite")}>
              <ExternalLink className="size-3 shrink-0" />
              <span className="truncate" dir="ltr">{hostOf(entry.siteUrl)}</span>
            </a>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center">
          <button type="button" onClick={onEdit} aria-label={t("edit")} title={t("edit")} className="flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/[0.08] hover:text-white"><Pencil className="size-4" /></button>
          <button type="button" onClick={remove} disabled={busy} aria-label={t("delete")} title={t("delete")} className="flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-400/10 hover:text-red-200 disabled:opacity-50"><Trash2 className="size-4" /></button>
        </div>
      </div>

      {entry.projectName ? <div><Badge tone="violet">{entry.projectName}</Badge></div> : null}

      {entry.hasDashboard ? (
        <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-500">
              <LayoutDashboard className="size-3.5" />
              {t("vaultDashboard")}
            </span>
            {entry.dashboardUrl ? (
              <a href={entry.dashboardUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1.5 text-xs text-sky-300 hover:text-sky-200" title={t("vaultOpenDashboard")}>
                <span className="truncate" dir="ltr">{hostOf(entry.dashboardUrl)}</span>
                <ExternalLink className="size-3 shrink-0" />
              </a>
            ) : null}
          </div>
          {entry.username ? (
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5">
              <span className="w-16 shrink-0 text-[11px] text-slate-500">{t("vaultUsername")}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-slate-100" dir="ltr">{entry.username}</span>
              <CopyButton label={t("vaultCopyUsername")} getValue={async () => entry.username} />
            </div>
          ) : null}
          {entry.hasPassword ? (
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5">
              <span className="w-16 shrink-0 text-[11px] text-slate-500">{t("vaultPassword")}</span>
              <span className="min-w-0 flex-1 truncate font-mono text-sm text-slate-100" dir="ltr">{password !== null ? password : "••••••••••••"}</span>
              <button type="button" onClick={toggle} disabled={busy} aria-label={password !== null ? t("vaultHide") : t("vaultShow")} title={password !== null ? t("vaultHide") : t("vaultShow")} className="flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/[0.08] hover:text-sky-200 disabled:opacity-50">
                {password !== null ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
              <CopyButton label={t("vaultCopyPassword")} getValue={async () => (await revealVaultEntry(entry.id))?.password ?? null} />
            </div>
          ) : null}
          {!entry.username && !entry.hasPassword ? <p className="text-xs text-slate-500">{t("vaultNoCredentials")}</p> : null}
        </div>
      ) : (
        <p className="text-xs text-slate-500">{t("vaultNoDashboard")}</p>
      )}

      {error ? <p role="alert" className="text-xs text-red-300">{t("vaultRevealFailed")}</p> : null}
    </Card>
  );
}

const initialState: VaultActionState = { status: "idle" };

function EntryDialog({ entry, projects, onClose }: { entry: VaultListEntry | null; projects: ProjectOption[]; onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [state, formAction, pending] = useActionState<VaultActionState, FormData>(saveVaultEntry, initialState);
  const [notes, setNotes] = useState("");
  const [loadingNotes, setLoadingNotes] = useState(Boolean(entry));
  const [showPassword, setShowPassword] = useState(false);
  const [withDashboard, setWithDashboard] = useState(Boolean(entry?.hasDashboard));

  useEffect(() => {
    if (!entry) return;
    let cancelled = false;
    revealVaultEntry(entry.id).then((secrets) => {
      if (cancelled) return;
      setNotes(secrets?.notes ?? "");
      setLoadingNotes(false);
    });
    return () => { cancelled = true; };
  }, [entry]);

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
      onClose();
    }
  }, [state.status, router, onClose]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={entry ? t("vaultEdit") : t("vaultAdd")}>
      <button type="button" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-label={t("close")} />
      <div className="glass relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">{entry ? t("vaultEdit") : t("vaultAdd")}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white" aria-label={t("close")}><X className="size-4" /></button>
        </div>
        <form action={formAction} className="space-y-4" autoComplete="off">
          {entry ? <input type="hidden" name="id" value={entry.id} /> : null}
          {state.status === "error" ? <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/[0.07] px-4 py-3 text-sm text-red-200">{t("vaultSaveFailed")}</p> : null}
          <div>
            <Label htmlFor="vault-site">{t("vaultSiteName")}</Label>
            <Input id="vault-site" name="siteName" required maxLength={160} defaultValue={entry?.siteName ?? ""} />
          </div>
          <div>
            <Label htmlFor="vault-site-url">{t("vaultSiteUrl")}</Label>
            <Input id="vault-site-url" name="siteUrl" type="url" dir="ltr" placeholder="https://" maxLength={2000} defaultValue={entry?.siteUrl ?? ""} />
            <FieldHint>{t("vaultSiteUrlHint")}</FieldHint>
          </div>

          <label className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-black/20 p-3 text-xs text-zinc-300">
            <input
              type="checkbox"
              name="hasDashboard"
              value="true"
              checked={withDashboard}
              onChange={(event) => setWithDashboard(event.target.checked)}
              className="size-4 accent-violet-500"
            />
            <span>
              <span className="font-medium text-zinc-200">{t("vaultHasDashboard")}</span>
              <span className="mt-1 block text-[11px] leading-5 text-slate-500">{t("vaultHasDashboardHint")}</span>
            </span>
          </label>

          {withDashboard ? (
            <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div>
                <Label htmlFor="vault-url">{t("vaultDashboardUrl")}</Label>
                <Input id="vault-url" name="dashboardUrl" type="url" dir="ltr" placeholder="https://" maxLength={2000} defaultValue={entry?.hasDashboard ? entry.dashboardUrl ?? "" : ""} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="vault-user">{t("vaultUsername")}</Label>
                  <Input id="vault-user" name="username" dir="ltr" maxLength={500} autoComplete="off" defaultValue={entry?.hasDashboard ? entry.username : ""} />
                </div>
                <div>
                  <Label htmlFor="vault-pass">{t("vaultPassword")}</Label>
                  <div className="relative">
                    <Input id="vault-pass" name="password" dir="ltr" type={showPassword ? "text" : "password"} maxLength={2000} autoComplete="new-password" placeholder={entry?.hasPassword ? "••••••••" : ""} className="pe-10" />
                    <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? t("vaultHide") : t("vaultShow")} className="absolute end-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:text-white">
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  {entry?.hasPassword ? <p className="mt-1.5 text-xs text-slate-500">{t("vaultPasswordKeep")}</p> : null}
                </div>
              </div>
            </div>
          ) : null}

          <div>
            <Label htmlFor="vault-project">{t("vaultLinkedProject")}</Label>
            <Select id="vault-project" name="projectId" defaultValue={entry?.projectId ?? ""}>
              <option value="">{t("vaultNoProject")}</option>
              {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
            </Select>
          </div>
          <div>
            <Label htmlFor="vault-notes">{t("vaultNotes")}</Label>
            <Textarea key={loadingNotes ? "loading" : "ready"} id="vault-notes" name="notes" maxLength={5000} className="min-h-24" disabled={loadingNotes} defaultValue={notes} />
          </div>
          <div className="flex justify-end gap-2 border-t border-white/[0.06] pt-4">
            <Button type="button" variant="ghost" onClick={onClose}>{t("cancel")}</Button>
            <Button type="submit" loading={pending} disabled={loadingNotes}><Save className="size-4" />{pending ? t("saving") : t("save")}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
