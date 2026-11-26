"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/utils";

export type ProjectActionState = {
  status: "idle" | "error" | "success";
  errorCode?: "name_required" | "invalid_url" | "slug_taken" | "save_failed";
  fieldErrors?: Record<string, "name_required" | "invalid_url">;
  projectId?: string;
};

const optionalUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => value === "" || /^https?:\/\/[^\s]+$/i.test(value), "invalid_url")
  .optional()
  .or(z.null());

const projectSchema = z.object({
  name: z.string().trim().min(1, "name_required").max(120),
  description: z.string().trim().max(2000).optional().or(z.null()),
  status: z.enum(["active", "development", "paused", "offline", "archived"]),
  production_url: optionalUrl,
  development_url: optionalUrl,
  admin_url: optionalUrl,
  repository_url: optionalUrl,
  logo_url: optionalUrl,
  framework: z.string().trim().max(80).optional().or(z.null()),
  topics: z.string().trim().max(300).optional().or(z.null()),
});

function normalize(value: string | null | undefined) {
  return value?.trim() ? value.trim() : null;
}

function parseProject(formData: FormData) {
  return projectSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    status: formData.get("status") ?? "development",
    production_url: formData.get("production_url"),
    development_url: formData.get("development_url"),
    admin_url: formData.get("admin_url"),
    repository_url: formData.get("repository_url"),
    logo_url: formData.get("logo_url"),
    framework: formData.get("framework"),
    topics: formData.get("topics"),
  });
}

function fieldErrorsFromIssues(issues: z.ZodIssue[]) {
  const fieldErrors: NonNullable<ProjectActionState["fieldErrors"]> = {};
  for (const issue of issues) {
    const field = String(issue.path[0] ?? "name");
    if (issue.message === "name_required") fieldErrors[field] = "name_required";
    if (issue.message === "invalid_url") fieldErrors[field] = "invalid_url";
  }
  return fieldErrors;
}

async function createUniqueSlug(name: string, userId: string) {
  const supabase = await createClient();
  const base = slugify(name) || "project";
  const { data } = await supabase
    .from("projects")
    .select("slug")
    .eq("owner_id", userId)
    .eq("slug", base)
    .maybeSingle();

  return data ? `${base}-${crypto.randomUUID().slice(0, 8)}` : base;
}

export async function createProject(
  _previousState: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const { user } = await getAuthenticatedUser();
  const parsed = parseProject(formData);

  if (!parsed.success) {
    const nameError = parsed.error.issues.some((issue) => issue.path[0] === "name");
    return {
      status: "error",
      errorCode: nameError ? "name_required" : "invalid_url",
      fieldErrors: fieldErrorsFromIssues(parsed.error.issues),
    };
  }

  const input = parsed.data;
  const slug = await createUniqueSlug(input.name, user.id);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .insert({
      owner_id: user.id,
      name: input.name,
      slug,
      description: normalize(input.description),
      status: input.status,
      production_url: normalize(input.production_url),
      development_url: normalize(input.development_url),
      admin_url: normalize(input.admin_url),
      repository_url: normalize(input.repository_url),
      logo_url: normalize(input.logo_url),
      framework: normalize(input.framework),
      topics: input.topics
        ? [...new Set(input.topics.split(",").map((topic) => topic.trim().toLowerCase()).filter(Boolean))].slice(0, 20)
        : [],
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      status: "error",
      errorCode: error?.code === "23505" ? "slug_taken" : "save_failed",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/projects");
  return { status: "success", projectId: data.id };
}

export async function updateProject(
  projectId: string,
  _previousState: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const { user } = await getAuthenticatedUser();
  const parsed = parseProject(formData);

  if (!parsed.success) {
    const nameError = parsed.error.issues.some((issue) => issue.path[0] === "name");
    return {
      status: "error",
      errorCode: nameError ? "name_required" : "invalid_url",
      fieldErrors: fieldErrorsFromIssues(parsed.error.issues),
    };
  }

  const input = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .update({
      name: input.name,
      description: normalize(input.description),
      status: input.status,
      production_url: normalize(input.production_url),
      development_url: normalize(input.development_url),
      admin_url: normalize(input.admin_url),
      repository_url: normalize(input.repository_url),
      logo_url: normalize(input.logo_url),
      framework: normalize(input.framework),
      topics: input.topics
        ? [...new Set(input.topics.split(",").map((topic) => topic.trim().toLowerCase()).filter(Boolean))].slice(0, 20)
        : [],
    })
    .eq("id", projectId)
    .eq("owner_id", user.id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return { status: "error", errorCode: "save_failed" };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/projects");
  revalidatePath(`/dashboard/projects/${projectId}`);
  return { status: "success", projectId };
}

export async function setProjectArchived(projectId: string, archived: boolean) {
  const { user } = await getAuthenticatedUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("projects")
    .update({ status: archived ? "archived" : "development" })
    .eq("id", projectId)
    .eq("owner_id", user.id);

  if (error) throw new Error(error.message);

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/projects");
  revalidatePath(`/dashboard/projects/${projectId}`);
}

export async function requireProjectAccess(projectId: string) {
  const { user } = await getAuthenticatedUser();
  if (!projectId) redirect("/dashboard/projects");
  const project = await getProjectById(user.id, projectId);
  return project;
}

async function getProjectById(userId: string, projectId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("owner_id", userId)
    .maybeSingle();
  return data;
}

