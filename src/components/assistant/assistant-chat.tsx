"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { Bot, BrainCircuit, Check, Database, LoaderCircle, Send, ShieldCheck, Sparkles, Wrench } from "lucide-react";
import { useI18n } from "@/components/providers/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requestAssistantApproval } from "@/lib/actions/assistant";
import type { AssistantAction } from "@/lib/ai/types";
import type { AssistantCitation } from "@/lib/assistant/retrieval";
import type { AssistantChatResponse } from "@/lib/assistant/chat-contract";
import { cn } from "@/lib/utils";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  suggestedActions?: AssistantAction[];
  citations?: AssistantCitation[];
};

const pipeline = [
  { icon: Database, en: "Project context", ar: "سياق المشاريع" },
  { icon: BrainCircuit, en: "Swappable brain", ar: "عقل قابل للتبديل" },
  { icon: ShieldCheck, en: "Approval gate", ar: "بوابة الموافقة" },
  { icon: Wrench, en: "Controlled execution", ar: "تنفيذ محكوم" },
] as const;

export function AssistantChat({ configured, provider }: { configured: boolean; provider: string }) {
  const { locale } = useI18n();
  const ar = locale === "ar";
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestedActions, setRequestedActions] = useState<Set<string>>(new Set());
  const [actionPending, startActionTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  const starters = ar
    ? ["لخّص مساحة العمل", "إيه المشاريع اللي واقعة؟", "أصلّح إيه الأول؟", "في مشاريع مكررة؟"]
    : ["Summarize my workspace", "Which projects are down?", "What should I fix first?", "Which projects look duplicated?"];

  async function send(content: string) {
    const trimmed = content.trim();
    if (!trimmed || loading || !configured) return;
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", content: trimmed };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.slice(-20).map(({ role, content: messageContent }) => ({ role, content: messageContent })),
        }),
      });
      const result = await response.json() as AssistantChatResponse;
      if (!result.ok) throw new Error(result.error ?? "brain_failed");
      if (!response.ok) throw new Error("brain_failed");
      setMessages((current) => [...current, {
        id: crypto.randomUUID(),
        role: "assistant",
        content: result.data.reply,
        suggestedActions: result.data.suggestedActions ?? [],
        citations: result.data.citations ?? [],
      }]);
    } catch (caught) {
      const code = caught instanceof Error ? caught.message : "brain_failed";
      setError(
        code === "setup_needed"
          ? ar ? "المساعد محتاج مفتاح Gemini أو إعداد المزود الخارجي." : "The assistant needs a Gemini key or an external provider."
          : code === "rate_limited" || code === "brain_rate_limited"
            ? ar ? "تم بلوغ حد الطلبات. حاول بعد قليل." : "Rate limit reached. Try again shortly."
            : ar ? "تعذر وصول الرد. حاول مرة أخرى." : "The assistant could not respond. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(input);
  }

  function requestAction(messageId: string, action: AssistantAction) {
    const key = `${messageId}:${action.type}:${JSON.stringify(action.params ?? {})}`;
    startActionTransition(async () => {
      const result = await requestAssistantApproval({
        action: action.type,
        params: action.params && typeof action.params === "object" && !Array.isArray(action.params)
          ? action.params as Record<string, unknown>
          : {},
        reason: action.description,
      });
      if (result.ok) setRequestedActions((current) => new Set(current).add(key));
    });
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center">
          <div className="flex size-12 items-center justify-center rounded-2xl border border-violet-400/20 bg-violet-400/[0.07] text-violet-200"><Bot className="size-6" /></div>
          <div className="min-w-0 flex-1"><h2 className="text-lg font-semibold text-white">{ar ? "مساعد العمليات الذكي" : "AI operations copilot"}</h2><p className="mt-1 text-xs text-zinc-500">{provider} · metadata-only context</p></div>
          <Badge tone={configured ? "emerald" : "amber"}>{configured ? (ar ? "متصل" : "Online") : (ar ? "الإعداد مطلوب" : "Setup needed")}</Badge>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {pipeline.map(({ icon: Icon, en, ar: arabic }) => (
          <div key={en} className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5"><Icon className="size-3.5 text-violet-300" /><span className="truncate text-[11px] text-zinc-400">{ar ? arabic : en}</span></div>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="flex h-[560px] flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
            {messages.length === 0 ? (
              <div className="flex min-h-full flex-col items-center justify-center text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl border border-violet-400/20 bg-gradient-to-br from-violet-400/15 to-blue-500/10 text-violet-200"><Sparkles className="size-6" /></div>
                <h3 className="mt-5 text-base font-semibold text-white">{ar ? "اسأل عن عملياتك" : "Ask about your operations"}</h3>
                <p className="mt-2 max-w-md text-sm leading-6 text-zinc-500">{ar ? "المساعد يقرأ بياناتك الوصفية فقط، ومش بينفّذ أي إجراء مؤثر من غير موافقتك." : "The assistant reads metadata only and never executes impactful actions without your approval."}</p>
                <div className="mt-6 grid w-full max-w-xl gap-2 sm:grid-cols-2">
                  {starters.map((starter) => <button key={starter} type="button" onClick={() => void send(starter)} disabled={!configured || loading} className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3 text-start text-xs text-zinc-400 transition hover:border-violet-400/25 hover:bg-violet-400/[0.04] hover:text-white disabled:opacity-40">{starter}</button>)}
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <div key={message.id} className={cn("flex", message.role === "user" ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-7", message.role === "user" ? "bg-violet-500/15 text-violet-50" : "border border-white/[0.07] bg-white/[0.025] text-zinc-300")}>
                    <p dir="auto" className="whitespace-pre-wrap">{message.content}</p>
                    {message.citations?.length ? <div className="mt-3 border-t border-white/[0.07] pt-2"><p className="text-[11px] text-zinc-400">{ar ? "المصادر المذكورة" : "Cited sources"}</p><ul className="mt-1 flex flex-wrap gap-2">{message.citations.map((citation) => <li key={citation.id}><Link href={citation.href} className="rounded-md border border-violet-400/20 px-2 py-1 text-xs text-violet-200 hover:underline">{citation.label}</Link></li>)}</ul></div> : null}
                    {message.suggestedActions?.length ? <div className="mt-4 space-y-2">{message.suggestedActions.map((action, index) => {
                      const key = `${message.id}:${action.type}:${JSON.stringify(action.params ?? {})}`;
                      const requested = requestedActions.has(key);
                      return <div key={`${action.type}:${index}`} className="rounded-xl border border-amber-400/15 bg-amber-400/[0.04] p-3"><div className="flex items-center gap-2"><ShieldCheck className="size-3.5 text-amber-300" /><span className="text-[11px] font-medium text-amber-100">{ar ? "يتطلب موافقتك" : "Requires your approval"}</span></div><p className="mt-2 text-xs text-amber-100/70">{action.description}</p><Button type="button" size="sm" variant="secondary" className="mt-3" disabled={requested || actionPending} onClick={() => requestAction(message.id, action)}>{requested ? <Check className="size-3.5" /> : <ShieldCheck className="size-3.5" />}{requested ? (ar ? "تم الإرسال للموافقة" : "Sent for approval") : (ar ? "طلب الموافقة" : "Request approval")}</Button></div>;
                    })}</div> : null}
                  </div>
                </div>
              ))
            )}
            {loading ? <div className="flex justify-start"><div className="flex items-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3 text-xs text-zinc-500"><LoaderCircle className="size-3.5 animate-spin" />{ar ? "المساعد بيفكر…" : "Assistant is thinking…"}</div></div> : null}
            {error ? <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/[0.06] px-4 py-3 text-xs text-red-200">{error}</p> : null}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={submit} className="border-t border-white/[0.06] p-4 sm:p-5">
            <div className="flex items-end gap-2 rounded-2xl border border-white/[0.08] bg-black/30 p-2 focus-within:border-violet-400/30">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send(input);
                  }
                }}
                maxLength={4000}
                rows={1}
                disabled={!configured || loading}
                placeholder={configured ? (ar ? "اكتب رسالتك…" : "Message the assistant…") : (ar ? "الإعداد مطلوب" : "Setup needed")}
                className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-white outline-none placeholder:text-zinc-600 disabled:opacity-50"
              />
              <Button type="submit" size="icon" disabled={!configured || loading || !input.trim()} aria-label={ar ? "إرسال" : "Send"}>
                <Send className="size-4" />
              </Button>
            </div>
            <p className="mt-2 text-[10px] text-zinc-700">{ar ? "Enter للإرسال · Shift+Enter لسطر جديد · 4000 حرف كحد أقصى" : "Enter to send · Shift+Enter for a new line · 4000 character limit"}</p>
          </form>
        </div>
      </Card>
    </div>
  );
}
