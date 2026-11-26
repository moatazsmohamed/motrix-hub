"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { Save } from "lucide-react";
import { useI18n } from "@/components/providers/locale-provider";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/field";
import { updateProfile, type ProfileActionState } from "@/lib/actions/workspace";
import type { Locale } from "@/lib/supabase/types";

const initialState: ProfileActionState = { status: "idle" };

export function ProfileForm({
  displayName,
  email,
  locale,
}: {
  displayName: string;
  email: string;
  locale: Locale;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [state, formAction, pending] = useActionState<ProfileActionState, FormData>(updateProfile, initialState);

  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [router, state.status]);

  return (
    <form action={formAction} className="space-y-5">
      {state.status === "success" ? (
        <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.07] px-4 py-3 text-sm text-emerald-200">
          {t("settingsSaved")}
        </p>
      ) : null}
      {state.status === "error" ? (
        <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/[0.07] px-4 py-3 text-sm text-red-200">
          {t("saveFailed")}
        </p>
      ) : null}

      <div>
        <Label htmlFor="displayName">{t("displayName")}</Label>
        <Input id="displayName" name="displayName" required maxLength={120} defaultValue={displayName} />
      </div>
      <div>
        <Label htmlFor="email">{t("email")}</Label>
        <Input id="email" value={email} readOnly disabled className="opacity-60" />
      </div>
      <div>
        <Label htmlFor="locale">{t("interfaceLanguage")}</Label>
        <Select id="locale" name="locale" defaultValue={locale}>
          <option value="en">English</option>
          <option value="ar">العربية</option>
        </Select>
      </div>

      <div className="flex justify-end border-t border-white/[0.06] pt-5">
        <Button type="submit" loading={pending}>
          <Save className="size-4" />
          {pending ? t("saving") : t("save")}
        </Button>
      </div>
    </form>
  );
}
