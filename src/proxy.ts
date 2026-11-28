/**
 * Copyright (c) 2026 Moataz Mohamed (@moatazsmohamed). All rights reserved.
 * Unauthorized copying, redistribution or reuse is prohibited. See LICENSE.
 * Authorship marker: mm-1eb21fc00897a3e5
 */
import { NextResponse, type NextRequest } from "next/server";
import { isOwnerId } from "@/lib/owner";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { updateSession } from "@/lib/supabase/middleware";

// Cookie-session API routes that must follow the same owner + 2FA rules as /dashboard.
const SESSION_API_PATHS = ["/api/assistant", "/api/monitoring/refresh"];

function isSessionApi(pathname: string) {
  return SESSION_API_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!isSupabaseConfigured) {
    if (pathname.startsWith("/dashboard")) {
      return NextResponse.redirect(new URL("/login?error=configuration", request.url));
    }
    return NextResponse.next();
  }

  const { response, user, supabase } = await updateSession(request);
  const protectedPage = pathname.startsWith("/dashboard");
  const protectedApi = isSessionApi(pathname);

  if (protectedPage && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (user && (protectedPage || protectedApi || pathname === "/login/mfa")) {
    // Owner only. Anyone else who somehow has a session is turned away.
    if (!isOwnerId(user.id)) {
      if (protectedApi) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
      return NextResponse.redirect(new URL("/login?error=forbidden", request.url));
    }

    // Two-factor: once the owner has a verified authenticator app, every session must reach AAL2.
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
      if (protectedApi) return NextResponse.json({ ok: false, error: "mfa_required" }, { status: 401 });
      if (protectedPage) {
        const mfaUrl = new URL("/login/mfa", request.url);
        mfaUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
        return NextResponse.redirect(mfaUrl);
      }
    }
  }

  if (pathname === "/login" && user && isOwnerId(user.id)) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
