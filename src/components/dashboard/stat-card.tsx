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
        "fade-up panel relative overflow-hidden rounded-2xl border p-5",
        accent ? "border-violet-400/25" : "border-white/[0.08]",
      )}
    >
      {accent ? <div className="pointer-events-none absolute -end-10 -top-10 size-28 rounded-full bg-violet-400/[0.1] blur-2xl" /> : null}
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-zinc-500">{t(label)}</p>
          <p className={cn("mt-4 font-mono font-semibold tracking-tight text-white", value.length > 10 ? "text-lg" : "text-3xl")}>{value}</p>
        </div>
        <div className={cn("flex size-10 items-center justify-center rounded-xl border", accent ? "border-violet-400/20 bg-violet-400/[0.08] text-violet-300" : "border-white/[0.07] bg-white/[0.025] text-zinc-500")}>
          {icon}
        </div>
      </div>
      <div className="relative mt-4 flex items-center gap-1.5 text-[11px] text-zinc-600">
        {accent ? <ArrowUpRight className="size-3 text-violet-400/70" /> : <ArrowDownRight className="size-3 text-zinc-700" />}
        <span>{hint ?? t("comparedTo")}</span>
      </div>
    </div>
  );
}
