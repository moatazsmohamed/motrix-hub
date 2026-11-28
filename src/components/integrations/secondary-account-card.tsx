"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { syncSecondaryAccount, type SecondarySyncState } from "@/lib/actions/secondary-accounts";

export function SecondaryAccountCard({
  provider,
  label,
  login,
  lastSynced,
  configured,
}: {
  provider: "github" | "vercel";
  label: string;
  login: string | null;
  lastSynced: string | null;
  configured: boolean;
}) {
  const router = useRouter();
  const [state, setState] = useState<SecondarySyncState | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="rounded-xl border border-white/[0.06] bg-black/20 p-4 space-y-3">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-white">{label}</span>
        <span className="font-mono text-xs text-zinc-400">{login ?? "—"}</span>
      </div>
      <div className="text-xs text-zinc-500">Last synced: {lastSynced ?? "—"}</div>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        disabled={!configured}
        loading={pending}
        onClick={() =>
          start(async () => {
            setState(null);
            setState(await syncSecondaryAccount(provider));
            router.refresh();
          })
        }
      >
        <RefreshCw className="size-3.5" />
        Sync now
      </Button>
      {!configured ? <p className="text-xs text-zinc-600">Not configured: token env var is missing.</p> : null}
      {state?.status === "success" ? <p className="text-xs text-emerald-300">Synced {state.count} items.</p> : null}
      {state?.status === "error" ? <p className="text-xs text-red-300">Sync failed.</p> : null}
    </div>
  );
}
