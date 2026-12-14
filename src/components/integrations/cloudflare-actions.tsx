"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { disconnectCloudflare, syncCloudflare, type CloudflareSyncState } from "@/lib/actions/cloudflare";

export function CloudflareActions({ connected, configured }: { connected: boolean; configured: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<CloudflareSyncState | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={!configured}
          loading={pending}
          onClick={() =>
            start(async () => {
              setState(null);
              setState(await syncCloudflare());
              router.refresh();
            })
          }
        >
          <RefreshCw className="size-3.5" />
          {connected ? "Sync now" : "Connect and sync"}
        </Button>
        {connected ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() =>
              start(async () => {
                await disconnectCloudflare();
                router.refresh();
              })
            }
          >
            <Unlink className="size-3.5" />
            Disconnect
          </Button>
        ) : null}
      </div>
      {!configured ? <p className="text-xs text-zinc-600">Not configured: CLOUDFLARE_API_TOKEN is missing.</p> : null}
      {state?.status === "success" ? <p className="text-xs text-emerald-300">Synced {state.count} Pages projects.</p> : null}
      {state?.status === "error" ? (
        <p role="alert" className="text-xs text-red-300">{state.errorCode === "not_configured" ? "Not configured." : "Sync failed."}</p>
      ) : null}
    </div>
  );
}
