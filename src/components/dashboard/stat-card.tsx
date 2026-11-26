"use client";

import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useI18n } from "@/components/providers/locale-provider";
import { cn } from "@/lib/utils";
import type { TranslationKey } from "@/lib/i18n/dictionary";

export function StatCard({
  label,
  value,
  hint,
  icon,
  accent = false,
}: {
  label: TranslationKey;
  value: string;
  hint?: string;
  icon: ReactNode;
  accent?: boolean;
}) {
  const { t } = useI18n();

  return (
    <div
      className={cn(
        "fade-up panel relative overflow-hidden rounded-3xl p-5",
        accent && "border-violet-300/30",
      )}
    >
      {accent ? <div className="pointer-events-none absolute -end-10 -top-10 size-28 rounded-full bg-violet-400/[0.1] blur-2xl" /> : null}
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="min-h-8 text-[11px] font-medium uppercase leading-4 tracking-[0.14em] text-slate-400">{t(label)}</p>
          <p className={cn("mt-3 font-[family-name:var(--font-display)] font-bold tracking-tight text-slate-50", value.length > 7 ? "text-3xl" : "text-4xl")}>{value}</p>
        </div>
        <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl border", accent ? "border-violet-300/25 bg-violet-400/15 text-violet-200" : "border-white/10 bg-white/[0.05] text-slate-400")}>
          {icon}
        </div>
      </div>
      <div className="relative mt-4 flex items-center gap-1.5 text-[11px] text-slate-500">
        {accent ? <ArrowUpRight className="size-3 text-sky-300/80" /> : <ArrowDownRight className="size-3 text-slate-600" />}
        <span>{hint ?? t("comparedTo")}</span>
      </div>
      <div className="aurora-track relative mt-4 h-2"><div className="aurora-bar h-full w-full" style={{ opacity: accent ? 1 : 0.7 }} /></div>
    </div>
  );
}
