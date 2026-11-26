"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Link2, RefreshCw, Unlink } from "lucide-react";
import { useI18n } from "@/components/providers/locale-provider";
import { Button } from "@/components/ui/button";
import {
  connectGitHub,
  connectVercel,
  disconnectIntegration,
  syncGitHub,
  syncVercel,
  type IntegrationActionState,
} from "@/lib/actions/integrations";

const initialState: IntegrationActionState = { status: "idle" };

export function IntegrationActions({
  provider,
  connected,
  configured,
}: {
  provider: "github" | "vercel";
  connected: boolean;
  configured: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [feedback, setFeedback] = useState<IntegrationActionState>(initialState);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<IntegrationActionState>) {
    setFeedback(initialState);
    startTransition(async () => {
      const result = await action();
      setFeedback(result);
      router.refresh();
    });
  }

  function disconnect() {
    setFeedback(initialState);
    startTransition(async () => {
      await disconnectIntegration(provider);
      router.refresh();
    });
  }

  if (provider === "github" && !connected) {
    return (
      <div className="space-y-3">
        <Button type="button" size="sm" onClick={() => run(connectGitHub)} loading={pending} disabled={!configured}>
          <Link2 className="size-3.5" />
          {t("connectGithub")}
        </Button>
        {!configured ? <p className="text-xs text-zinc-600">{t("notConfigured")}</p> : null}
        {feedback.status === "error" ? (
          <p role="alert" className="text-xs text-red-300">{t("authorizationRequired")}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {!connected ? (
          <Button type="button" size="sm" onClick={() => run(connectVercel)} loading={pending} disabled={!configured}>
            <Link2 className="size-3.5" />
            {t("connectVercel")}
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => run(provider === "github" ? syncGitHub : syncVercel)}
            loading={pending}
          >
            <RefreshCw className="size-3.5" />
            {t("syncNow")}
          </Button>
        )}
        {connected ? (
          <Button type="button" size="sm" variant="ghost" onClick={disconnect} disabled={pending}>
            <Unlink className="size-3.5" />
            {t("disconnect")}
          </Button>
        ) : null}
      </div>

      {!configured ? <p className="text-xs text-zinc-600">{t("notConfigured")}</p> : null}
      {feedback.status === "success" ? (
        <p role="status" className="text-xs text-emerald-300">
          {t("syncSuccess", { count: feedback.count ?? 0 })}
        </p>
      ) : null}
      {feedback.status === "error" ? (
        <p role="alert" className="text-xs text-red-300">
          {feedback.errorCode === "authorization_required"
            ? t("authorizationRequired")
            : feedback.errorCode === "not_configured"
              ? t("notConfigured")
              : t("syncFailed")}
        </p>
      ) : null}
    </div>
  );
}
