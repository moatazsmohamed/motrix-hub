import type { CSSProperties, ReactNode } from "react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import { EmptyState as AffectEmptyState } from "@/components/ui/affectui-empty-state";

/**
 * Every empty state in the dashboard renders affectUI's Empty State
 * (one self-contained file, no dependencies) instead of the hand-rolled block.
 * The public API is unchanged, so all existing call sites keep working.
 */
const affectTokens = {
  "--aui-ink": "#f4f4f5",
  "--aui-muted": "#8b8b94",
  "--aui-subtle": "rgba(255, 255, 255, 0.05)",
  "--aui-border": "rgba(255, 255, 255, 0.10)",
  "--aui-font": "inherit",
} as CSSProperties;

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div style={affectTokens} className={cn("px-4 py-8 sm:px-6 sm:py-10", className)}>
      <AffectEmptyState
        bare
        icon={icon ?? <Inbox className="size-5" aria-hidden="true" />}
        title={title}
        text={description}
        action={action}
      />
    </div>
  );
}
