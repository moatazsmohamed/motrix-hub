"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { useActionState } from "react";
import { useI18n } from "@/components/providers/locale-provider";
import { Button } from "@/components/ui/button";
import { FieldError, FieldHint, Input, Label, Select, Textarea } from "@/components/ui/field";
import { createProject, updateProject, type ProjectActionState } from "@/lib/actions/projects";
import type { Database, ProjectStatus } from "@/lib/supabase/types";

type ProjectRecord = Database["public"]["Tables"]["projects"]["Row"];

const initialState: ProjectActionState = { status: "idle" };

export function ProjectForm({ project }: { project?: ProjectRecord }) {
  const { t } = useI18n();
  const router = useRouter();
  const action = project ? updateProject.bind(null, project.id) : createProject;
  const [state, formAction, pending] = useActionState<ProjectActionState, FormData>(action, initialState);

  useEffect(() => {
    if (state.status !== "success" || !state.projectId) return;
    if (!project) {
      router.push(`/dashboard/projects/${state.projectId}`);
      return;
    }
    router.refresh();
  }, [project, router, state.projectId, state.status]);

  function errorFor(field: string) {
    const error = state.fieldErrors?.[field];
    if (error === "name_required") return t("nameRequired");
    if (error === "invalid_url") return t("invalidUrl");
    return null;
  }

  return (
    <form action={formAction} className="space-y-6">
      {state.status === "error" && state.errorCode === "slug_taken" ? (
        <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/[0.07] px-4 py-3 text-sm text-red-200">
          {t("slugTaken")}
        </p>
      ) : null}
      {state.status === "error" && state.errorCode === "save_failed" ? (
        <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/[0.07] px-4 py-3 text-sm text-red-200">
          {t("saveFailed")}
        </p>
      ) : null}
      {state.status === "success" && project ? (
        <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.07] px-4 py-3 text-sm text-emerald-200">
          {t("projectUpdated")}
        </p>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="name">{t("projectName")} *</Label>
          <Input id="name" name="name" required maxLength={120} defaultValue={project?.name} placeholder="MOTRIX HUB" />
          {errorFor("name") ? <FieldError>{errorFor("name")}</FieldError> : null}
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="description">{t("projectDescription")}</Label>
          <Textarea id="description" name="description" maxLength={2000} defaultValue={project?.description ?? ""} placeholder={t("optional")} />
        </div>

        <div>
          <Label htmlFor="status">{t("status")}</Label>
          <Select id="status" name="status" defaultValue={project?.status ?? "development"}>
            {(["active", "development", "paused", "offline"] as ProjectStatus[]).map((status) => (
              <option key={status} value={status}>{t(status)}</option>
            ))}
          </Select>
        </div>

        <div>
          <Label htmlFor="framework">{t("framework")}</Label>
          <Input id="framework" name="framework" maxLength={80} defaultValue={project?.framework ?? ""} placeholder="Next.js" />
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="production_url">{t("productionUrl")}</Label>
          <Input id="production_url" name="production_url" type="url" inputMode="url" defaultValue={project?.production_url ?? ""} placeholder="https://example.com" />
          {errorFor("production_url") ? <FieldError>{errorFor("production_url")}</FieldError> : null}
        </div>

        <div>
          <Label htmlFor="development_url">{t("developmentUrl")}</Label>
          <Input id="development_url" name="development_url" type="url" inputMode="url" defaultValue={project?.development_url ?? ""} placeholder="http://localhost:3000" />
          {errorFor("development_url") ? <FieldError>{errorFor("development_url")}</FieldError> : null}
        </div>

        <div>
          <Label htmlFor="admin_url">{t("adminDashboard")}</Label>
          <Input id="admin_url" name="admin_url" type="url" inputMode="url" defaultValue={project?.admin_url ?? ""} placeholder="https://example.com/admin" />
          {errorFor("admin_url") ? <FieldError>{errorFor("admin_url")}</FieldError> : null}
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="repository_url">{t("repositoryUrl")}</Label>
          <Input id="repository_url" name="repository_url" type="url" inputMode="url" defaultValue={project?.repository_url ?? ""} placeholder="https://github.com/owner/repository" />
          {errorFor("repository_url") ? <FieldError>{errorFor("repository_url")}</FieldError> : null}
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="logo_url">{t("logoUrl")}</Label>
          <Input id="logo_url" name="logo_url" type="url" inputMode="url" defaultValue={project?.logo_url ?? ""} placeholder="https://example.com/logo.png" />
          {errorFor("logo_url") ? <FieldError>{errorFor("logo_url")}</FieldError> : null}
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="topics">{t("topics")}</Label>
          <Input id="topics" name="topics" defaultValue={project?.topics.join(", ") ?? ""} placeholder={t("topicsHint")} />
          <FieldHint>{t("topicsHint")}</FieldHint>
        </div>
      </div>

      <div className="flex justify-end border-t border-white/[0.06] pt-5">
        <Button type="submit" loading={pending}>
          <Save className="size-4" aria-hidden="true" />
          {pending ? t("saving") : project ? t("save") : t("createProject")}
        </Button>
      </div>
    </form>
  );
}
