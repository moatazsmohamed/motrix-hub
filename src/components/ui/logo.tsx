import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2.5", className)} aria-label="MOTRIX HUB">
      <span
        aria-hidden="true"
        className="bg-gradient-to-br from-violet-300 to-sky-300 bg-clip-text text-2xl leading-none text-transparent drop-shadow-[0_0_14px_rgba(125,211,252,0.45)] transition group-hover:scale-110"
      >
        ◆
      </span>
      {compact ? null : (
        <span className="font-[family-name:var(--font-display)] text-lg font-bold leading-none tracking-tight text-white">MOTRIX HUB</span>
      )}
    </Link>
  );
}
