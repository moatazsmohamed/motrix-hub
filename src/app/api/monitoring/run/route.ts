import { timingSafeEqual } from "node:crypto";
import { runMonitoring } from "@/lib/monitoring/engine";

export const runtime = "nodejs";
export const maxDuration = 300;

function authorized(request: Request) {
  const expected = process.env.MONITORING_SECRET?.trim();
  const header = request.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!expected || !provided) return false;

  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(provided);
  return expectedBuffer.length === providedBuffer.length && timingSafeEqual(expectedBuffer, providedBuffer);
}

async function handle(request: Request) {
  if (!authorized(request)) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  try {
    const summary = await runMonitoring({ source: "scheduler" });
    return Response.json({ ok: true, summary });
  } catch (error) {
    console.error("Monitoring run failed", error instanceof Error ? error.message : error);
    return Response.json({ ok: false, error: "Monitoring run failed" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
