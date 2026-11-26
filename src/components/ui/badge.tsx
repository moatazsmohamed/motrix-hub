import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Tone = "emerald" | "gold" | "amber" | "red" | "zinc" | "blue" | "violet";

const tones: Record<Tone, string> = {
  emerald: "border-[#6EE7B7]/20 bg-[#6EE7B7]/10 text-[#6EE7B7]",
  gold: "border-sky-400/25 bg-sky-400/10 text-sky-200",
  amber: "border-[#FCD34D]/20 bg-[#FCD34D]/10 text-[#FCD34D]",
  red: "border-red-400/20 bg-red-400/10 text-red-200",
  zinc: "border-white/10 bg-white/[0.05] text-slate-300",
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
