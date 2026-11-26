import { BrainNotConfiguredError, parseBrainReply, type AssistantBrain, type AssistantChatMessage } from "../brain";
import type { AssistantBrainContext } from "../context";

type Fetcher = typeof fetch;

export class ExternalBrain implements AssistantBrain {
  constructor(private readonly fetcher: Fetcher = fetch) {}

  async respond(messages: AssistantChatMessage[], context: AssistantBrainContext) {
    const url = process.env.ASSISTANT_EXTERNAL_URL?.trim();
    const secret = process.env.ASSISTANT_EXTERNAL_SECRET?.trim();
    if (!url || !secret) throw new BrainNotConfiguredError("The external assistant provider is not configured.");

    const response = await this.fetcher(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      body: JSON.stringify({ messages, context }),
      cache: "no-store",
      signal: AbortSignal.timeout(45_000),
    });
    if (!response.ok) throw new Error(`External assistant failed (${response.status}).`);
    return parseBrainReply(await response.json());
  }
}
