"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore } from "lucide-react";
import { useI18n } from "@/components/providers/locale-provider";
import { Button } from "@/components/ui/button";
import { setProjectArchived } from "@/lib/actions/projects";

export function ArchiveProjectButton({ projectId, archived }: { projectId: string; archived: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  function toggleArchive() {
    if (!archived && !window.confirm(t("archiveConfirm"))) return;
    setError(false);
    startTransition(async () => {
      try {
        await setProjectArchived(projectId, !archived);
        router.refresh();
      } catch {
        setError(true);
      }
    });
  }

  return (
    <div>
      <Button type="button" variant={archived ? "secondary" : "danger"} onClick={toggleArchive} loading={pending}>
        {archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
        {archived ? t("restoreProject") : t("archiveProject")}
      </Button>
      {error ? <p role="alert" className="mt-2 text-xs text-red-300">{t("saveFailed")}</p> : null}
    </div>
  );
}
