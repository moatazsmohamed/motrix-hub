"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Activity, Ban, Check, Copy, KeyRound, Plus, ShieldCheck } from "lucide-react";
import { useI18n } from "@/components/providers/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/field";
import { createAssistantToken, decidePendingAssistantAction, decidePendingAssistantActionsBulk, revokeAssistantToken } from "@/lib/actions/assistant";
import { isBulkApprovableAction } from "@/lib/assistant/bulk";
import { assistantScopes, type AssistantScope } from "@/lib/assistant/scopes";
import type { Database } from "@/lib/supabase/types";
import { cn, formatDate } from "@/lib/utils";

type AssistantToken = Omit<Database["public"]["Tables"]["assistant_tokens"]["Row"], "token_hash">;
type AuditRow = Database["public"]["Tables"]["assistant_audit_log"]["Row"];
type PendingRow = Database["public"]["Tables"]["assistant_pending_actions"]["Row"];

const scopeLabels: Record<AssistantScope, { en: string; ar: string }> = {
  read: { en: "Read metadata", ar: "قراءة البيانات الوصفية" },
  "actions:request": { en: "Request actions", ar: "طلب الإجراءات" },
  "projects:write": { en: "Modify projects", ar: "تعديل المشاريع" },
  "notifications:write": { en: "Manage notifications", ar: "إدارة الإشعارات" },
  "monitoring:run": { en: "Run health checks", ar: "تشغيل فحص صحة" },
  "monitoring:manage": { en: "Configure monitoring", ar: "إعداد المراقبة" },
  "integrations:sync": { en: "Sync integrations", ar: "مزامنة التكاملات" },
  "deployments:manage": { en: "Manage deployments", ar: "إدارة النشر" },
  "env:manage": { en: "Environment actions", ar: "إجراءات البيئة" },
  "messages:send": { en: "Send messages", ar: "إرسال رسائل" },
};

export function AssistantAccess({ tokens, audit, pending, now }: { tokens: AssistantToken[]; audit: AuditRow[]; pending: PendingRow[]; now: string }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [rawToken, setRawToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const ar = locale === "ar";
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkSummary, setBulkSummary] = useState<string | null>(null);
  const bulkable = pending.filter((row) => isBulkApprovableAction(row.action));

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function groupSummary(rows: PendingRow[]) {
    const counts = new Map<string, number>();
    for (const row of rows) counts.set(row.action, (counts.get(row.action) ?? 0) + 1);
    return [...counts.entries()].map(([action, count]) => `${count} × ${action}`).join("\n");
  }

  function bulkDecide(rows: PendingRow[], approved: boolean) {
    if (rows.length === 0) return;
    const names = rows.slice(0, 8).map((row) => row.reason ?? row.action).join("\n- ");
    const confirmed = window.confirm(
      `${approved ? (ar ? "الموافقة وتنفيذ" : "Approve and execute") : (ar ? "رفض" : "Reject")} ${rows.length}\n\n${groupSummary(rows)}\n\n- ${names}${rows.length > 8 ? "\n..." : ""}`,
    );
    if (!confirmed) return;
    setBulkSummary(null);
    startTransition(async () => {
      const result = await decidePendingAssistantActionsBulk(rows.map((row) => row.id), approved);
      const failedText = result.failed.length ? ` · ${ar ? "فشل" : "failed"}: ${result.failed.length} (${result.failed[0]?.error})` : "";
      const skippedText = result.skipped.length ? ` · ${ar ? "تخطي" : "skipped"}: ${result.skipped.length}` : "";
      setBulkSummary(`${ar ? "نجح" : "Succeeded"}: ${result.succeeded}/${result.requested}${failedText}${skippedText}`);
      setSelected(new Set());
      router.refresh();
    });
  }

  function createToken(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const scopes = assistantScopes.filter((scope) => form.get(`scope:${scope}`) === "on");
    const expiry = String(form.get("expiresInDays") ?? "");
    setMessage(null);
    startTransition(async () => {
      const result = await createAssistantToken({
        name: String(form.get("name") ?? ""),
        scopes,
        expiresInDays: expiry ? Number(expiry) : null,
      });
      if (result.ok) {
        setRawToken(result.rawToken);
        setCopied(false);
        formElement.reset();
        router.refresh();
      } else {
        setMessage(ar ? "تعذر إنشاء التوكن." : "Could not create the token.");
      }
    });
  }

  async function copyToken() {
    if (!rawToken) return;
    try {
      await navigator.clipboard.writeText(rawToken);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function revoke(tokenId: string) {
    if (!window.confirm(ar ? "هل تريد إلغاء هذا التوكن؟" : "Revoke this assistant token?")) return;
    startTransition(async () => {
      await revokeAssistantToken(tokenId);
      router.refresh();
    });
  }

  function decide(actionId: string, approved: boolean) {
    const confirmed = approved
      ? window.confirm(ar ? "تنفيذ هذا الإجراء الآن؟" : "Execute this approved action now?")
      : true;
    if (!confirmed) return;
    startTransition(async () => {
      await decidePendingAssistantAction(actionId, approved);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl border border-violet-400/15 bg-violet-400/[0.06] text-violet-300"><KeyRound className="size-5" /></div>
            <div><CardTitle>{ar ? "وصول المساعد" : "Assistant access"}</CardTitle><CardDescription>{ar ? "توكنات مستقلة وصلاحيات محدودة وموافقات بشرية." : "Dedicated tokens, least privilege, and human approvals."}</CardDescription></div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {rawToken ? (
            <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.05] p-4">
              <p className="text-xs font-medium text-emerald-200">{ar ? "انسخ التوكن الآن. لن يظهر مرة أخرى." : "Copy this token now. It will never be shown again."}</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <code className="min-w-0 flex-1 overflow-x-auto rounded-lg bg-black/40 px-3 py-2 text-xs text-emerald-100">{rawToken}</code>
                <Button type="button" size="sm" variant="secondary" onClick={copyToken}>{copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}{copied ? t("copied") : t("copy")}</Button>
              </div>
            </div>
          ) : null}
          {message ? <p role="alert" className="text-xs text-red-300">{message}</p> : null}

          <form onSubmit={createToken} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
              <div><Label htmlFor="assistant-name">{ar ? "اسم التوكن" : "Token name"}</Label><Input id="assistant-name" name="name" required maxLength={120} defaultValue="Instinct assistant" /></div>
              <div><Label htmlFor="assistant-expiry">{ar ? "انتهاء الصلاحية" : "Expiry"}</Label><Select id="assistant-expiry" name="expiresInDays" defaultValue="90"><option value="">{ar ? "بدون انتهاء" : "No expiry"}</option><option value="7">7 {ar ? "أيام" : "days"}</option><option value="30">30 {ar ? "يومًا" : "days"}</option><option value="90">90 {ar ? "يومًا" : "days"}</option><option value="365">365 {ar ? "يومًا" : "days"}</option></Select></div>
            </div>
            <fieldset className="grid gap-2 sm:grid-cols-2">
              <legend className="mb-2 text-xs font-medium text-zinc-300">{ar ? "الصلاحيات" : "Scopes"}</legend>
              {assistantScopes.map((scope) => (
                <label key={scope} className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-black/20 p-3 text-xs text-zinc-400">
                  <input type="checkbox" name={`scope:${scope}`} defaultChecked={scope === "read" || scope === "actions:request"} className="size-4 accent-violet-500" />
                  {ar ? scopeLabels[scope].ar : scopeLabels[scope].en}
                </label>
              ))}
            </fieldset>
            <div className="flex justify-end"><Button type="submit" loading={isPending}><Plus className="size-4" />{ar ? "إنشاء توكن مساعد" : "Create assistant token"}</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><div><CardTitle>{ar ? "التوكنات" : "Tokens"}</CardTitle><CardDescription>{ar ? "القيم الخام لا تُحفظ ولا تُعرض بعد الإنشاء." : "Raw values are never stored or shown after creation."}</CardDescription></div></CardHeader>
        <CardContent>
          {tokens.length === 0 ? <p className="text-sm text-zinc-600">{ar ? "لا توجد توكنات بعد." : "No assistant tokens yet."}</p> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-start text-xs"><thead className="text-[10px] uppercase tracking-wider text-zinc-600"><tr className="border-b border-white/[0.06]"><th className="px-3 py-3 text-start">{ar ? "الاسم" : "Name"}</th><th className="px-3 py-3 text-start">{ar ? "البادئة" : "Prefix"}</th><th className="px-3 py-3 text-start">{ar ? "الصلاحيات" : "Scopes"}</th><th className="px-3 py-3 text-start">{ar ? "آخر استخدام" : "Last used"}</th><th className="px-3 py-3 text-start">{t("status")}</th><th className="px-3 py-3 text-start">{t("actions")}</th></tr></thead><tbody>{tokens.map((token) => {
              const expired = token.expires_at && new Date(token.expires_at).getTime() <= new Date(now).getTime();
              const revoked = Boolean(token.revoked_at);
              return <tr key={token.id} className="border-b border-white/[0.04] last:border-0"><td className="px-3 py-3 text-zinc-200">{token.name}</td><td className="px-3 py-3 font-mono text-zinc-500">{token.token_prefix}…</td><td className="px-3 py-3"><div className="flex max-w-xs flex-wrap gap-1">{token.scopes.map((scope) => <Badge key={scope} tone="zinc">{scope}</Badge>)}</div></td><td className="px-3 py-3 text-zinc-500">{formatDate(token.last_used_at, locale)}</td><td className="px-3 py-3"><Badge tone={revoked || expired ? "red" : "emerald"}>{revoked ? (ar ? "ملغي" : "Revoked") : expired ? (ar ? "منتهي" : "Expired") : t("connected")}</Badge></td><td className="px-3 py-3">{!revoked ? <Button type="button" size="sm" variant="ghost" onClick={() => revoke(token.id)} disabled={isPending}><Ban className="size-3.5" />{ar ? "إلغاء" : "Revoke"}</Button> : null}</td></tr>;
            })}</tbody></table></div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><div><CardTitle>{ar ? "موافقات معلقة" : "Pending approvals"}</CardTitle><CardDescription>{ar ? "للمالك البشري فقط. تنتهي بعد 24 ساعة." : "Human owner only. Expires after 24 hours."}</CardDescription></div><ShieldCheck className="size-4 text-emerald-400" /></CardHeader>
          <CardContent>
            {pending.length === 0 ? <p className="text-sm text-zinc-600">{ar ? "لا توجد إجراءات معلقة." : "No pending actions."}</p> : <div className="space-y-3"><div className="flex flex-wrap items-center gap-2"><Button type="button" size="sm" onClick={() => bulkDecide(bulkable, true)} disabled={isPending || bulkable.length === 0}><Check className="size-3.5" />{ar ? `الموافقة على الكل (${bulkable.length})` : `Approve all (${bulkable.length})`}</Button><Button type="button" size="sm" variant="secondary" onClick={() => bulkDecide(pending.filter((row) => selected.has(row.id) && isBulkApprovableAction(row.action)), true)} disabled={isPending || selected.size === 0}>{ar ? `موافقة على المحدد (${selected.size})` : `Approve selected (${selected.size})`}</Button><Button type="button" size="sm" variant="ghost" onClick={() => bulkDecide(pending, false)} disabled={isPending}>{ar ? "رفض الكل" : "Reject all"}</Button></div>{bulkSummary ? <p className="text-xs text-emerald-300">{bulkSummary}</p> : null}<p className="text-[10px] text-zinc-600">{ar ? "الإجراءات الخطرة (حذف، بيئة، إعادة نشر، رسائل) لا تدخل في الموافقة الجماعية." : "Risky actions (delete, env, redeploy, messages) are excluded from bulk approval."}</p>{pending.map((action) => <div key={action.id} className="rounded-xl border border-amber-400/15 bg-amber-400/[0.035] p-4"><div className="flex flex-wrap items-center gap-2">{isBulkApprovableAction(action.action) ? <input type="checkbox" checked={selected.has(action.id)} onChange={() => toggle(action.id)} aria-label="select" className="size-4 accent-violet-400" /> : null}<Badge tone="amber">{action.action}</Badge><span className="text-[10px] text-zinc-600">{formatDate(action.requested_at, locale)}</span></div><p className="mt-3 text-xs leading-6 text-zinc-400">{action.reason ?? "—"}</p><pre className="mt-2 max-h-24 overflow-auto rounded-lg bg-black/30 p-2 text-[10px] text-zinc-600">{JSON.stringify(action.params, null, 2)}</pre><div className="mt-3 flex gap-2"><Button type="button" size="sm" onClick={() => decide(action.id, true)} disabled={isPending}><Check className="size-3.5" />{ar ? "موافقة وتنفيذ" : "Approve & execute"}</Button><Button type="button" size="sm" variant="ghost" onClick={() => decide(action.id, false)} disabled={isPending}>{ar ? "رفض" : "Reject"}</Button></div></div>)}</div>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><div><CardTitle>{ar ? "نشاط المساعد" : "Assistant activity"}</CardTitle><CardDescription>{ar ? "سجل تدقيق للطلبات المسموحة والمرفوضة." : "Audit trail for allowed and denied requests."}</CardDescription></div><Activity className="size-4 text-zinc-700" /></CardHeader>
          <CardContent>
            {audit.length === 0 ? <p className="text-sm text-zinc-600">{ar ? "لا يوجد نشاط بعد." : "No assistant activity yet."}</p> : <div className="divide-y divide-white/[0.05]">{audit.slice(0, 12).map((row) => <div key={row.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"><span className={cn("mt-1.5 size-2 rounded-full", row.result === "ok" ? "bg-emerald-400" : row.result === "denied" ? "bg-red-400" : row.result === "pending_approval" ? "bg-amber-400" : "bg-zinc-500")} /><div className="min-w-0 flex-1"><p className="truncate text-xs text-zinc-300">{row.action}</p><p className="mt-1 text-[10px] text-zinc-700">{row.target ?? "—"} · {formatDate(row.created_at, locale)}</p></div><Badge tone={row.result === "ok" ? "emerald" : row.result === "denied" ? "red" : row.result === "pending_approval" ? "amber" : "zinc"}>{row.result}</Badge></div>)}</div>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
