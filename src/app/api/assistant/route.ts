import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { isOwnerId } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";
import { buildAssistantContext } from "@/lib/assistant/context";
import { BrainNotConfiguredError, getAssistantBrain } from "@/lib/assistant/brain";
import { isAssistantChatRateLimited } from "@/lib/assistant/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const requestSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(4000),
  })).min(1).max(20),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  if (!isOwnerId(user.id)) return Response.json({ ok: false, error: "forbidden" }, { status: 403 });

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 64_000) return Response.json({ ok: false, error: "payload_too_large" }, { status: 413 });

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: false, error: "invalid_request" }, { status: 400 });

  const admin = createAdminClient();
  const { data: requestCount, error: rateError } = await admin.rpc("consume_assistant_chat_rate_limit", {
    p_user_id: user.id,
  });
  if (rateError) return Response.json({ ok: false, error: "rate_limited" }, { status: 429 });
  if (isAssistantChatRateLimited(requestCount ?? 0)) return Response.json({ ok: false, error: "rate_limited" }, { status: 429 });

  try {
    const context = await buildAssistantContext(user.id);
    const brain = getAssistantBrain();
    const result = await brain.respond(parsed.data.messages, context);
    return Response.json({ ok: true, data: result });
  } catch (error) {
    if (error instanceof BrainNotConfiguredError) {
      return Response.json({ ok: false, error: "setup_needed" }, { status: 503 });
    }
    const message = error instanceof Error ? error.message : "";
    if (message.includes("429") || message.toLowerCase().includes("rate limit")) {
      return Response.json({ ok: false, error: "brain_rate_limited" }, { status: 429 });
    }
    console.error("Assistant chat failed");
    return Response.json({ ok: false, error: "brain_failed" }, { status: 502 });
  }
}
