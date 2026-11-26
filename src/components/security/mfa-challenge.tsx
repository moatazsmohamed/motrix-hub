"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { useI18n } from "@/components/providers/locale-provider";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { createClient } from "@/lib/supabase/client";

export function MfaChallenge({ next }: { next: string }) {
  const { locale } = useI18n();
  const ar = locale === "ar";
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const supabase = createClient();
    const { data: factors } = await supabase.auth.mfa.listFactors();
    const factor = factors?.totp?.find((item) => item.status === "verified");
    if (!factor) {
      setBusy(false);
      setMessage(ar ? "مفيش تطبيق مصادقة مفعّل." : "No authenticator is set up.");
      return;
    }
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.trim() });
    if (error) {
      setBusy(false);
      setMessage(ar ? "الكود غلط أو انتهى. جرب كود جديد." : "Wrong or expired code. Try a new one.");
      return;
    }
    router.replace(next);
    router.refresh();
  }

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/login");
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-4">
      <div>
        <Label htmlFor="mfa-code">{ar ? "كود التطبيق (6 أرقام)" : "Authenticator code (6 digits)"}</Label>
        <Input id="mfa-code" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} placeholder="123456" />
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={busy || code.length !== 6}>
        <ShieldCheck className="size-5" />
        {ar ? "تأكيد" : "Verify"}
      </Button>
      {message ? <p role="alert" className="text-sm text-red-300">{message}</p> : null}
      <button type="button" onClick={signOut} className="text-xs text-zinc-500 hover:text-gold-200">{ar ? "تسجيل الخروج" : "Sign out"}</button>
    </form>
  );
}
