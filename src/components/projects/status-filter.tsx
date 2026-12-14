"use client";

import type { CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { SegmentedControl } from "@/components/ui/affectui-segmented-control";

const affectTokens = {
  "--aui-ink": "#f4f4f5",
  "--aui-muted": "#8b8b94",
  "--aui-surface": "#12121a",
  "--aui-overlay": "#12121a",
  "--aui-border": "rgba(255, 255, 255, 0.10)",
  "--aui-subtle": "rgba(255, 255, 255, 0.05)",
  "--aui-blue": "#a78bfa",
  "--aui-focus": "rgba(167, 139, 250, 0.55)",
  "--aui-font": "inherit",
} as CSSProperties;

/**
 * Status switch for the projects list. It keeps the page's existing URL contract
 * (`?status=…&q=…`) so server rendering, paging and links stay as they were.
 */
export function ProjectStatusFilter({
  value,
  query,
  options,
  label,
}: {
  value: string;
  query: string;
  options: { value: string; label: string }[];
  label: string;
}) {
  const router = useRouter();

  function go(next: string) {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (next !== "all") params.set("status", next);
    const search = params.toString();
    router.push(search ? `/dashboard/projects?${search}` : "/dashboard/projects");
  }

  return (
    <div style={affectTokens}>
      <SegmentedControl
        aria-label={label}
        value={value || "all"}
        onChange={go}
        options={options}
        size="sm"
        variant="buttons"
      />
    </div>
  );
}
