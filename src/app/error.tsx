"use client";

import { AlertTriangle } from "lucide-react";
import { useI18n } from "@/components/providers/locale-provider";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();

  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center px-5">
      <div className="w-full max-w-md text-center">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <div className="mx-auto mb-6 flex size-14 items-center justify-center rounded-2xl border border-red-400/20 bg-red-400/[0.06] text-red-200">
          <AlertTriangle className="size-6" />
        </div>
        <h1 className="text-2xl font-semibold text-white">{t("errorTitle")}</h1>
        <p className="mt-3 text-sm leading-7 text-zinc-500">{t("errorBody")}</p>
        <Button type="button" onClick={reset} className="mt-7">{t("retry")}</Button>
      </div>
    </main>
  );
}
