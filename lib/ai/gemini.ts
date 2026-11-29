import "server-only";

export const GEMINI_MODEL = "gemini-3.8-flash";

interface InteractionStep {
  type?: string;
  content?: { type?: string; text?: string }[];
}

function textFromInteraction(body: { output_text?: string; steps?: InteractionStep[] }): string {
  const direct = body.output_text?.trim();
  if (direct) return direct;
  return (body.steps ?? [])
    .filter((step) => step.type === "model_output")
    .flatMap((step) => step.content ?? [])
    .filter((block) => block.type === "text")
    .map((block) => block.text ?? "")
    .join("\n")
    .trim();
}

export function geminiApiKey(): string | null {
  return process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim() || null;
}

/** Account drafts always use Gemini gemini-3.8-flash. The key stays on the server. */
export async function geminiDraft(system: string, user: string): Promise<string> {
  const key = geminiApiKey();
  if (!key) throw new Error("GEMINI_API_KEY is not set.");
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    signal: AbortSignal.timeout(12_000),
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      model: GEMINI_MODEL,
      system_instruction: system,
      input: user,
      generation_config: { max_output_tokens: 700, thinking_level: "low", thinking_summaries: "none" },
    }),
  });
  if (!response.ok) throw new Error(`Gemini ${response.status}`);
  const text = textFromInteraction((await response.json()) as { output_text?: string; steps?: InteractionStep[] });
  if (!text) throw new Error("Gemini returned an empty draft.");
  return text;
}
