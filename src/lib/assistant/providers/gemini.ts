import { GoogleGenAI } from "@google/genai";
import { actionDefinitions } from "../scopes";
import { BrainNotConfiguredError, parseBrainReply, type AssistantBrain, type AssistantChatMessage } from "../brain";
import type { AssistantBrainContext } from "../context";

const defaultModel = "gemini-3.5-flash-lite";

function systemPrompt(context: AssistantBrainContext) {
  const allowedActions = Object.keys(actionDefinitions).join(", ");
  return `You are the MOTRIX HUB operations copilot. Answer in the user's language. Use only the supplied metadata. Never invent project, deployment, uptime, analytics, or monitoring data. Never reveal or request secrets, environment values, tokens, passwords, OAuth credentials, or private code. Keep answers concise and operational. If you suggest an action, its type must be one of: ${allowedActions}. Impactful actions are always approved by the human later. Return strict JSON with this shape: {"reply":"your answer","suggested_actions":[{"type":"action.type","description":"short description","params":{}}]}. Omit suggested_actions when none. Context: ${JSON.stringify(context).slice(0, 14000)}`;
}

export class GeminiBrain implements AssistantBrain {
  async respond(messages: AssistantChatMessage[], context: AssistantBrainContext) {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) throw new BrainNotConfiguredError("GEMINI_API_KEY is missing.");

    const client = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL?.trim() || defaultModel;
    const response = await client.models.generateContent({
      model,
      contents: messages.map((message) => ({
        role: message.role === "assistant" ? "model" : "user",
        parts: [{ text: message.content }],
      })),
      config: {
        systemInstruction: systemPrompt(context),
        temperature: 0.35,
        responseMimeType: "application/json",
        maxOutputTokens: 2048,
      },
    });

    const text = response.text;
    if (!text) throw new Error("Gemini returned an empty response");
    return parseBrainReply(JSON.parse(text));
  }
}
