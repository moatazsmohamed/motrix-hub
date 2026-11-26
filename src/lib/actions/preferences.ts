"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import type { Locale } from "@/lib/i18n/dictionary";

export async function setLocale(locale: Locale) {
  if (locale !== "en" && locale !== "ar") return;
  const cookieStore = await cookies();
  cookieStore.set("motrix_locale", locale, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/", "layout");
}
