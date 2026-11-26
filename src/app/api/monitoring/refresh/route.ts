import { isOwnerId } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";
import { runMonitoring } from "@/lib/monitoring/engine";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (!isOwnerId(user.id)) return Response.json({ ok: false, error: "forbidden" }, { status: 403 });

  try {
    const summary = await runMonitoring({ source: "manual", ownerId: user.id, force: true });
    return Response.json({ ok: true, summary });
  } catch (error) {
    console.error("Manual monitoring refresh failed", error instanceof Error ? error.message : error);
    return Response.json({ ok: false, error: "Monitoring refresh failed" }, { status: 500 });
  }
}
