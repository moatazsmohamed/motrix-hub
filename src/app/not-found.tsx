import Link from "next/link";
import { FolderX } from "lucide-react";
import { getTranslator } from "@/lib/i18n/server";
import { buttonStyles } from "@/components/ui/button";

export default async function NotFoundPage() {
  const t = await getTranslator();

  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center px-5">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-6 flex size-14 items-center justify-center rounded-2xl border border-gold-400/20 bg-gold-400/[0.06] text-gold-300">
          <FolderX className="size-6" />
        </div>
        <h1 className="text-2xl font-semibold text-white">{t("notFoundTitle")}</h1>
        <p className="mt-3 text-sm leading-7 text-zinc-500">{t("notFoundBody")}</p>
        <Link href="/dashboard" className={buttonStyles("primary", "md", "mt-7")}>{t("goDashboard")}</Link>
      </div>
    </main>
  );
}
