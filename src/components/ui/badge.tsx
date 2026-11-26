import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Tone = "emerald" | "gold" | "amber" | "red" | "zinc" | "blue" | "violet";

const tones: Record<Tone, string> = {
  emerald: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  gold: "border-gold-400/25 bg-gold-400/10 text-gold-200",
  amber: "border-amber-400/20 bg-amber-400/10 text-amber-200",
  red: "border-red-400/20 bg-red-400/10 text-red-200",
  zinc: "border-white/10 bg-white/[0.04] text-zinc-400",
  blue: "border-sky-400/20 bg-sky-400/10 text-sky-200",
  violet: "border-violet-400/25 bg-violet-400/10 text-violet-200",
};

export function Badge({ className, tone = "zinc", ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
