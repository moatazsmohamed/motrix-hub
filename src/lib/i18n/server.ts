import { cookies } from "next/headers";
import type { Locale, TranslationKey } from "./dictionary";
import { translate } from "./dictionary";

export async function getLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  return cookieStore.get("motrix_locale")?.value === "ar" ? "ar" : "en";
}

export async function getTranslator() {
  const locale = await getLocale();
  return (key: TranslationKey, values?: Record<string, string | number>) => translate(locale, key, values);
}
