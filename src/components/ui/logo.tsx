import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-3", className)} aria-label="MOTRIX HUB">
      <span className="relative flex size-9 items-center justify-center overflow-hidden rounded-xl border border-violet-300/30 bg-gradient-to-br from-violet-300 via-indigo-500 to-cyan-500 text-white shadow-[0_0_28px_-8px_rgba(99,102,241,0.8)]">
        <span className="text-lg font-black tracking-[-0.15em]">M</span>
        <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
      </span>
      {compact ? null : (
        <span className="leading-none">
          <span className="block text-sm font-bold tracking-[0.16em] text-white">MOTRIX</span>
          <span className="mt-1 block text-[10px] font-medium tracking-[0.32em] text-cyan-300">HUB</span>
        </span>
      )}
    </Link>
  );
}
