import Link from "next/link";
import { ArrowLeft, FolderPlus } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { ProjectForm } from "@/components/projects/project-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getTranslator } from "@/lib/i18n/server";

export const metadata = { title: "New project" };

export default async function NewProjectPage() {
  const t = await getTranslator();

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <Link href="/dashboard/projects" className="inline-flex items-center gap-2 text-xs text-zinc-500 transition hover:text-gold-200">
        <ArrowLeft className="size-3.5 rtl:rotate-180" />
        {t("projects")}
      </Link>
      <PageHeader eyebrow={t("workspace")} title={t("createProject")} description={t("createProjectBody")} />
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl border border-gold-400/15 bg-gold-400/[0.06] text-gold-300">
              <FolderPlus className="size-5" />
            </div>
            <div>
              <CardTitle>{t("projectWorkspace")}</CardTitle>
              <CardDescription>{t("createProjectBody")}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent><ProjectForm /></CardContent>
      </Card>
    </div>
  );
}
