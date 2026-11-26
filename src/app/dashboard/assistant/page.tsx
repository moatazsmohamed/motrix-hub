import { AssistantChat } from "@/components/assistant/assistant-chat";
import { PageHeader } from "@/components/ui/page-header";
import { isAssistantBrainConfigured } from "@/lib/assistant/brain";
import { getTranslator } from "@/lib/i18n/server";

export const metadata = { title: "AI Assistant" };

export default async function AssistantPage() {
  const t = await getTranslator();
  const configured = isAssistantBrainConfigured();
  const provider = process.env.ASSISTANT_BRAIN?.trim().toLowerCase() || "gemini";

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader eyebrow={t("workspace")} title={t("aiAssistant")} description={t("aiBody")} />
      <AssistantChat configured={configured} provider={provider} />
    </div>
  );
}
