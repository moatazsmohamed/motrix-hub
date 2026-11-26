"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Rocket } from "lucide-react";
import { useI18n } from "@/components/providers/locale-provider";
import { Button } from "@/components/ui/button";
import { redeployProjectDeployment } from "@/lib/actions/integrations";

export function RedeployButton({ projectId, deploymentId }: { projectId: string; deploymentId: string }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);

  function redeploy() {
    const approved = window.confirm(locale === "ar" ? "هل تريد طلب نشر جديد من هذا الـdeployment؟" : "Request a new deployment from this deployment?");
    if (!approved) return;
    setError(false);
    startTransition(async () => {
      const result = await redeployProjectDeployment(projectId, deploymentId);
      if (!result.ok) setError(true);
      else router.refresh();
    });
  }

  return (
    <div>
      <Button type="button" size="sm" variant="secondary" onClick={redeploy} loading={pending}><Rocket className="size-3.5" />{locale === "ar" ? "إعادة نشر" : "Redeploy"}</Button>
      {error ? <p className="mt-1 text-[10px] text-red-300">{t("syncFailed")}</p> : null}
    </div>
  );
}
