"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { useI18n } from "@/components/providers/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/field";
import { createClient } from "@/lib/supabase/client";

type Enrollment = { factorId: string; qr: string; secret: string };

export function MfaEnroll() {
  const { locale } = useI18n();
  const ar = locale === "ar";
  const router = useRouter();
  const [verifiedFactorId, setVerifiedFactorId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase.auth.mfa.listFactors();
    const verified = data?.totp?.find((factor) => factor.status === "verified");
    setVerifiedFactorId(verified?.id ?? null);
    setLoaded(true);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  async function start() {
    setBusy(true);
    setMessage(null);
    const supabase = createClient();
    // Clear half-finished attempts first so a retry never hits "factor already exists".
    const { data: existing } = await supabase.auth.mfa.listFactors();
    for (const factor of existing?.all ?? []) {
      if (factor.factor_type === "totp" && factor.status === "unverified") {
        await supabase.auth.mfa.unenroll({ factorId: factor.id });
      }
    }
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "MOTRIX HUB" });
    setBusy(false);
    if (error || !data) {
      setMessage(ar ? "تعذر بدء التفعيل. حاول مرة أخرى." : "Could not start setup. Try again.");
      return;
    }
    setEnrollment({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }

  async function verify() {
    if (!enrollment) return;
    setBusy(true);
    setMessage(null);
    const supabase = createClient();
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enrollment.factorId, code: code.trim() });
    setBusy(false);
    if (error) {
      setMessage(ar ? "الكود غلط أو انتهى. جرب كود جديد من التطبيق." : "Wrong or expired code. Try a fresh one from the app.");
      return;
    }
    setEnrollment(null);
    setCode("");
    await refresh();
    router.refresh();
  }

  async function disable() {
    if (!verifiedFactorId) return;
    if (!window.confirm(ar ? "إيقاف المصادقة الثنائية؟ الدخول هيرجع بالـ GitHub بس." : "Turn off two-factor sign-in?")) return;
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.auth.mfa.unenroll({ factorId: verifiedFactorId });
    setBusy(false);
    if (error) {
      setMessage(ar ? "تعذر الإيقاف." : "Could not turn it off.");
      return;
    }
    await refresh();
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className={`flex size-10 items-center justify-center rounded-xl border ${verifiedFactorId ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300" : "border-amber-300/20 bg-amber-300/10 text-amber-200"}`}>
            {verifiedFactorId ? <ShieldCheck className="size-5" /> : <ShieldAlert className="size-5" />}
          </div>
          <div>
            <CardTitle>{ar ? "المصادقة الثنائية (2FA)" : "Two-factor authentication (2FA)"}</CardTitle>
            <CardDescription>
              {ar ? "كود من تطبيق المصادقة بعد تسجيل الدخول بـ GitHub." : "A code from your authenticator app after signing in with GitHub."}
            </CardDescription>
          </div>
          {loaded ? <Badge tone={verifiedFactorId ? "emerald" : "amber"} className="ms-auto">{verifiedFactorId ? (ar ? "مفعّلة" : "On") : (ar ? "غير مفعّلة" : "Off")}</Badge> : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {verifiedFactorId ? (
          <>
            <p className="text-sm leading-6 text-zinc-300">
              {ar
                ? "مفعّلة. كل دخول جديد لازم كود من التطبيق. لو ضاع الفون، امسح الـ factor من Supabase > Authentication > Users."
                : "Active. Every new sign-in needs a code from the app. If you lose the phone, remove the factor in Supabase > Authentication > Users."}
            </p>
            <Button type="button" variant="ghost" size="sm" onClick={disable} disabled={busy}>{ar ? "إيقاف المصادقة الثنائية" : "Turn off 2FA"}</Button>
          </>
        ) : enrollment ? (
          <div className="space-y-4">
            <ol className="list-decimal space-y-1 ps-5 text-sm leading-6 text-zinc-300">
              <li>{ar ? "افتح تطبيق المصادقة (Google Authenticator أو Authy أو غيره)." : "Open your authenticator app."}</li>
              <li>{ar ? "اختار إضافة حساب وامسح الكود ده." : "Add an account and scan this code."}</li>
              <li>{ar ? "اكتب الكود المكوّن من 6 أرقام اللي بيظهر في التطبيق واضغط تأكيد." : "Type the 6-digit code the app shows and confirm."}</li>
            </ol>
            <div className="flex justify-center rounded-2xl bg-white p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={enrollment.qr} alt="QR" className="size-48" />
            </div>
            <details className="text-xs text-zinc-400">
              <summary className="cursor-pointer">{ar ? "مش قادر تمسح؟ اكتب المفتاح يدوي" : "Can't scan? Enter the key by hand"}</summary>
              <code dir="ltr" className="mt-2 block break-all rounded-lg border border-white/10 bg-black/30 p-2 text-sky-200">{enrollment.secret}</code>
            </details>
            <div>
              <Label htmlFor="mfa-code">{ar ? "كود التطبيق" : "App code"}</Label>
              <Input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} placeholder="123456" />
            </div>
            <div className="flex gap-2">
              <Button type="button" onClick={verify} disabled={busy || code.length !== 6}>{ar ? "تأكيد وتفعيل" : "Confirm and turn on"}</Button>
              <Button type="button" variant="ghost" onClick={() => { setEnrollment(null); setCode(""); }} disabled={busy}>{ar ? "إلغاء" : "Cancel"}</Button>
            </div>
            <p className="text-xs text-zinc-500">{ar ? "الحماية مش هتتفعّل إلا بعد ما الكود يتأكد، فمفيش خطر إنك تتقفل برا." : "Nothing is enforced until the code is confirmed, so you cannot lock yourself out."}</p>
          </div>
        ) : (
          <Button type="button" onClick={start} disabled={busy || !loaded}>{ar ? "ابدأ التفعيل" : "Start setup"}</Button>
        )}
        {message ? <p role="alert" className="text-xs text-red-300">{message}</p> : null}
      </CardContent>
    </Card>
  );
}
